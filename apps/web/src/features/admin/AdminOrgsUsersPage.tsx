import { ApiError } from '@career-nav/api-contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  User as UserIcon,
  Users,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  type AdminDashboard,
  type AdminOrganizationItem,
  type AdminOrganizationMutationResult,
  type AdminOrganizationsCounts,
  type AdminOrganizationsList,
  type AdminOrganizationsListParams,
  type AdminOrgVerificationStatus,
  adminDemoData,
  adminQueryKeys,
  adminRepository,
} from '@/services/adminRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import {
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorState,
  Modal,
  SegmentedTabs,
  Skeleton,
  useToast,
} from '@/ui';
import { AdminUsersTab } from './AdminUsersTab';

type AdminOrgsTab = 'organizations' | 'users';
type OrgStatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

const SECTION_TABS = [
  { value: 'organizations', label: 'Организации' },
  { value: 'users', label: 'Пользователи' },
] as const;

const ORG_PAGE_SIZE = 20;

function resolveOrgStatus(status: AdminOrgVerificationStatus): {
  label: string;
  tone: 'warning' | 'success' | 'danger' | 'neutral';
} {
  switch (status) {
    case 'APPROVED':
      return { label: 'Одобрена', tone: 'success' };
    case 'PENDING':
      return { label: 'На проверке', tone: 'warning' };
    case 'REJECTED':
      return { label: 'Отклонена', tone: 'danger' };
    case 'SUSPENDED':
      return { label: 'Приостановлена', tone: 'neutral' };
  }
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

const MIN_REJECTION_REASON_LENGTH = 3;
const MAX_REJECTION_REASON_LENGTH = 1000;

function canApproveOrg(status: AdminOrgVerificationStatus): boolean {
  return status === 'PENDING' || status === 'REJECTED';
}

function canRejectOrg(status: AdminOrgVerificationStatus): boolean {
  return status === 'PENDING';
}

function applyStatusTransitionToCounts(
  current: AdminOrganizationsCounts,
  fromStatus: AdminOrgVerificationStatus,
  toStatus: AdminOrgVerificationStatus,
): AdminOrganizationsCounts {
  if (fromStatus === toStatus) return current;
  const next = { ...current };
  if (fromStatus === 'PENDING') next.pending = Math.max(0, next.pending - 1);
  if (fromStatus === 'APPROVED') next.approved = Math.max(0, next.approved - 1);
  if (fromStatus === 'REJECTED') next.rejected = Math.max(0, next.rejected - 1);
  if (toStatus === 'PENDING') next.pending += 1;
  if (toStatus === 'APPROVED') next.approved += 1;
  if (toStatus === 'REJECTED') next.rejected += 1;
  return next;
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

function OrganizationsSkeleton() {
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

export function AdminOrgsUsersPage() {
  const session = useAuthStore((state) => state.session);
  const isOffline = useAppStore((state) => state.isOffline);
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const rejectReasonFieldId = useId();
  const rejectReasonHintId = `${rejectReasonFieldId}-hint`;

  const isDemo = session?.source === 'mock';
  const tabParam = searchParams.get('tab');
  const activeTab: AdminOrgsTab = tabParam === 'users' ? 'users' : 'organizations';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrgStatusFilter>('ALL');
  const [selectedOrg, setSelectedOrg] = useState<AdminOrganizationItem | null>(null);
  const [approveTarget, setApproveTarget] = useState<AdminOrganizationItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminOrganizationItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [orgPage, setOrgPage] = useState(1);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setDebouncedSearch('');
      setOrgPage(1);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setOrgPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const queryParams = {
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    search: debouncedSearch || undefined,
    page: orgPage,
    pageSize: ORG_PAGE_SIZE,
  };

  const orgsQuery = useQuery({
    queryKey: adminQueryKeys.organizationsList(queryParams),
    queryFn: ({ signal }) =>
      isDemo
        ? Promise.resolve(adminDemoData.listOrganizations(queryParams))
        : adminRepository.listOrganizations(queryParams, signal),
    enabled: activeTab === 'organizations',
    placeholderData: keepPreviousData,
    retry: false,
  });

  function syncOrganizationCache(
    result: AdminOrganizationMutationResult,
    previousStatus: AdminOrgVerificationStatus,
  ) {
    const { counts: resultCounts, ...updatedItem } = result;

    const cachedLists = queryClient.getQueriesData<AdminOrganizationsList>({
      queryKey: adminQueryKeys.organizations,
    });
    for (const [queryKey, oldData] of cachedLists) {
      if (!oldData) continue;
      const listParams = queryKey[1] as AdminOrganizationsListParams | undefined;
      const filterStatus = listParams?.status;
      const wasInList = oldData.items.some((item) => item.id === updatedItem.id);
      const matchesFilter = !filterStatus || filterStatus === updatedItem.verificationStatus;

      let nextItems = oldData.items;
      let nextTotal = oldData.total;
      if (wasInList && !matchesFilter) {
        nextItems = oldData.items.filter((item) => item.id !== updatedItem.id);
        nextTotal = Math.max(0, oldData.total - 1);
      } else if (wasInList) {
        nextItems = oldData.items.map((item) => (item.id === updatedItem.id ? updatedItem : item));
      }

      const nextCounts =
        resultCounts ??
        applyStatusTransitionToCounts(
          oldData.counts,
          previousStatus,
          updatedItem.verificationStatus,
        );

      queryClient.setQueryData<AdminOrganizationsList>(queryKey, {
        ...oldData,
        items: nextItems,
        total: nextTotal,
        counts: nextCounts,
      });
    }

    queryClient.setQueryData<AdminDashboard>(adminQueryKeys.dashboard, (oldDashboard) => {
      if (!oldDashboard) return oldDashboard;
      const nextCounts =
        resultCounts ??
        applyStatusTransitionToCounts(
          {
            all: oldDashboard.organizations.total,
            pending: oldDashboard.organizations.pending,
            approved: oldDashboard.organizations.approved,
            rejected: oldDashboard.organizations.rejected,
          },
          previousStatus,
          updatedItem.verificationStatus,
        );
      return {
        ...oldDashboard,
        organizations: {
          total: nextCounts.all,
          pending: nextCounts.pending,
          approved: nextCounts.approved,
          rejected: nextCounts.rejected,
        },
      };
    });

    setSelectedOrg((current) => (current && current.id === updatedItem.id ? updatedItem : current));

    void queryClient.invalidateQueries({ queryKey: adminQueryKeys.organizations });
    void queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard });
  }

  const approveMutation = useMutation({
    mutationFn: (org: AdminOrganizationItem) =>
      adminRepository.approveOrganization(org.id, undefined, isDemo),
    onSuccess: (result, org) => {
      syncOrganizationCache(result, org.verificationStatus);
      setApproveTarget(null);
      showToast({ tone: 'success', message: 'Организация одобрена' });
    },
    onError: (error) => {
      showToast({
        tone: 'error',
        message: extractMutationError(error, 'Не удалось одобрить организацию. Попробуйте ещё раз'),
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ org, reason }: { org: AdminOrganizationItem; reason: string }) =>
      adminRepository.rejectOrganization(org.id, reason, isDemo),
    onSuccess: (result, { org }) => {
      syncOrganizationCache(result, org.verificationStatus);
      setRejectTarget(null);
      setRejectionReason('');
      showToast({ tone: 'success', message: 'Заявка отклонена' });
    },
    onError: (error) => {
      showToast({
        tone: 'error',
        message: extractMutationError(error, 'Не удалось отклонить заявку. Попробуйте ещё раз'),
      });
    },
  });

  function openApproveModal(org: AdminOrganizationItem) {
    setRejectTarget(null);
    setApproveTarget(org);
  }

  function closeApproveModal() {
    if (approveMutation.isPending) return;
    setApproveTarget(null);
  }

  function openRejectModal(org: AdminOrganizationItem) {
    setApproveTarget(null);
    setRejectionReason('');
    setRejectTarget(org);
  }

  function closeRejectModal() {
    if (rejectMutation.isPending) return;
    setRejectTarget(null);
    setRejectionReason('');
  }

  const trimmedRejectionReason = rejectionReason.trim();
  const isRejectionTooShort =
    trimmedRejectionReason.length > 0 &&
    trimmedRejectionReason.length < MIN_REJECTION_REASON_LENGTH;
  const canSubmitRejection =
    trimmedRejectionReason.length >= MIN_REJECTION_REASON_LENGTH && !rejectMutation.isPending;

  function handleRejectSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rejectTarget || !canSubmitRejection) return;
    rejectMutation.mutate({ org: rejectTarget, reason: trimmedRejectionReason });
  }

  const data = orgsQuery.data;
  const items = data?.items ?? [];
  const totalOrgs = data?.total ?? 0;
  const currentOrgPage = data?.page ?? orgPage;
  const effectiveOrgPageSize = data?.pageSize ?? ORG_PAGE_SIZE;
  const totalOrgPages = Math.max(
    1,
    data?.totalPages ?? Math.ceil(totalOrgs / Math.max(1, effectiveOrgPageSize)),
  );
  const orgRangeStart = totalOrgs === 0 ? 0 : (currentOrgPage - 1) * effectiveOrgPageSize + 1;
  const orgRangeEnd = Math.min(totalOrgs, orgRangeStart + items.length - 1);

  useEffect(() => {
    if (data && totalOrgPages > 0 && orgPage > totalOrgPages) {
      setOrgPage(totalOrgPages);
    }
  }, [data, orgPage, totalOrgPages]);

  const counts: AdminOrganizationsCounts = data?.counts ?? {
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  };

  function handleTabChange(nextTab: string) {
    const normalized: AdminOrgsTab = nextTab === 'users' ? 'users' : 'organizations';
    const nextParams = new URLSearchParams(searchParams);
    if (normalized === 'organizations') {
      nextParams.delete('tab');
    } else {
      nextParams.set('tab', normalized);
    }
    setSearchParams(nextParams, { replace: true });
  }

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setOrgPage(1);
  }

  const hasActiveFilters = Boolean(searchInput.trim()) || statusFilter !== 'ALL';

  const statusFilterOptions: ReadonlyArray<{
    value: OrgStatusFilter;
    label: string;
    count: number;
  }> = [
    { value: 'ALL', label: 'Все', count: counts.all },
    { value: 'PENDING', label: 'На проверке', count: counts.pending },
    { value: 'APPROVED', label: 'Одобрены', count: counts.approved },
    { value: 'REJECTED', label: 'Отклонены', count: counts.rejected },
  ];

  const selectedStatus = selectedOrg ? resolveOrgStatus(selectedOrg.verificationStatus) : null;

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div className="admin-page-header-copy">
          <span className="admin-masthead-kicker">Реестр и верификация · Пульт оператора</span>
          <h1>Организации и пользователи</h1>
        </div>

        {activeTab === 'organizations' && (
          <div className="admin-page-header-meta">
            {data && (
              <span className="admin-updated-at">
                {totalOrgs === 0
                  ? 'Показано 0 из 0'
                  : totalOrgPages > 1
                    ? `Показано ${orgRangeStart}–${orgRangeEnd} из ${totalOrgs}`
                    : `Показано ${items.length} из ${totalOrgs}`}
              </span>
            )}
            <Button
              variant="secondary"
              disabled={orgsQuery.isFetching}
              onClick={() => void orgsQuery.refetch()}
            >
              <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{orgsQuery.isFetching ? 'Обновление…' : 'Обновить'}</span>
            </Button>
          </div>
        )}
      </header>

      {isOffline && (
        <div className="admin-offline-banner" role="status">
          <WifiOff size={16} strokeWidth={1.65} aria-hidden="true" />
          <span>Нет подключения к сети. Показаны последние загруженные данные реестра</span>
        </div>
      )}

      <div className="admin-tabs-wrap">
        <SegmentedTabs
          label="Раздел реестра"
          tabs={SECTION_TABS}
          value={activeTab}
          onChange={handleTabChange}
        />
      </div>

      {activeTab === 'users' ? (
        <AdminUsersTab isDemo={isDemo} />
      ) : (
        <section className="admin-orgs-section" aria-label="Реестр организаций">
          <div className="admin-toolbar">
            <div className="admin-search-box">
              <Search
                className="admin-search-icon"
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                className="admin-search-input"
                aria-label="Поиск организаций по названию или ИНН"
                placeholder="Поиск по названию, городу или ИНН…"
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
                  }}
                >
                  <X size={15} strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              className="admin-status-filters"
              role="group"
              aria-label="Фильтр организаций по статусу"
            >
              {statusFilterOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="admin-status-filter-btn"
                  aria-pressed={statusFilter === option.value}
                  onClick={() => {
                    setStatusFilter(option.value);
                    setOrgPage(1);
                  }}
                >
                  <span>{option.label}</span>
                  <span className="admin-status-filter-count">{option.count}</span>
                </button>
              ))}
            </div>
          </div>

          {orgsQuery.isPending ? (
            <OrganizationsSkeleton />
          ) : orgsQuery.isError ? (
            <Card>
              <ErrorState
                title="Не удалось загрузить реестр организаций"
                description="Проверьте подключение к серверу и повторите попытку"
                onRetry={() => void orgsQuery.refetch()}
              />
            </Card>
          ) : items.length === 0 ? (
            <Card>
              <EmptyState
                title="Организации не найдены"
                description={
                  hasActiveFilters
                    ? 'По текущему запросу или фильтру статуса нет подходящих организаций.'
                    : 'В реестре платформы пока не зарегистрировано ни одной организации.'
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
                <table className="admin-orgs-table" aria-label="Список организаций платформы">
                  <thead>
                    <tr>
                      <th scope="col">Организация</th>
                      <th scope="col">ИНН / ОГРН</th>
                      <th scope="col">Контакт</th>
                      <th scope="col">Состав и программы</th>
                      <th scope="col">Статус</th>
                      <th scope="col" className="admin-col-actions">
                        Действия
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((org) => {
                      const status = resolveOrgStatus(org.verificationStatus);
                      return (
                        <tr
                          key={org.id}
                          className="admin-orgs-row"
                          onClick={() => setSelectedOrg(org)}
                        >
                          <td className="admin-org-cell-primary">
                            <div className="admin-org-identity">
                              <strong className="admin-org-name">{org.shortName}</strong>
                              <span className="admin-org-fullname">{org.fullName}</span>
                              <span className="admin-org-city">
                                <MapPin size={13} strokeWidth={1.75} aria-hidden="true" />
                                <span>{org.city}</span>
                              </span>
                            </div>
                          </td>
                          <td data-label="ИНН / ОГРН">
                            <div className="admin-org-codes">
                              <span className="admin-mono">ИНН {org.inn}</span>
                              <span className="admin-mono admin-muted">
                                {org.ogrn ? `ОГРН ${org.ogrn}` : 'ОГРН не указан'}
                              </span>
                            </div>
                          </td>
                          <td data-label="Контакт">
                            <div className="admin-org-contact">
                              <span>{org.contactName ?? 'Не указан'}</span>
                              <span className="admin-muted">
                                {org.contactEmail ?? org.contactPhone ?? 'Нет контакта'}
                              </span>
                            </div>
                          </td>
                          <td data-label="Показатели">
                            <div className="admin-org-stats">
                              <span>Сотрудники: {org.membersCount}</span>
                              <span className="admin-muted">Программы: {org.programsCount}</span>
                            </div>
                          </td>
                          <td data-label="Статус">
                            <span className="admin-status-inline" data-tone={status.tone}>
                              <span className="admin-status-dot" aria-hidden="true" />
                              <span>{status.label}</span>
                            </span>
                          </td>
                          <td className="admin-org-cell-actions">
                            <div className="admin-org-actions">
                              {canApproveOrg(org.verificationStatus) && (
                                <Button
                                  variant="secondary"
                                  className="admin-org-action-btn admin-org-action-approve"
                                  aria-label={`Одобрить организацию ${org.shortName}`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    openApproveModal(org);
                                  }}
                                >
                                  <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
                                  <span>Одобрить</span>
                                </Button>
                              )}
                              {canRejectOrg(org.verificationStatus) && (
                                <Button
                                  variant="secondary"
                                  className="admin-org-action-btn admin-org-action-reject"
                                  aria-label={`Отклонить заявку ${org.shortName}`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    openRejectModal(org);
                                  }}
                                >
                                  <XCircle size={15} strokeWidth={1.75} aria-hidden="true" />
                                  <span>Отклонить</span>
                                </Button>
                              )}
                              <Button
                                variant="secondary"
                                className="admin-org-action-btn admin-org-details-btn"
                                aria-label={`Реквизиты организации ${org.shortName}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setSelectedOrg(org);
                                }}
                              >
                                <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
                                <span>Реквизиты</span>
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
                  {totalOrgPages > 1
                    ? `Показано ${orgRangeStart}–${orgRangeEnd} из ${totalOrgs}`
                    : `Показано ${items.length} из ${totalOrgs}`}
                </span>

                {totalOrgPages > 1 && (
                  <nav
                    className="admin-pagination-controls"
                    aria-label="Страницы реестра организаций"
                  >
                    <Button
                      variant="secondary"
                      className="admin-pagination-btn"
                      disabled={currentOrgPage <= 1 || orgsQuery.isFetching}
                      onClick={() => setOrgPage((prev) => Math.max(1, prev - 1))}
                    >
                      <ChevronLeft size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span>Назад</span>
                    </Button>
                    <span className="admin-pagination-page">
                      Страница {currentOrgPage} из {totalOrgPages}
                    </span>
                    <Button
                      variant="secondary"
                      className="admin-pagination-btn"
                      disabled={currentOrgPage >= totalOrgPages || orgsQuery.isFetching}
                      onClick={() => setOrgPage((prev) => Math.min(totalOrgPages, prev + 1))}
                    >
                      <span>Вперёд</span>
                      <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                  </nav>
                )}
              </div>
            </>
          )}
        </section>
      )}

      <Drawer
        open={Boolean(selectedOrg)}
        onClose={() => setSelectedOrg(null)}
        title={selectedOrg?.shortName ?? 'Реквизиты организации'}
        side="end"
        footer={
          <div className="admin-drawer-footer-actions">
            {selectedOrg && canApproveOrg(selectedOrg.verificationStatus) && (
              <Button variant="primary" onClick={() => openApproveModal(selectedOrg)}>
                <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Одобрить организацию</span>
              </Button>
            )}
            {selectedOrg && canRejectOrg(selectedOrg.verificationStatus) && (
              <Button variant="danger" onClick={() => openRejectModal(selectedOrg)}>
                <XCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Отклонить заявку</span>
              </Button>
            )}
            <Button variant="secondary" onClick={() => setSelectedOrg(null)}>
              Закрыть
            </Button>
          </div>
        }
      >
        {selectedOrg && selectedStatus && (
          <div className="admin-drawer-content">
            <div className="admin-drawer-status-bar">
              <span className="admin-status-inline" data-tone={selectedStatus.tone}>
                <span className="admin-status-dot" aria-hidden="true" />
                <span>{selectedStatus.label}</span>
              </span>
              {selectedOrg.verifiedAt && (
                <span className="admin-drawer-meta-date">
                  Подтверждена: {formatDateRu(selectedOrg.verifiedAt)}
                </span>
              )}
            </div>

            {selectedOrg.rejectionReason && (
              <div className="admin-drawer-alert" role="note">
                <AlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <strong>Причина отклонения</strong>
                  <p>{selectedOrg.rejectionReason}</p>
                </div>
              </div>
            )}

            <section className="admin-drawer-section" aria-labelledby="drawer-requisites-heading">
              <h3 id="drawer-requisites-heading">Реквизиты организации</h3>
              <dl className="admin-drawer-dl">
                <div className="admin-drawer-dl-row">
                  <dt>Полное наименование</dt>
                  <dd>{selectedOrg.fullName}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Краткое наименование</dt>
                  <dd>{selectedOrg.shortName}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>ИНН</dt>
                  <dd className="admin-mono">{selectedOrg.inn}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>ОГРН</dt>
                  <dd className="admin-mono">{selectedOrg.ogrn ?? 'Не указан'}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Город</dt>
                  <dd>{selectedOrg.city}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Дата регистрации</dt>
                  <dd>{formatDateRu(selectedOrg.createdAt)}</dd>
                </div>
              </dl>
            </section>

            <section className="admin-drawer-section" aria-labelledby="drawer-contacts-heading">
              <h3 id="drawer-contacts-heading">Контактное лицо</h3>
              <dl className="admin-drawer-dl">
                <div className="admin-drawer-dl-row">
                  <dt>
                    <span className="admin-drawer-dt-icon">
                      <UserIcon size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Представитель</span>
                    </span>
                  </dt>
                  <dd>{selectedOrg.contactName ?? 'Не указан'}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>
                    <span className="admin-drawer-dt-icon">
                      <Mail size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Электронная почта</span>
                    </span>
                  </dt>
                  <dd>{selectedOrg.contactEmail ?? 'Не указана'}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>
                    <span className="admin-drawer-dt-icon">
                      <Phone size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Телефон</span>
                    </span>
                  </dt>
                  <dd>{selectedOrg.contactPhone ?? 'Не указан'}</dd>
                </div>
              </dl>
            </section>

            <section className="admin-drawer-section" aria-labelledby="drawer-metrics-heading">
              <h3 id="drawer-metrics-heading">Показатели площадки</h3>
              <div className="admin-drawer-metrics">
                <div className="admin-drawer-metric-box">
                  <Users size={16} strokeWidth={1.75} aria-hidden="true" />
                  <strong>{selectedOrg.membersCount}</strong>
                  <span>Сотрудники</span>
                </div>
                <div className="admin-drawer-metric-box">
                  <GraduationCap size={16} strokeWidth={1.75} aria-hidden="true" />
                  <strong>{selectedOrg.specialtiesCount}</strong>
                  <span>Специальности</span>
                </div>
                <div className="admin-drawer-metric-box">
                  <BookOpen size={16} strokeWidth={1.75} aria-hidden="true" />
                  <strong>{selectedOrg.coursesCount}</strong>
                  <span>Профпробы</span>
                </div>
              </div>
            </section>
          </div>
        )}
      </Drawer>

      <Modal
        open={Boolean(approveTarget)}
        onClose={closeApproveModal}
        title="Подтвердить верификацию организации"
      >
        {approveTarget && (
          <div className="admin-modal-form">
            <div className="admin-modal-org-summary">
              <strong>{approveTarget.shortName}</strong>
              <span>{approveTarget.fullName}</span>
              <span className="admin-mono">
                ИНН {approveTarget.inn}
                {approveTarget.ogrn ? ` · ОГРН ${approveTarget.ogrn}` : ''}
              </span>
            </div>

            <p className="admin-modal-hint">
              {approveTarget.verificationStatus === 'REJECTED'
                ? 'Предыдущая причина отклонения будет снята, а организация получит статус «Одобрена» и доступ к публикации программ на платформе.'
                : 'После подтверждения организация получит статус «Одобрена», а её представители смогут публиковать программы и работать на платформе.'}
            </p>

            <div className="admin-modal-actions">
              <Button
                variant="secondary"
                disabled={approveMutation.isPending}
                onClick={closeApproveModal}
              >
                Отмена
              </Button>
              <Button
                variant="primary"
                disabled={approveMutation.isPending}
                onClick={() => approveMutation.mutate(approveTarget)}
              >
                {approveMutation.isPending ? 'Одобрение…' : 'Одобрить организацию'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={closeRejectModal}
        title="Отклонить заявку организации"
      >
        {rejectTarget && (
          <form className="admin-modal-form" onSubmit={handleRejectSubmit} noValidate>
            <div className="admin-modal-org-summary">
              <strong>{rejectTarget.shortName}</strong>
              <span>{rejectTarget.fullName}</span>
              <span className="admin-mono">
                ИНН {rejectTarget.inn}
                {rejectTarget.ogrn ? ` · ОГРН ${rejectTarget.ogrn}` : ''}
              </span>
            </div>

            <div className="admin-modal-field">
              <div className="admin-modal-label-row">
                <label htmlFor={rejectReasonFieldId} className="admin-modal-label">
                  Причина отклонения
                </label>
                <span className="admin-modal-required-hint">Обязательно</span>
              </div>
              <textarea
                id={rejectReasonFieldId}
                className="admin-modal-textarea"
                rows={4}
                maxLength={MAX_REJECTION_REASON_LENGTH}
                required
                placeholder="Например: не приложена скан-копия лицензии или не совпадают реквизиты ИНН / ОГРН"
                value={rejectionReason}
                aria-invalid={isRejectionTooShort ? true : undefined}
                aria-describedby={rejectReasonHintId}
                disabled={rejectMutation.isPending}
                onChange={(event) => setRejectionReason(event.currentTarget.value)}
              />
              <div className="admin-modal-field-footer">
                <p
                  id={rejectReasonHintId}
                  className={
                    isRejectionTooShort ? 'admin-modal-field-error' : 'admin-modal-field-hint'
                  }
                >
                  {isRejectionTooShort
                    ? `Введите не менее ${MIN_REJECTION_REASON_LENGTH} символов без учёта пробелов (сейчас ${trimmedRejectionReason.length} из ${MIN_REJECTION_REASON_LENGTH}).`
                    : trimmedRejectionReason.length === 0
                      ? `Укажите причину отклонения (минимум ${MIN_REJECTION_REASON_LENGTH} символа) — она отобразится в карточке организации.`
                      : 'Причина будет зафиксирована в журнале и показана в реквизитах организации.'}
                </p>
                <span className="admin-modal-char-count">
                  {trimmedRejectionReason.length} / {MAX_REJECTION_REASON_LENGTH}
                </span>
              </div>
            </div>

            <div className="admin-modal-actions">
              <Button
                type="button"
                variant="secondary"
                disabled={rejectMutation.isPending}
                onClick={closeRejectModal}
              >
                Отмена
              </Button>
              <Button type="submit" variant="danger" disabled={!canSubmitRejection}>
                {rejectMutation.isPending ? 'Отклонение…' : 'Отклонить заявку'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
