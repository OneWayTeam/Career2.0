import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BookOpen,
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
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  type AdminOrganizationItem,
  type AdminOrganizationsCounts,
  type AdminOrgVerificationStatus,
  adminDemoData,
  adminQueryKeys,
  adminRepository,
} from '@/services/adminRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { Button, Card, Drawer, EmptyState, ErrorState, SegmentedTabs, Skeleton } from '@/ui';

type AdminOrgsTab = 'organizations' | 'users';
type OrgStatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

const SECTION_TABS = [
  { value: 'organizations', label: 'Организации' },
  { value: 'users', label: 'Пользователи' },
] as const;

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

  const isDemo = session?.source === 'mock';
  const tabParam = searchParams.get('tab');
  const activeTab: AdminOrgsTab = tabParam === 'users' ? 'users' : 'organizations';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrgStatusFilter>('ALL');
  const [selectedOrg, setSelectedOrg] = useState<AdminOrganizationItem | null>(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setDebouncedSearch('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const queryParams = {
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    search: debouncedSearch || undefined,
    page: 1,
    pageSize: 50,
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

  const data = orgsQuery.data;
  const items = data?.items ?? [];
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
                Показано {items.length} из {data.total}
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
        <Card>
          <EmptyState
            title="Реестр пользователей"
            description="Поиск пользователей, фильтрация по ролям, смена ролей и управление статусами учётных записей подключаются на следующем этапе подгруппы 3.3."
            action={
              <Button variant="secondary" onClick={() => handleTabChange('organizations')}>
                Перейти к организациям
              </Button>
            }
          />
        </Card>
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
                  onClick={() => setStatusFilter(option.value)}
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
                          <Button
                            variant="secondary"
                            className="admin-org-details-btn"
                            aria-label={`Реквизиты организации ${org.shortName}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedOrg(org);
                            }}
                          >
                            <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
                            <span>Реквизиты</span>
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <Drawer
        open={Boolean(selectedOrg)}
        onClose={() => setSelectedOrg(null)}
        title={selectedOrg?.shortName ?? 'Реквизиты организации'}
        side="end"
        footer={
          <Button variant="secondary" onClick={() => setSelectedOrg(null)}>
            Закрыть
          </Button>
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
    </div>
  );
}
