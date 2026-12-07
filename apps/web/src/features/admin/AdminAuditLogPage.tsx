import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileJson,
  RefreshCw,
  Search,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import {
  ADMIN_AUDIT_CATEGORY_LABELS,
  ADMIN_AUDIT_PERIOD_LABELS,
  ADMIN_AUDIT_SEVERITY_LABELS,
  type AdminAuditCategory,
  type AdminAuditCategoryFilter,
  type AdminAuditCountsByCategory,
  type AdminAuditLogItem,
  type AdminAuditLogsListParams,
  type AdminAuditPeriod,
  type AdminAuditSeverity,
  adminDemoData,
  adminQueryKeys,
  adminRepository,
  sanitizeAuditDetails,
  sanitizeAuditText,
} from '@/services/adminRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { Badge, Button, Card, Drawer, EmptyState, ErrorState, Skeleton, useToast } from '@/ui';

const AUDIT_PAGE_SIZE = 25;

const CATEGORY_OPTIONS: ReadonlyArray<{ value: AdminAuditCategoryFilter; label: string }> = [
  { value: 'ALL', label: 'Все' },
  { value: 'AUTH', label: ADMIN_AUDIT_CATEGORY_LABELS.AUTH },
  { value: 'ORGANIZATIONS', label: ADMIN_AUDIT_CATEGORY_LABELS.ORGANIZATIONS },
  { value: 'CONTENT', label: ADMIN_AUDIT_CATEGORY_LABELS.CONTENT },
  { value: 'DOCUMENTS', label: ADMIN_AUDIT_CATEGORY_LABELS.DOCUMENTS },
  { value: 'ADMIN', label: ADMIN_AUDIT_CATEGORY_LABELS.ADMIN },
];

const PERIOD_OPTIONS: ReadonlyArray<{ value: AdminAuditPeriod; label: string }> = [
  { value: 'ALL', label: ADMIN_AUDIT_PERIOD_LABELS.ALL },
  { value: '24H', label: ADMIN_AUDIT_PERIOD_LABELS['24H'] },
  { value: '7D', label: ADMIN_AUDIT_PERIOD_LABELS['7D'] },
  { value: '30D', label: ADMIN_AUDIT_PERIOD_LABELS['30D'] },
];

const ACTOR_ROLE_LABELS: Record<string, string> = {
  PLATFORM_ADMIN: 'Администратор',
  ORG_MEMBER: 'Представитель ОО',
  PARENT: 'Родитель',
  STUDENT: 'Школьник',
  SYSTEM: 'Система',
};

const EMPTY_CATEGORY_COUNTS: AdminAuditCountsByCategory = {
  ALL: 0,
  AUTH: 0,
  ORGANIZATIONS: 0,
  CONTENT: 0,
  DOCUMENTS: 0,
  ADMIN: 0,
};

function formatAuditTimestampShort(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatAuditTimestampFull(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatActorRole(rawRole: string | null): string | null {
  if (!rawRole) return null;
  const cleaned = sanitizeAuditText(rawRole).trim();
  if (!cleaned) return null;
  return ACTOR_ROLE_LABELS[cleaned.toUpperCase()] ?? cleaned;
}

function getSeverityBadge(severity: AdminAuditSeverity): {
  label: string;
  tone: 'info' | 'warning' | 'error';
} {
  switch (severity) {
    case 'INFO':
      return { label: ADMIN_AUDIT_SEVERITY_LABELS.INFO, tone: 'info' };
    case 'WARNING':
      return { label: ADMIN_AUDIT_SEVERITY_LABELS.WARNING, tone: 'warning' };
    case 'CRITICAL':
      return { label: ADMIN_AUDIT_SEVERITY_LABELS.CRITICAL, tone: 'error' };
  }
}

function getCategoryPillTone(
  category: AdminAuditCategory,
): 'brand' | 'success' | 'warning' | 'neutral' {
  switch (category) {
    case 'AUTH':
      return 'brand';
    case 'ORGANIZATIONS':
      return 'success';
    case 'CONTENT':
      return 'neutral';
    case 'DOCUMENTS':
      return 'brand';
    case 'ADMIN':
      return 'warning';
  }
}

function sanitizeEventForView(item: AdminAuditLogItem): AdminAuditLogItem {
  const safeAction = sanitizeAuditText(item.action) || item.action;
  return {
    ...item,
    action: safeAction,
    actionLabel: sanitizeAuditText(item.actionLabel) || safeAction,
    categoryLabel:
      sanitizeAuditText(item.categoryLabel) || ADMIN_AUDIT_CATEGORY_LABELS[item.category],
    actorName: sanitizeAuditText(item.actorName) || 'Система',
    actorEmail: item.actorEmail ? sanitizeAuditText(item.actorEmail) || null : null,
    actorRole: item.actorRole ? sanitizeAuditText(item.actorRole) || null : null,
    ipAddress: item.ipAddress ? sanitizeAuditText(item.ipAddress) || null : null,
    targetType: item.targetType ? sanitizeAuditText(item.targetType) || null : null,
    targetId: item.targetId ? sanitizeAuditText(item.targetId) || null : null,
    details: sanitizeAuditDetails(item.details),
  };
}

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (/[",\n;]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

function buildAuditCsv(items: readonly AdminAuditLogItem[]): string {
  const headers = [
    'ID',
    'Время (ISO)',
    'Событие',
    'Код действия',
    'Категория',
    'Уровень',
    'Актор',
    'Email актора',
    'Роль актора',
    'IP-адрес',
    'Тип объекта',
    'ID объекта',
    'Детали (JSON)',
  ];
  const rows = items.map((item) => [
    item.id,
    item.createdAt,
    item.actionLabel,
    item.action,
    item.categoryLabel,
    ADMIN_AUDIT_SEVERITY_LABELS[item.severity],
    item.actorName,
    item.actorEmail ?? '',
    formatActorRole(item.actorRole) ?? '',
    item.ipAddress ?? '',
    item.targetType ?? '',
    item.targetId ?? '',
    JSON.stringify(item.details),
  ]);
  const lines = [headers, ...rows].map((cols) => cols.map(escapeCsvCell).join(','));
  return `\uFEFF${lines.join('\n')}`;
}

function triggerBlobDownload(content: string, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
}

function AuditLogSkeleton() {
  return (
    <div aria-busy="true" className="admin-skeleton-stack">
      <Card>
        <Skeleton variant="line" />
        <Skeleton variant="block" />
      </Card>
      <Card>
        <Skeleton variant="line" />
        <Skeleton variant="block" />
      </Card>
    </div>
  );
}

export function AdminAuditLogPage() {
  const session = useAuthStore((state) => state.session);
  const isOffline = useAppStore((state) => state.isOffline);
  const { showToast } = useToast();
  const isDemo = session?.source === 'mock';

  const periodSelectId = useId();
  const searchInputId = useId();

  const [categoryFilter, setCategoryFilter] = useState<AdminAuditCategoryFilter>('ALL');
  const [periodFilter, setPeriodFilter] = useState<AdminAuditPeriod>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedEvent, setSelectedEvent] = useState<AdminAuditLogItem | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'csv' | 'json' | null>(null);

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
    }, 150);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const queryParams = useMemo<AdminAuditLogsListParams>(
    () => ({
      category: categoryFilter,
      period: periodFilter,
      search: debouncedSearch || undefined,
      page,
      pageSize: AUDIT_PAGE_SIZE,
    }),
    [categoryFilter, debouncedSearch, page, periodFilter],
  );

  const auditQuery = useQuery({
    queryKey: adminQueryKeys.auditLogsList(queryParams),
    queryFn: ({ signal }) =>
      isDemo
        ? Promise.resolve(adminDemoData.listAuditLogs(queryParams))
        : adminRepository.listAuditLogs(queryParams, signal),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 20_000,
  });

  const data = auditQuery.data;
  const safeItems = useMemo<AdminAuditLogItem[]>(
    () => (data?.items ?? []).map(sanitizeEventForView),
    [data?.items],
  );
  const countsByCategory = data?.countsByCategory ?? EMPTY_CATEGORY_COUNTS;
  const total = data?.total ?? 0;
  const currentPage = data?.page ?? page;
  const pageSize = data?.pageSize ?? AUDIT_PAGE_SIZE;
  const totalPages = Math.max(1, data?.totalPages ?? 1);

  const safeSelectedEvent = useMemo(
    () => (selectedEvent ? sanitizeEventForView(selectedEvent) : null),
    [selectedEvent],
  );

  const selectedDetailsJson = useMemo(() => {
    if (!safeSelectedEvent) return '{}';
    return JSON.stringify(safeSelectedEvent.details, null, 2);
  }, [safeSelectedEvent]);

  const hasActiveFilters =
    categoryFilter !== 'ALL' || periodFilter !== 'ALL' || Boolean(searchInput.trim());

  const rangeStart = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = total === 0 ? 0 : Math.min(total, rangeStart + safeItems.length - 1);

  function handleCategorySelect(nextCategory: AdminAuditCategoryFilter) {
    setCategoryFilter(nextCategory);
    setPage(1);
  }

  function handlePeriodChange(nextPeriod: AdminAuditPeriod) {
    setPeriodFilter(nextPeriod);
    setPage(1);
  }

  function handleResetFilters() {
    setCategoryFilter('ALL');
    setPeriodFilter('ALL');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  }

  async function handleExportCsv() {
    if (total === 0 || exportingFormat !== null) {
      if (total === 0) {
        showToast({ tone: 'info', message: 'Нет событий для экспорта в CSV' });
      }
      return;
    }
    setExportingFormat('csv');
    try {
      const exportResult = await adminRepository.exportAllAuditLogs(
        {
          category: categoryFilter,
          period: periodFilter,
          search: debouncedSearch || undefined,
        },
        isDemo,
      );
      const allFiltered = exportResult.items.map(sanitizeEventForView);
      if (allFiltered.length === 0) {
        showToast({ tone: 'info', message: 'Нет событий для экспорта в CSV' });
        return;
      }
      const csvContent = buildAuditCsv(allFiltered);
      const dateStamp = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(csvContent, 'text/csv;charset=utf-8', `audit-log-${dateStamp}.csv`);
      if (exportResult.truncated) {
        showToast({
          tone: 'warning',
          message: `Выгружено ${allFiltered.length} из ${exportResult.total} событий в CSV (экспорт ограничен — уточните фильтры)`,
        });
      } else {
        showToast({
          tone: 'success',
          message: `Экспортировано событий в CSV: ${allFiltered.length}`,
        });
      }
    } catch {
      showToast({ tone: 'error', message: 'Не удалось выгрузить журнал аудита в CSV' });
    } finally {
      setExportingFormat(null);
    }
  }

  async function handleExportJson() {
    if (total === 0 || exportingFormat !== null) {
      if (total === 0) {
        showToast({ tone: 'info', message: 'Нет событий для экспорта в JSON' });
      }
      return;
    }
    setExportingFormat('json');
    try {
      const exportResult = await adminRepository.exportAllAuditLogs(
        {
          category: categoryFilter,
          period: periodFilter,
          search: debouncedSearch || undefined,
        },
        isDemo,
      );
      const allFiltered = exportResult.items.map(sanitizeEventForView);
      if (allFiltered.length === 0) {
        showToast({ tone: 'info', message: 'Нет событий для экспорта в JSON' });
        return;
      }
      const payload = {
        exportedAt: new Date().toISOString(),
        filters: {
          category: categoryFilter,
          period: periodFilter,
          search: debouncedSearch || null,
        },
        total: exportResult.total,
        exportedCount: allFiltered.length,
        truncated: exportResult.truncated,
        items: allFiltered,
      };
      const jsonContent = JSON.stringify(payload, null, 2);
      const dateStamp = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(
        jsonContent,
        'application/json;charset=utf-8',
        `audit-log-${dateStamp}.json`,
      );
      if (exportResult.truncated) {
        showToast({
          tone: 'warning',
          message: `Выгружено ${allFiltered.length} из ${exportResult.total} событий в JSON (экспорт ограничен — уточните фильтры)`,
        });
      } else {
        showToast({
          tone: 'success',
          message: `Экспортировано событий в JSON: ${allFiltered.length}`,
        });
      }
    } catch {
      showToast({ tone: 'error', message: 'Не удалось выгрузить журнал аудита в JSON' });
    } finally {
      setExportingFormat(null);
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div className="admin-page-header-copy">
          <span className="admin-masthead-kicker">
            Администрирование экосистемы · Безопасность и контроль
          </span>
          <h1>Журнал аудита</h1>
        </div>

        <div className="admin-page-header-meta admin-content-actions">
          <Button
            variant="secondary"
            disabled={total === 0 || exportingFormat !== null}
            onClick={() => void handleExportCsv()}
          >
            <Download size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{exportingFormat === 'csv' ? 'Экспорт…' : 'Экспорт CSV'}</span>
          </Button>
          <Button
            variant="secondary"
            disabled={total === 0 || exportingFormat !== null}
            onClick={() => void handleExportJson()}
          >
            <FileJson size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{exportingFormat === 'json' ? 'Экспорт…' : 'Экспорт JSON'}</span>
          </Button>
          <Button
            variant="secondary"
            disabled={auditQuery.isFetching}
            onClick={() => void auditQuery.refetch()}
          >
            <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{auditQuery.isFetching ? 'Обновление…' : 'Обновить'}</span>
          </Button>
        </div>
      </header>

      {isOffline && (
        <div className="admin-offline-banner" role="status">
          <WifiOff size={16} strokeWidth={1.65} aria-hidden="true" />
          <span>Нет подключения к сети. Показаны последние загруженные записи журнала аудита</span>
        </div>
      )}

      <section className="admin-section" aria-labelledby="admin-audit-registry-heading">
        <div className="admin-section-head">
          <h2 id="admin-audit-registry-heading">Хронология событий безопасности</h2>
          <p className="admin-section-subtitle">
            {total > 0
              ? `Найдено событий: ${total} · Нажмите строку или «Детали» для просмотра метаданных`
              : 'Фильтрация по категориям, периоду и инициатору · Секреты и токены скрыты'}
          </p>
        </div>

        <div className="admin-content-controls">
          <div
            className="admin-status-filters"
            role="group"
            aria-label="Фильтр событий по категории"
          >
            {CATEGORY_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className="admin-status-filter-btn"
                aria-pressed={categoryFilter === option.value}
                onClick={() => handleCategorySelect(option.value)}
              >
                <span>{option.label}</span>
                <span className="admin-status-filter-count">{countsByCategory[option.value]}</span>
              </button>
            ))}
          </div>

          <div className="admin-toolbar">
            <div className="admin-search-box">
              <Search
                size={16}
                strokeWidth={1.75}
                className="admin-search-icon"
                aria-hidden="true"
              />
              <input
                id={searchInputId}
                type="search"
                className="admin-search-input"
                value={searchInput}
                aria-label="Поиск по актору, IP или действию"
                placeholder="Поиск по актору, IP или действию…"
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
                  <X size={15} strokeWidth={1.85} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="admin-select-group">
              <label htmlFor={periodSelectId} className="admin-select-label">
                <CalendarClock size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Период</span>
              </label>
              <select
                id={periodSelectId}
                className="admin-select"
                aria-label="Период событий аудита"
                value={periodFilter}
                onChange={(event) =>
                  handlePeriodChange(event.currentTarget.value as AdminAuditPeriod)
                }
              >
                {PERIOD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {auditQuery.isPending && !data ? (
          <AuditLogSkeleton />
        ) : auditQuery.isError && !data ? (
          <Card>
            <ErrorState
              title="Не удалось загрузить журнал аудита"
              description="Проверьте подключение к серверу API и повторите попытку"
              onRetry={() => void auditQuery.refetch()}
            />
          </Card>
        ) : safeItems.length === 0 ? (
          <Card>
            <EmptyState
              title={hasActiveFilters ? 'События по фильтрам не найдены' : 'Журнал аудита пуст'}
              description={
                hasActiveFilters
                  ? 'Измените категорию, период или поисковый запрос, чтобы увидеть остальные записи.'
                  : 'События безопасности и действия операторов появятся здесь автоматически.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" onClick={handleResetFilters}>
                    Сбросить фильтры
                  </Button>
                ) : undefined
              }
            />
          </Card>
        ) : (
          <>
            <div className="admin-orgs-table-surface">
              <table
                className="admin-orgs-table admin-audit-table"
                aria-label="Журнал событий безопасности"
              >
                <thead>
                  <tr>
                    <th scope="col">Время</th>
                    <th scope="col">Событие</th>
                    <th scope="col">Категория</th>
                    <th scope="col">Уровень</th>
                    <th scope="col">Актор</th>
                    <th scope="col">IP-адрес</th>
                    <th scope="col" className="admin-col-actions">
                      Действия
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {safeItems.map((item) => {
                    const severityBadge = getSeverityBadge(item.severity);
                    const roleLabel = formatActorRole(item.actorRole);
                    const categoryTone = getCategoryPillTone(item.category);

                    return (
                      <tr
                        key={item.id}
                        className="admin-orgs-row admin-audit-row"
                        onClick={(event) => {
                          const target = event.target as HTMLElement | null;
                          if (target?.closest('button, a')) return;
                          setSelectedEvent(item);
                        }}
                      >
                        <td data-label="Время" className="admin-audit-time-cell">
                          <span className="admin-doc-date admin-mono">
                            {formatAuditTimestampShort(item.createdAt)}
                          </span>
                        </td>
                        <td className="admin-org-cell-primary admin-audit-action-cell">
                          <div className="admin-question-identity">
                            <span className="admin-doc-title">{item.actionLabel}</span>
                            <span className="admin-audit-action-code admin-mono">
                              {item.action}
                            </span>
                          </div>
                        </td>
                        <td data-label="Категория">
                          <span className="admin-role-pill" data-tone={categoryTone}>
                            {item.categoryLabel}
                          </span>
                        </td>
                        <td data-label="Уровень">
                          <Badge tone={severityBadge.tone}>{severityBadge.label}</Badge>
                        </td>
                        <td data-label="Актор" className="admin-audit-actor-cell">
                          <div className="admin-org-codes">
                            <strong>{item.actorName}</strong>
                            {(item.actorEmail || roleLabel) && (
                              <span className="admin-muted">
                                {[item.actorEmail, roleLabel].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td data-label="IP-адрес" className="admin-audit-ip-cell">
                          <span className="admin-doc-date admin-mono">{item.ipAddress ?? '—'}</span>
                        </td>
                        <td className="admin-org-cell-actions">
                          <div className="admin-org-actions">
                            <Button
                              variant="secondary"
                              className="admin-org-action-btn admin-org-details-btn"
                              aria-label={`Детали события ${item.actionLabel}`}
                              onClick={() => setSelectedEvent(item)}
                            >
                              <Eye size={14} strokeWidth={1.75} aria-hidden="true" />
                              <span>Детали</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <nav className="admin-pagination-bar" aria-label="Пагинация журнала аудита">
              <span className="admin-pagination-summary">
                Показано {rangeStart}–{rangeEnd} из {total} событий
              </span>
              <div className="admin-pagination-controls">
                <Button
                  variant="secondary"
                  className="admin-pagination-btn"
                  disabled={currentPage <= 1 || auditQuery.isFetching}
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
                  disabled={currentPage >= totalPages || auditQuery.isFetching}
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                >
                  <span>Вперёд</span>
                  <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            </nav>
          </>
        )}
      </section>

      <Drawer
        open={safeSelectedEvent !== null}
        onClose={() => setSelectedEvent(null)}
        title="Детали события аудита"
        side="end"
        footer={
          <div className="admin-drawer-footer-actions">
            <Button variant="secondary" onClick={() => setSelectedEvent(null)}>
              Закрыть
            </Button>
          </div>
        }
      >
        {safeSelectedEvent && (
          <div className="admin-drawer-content">
            <div className="admin-drawer-status-bar">
              <div className="admin-drawer-badges">
                <Badge tone={getSeverityBadge(safeSelectedEvent.severity).tone}>
                  {getSeverityBadge(safeSelectedEvent.severity).label}
                </Badge>
                <span
                  className="admin-role-pill"
                  data-tone={getCategoryPillTone(safeSelectedEvent.category)}
                >
                  {safeSelectedEvent.categoryLabel}
                </span>
              </div>
              <span className="admin-drawer-meta-date admin-mono">
                {formatAuditTimestampFull(safeSelectedEvent.createdAt)}
              </span>
            </div>

            <div className="admin-modal-org-summary">
              <strong>{safeSelectedEvent.actionLabel}</strong>
              <span className="admin-mono">{safeSelectedEvent.action}</span>
            </div>

            <section className="admin-drawer-section" aria-label="Сводка события аудита">
              <h3>Основные сведения</h3>
              <dl className="admin-drawer-dl">
                <div className="admin-drawer-dl-row">
                  <dt>Идентификатор записи</dt>
                  <dd className="admin-mono">{safeSelectedEvent.id}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Инициатор (актор)</dt>
                  <dd>{safeSelectedEvent.actorName}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Электронная почта</dt>
                  <dd>{safeSelectedEvent.actorEmail ?? '—'}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Роль</dt>
                  <dd>{formatActorRole(safeSelectedEvent.actorRole) ?? '—'}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>IP-адрес</dt>
                  <dd className="admin-mono">{safeSelectedEvent.ipAddress ?? '—'}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Объект воздействия</dt>
                  <dd className="admin-mono">
                    {safeSelectedEvent.targetType || safeSelectedEvent.targetId
                      ? [safeSelectedEvent.targetType, safeSelectedEvent.targetId]
                          .filter(Boolean)
                          .join(' · ')
                      : '—'}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="admin-drawer-section" aria-label="Метаданные события">
              <h3>Метаданные события (JSON)</h3>
              <pre className="admin-audit-json-pre admin-mono" aria-label="JSON-метаданные события">
                <code>{selectedDetailsJson}</code>
              </pre>
            </section>

            <div className="admin-drawer-self-note">
              <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
              <div>
                <strong>Защита конфиденциальных данных</strong>
                <p>
                  Пароли, ключи доступа и служебные токены автоматически скрываются на уровне
                  сервера и клиента перед отображением и экспортом.
                </p>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
