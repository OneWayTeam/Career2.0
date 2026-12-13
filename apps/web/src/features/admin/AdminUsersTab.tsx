import { ApiError } from '@career-nav/api-contracts';
import type { User } from '@career-nav/shared-types';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Unlock,
  User as UserIcon,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useId, useState } from 'react';
import {
  type AdminDashboard,
  type AdminUserItem,
  type AdminUserRole,
  type AdminUsersCountsByRole,
  type AdminUsersCountsByStatus,
  type AdminUsersList,
  type AdminUsersListParams,
  type AdminUserStatusFilter,
  type AdminUserStatusMutationResult,
  adminDemoData,
  adminQueryKeys,
  adminRepository,
} from '@/services/adminRepository';
import { useAuthStore } from '@/store/authStore';
import { Button, Card, Drawer, EmptyState, ErrorState, Modal, Skeleton, useToast } from '@/ui';

type UserRoleFilter = 'ALL' | AdminUserRole;
type UserActivityFilter = 'ALL' | AdminUserStatusFilter;

const USERS_PAGE_SIZE = 10;
const MAX_BLOCK_REASON_LENGTH = 500;

function isCurrentAdminAccount(item: AdminUserItem, currentUser: User | null): boolean {
  if (!currentUser) return false;
  if (currentUser.id === item.id) return true;
  return currentUser.email.trim().toLowerCase() === item.email.trim().toLowerCase();
}

function resolveUserRole(role: AdminUserRole): {
  label: string;
  tone: 'brand' | 'neutral' | 'success' | 'warning';
} {
  switch (role) {
    case 'STUDENT':
      return { label: 'Школьник', tone: 'brand' };
    case 'PARENT':
      return { label: 'Родитель', tone: 'neutral' };
    case 'ORG_MEMBER':
      return { label: 'Организация', tone: 'success' };
    case 'PLATFORM_ADMIN':
      return { label: 'Администратор', tone: 'warning' };
  }
}

function resolveUserStatus(user: AdminUserItem): {
  label: string;
  detail: string;
  tone: 'success' | 'danger';
} {
  if (!user.isBlocked) {
    return {
      label: 'Активен',
      detail: 'Доступ к платформе открыт',
      tone: 'success',
    };
  }
  if (user.status === 'LOCKED') {
    return {
      label: 'Заблокирован',
      detail: 'Временная блокировка входа',
      tone: 'danger',
    };
  }
  return {
    label: 'Заблокирован',
    detail: 'Доступ ограничен оператором',
    tone: 'danger',
  };
}

function formatDateRu(iso: string | null): string {
  if (!iso) return 'Не указана';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Не указана';
  return parsed.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatDateTimeRu(iso: string | null): string {
  if (!iso) return 'Не входил';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Не входил';
  return parsed.toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function extractMutationError(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.message.trim()) {
    return error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

function applyBlockTransitionToCounts(
  current: AdminUsersCountsByStatus,
  wasBlocked: boolean,
  isNowBlocked: boolean,
): AdminUsersCountsByStatus {
  if (wasBlocked === isNowBlocked) return current;
  if (isNowBlocked) {
    return {
      ALL: current.ALL,
      ACTIVE: Math.max(0, current.ACTIVE - 1),
      BLOCKED: current.BLOCKED + 1,
    };
  }
  return {
    ALL: current.ALL,
    ACTIVE: current.ACTIVE + 1,
    BLOCKED: Math.max(0, current.BLOCKED - 1),
  };
}

function UsersTableSkeleton() {
  return (
    <Card>
      <div aria-busy="true" className="admin-skeleton-stack">
        <Skeleton variant="line" />
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
    </Card>
  );
}

interface StatusModalState {
  user: AdminUserItem;
  nextStatus: 'ACTIVE' | 'SUSPENDED';
}

export function AdminUsersTab({ isDemo }: { isDemo: boolean }) {
  const currentUser = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const blockReasonFieldId = useId();
  const blockReasonHintId = `${blockReasonFieldId}-hint`;

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<UserActivityFilter>('ALL');
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);
  const [statusModal, setStatusModal] = useState<StatusModalState | null>(null);
  const [blockReason, setBlockReason] = useState('');

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setDebouncedSearch('');
      setPage(1);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const queryParams: AdminUsersListParams = {
    search: debouncedSearch || undefined,
    role: roleFilter === 'ALL' ? undefined : roleFilter,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    page,
    pageSize: USERS_PAGE_SIZE,
  };

  const usersQuery = useQuery({
    queryKey: adminQueryKeys.usersList(queryParams),
    queryFn: ({ signal }) =>
      isDemo
        ? Promise.resolve(adminDemoData.listUsers(queryParams))
        : adminRepository.listUsers(queryParams, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const data = usersQuery.data;
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const currentPage = data?.page ?? page;
  const totalPages = Math.max(1, data?.totalPages ?? 1);

  useEffect(() => {
    if (data && data.totalPages > 0 && page > data.totalPages) {
      setPage(data.totalPages);
    }
  }, [data, page]);

  function syncUserStatusCache(result: AdminUserStatusMutationResult, previousUser: AdminUserItem) {
    const { countsByStatus: resultCounts, ...updatedItem } = result;

    const cachedLists = queryClient.getQueriesData<AdminUsersList>({
      queryKey: adminQueryKeys.users,
    });
    for (const [queryKey, oldData] of cachedLists) {
      if (!oldData) continue;
      const listParams = queryKey[1] as AdminUsersListParams | undefined;
      const filterStatus = listParams?.status;
      const wasInList = oldData.items.some((item) => item.id === updatedItem.id);
      const matchesStatusFilter =
        !filterStatus ||
        (filterStatus === 'ACTIVE' && !updatedItem.isBlocked) ||
        (filterStatus === 'BLOCKED' && updatedItem.isBlocked);

      let nextItems = oldData.items;
      let nextTotal = oldData.total;
      if (wasInList && !matchesStatusFilter) {
        nextItems = oldData.items.filter((item) => item.id !== updatedItem.id);
        nextTotal = Math.max(0, oldData.total - 1);
      } else if (wasInList) {
        nextItems = oldData.items.map((item) => (item.id === updatedItem.id ? updatedItem : item));
      }

      const nextCountsByStatus =
        resultCounts ??
        applyBlockTransitionToCounts(
          oldData.countsByStatus,
          previousUser.isBlocked,
          updatedItem.isBlocked,
        );

      queryClient.setQueryData<AdminUsersList>(queryKey, {
        ...oldData,
        items: nextItems,
        total: nextTotal,
        totalPages: nextTotal === 0 ? 1 : Math.ceil(nextTotal / oldData.pageSize),
        countsByStatus: nextCountsByStatus,
      });
    }

    queryClient.setQueryData<AdminDashboard>(adminQueryKeys.dashboard, (oldDashboard) => {
      if (!oldDashboard) return oldDashboard;
      if (previousUser.isBlocked === updatedItem.isBlocked) return oldDashboard;
      const isNowBlocked = updatedItem.isBlocked;
      const nextActive = resultCounts
        ? resultCounts.ACTIVE
        : Math.max(0, oldDashboard.users.active + (isNowBlocked ? -1 : 1));
      const nextBlocked = resultCounts
        ? resultCounts.BLOCKED
        : Math.max(0, oldDashboard.users.blocked + (isNowBlocked ? 1 : -1));
      const nextActiveStudents =
        updatedItem.role === 'STUDENT'
          ? Math.max(0, oldDashboard.users.activeStudents + (isNowBlocked ? -1 : 1))
          : oldDashboard.users.activeStudents;
      return {
        ...oldDashboard,
        users: {
          ...oldDashboard.users,
          active: nextActive,
          blocked: nextBlocked,
          activeStudents: nextActiveStudents,
        },
      };
    });

    setSelectedUser((current) =>
      current && current.id === updatedItem.id ? updatedItem : current,
    );

    void queryClient.invalidateQueries({ queryKey: adminQueryKeys.users });
    void queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard });
  }

  const updateStatusMutation = useMutation({
    mutationFn: ({
      user,
      nextStatus,
      reason,
    }: {
      user: AdminUserItem;
      nextStatus: 'ACTIVE' | 'SUSPENDED';
      reason?: string;
    }) => adminRepository.updateUserStatus(user.id, nextStatus, reason, isDemo),
    onSuccess: (result, { user, nextStatus }) => {
      syncUserStatusCache(result, user);
      setStatusModal(null);
      setBlockReason('');
      showToast({
        tone: 'success',
        message:
          nextStatus === 'SUSPENDED' ? 'Пользователь заблокирован' : 'Пользователь разблокирован',
      });
    },
    onError: (error, { nextStatus }) => {
      showToast({
        tone: 'error',
        message: extractMutationError(
          error,
          nextStatus === 'SUSPENDED'
            ? 'Не удалось заблокировать пользователя. Попробуйте ещё раз'
            : 'Не удалось разблокировать пользователя. Попробуйте ещё раз',
        ),
      });
    },
  });

  function openStatusModal(user: AdminUserItem, nextStatus: 'ACTIVE' | 'SUSPENDED') {
    if (isCurrentAdminAccount(user, currentUser)) return;
    setBlockReason('');
    setStatusModal({ user, nextStatus });
  }

  function closeStatusModal() {
    if (updateStatusMutation.isPending) return;
    setStatusModal(null);
    setBlockReason('');
  }

  function handleStatusSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!statusModal || updateStatusMutation.isPending) return;
    if (isCurrentAdminAccount(statusModal.user, currentUser)) return;
    const trimmedReason = blockReason.trim();
    updateStatusMutation.mutate({
      user: statusModal.user,
      nextStatus: statusModal.nextStatus,
      reason: statusModal.nextStatus === 'SUSPENDED' && trimmedReason ? trimmedReason : undefined,
    });
  }

  function handleRoleChange(nextRole: UserRoleFilter) {
    setRoleFilter(nextRole);
    setPage(1);
  }

  function handleStatusFilterChange(nextStatus: UserActivityFilter) {
    setStatusFilter(nextStatus);
    setPage(1);
  }

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setRoleFilter('ALL');
    setStatusFilter('ALL');
    setPage(1);
  }

  const countsByRole: AdminUsersCountsByRole = data?.countsByRole ?? {
    ALL: 0,
    STUDENT: 0,
    PARENT: 0,
    ORG_MEMBER: 0,
    PLATFORM_ADMIN: 0,
  };

  const countsByStatus: AdminUsersCountsByStatus = data?.countsByStatus ?? {
    ALL: 0,
    ACTIVE: 0,
    BLOCKED: 0,
  };

  const roleFilterOptions: ReadonlyArray<{
    value: UserRoleFilter;
    label: string;
    count: number;
  }> = [
    { value: 'ALL', label: 'Все', count: countsByRole.ALL },
    { value: 'STUDENT', label: 'Школьники', count: countsByRole.STUDENT },
    { value: 'PARENT', label: 'Родители', count: countsByRole.PARENT },
    { value: 'ORG_MEMBER', label: 'Организации', count: countsByRole.ORG_MEMBER },
    { value: 'PLATFORM_ADMIN', label: 'Администраторы', count: countsByRole.PLATFORM_ADMIN },
  ];

  const statusFilterOptions: ReadonlyArray<{
    value: UserActivityFilter;
    label: string;
    count: number;
  }> = [
    { value: 'ALL', label: 'Все статусы', count: countsByStatus.ALL },
    { value: 'ACTIVE', label: 'Активные', count: countsByStatus.ACTIVE },
    { value: 'BLOCKED', label: 'Заблокированные', count: countsByStatus.BLOCKED },
  ];

  const hasActiveFilters =
    Boolean(searchInput.trim()) || roleFilter !== 'ALL' || statusFilter !== 'ALL';

  const rangeStart = total === 0 ? 0 : (currentPage - 1) * (data?.pageSize ?? USERS_PAGE_SIZE) + 1;
  const rangeEnd = total === 0 ? 0 : Math.min(total, rangeStart + items.length - 1);

  const selectedIsSelf = selectedUser ? isCurrentAdminAccount(selectedUser, currentUser) : false;
  const selectedRoleMeta = selectedUser ? resolveUserRole(selectedUser.role) : null;
  const selectedStatusMeta = selectedUser ? resolveUserStatus(selectedUser) : null;
  const trimmedBlockReason = blockReason.trim();

  return (
    <section className="admin-users-section" aria-label="Реестр пользователей">
      <div className="admin-users-subheader">
        <div className="admin-users-subheader-copy">
          <h2 className="admin-users-heading">Реестр пользователей</h2>
          <p className="admin-section-subtitle">
            Поиск по ФИО и почте, фильтрация по ролям и управление статусами учётных записей
          </p>
        </div>
        <div className="admin-page-header-meta">
          {data && (
            <span className="admin-updated-at">
              {total === 0
                ? 'Показано 0 из 0'
                : totalPages > 1
                  ? `Показано ${rangeStart}–${rangeEnd} из ${total}`
                  : `Показано ${items.length} из ${total}`}
            </span>
          )}
          <Button
            variant="secondary"
            disabled={usersQuery.isFetching}
            onClick={() => void usersQuery.refetch()}
          >
            <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{usersQuery.isFetching ? 'Обновление…' : 'Обновить'}</span>
          </Button>
        </div>
      </div>

      <div className="admin-users-controls">
        <div className="admin-toolbar">
          <div className="admin-search-box">
            <Search className="admin-search-icon" size={16} strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              className="admin-search-input"
              aria-label="Поиск пользователей по ФИО или email"
              placeholder="Поиск по ФИО или email…"
              value={searchInput}
              onChange={(event) => setSearchInput(event.currentTarget.value)}
            />
            {searchInput && (
              <button
                type="button"
                className="admin-search-clear"
                aria-label="Очистить поиск"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setPage(1);
                }}
              >
                <X size={15} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            className="admin-status-filters"
            role="group"
            aria-label="Фильтр пользователей по статусу"
          >
            {statusFilterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className="admin-status-filter-btn"
                aria-pressed={statusFilter === option.value}
                onClick={() => handleStatusFilterChange(option.value)}
              >
                <span>{option.label}</span>
                <span className="admin-status-filter-count">{option.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div
          className="admin-status-filters admin-role-filters"
          role="group"
          aria-label="Фильтр пользователей по роли"
        >
          {roleFilterOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              className="admin-status-filter-btn"
              aria-pressed={roleFilter === option.value}
              onClick={() => handleRoleChange(option.value)}
            >
              <span>{option.label}</span>
              <span className="admin-status-filter-count">{option.count}</span>
            </button>
          ))}
        </div>
      </div>

      {usersQuery.isPending ? (
        <UsersTableSkeleton />
      ) : usersQuery.isError ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить реестр пользователей"
            description="Проверьте подключение к серверу и повторите попытку"
            onRetry={() => void usersQuery.refetch()}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Пользователи не найдены"
            description={
              hasActiveFilters
                ? 'По текущему запросу или выбранным фильтрам нет подходящих учётных записей.'
                : 'В системе пока не зарегистрировано ни одного пользователя.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" onClick={handleResetFilters}>
                  Сбросить поиск и фильтры
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <div className="admin-orgs-table-surface">
            <table className="admin-orgs-table admin-users-table" aria-label="Список пользователей">
              <thead>
                <tr>
                  <th scope="col">Пользователь</th>
                  <th scope="col">Роль</th>
                  <th scope="col">Статус</th>
                  <th scope="col">Активность</th>
                  <th scope="col" className="admin-col-actions">
                    Действия
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((user) => {
                  const roleMeta = resolveUserRole(user.role);
                  const statusMeta = resolveUserStatus(user);
                  const isSelf = isCurrentAdminAccount(user, currentUser);

                  return (
                    <tr
                      key={user.id}
                      className="admin-orgs-row"
                      onClick={() => setSelectedUser(user)}
                    >
                      <td className="admin-org-cell-primary">
                        <div className="admin-user-identity">
                          <div className="admin-user-name-row">
                            <strong className="admin-org-name">{user.fullName}</strong>
                            {isSelf && <span className="admin-self-badge">Текущий аккаунт</span>}
                          </div>
                          <span className="admin-org-fullname">{user.email}</span>
                          {user.phone && (
                            <span className="admin-org-city admin-mono">{user.phone}</span>
                          )}
                        </div>
                      </td>
                      <td data-label="Роль">
                        <div className="admin-user-role-cell">
                          <span className="admin-role-pill" data-tone={roleMeta.tone}>
                            {roleMeta.label}
                          </span>
                          {user.organizationName && (
                            <span className="admin-user-org-sub">{user.organizationName}</span>
                          )}
                        </div>
                      </td>
                      <td data-label="Статус">
                        <span className="admin-status-inline" data-tone={statusMeta.tone}>
                          <span className="admin-status-dot" aria-hidden="true" />
                          <span>{statusMeta.label}</span>
                        </span>
                      </td>
                      <td data-label="Активность">
                        <div className="admin-org-stats">
                          <span>Вход: {formatDateTimeRu(user.lastLoginAt)}</span>
                          <span className="admin-muted">
                            Регистрация: {formatDateRu(user.createdAt)}
                          </span>
                        </div>
                      </td>
                      <td className="admin-org-cell-actions">
                        <div className="admin-org-actions">
                          {isSelf ? (
                            <Button
                              variant="secondary"
                              className="admin-org-action-btn admin-user-action-self"
                              disabled
                              title="Нельзя заблокировать текущий аккаунт"
                              aria-label={`Нельзя заблокировать текущий аккаунт ${user.fullName}`}
                              onClick={(event) => event.stopPropagation()}
                            >
                              <ShieldCheck size={15} strokeWidth={1.75} aria-hidden="true" />
                              <span>Заблокировать</span>
                            </Button>
                          ) : user.isBlocked ? (
                            <Button
                              variant="secondary"
                              className="admin-org-action-btn admin-org-action-approve"
                              aria-label={`Разблокировать пользователя ${user.fullName}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                openStatusModal(user, 'ACTIVE');
                              }}
                            >
                              <Unlock size={15} strokeWidth={1.75} aria-hidden="true" />
                              <span>Разблокировать</span>
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              className="admin-org-action-btn admin-org-action-reject"
                              aria-label={`Заблокировать пользователя ${user.fullName}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                openStatusModal(user, 'SUSPENDED');
                              }}
                            >
                              <Ban size={15} strokeWidth={1.75} aria-hidden="true" />
                              <span>Заблокировать</span>
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            className="admin-org-action-btn admin-org-details-btn"
                            aria-label={`Карточка пользователя ${user.fullName}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedUser(user);
                            }}
                          >
                            <Eye size={15} strokeWidth={1.75} aria-hidden="true" />
                            <span>Карточка</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="admin-pagination-bar">
            <span className="admin-pagination-summary">
              {totalPages > 1
                ? `Показано ${rangeStart}–${rangeEnd} из ${total}`
                : `Показано ${items.length} из ${total}`}
            </span>

            {totalPages > 1 && (
              <nav
                className="admin-pagination-controls"
                aria-label="Страницы реестра пользователей"
              >
                <Button
                  variant="secondary"
                  className="admin-pagination-btn"
                  disabled={currentPage <= 1 || usersQuery.isFetching}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                >
                  <ChevronLeft size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Назад</span>
                </Button>
                <span className="admin-pagination-page">
                  Страница {currentPage} из {totalPages}
                </span>
                <Button
                  variant="secondary"
                  className="admin-pagination-btn"
                  disabled={currentPage >= totalPages || usersQuery.isFetching}
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                >
                  <span>Вперёд</span>
                  <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </nav>
            )}
          </div>
        </>
      )}

      <Drawer
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={selectedUser?.fullName ?? 'Карточка пользователя'}
        side="end"
        footer={
          <div className="admin-drawer-footer-actions">
            {selectedUser &&
              (selectedIsSelf ? (
                <Button
                  variant="secondary"
                  className="admin-user-action-self"
                  disabled
                  title="Нельзя заблокировать текущий аккаунт"
                  aria-label="Нельзя заблокировать текущий аккаунт"
                >
                  <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Заблокировать</span>
                </Button>
              ) : selectedUser.isBlocked ? (
                <Button variant="primary" onClick={() => openStatusModal(selectedUser, 'ACTIVE')}>
                  <Unlock size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Разблокировать</span>
                </Button>
              ) : (
                <Button variant="danger" onClick={() => openStatusModal(selectedUser, 'SUSPENDED')}>
                  <Ban size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Заблокировать</span>
                </Button>
              ))}
            <Button variant="secondary" onClick={() => setSelectedUser(null)}>
              Закрыть
            </Button>
          </div>
        }
      >
        {selectedUser && selectedRoleMeta && selectedStatusMeta && (
          <div className="admin-drawer-content">
            <div className="admin-drawer-status-bar">
              <div className="admin-drawer-badges">
                <span className="admin-status-inline" data-tone={selectedStatusMeta.tone}>
                  <span className="admin-status-dot" aria-hidden="true" />
                  <span>{selectedStatusMeta.label}</span>
                </span>
                <span className="admin-role-pill" data-tone={selectedRoleMeta.tone}>
                  {selectedRoleMeta.label}
                </span>
              </div>
              {selectedIsSelf && <span className="admin-self-badge">Текущий аккаунт</span>}
            </div>

            {selectedIsSelf && (
              <div className="admin-drawer-self-note" role="note">
                <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <strong>Защита текущего оператора</strong>
                  <p>
                    Это ваша активная учётная запись. Блокировка собственного аккаунта отключена,
                    чтобы исключить потерю доступа к пульту управления.
                  </p>
                </div>
              </div>
            )}

            <section className="admin-drawer-section" aria-labelledby="drawer-user-details-heading">
              <h3 id="drawer-user-details-heading">Данные учётной записи</h3>
              <dl className="admin-drawer-dl">
                <div className="admin-drawer-dl-row">
                  <dt>
                    <span className="admin-drawer-dt-icon">
                      <UserIcon size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>ФИО</span>
                    </span>
                  </dt>
                  <dd>{selectedUser.fullName}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>
                    <span className="admin-drawer-dt-icon">
                      <Mail size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Электронная почта</span>
                    </span>
                  </dt>
                  <dd>{selectedUser.email}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>
                    <span className="admin-drawer-dt-icon">
                      <Phone size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Телефон</span>
                    </span>
                  </dt>
                  <dd className="admin-mono">{selectedUser.phone ?? 'Не указан'}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>
                    <span className="admin-drawer-dt-icon">
                      <Shield size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Роль на платформе</span>
                    </span>
                  </dt>
                  <dd>{selectedRoleMeta.label}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Статус учётной записи</dt>
                  <dd>
                    {selectedStatusMeta.label} · {selectedStatusMeta.detail}
                  </dd>
                </div>
                {selectedUser.organizationName && (
                  <div className="admin-drawer-dl-row">
                    <dt>
                      <span className="admin-drawer-dt-icon">
                        <Building2 size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>Организация</span>
                      </span>
                    </dt>
                    <dd>{selectedUser.organizationName}</dd>
                  </div>
                )}
                <div className="admin-drawer-dl-row">
                  <dt>
                    <span className="admin-drawer-dt-icon">
                      <Calendar size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Дата регистрации</span>
                    </span>
                  </dt>
                  <dd>{formatDateRu(selectedUser.createdAt)}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>
                    <span className="admin-drawer-dt-icon">
                      <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Последний вход</span>
                    </span>
                  </dt>
                  <dd>{formatDateTimeRu(selectedUser.lastLoginAt)}</dd>
                </div>
              </dl>
            </section>
          </div>
        )}
      </Drawer>

      <Modal
        open={Boolean(statusModal)}
        onClose={closeStatusModal}
        title={
          statusModal?.nextStatus === 'SUSPENDED'
            ? 'Заблокировать пользователя'
            : 'Разблокировать пользователя'
        }
      >
        {statusModal && (
          <form className="admin-modal-form" onSubmit={handleStatusSubmit} noValidate>
            <div className="admin-modal-org-summary">
              <strong>{statusModal.user.fullName}</strong>
              <span>{statusModal.user.email}</span>
              <span>
                {resolveUserRole(statusModal.user.role).label}
                {statusModal.user.organizationName ? ` · ${statusModal.user.organizationName}` : ''}
              </span>
            </div>

            <p className="admin-modal-hint">
              {statusModal.nextStatus === 'SUSPENDED'
                ? 'Учётная запись будет переведена в статус «Заблокирован», а все активные сессии пользователя будут немедленно завершены.'
                : 'Доступ пользователя к платформе будет восстановлен, а статус учётной записи вернётся в «Активен».'}
            </p>

            {statusModal.nextStatus === 'SUSPENDED' && (
              <div className="admin-modal-field">
                <div className="admin-modal-label-row">
                  <label htmlFor={blockReasonFieldId} className="admin-modal-label">
                    Причина блокировки
                  </label>
                  <span className="admin-modal-required-hint">Необязательно</span>
                </div>
                <textarea
                  id={blockReasonFieldId}
                  className="admin-modal-textarea"
                  rows={3}
                  maxLength={MAX_BLOCK_REASON_LENGTH}
                  placeholder="Например: нарушение правил платформы или запрос службы безопасности"
                  value={blockReason}
                  aria-describedby={blockReasonHintId}
                  disabled={updateStatusMutation.isPending}
                  onChange={(event) => setBlockReason(event.currentTarget.value)}
                />
                <div className="admin-modal-field-footer">
                  <p id={blockReasonHintId} className="admin-modal-field-hint">
                    Комментарий сохраняется в журнале аудита действий операторов.
                  </p>
                  <span className="admin-modal-char-count">
                    {trimmedBlockReason.length} / {MAX_BLOCK_REASON_LENGTH}
                  </span>
                </div>
              </div>
            )}

            <div className="admin-modal-actions">
              <Button
                type="button"
                variant="secondary"
                disabled={updateStatusMutation.isPending}
                onClick={closeStatusModal}
              >
                Отмена
              </Button>
              {statusModal.nextStatus === 'SUSPENDED' ? (
                <Button type="submit" variant="danger" disabled={updateStatusMutation.isPending}>
                  {updateStatusMutation.isPending ? 'Блокировка…' : 'Заблокировать'}
                </Button>
              ) : (
                <Button type="submit" variant="primary" disabled={updateStatusMutation.isPending}>
                  {updateStatusMutation.isPending ? 'Разблокировка…' : 'Разблокировать'}
                </Button>
              )}
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
