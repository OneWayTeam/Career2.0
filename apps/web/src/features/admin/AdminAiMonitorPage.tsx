import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  Cpu,
  Eye,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  type AdminAiDailyRequestPoint,
  type AdminAiMonitor,
  type AdminAiProviderId,
  type AdminAiProviderItem,
  type AdminAiProviderStatus,
  type AdminAiRecentRequest,
  type AdminAiRequestStatus,
  adminDemoData,
  adminQueryKeys,
  adminRepository,
  normalizeAiProviderKey,
  redactSecretTokens,
} from '@/services/adminRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { Badge, Button, Card, Drawer, EmptyState, ErrorState, Skeleton } from '@/ui';

type ProviderFilterValue = 'ALL' | AdminAiProviderId;
type StatusFilterValue = 'ALL' | AdminAiRequestStatus;
type PeriodDaysOption = 7 | 14 | 30;

const PERIOD_OPTIONS: ReadonlyArray<{ value: PeriodDaysOption; label: string }> = [
  { value: 7, label: '7 дней' },
  { value: 14, label: '14 дней' },
  { value: 30, label: '30 дней' },
];

const PROVIDER_DISPLAY_NAMES: Record<AdminAiProviderId, string> = {
  openai: 'OpenAI',
  gemini: 'Gemini',
  gigachat: 'GigaChat',
  mock: 'Local/Mock',
};

const PROVIDER_ORDER: readonly AdminAiProviderId[] = ['openai', 'gemini', 'gigachat', 'mock'];

const SCENARIO_LABELS: Record<string, string> = {
  NAVI_CHAT: 'Чат с ИИ-навигатором «Нави»',
  ASSIGNMENT_GRADING: 'Проверка практических заданий',
  MEMORY_SUMMARY: 'Сводка контекста диалога',
  DIAGNOSTIC_EXPLANATION: 'Разбор результатов диагностики',
  ROADMAP_ADVICE: 'Рекомендации по маршруту',
  CAREER_MATCH: 'Подбор направлений СПО',
};

function formatScenarioLabel(rawScenario: string): string {
  const safe = redactSecretTokens(rawScenario).trim();
  if (!safe) return 'Запрос к ИИ-навигатору';
  const upper = safe.toUpperCase().replace(/[\s-]+/g, '_');
  return SCENARIO_LABELS[upper] ?? safe;
}

function formatProviderDisplay(rawProvider: string): string {
  const key = normalizeAiProviderKey(rawProvider);
  if (key !== 'other') {
    return PROVIDER_DISPLAY_NAMES[key];
  }
  const safe = redactSecretTokens(rawProvider).trim();
  return safe || 'Не указан';
}

function formatUpdatedTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function formatShortDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (match) {
    return `${match[3]}.${match[2]}`;
  }
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
}

function formatRequestTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRequestFullTimestamp(iso: string): string {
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

function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${Number.isInteger(safe) ? safe : safe.toFixed(1)}%`;
}

function formatInteger(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return safe.toLocaleString('ru-RU');
}

function getProviderStatusBadge(status: AdminAiProviderStatus): {
  label: string;
  tone: 'success' | 'info' | 'warning' | 'neutral';
} {
  switch (status) {
    case 'ACTIVE':
      return { label: 'Активен', tone: 'success' };
    case 'FALLBACK_ONLY':
      return { label: 'Резерв', tone: 'info' };
    case 'DEGRADED':
      return { label: 'Деградация', tone: 'warning' };
    case 'NOT_CONFIGURED':
      return { label: 'Не настроен', tone: 'neutral' };
  }
}

function getRequestStatusBadge(status: AdminAiRequestStatus): {
  label: string;
  tone: 'success' | 'warning' | 'error';
} {
  switch (status) {
    case 'SUCCESS':
      return { label: 'Успешно', tone: 'success' };
    case 'FALLBACK':
      return { label: 'Fallback', tone: 'warning' };
    case 'ERROR':
      return { label: 'Ошибка', tone: 'error' };
  }
}

function getOrderedProviders(providers: readonly AdminAiProviderItem[]): AdminAiProviderItem[] {
  const byId = new Map<AdminAiProviderId, AdminAiProviderItem>();
  for (const item of providers) {
    byId.set(item.id, item);
  }
  return PROVIDER_ORDER.map(
    (id) =>
      byId.get(id) ?? {
        id,
        name: PROVIDER_DISPLAY_NAMES[id],
        status: id === 'mock' ? 'FALLBACK_ONLY' : 'NOT_CONFIGURED',
        configured: id === 'mock',
        model: '—',
        requestsCount: 0,
        avgLatencyMs: 0,
        errorRatePercent: 0,
      },
  );
}

function AiMonitorSkeleton() {
  return (
    <div aria-busy="true" className="admin-skeleton-stack">
      <div className="admin-ai-kpi-grid">
        <Card>
          <Skeleton variant="line" />
          <Skeleton variant="block" />
        </Card>
        <Card>
          <Skeleton variant="line" />
          <Skeleton variant="block" />
        </Card>
        <Card>
          <Skeleton variant="line" />
          <Skeleton variant="block" />
        </Card>
        <Card>
          <Skeleton variant="line" />
          <Skeleton variant="block" />
        </Card>
      </div>
      <div className="admin-ai-providers-grid">
        <Card>
          <Skeleton variant="line" />
          <Skeleton variant="block" />
        </Card>
        <Card>
          <Skeleton variant="line" />
          <Skeleton variant="block" />
        </Card>
        <Card>
          <Skeleton variant="line" />
          <Skeleton variant="block" />
        </Card>
        <Card>
          <Skeleton variant="line" />
          <Skeleton variant="block" />
        </Card>
      </div>
      <Card>
        <Skeleton variant="line" />
        <Skeleton variant="block" />
      </Card>
    </div>
  );
}

export function AdminAiMonitorPage() {
  const session = useAuthStore((state) => state.session);
  const isOffline = useAppStore((state) => state.isOffline);
  const isDemo = session?.source === 'mock';

  const [periodDays, setPeriodDays] = useState<PeriodDaysOption>(7);
  const [providerFilter, setProviderFilter] = useState<ProviderFilterValue>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>('ALL');
  const [activeDayDate, setActiveDayDate] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<AdminAiRecentRequest | null>(null);

  const monitorQuery = useQuery({
    queryKey: adminQueryKeys.aiMonitor(periodDays),
    queryFn: ({ signal }) =>
      isDemo
        ? Promise.resolve(adminDemoData.getAiMonitor(periodDays))
        : adminRepository.getAiMonitor(periodDays, signal),
    retry: false,
    staleTime: 30_000,
  });

  const monitor: AdminAiMonitor | null = monitorQuery.data ?? null;

  const orderedProviders = useMemo(
    () => (monitor ? getOrderedProviders(monitor.providers) : []),
    [monitor],
  );

  const weeklyRequests = useMemo<AdminAiDailyRequestPoint[]>(
    () => (monitor?.dailyRequests ?? []).slice(-7),
    [monitor],
  );

  const chartMaxTotal = useMemo(() => {
    let maxVal = 0;
    for (const point of weeklyRequests) {
      if (point.total > maxVal) maxVal = point.total;
    }
    return maxVal;
  }, [weeklyRequests]);

  const inspectedDay = useMemo<AdminAiDailyRequestPoint | null>(() => {
    if (weeklyRequests.length === 0) return null;
    if (activeDayDate) {
      const found = weeklyRequests.find((point) => point.date === activeDayDate);
      if (found) return found;
    }
    return weeklyRequests[weeklyRequests.length - 1] ?? null;
  }, [activeDayDate, weeklyRequests]);

  const recentRequests = useMemo<AdminAiRecentRequest[]>(
    () => monitor?.recentRequests ?? [],
    [monitor],
  );

  const providerCounts = useMemo(() => {
    const counts: Record<ProviderFilterValue, number> = {
      ALL: recentRequests.length,
      openai: 0,
      gemini: 0,
      gigachat: 0,
      mock: 0,
    };
    for (const req of recentRequests) {
      const key = normalizeAiProviderKey(req.provider);
      if (key !== 'other') {
        counts[key] += 1;
      }
    }
    return counts;
  }, [recentRequests]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilterValue, number> = {
      ALL: recentRequests.length,
      SUCCESS: 0,
      FALLBACK: 0,
      ERROR: 0,
    };
    for (const req of recentRequests) {
      counts[req.status] += 1;
    }
    return counts;
  }, [recentRequests]);

  const filteredRequests = useMemo(
    () =>
      recentRequests.filter((req) => {
        if (providerFilter !== 'ALL' && normalizeAiProviderKey(req.provider) !== providerFilter) {
          return false;
        }
        if (statusFilter !== 'ALL' && req.status !== statusFilter) {
          return false;
        }
        return true;
      }),
    [providerFilter, recentRequests, statusFilter],
  );

  const updatedLabel = monitor ? formatUpdatedTime(monitor.generatedAt) : '';

  const latencyTone =
    !monitor || monitor.kpi.avgLatencyMs <= 900
      ? 'success'
      : monitor.kpi.avgLatencyMs <= 1800
        ? 'warning'
        : 'danger';

  const fallbackTone =
    !monitor || monitor.kpi.fallbackRatePercent <= 5
      ? 'success'
      : monitor.kpi.fallbackRatePercent <= 15
        ? 'warning'
        : 'danger';

  const errorTone =
    !monitor || monitor.kpi.errorCount === 0
      ? 'success'
      : monitor.kpi.errorCount <= 5
        ? 'warning'
        : 'danger';

  function handleResetFilters() {
    setProviderFilter('ALL');
    setStatusFilter('ALL');
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div className="admin-page-header-copy">
          <span className="admin-masthead-kicker">
            Администрирование экосистемы · ИИ-навигатор «Нави»
          </span>
          <h1>AI Монитор</h1>
        </div>

        <div className="admin-page-header-meta">
          <div className="admin-ai-period-switch" role="group" aria-label="Период телеметрии ИИ">
            {PERIOD_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className="admin-status-filter-btn"
                aria-pressed={periodDays === option.value}
                onClick={() => setPeriodDays(option.value)}
              >
                <span>{option.label}</span>
              </button>
            ))}
          </div>
          {updatedLabel && (
            <span className="admin-updated-at">Снимок обновлён в {updatedLabel}</span>
          )}
          <Button
            variant="secondary"
            disabled={monitorQuery.isFetching}
            onClick={() => void monitorQuery.refetch()}
          >
            <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{monitorQuery.isFetching ? 'Обновление…' : 'Обновить'}</span>
          </Button>
        </div>
      </header>

      {isOffline && (
        <div className="admin-offline-banner" role="status">
          <WifiOff size={16} strokeWidth={1.65} aria-hidden="true" />
          <span>Нет подключения к сети. Показаны последние загруженные показатели ИИ-монитора</span>
        </div>
      )}

      {monitorQuery.isPending ? (
        <AiMonitorSkeleton />
      ) : monitorQuery.isError || !monitor ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить телеметрию ИИ-монитора"
            description="Проверьте подключение к серверу API и повторите попытку"
            onRetry={() => void monitorQuery.refetch()}
          />
        </Card>
      ) : (
        <>
          <section className="admin-section" aria-labelledby="admin-ai-kpi-heading">
            <div className="admin-section-head">
              <h2 id="admin-ai-kpi-heading">Сводные показатели ИИ</h2>
              <p className="admin-section-subtitle">
                Период наблюдения: {monitor.periodDays} дн. · Токены и ключи доступа скрыты на
                уровне сервера и клиента
              </p>
            </div>

            <div className="admin-ai-kpi-grid">
              <article className="admin-kpi-card" aria-label="Всего запросов">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">
                    <Activity size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Всего запросов</span>
                  </span>
                  <span className="admin-status-inline" data-tone="brand">
                    <span className="admin-status-dot" aria-hidden="true" />
                    <span>За {monitor.periodDays} дн.</span>
                  </span>
                </div>
                <div className="admin-kpi-value-row">
                  <strong className="admin-kpi-figure">
                    {formatInteger(monitor.kpi.totalRequests)}
                  </strong>
                  <span className="admin-kpi-subvalue">
                    Токенов: {formatInteger(monitor.kpi.totalTokens)}
                  </span>
                </div>
              </article>

              <article className="admin-kpi-card" aria-label="Средняя задержка (мс)">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">
                    <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Средняя задержка (мс)</span>
                  </span>
                  <span className="admin-status-inline" data-tone={latencyTone}>
                    <span className="admin-status-dot" aria-hidden="true" />
                    <span>{latencyTone === 'success' ? 'В норме' : 'Повышена'}</span>
                  </span>
                </div>
                <div className="admin-kpi-value-row">
                  <strong className="admin-kpi-figure">
                    {formatInteger(monitor.kpi.avgLatencyMs)} мс
                  </strong>
                  <span className="admin-kpi-subvalue">Ориентир до 900 мс</span>
                </div>
              </article>

              <article className="admin-kpi-card" aria-label="Доля fallback (%)">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">
                    <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Доля fallback (%)</span>
                  </span>
                  <span className="admin-status-inline" data-tone={fallbackTone}>
                    <span className="admin-status-dot" aria-hidden="true" />
                    <span>
                      {monitor.kpi.fallbackRatePercent <= 5 ? 'Стабильно' : 'Повышенный резерв'}
                    </span>
                  </span>
                </div>
                <div className="admin-kpi-value-row">
                  <strong className="admin-kpi-figure">
                    {formatPercent(monitor.kpi.fallbackRatePercent)}
                  </strong>
                  <span className="admin-kpi-subvalue">Переход на локальный контур</span>
                </div>
              </article>

              <article className="admin-kpi-card" aria-label="Ошибки за период">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">
                    <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Ошибки за период</span>
                  </span>
                  <span className="admin-status-inline" data-tone={errorTone}>
                    <span className="admin-status-dot" aria-hidden="true" />
                    <span>{monitor.kpi.errorCount === 0 ? 'Без сбоев' : 'Требуют внимания'}</span>
                  </span>
                </div>
                <div className="admin-kpi-value-row">
                  <strong className="admin-kpi-figure">
                    {formatInteger(monitor.kpi.errorCount)}
                  </strong>
                  <span className="admin-kpi-subvalue">Сбои вызовов моделей</span>
                </div>
              </article>
            </div>
          </section>

          <section className="admin-section" aria-labelledby="admin-ai-providers-heading">
            <div className="admin-section-head">
              <h2 id="admin-ai-providers-heading">Провайдеры LLM</h2>
              <p className="admin-section-subtitle">
                Статус подключения и производительность моделей без вывода ключей API
              </p>
            </div>

            <div className="admin-ai-providers-grid" aria-label="Статусы LLM-провайдеров">
              {orderedProviders.map((provider) => {
                const statusBadge = getProviderStatusBadge(provider.status);
                const safeName = redactSecretTokens(provider.name) || provider.name;
                const safeModel = redactSecretTokens(provider.model).trim() || '—';
                return (
                  <article
                    key={provider.id}
                    className="admin-ai-provider-card"
                    aria-label={`Провайдер ${safeName}`}
                  >
                    <div className="admin-ai-provider-head">
                      <div className="admin-ai-provider-title">
                        <span className="admin-ai-provider-icon" aria-hidden="true">
                          <Cpu size={16} strokeWidth={1.75} />
                        </span>
                        <h3>{safeName}</h3>
                      </div>
                      <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
                    </div>

                    <div className="admin-ai-provider-model-row">
                      <span className="admin-ai-provider-model-label">Модель</span>
                      <code className="admin-ai-model-pill admin-mono">{safeModel}</code>
                    </div>

                    <dl className="admin-kpi-meta-list">
                      <div className="admin-kpi-meta-row">
                        <dt>Конфигурация</dt>
                        <dd>{provider.configured ? 'Подключён' : 'Не настроен'}</dd>
                      </div>
                      <div className="admin-kpi-meta-row">
                        <dt>Запросов</dt>
                        <dd>{formatInteger(provider.requestsCount)}</dd>
                      </div>
                      <div className="admin-kpi-meta-row">
                        <dt>Средняя задержка</dt>
                        <dd>
                          {provider.requestsCount > 0
                            ? `${formatInteger(provider.avgLatencyMs)} мс`
                            : '—'}
                        </dd>
                      </div>
                      <div className="admin-kpi-meta-row">
                        <dt>Доля ошибок</dt>
                        <dd>{formatPercent(provider.errorRatePercent)}</dd>
                      </div>
                    </dl>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="admin-section" aria-labelledby="admin-ai-chart-heading">
            <div className="admin-section-head">
              <h2 id="admin-ai-chart-heading">Нагрузка за 7 дней</h2>
              <p className="admin-section-subtitle">
                Распределение обращений к ИИ-навигатору по дням: успешные ответы, fallback и ошибки
              </p>
            </div>

            <div className="admin-ai-chart-card">
              <div className="admin-ai-chart-topbar">
                <div className="admin-ai-chart-legend" aria-label="Легенда графика нагрузки">
                  <span className="admin-ai-legend-item">
                    <span className="admin-ai-legend-swatch" data-series="success" />
                    <span>Успешные</span>
                  </span>
                  <span className="admin-ai-legend-item">
                    <span className="admin-ai-legend-swatch" data-series="fallback" />
                    <span>Fallback</span>
                  </span>
                  <span className="admin-ai-legend-item">
                    <span className="admin-ai-legend-swatch" data-series="error" />
                    <span>Ошибки</span>
                  </span>
                </div>

                {inspectedDay && (
                  <div className="admin-ai-chart-readout" aria-live="polite">
                    <span className="admin-ai-chart-readout-day">
                      <BarChart3 size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        {inspectedDay.dayLabel} ({formatShortDate(inspectedDay.date)})
                      </span>
                    </span>
                    <span className="admin-mono">Всего: {inspectedDay.total}</span>
                    <span className="admin-mono">Fallback: {inspectedDay.fallback}</span>
                    <span className="admin-mono">Ошибки: {inspectedDay.errors}</span>
                  </div>
                )}
              </div>

              {weeklyRequests.length === 0 ? (
                <EmptyState
                  title="Нет данных графика"
                  description="Статистика обращений по дням появится после первых запросов к ИИ-навигатору."
                />
              ) : (
                <>
                  <div
                    className="admin-ai-bars-grid"
                    role="list"
                    aria-label="График запросов к ИИ за последние 7 дней"
                  >
                    {weeklyRequests.map((point) => {
                      const successCount = Math.max(0, point.total - point.fallback - point.errors);
                      const barHeightPercent =
                        chartMaxTotal > 0
                          ? Math.max(point.total > 0 ? 10 : 0, (point.total / chartMaxTotal) * 100)
                          : 0;
                      const successPct = point.total > 0 ? (successCount / point.total) * 100 : 0;
                      const fallbackPct =
                        point.total > 0 ? (point.fallback / point.total) * 100 : 0;
                      const errorsPct = point.total > 0 ? (point.errors / point.total) * 100 : 0;
                      const isSelected = inspectedDay?.date === point.date;
                      const tooltipText = `${point.dayLabel} (${formatShortDate(point.date)}): всего ${point.total}, fallback ${point.fallback}, ошибки ${point.errors}`;

                      return (
                        <div key={point.date} className="admin-ai-bar-col" role="listitem">
                          <button
                            type="button"
                            className="admin-ai-bar-trigger"
                            data-selected={isSelected ? 'true' : undefined}
                            aria-label={tooltipText}
                            title={tooltipText}
                            onMouseEnter={() => setActiveDayDate(point.date)}
                            onFocus={() => setActiveDayDate(point.date)}
                            onClick={() => setActiveDayDate(point.date)}
                          >
                            <span className="admin-ai-bar-value admin-mono">{point.total}</span>
                            <span className="admin-ai-bar-track" aria-hidden="true">
                              {point.total > 0 ? (
                                <span
                                  className="admin-ai-bar-stack"
                                  style={{ blockSize: `${barHeightPercent}%` }}
                                >
                                  {errorsPct > 0 && (
                                    <span
                                      className="admin-ai-bar-seg"
                                      data-series="error"
                                      style={{ flexGrow: errorsPct }}
                                    />
                                  )}
                                  {fallbackPct > 0 && (
                                    <span
                                      className="admin-ai-bar-seg"
                                      data-series="fallback"
                                      style={{ flexGrow: fallbackPct }}
                                    />
                                  )}
                                  {successPct > 0 && (
                                    <span
                                      className="admin-ai-bar-seg"
                                      data-series="success"
                                      style={{ flexGrow: successPct }}
                                    />
                                  )}
                                </span>
                              ) : (
                                <span className="admin-ai-bar-zero" />
                              )}
                            </span>
                            <span className="admin-ai-bar-day">{point.dayLabel}</span>
                            <span className="admin-ai-bar-date admin-mono">
                              {formatShortDate(point.date)}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {chartMaxTotal === 0 && (
                    <p className="admin-ai-chart-empty-note">
                      За последние 7 дней обращений к языковым моделям пока не зарегистрировано.
                    </p>
                  )}
                </>
              )}
            </div>
          </section>

          <section className="admin-section" aria-labelledby="admin-ai-requests-heading">
            <div className="admin-section-head">
              <h2 id="admin-ai-requests-heading">Последние запросы к ИИ</h2>
              <p className="admin-section-subtitle">
                Показано {filteredRequests.length} из {recentRequests.length} · Нажмите строку или
                «Детали» для полной телеметрии
              </p>
            </div>

            <div className="admin-content-controls">
              <div className="admin-toolbar">
                <div
                  className="admin-status-filters"
                  role="group"
                  aria-label="Фильтр запросов по провайдеру"
                >
                  {(
                    [
                      { value: 'ALL', label: 'Все провайдеры' },
                      { value: 'openai', label: 'OpenAI' },
                      { value: 'gemini', label: 'Gemini' },
                      { value: 'gigachat', label: 'GigaChat' },
                      { value: 'mock', label: 'Local/Mock' },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.value}
                      type="button"
                      className="admin-status-filter-btn"
                      aria-pressed={providerFilter === chip.value}
                      onClick={() => setProviderFilter(chip.value)}
                    >
                      <span>{chip.label}</span>
                      <span className="admin-status-filter-count">
                        {providerCounts[chip.value]}
                      </span>
                    </button>
                  ))}
                </div>

                <div
                  className="admin-status-filters"
                  role="group"
                  aria-label="Фильтр запросов по статусу"
                >
                  {(
                    [
                      { value: 'ALL', label: 'Все статусы' },
                      { value: 'SUCCESS', label: 'Успешно' },
                      { value: 'FALLBACK', label: 'Fallback' },
                      { value: 'ERROR', label: 'Ошибка' },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.value}
                      type="button"
                      className="admin-status-filter-btn"
                      aria-pressed={statusFilter === chip.value}
                      onClick={() => setStatusFilter(chip.value)}
                    >
                      <span>{chip.label}</span>
                      <span className="admin-status-filter-count">{statusCounts[chip.value]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {recentRequests.length === 0 ? (
              <Card>
                <EmptyState
                  title="Запросов за период пока нет"
                  description="Журнал вызовов ИИ-навигатора «Нави» заполняется автоматически при обращении школьников и проверке заданий."
                />
              </Card>
            ) : filteredRequests.length === 0 ? (
              <Card>
                <EmptyState
                  title="Нет запросов по выбранным фильтрам"
                  description="Измените фильтр провайдера или статуса, чтобы увидеть остальные записи телеметрии."
                  action={
                    <Button variant="secondary" onClick={handleResetFilters}>
                      Сбросить фильтры
                    </Button>
                  }
                />
              </Card>
            ) : (
              <div className="admin-orgs-table-surface">
                <table
                  className="admin-orgs-table admin-ai-requests-table"
                  aria-label="Последние запросы к ИИ"
                >
                  <thead>
                    <tr>
                      <th scope="col">Сценарий</th>
                      <th scope="col">Провайдер и модель</th>
                      <th scope="col">Статус</th>
                      <th scope="col">Токены</th>
                      <th scope="col">Задержка</th>
                      <th scope="col">Время</th>
                      <th scope="col" className="admin-col-actions">
                        Действия
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRequests.map((req) => {
                      const statusBadge = getRequestStatusBadge(req.status);
                      const scenarioLabel = formatScenarioLabel(req.scenario);
                      const providerLabel = formatProviderDisplay(req.provider);
                      const safeModel = redactSecretTokens(req.model).trim() || '—';
                      const safeActor = req.actorLabel
                        ? redactSecretTokens(req.actorLabel).trim()
                        : null;

                      return (
                        <tr
                          key={req.id}
                          className="admin-orgs-row"
                          onClick={(event) => {
                            const target = event.target as HTMLElement | null;
                            if (target?.closest('button, a')) return;
                            setSelectedRequest(req);
                          }}
                        >
                          <td className="admin-org-cell-primary">
                            <div className="admin-question-identity">
                              <span className="admin-doc-title">{scenarioLabel}</span>
                              {safeActor && (
                                <span className="admin-question-context">{safeActor}</span>
                              )}
                            </div>
                          </td>
                          <td data-label="Провайдер и модель">
                            <div className="admin-org-codes">
                              <strong>{providerLabel}</strong>
                              <span className="admin-muted admin-mono">{safeModel}</span>
                            </div>
                          </td>
                          <td data-label="Статус">
                            <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
                          </td>
                          <td data-label="Токены">
                            <div className="admin-org-codes admin-mono">
                              <span>
                                {formatInteger(req.promptTokens)} +{' '}
                                {formatInteger(req.completionTokens)}
                              </span>
                              <span className="admin-muted">
                                Всего: {formatInteger(req.totalTokens)}
                              </span>
                            </div>
                          </td>
                          <td data-label="Задержка">
                            <span className="admin-doc-signatures admin-mono">
                              {formatInteger(req.latencyMs)} мс
                            </span>
                          </td>
                          <td data-label="Время">
                            <span className="admin-doc-date admin-mono">
                              {formatRequestTimestamp(req.createdAt)}
                            </span>
                          </td>
                          <td className="admin-org-cell-actions">
                            <div className="admin-org-actions">
                              <Button
                                variant="secondary"
                                className="admin-org-action-btn admin-org-details-btn"
                                aria-label={`Детали запроса ${scenarioLabel} (${providerLabel})`}
                                onClick={() => setSelectedRequest(req)}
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
            )}
          </section>
        </>
      )}

      <Drawer
        open={selectedRequest !== null}
        onClose={() => setSelectedRequest(null)}
        title="Детали AI-запроса"
        side="end"
        footer={
          <div className="admin-drawer-footer-actions">
            <Button variant="secondary" onClick={() => setSelectedRequest(null)}>
              Закрыть
            </Button>
          </div>
        }
      >
        {selectedRequest && (
          <div className="admin-drawer-content">
            <div className="admin-drawer-status-bar">
              <div className="admin-drawer-badges">
                <Badge tone={getRequestStatusBadge(selectedRequest.status).tone}>
                  {getRequestStatusBadge(selectedRequest.status).label}
                </Badge>
                {selectedRequest.fallbackUsed && <Badge tone="info">Fallback активирован</Badge>}
              </div>
              <span className="admin-drawer-meta-date admin-mono">
                {formatRequestFullTimestamp(selectedRequest.createdAt)}
              </span>
            </div>

            <div className="admin-drawer-metrics" aria-label="Токены и задержка запроса">
              <div className="admin-drawer-metric-box">
                <strong>{formatInteger(selectedRequest.promptTokens)}</strong>
                <span>Prompt токены</span>
              </div>
              <div className="admin-drawer-metric-box">
                <strong>{formatInteger(selectedRequest.completionTokens)}</strong>
                <span>Completion токены</span>
              </div>
              <div className="admin-drawer-metric-box">
                <strong>{formatInteger(selectedRequest.latencyMs)} мс</strong>
                <span>Задержка</span>
              </div>
            </div>

            <section className="admin-drawer-section" aria-label="Параметры вызова модели">
              <h3>Телеметрия вызова</h3>
              <dl className="admin-drawer-dl">
                <div className="admin-drawer-dl-row">
                  <dt>Идентификатор</dt>
                  <dd className="admin-mono">{selectedRequest.id}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Сценарий</dt>
                  <dd>{formatScenarioLabel(selectedRequest.scenario)}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Провайдер</dt>
                  <dd>{formatProviderDisplay(selectedRequest.provider)}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Модель</dt>
                  <dd className="admin-mono">
                    {redactSecretTokens(selectedRequest.model).trim() || '—'}
                  </dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Всего токенов</dt>
                  <dd className="admin-mono">
                    {formatInteger(selectedRequest.totalTokens)} (
                    {formatInteger(selectedRequest.promptTokens)} +{' '}
                    {formatInteger(selectedRequest.completionTokens)})
                  </dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Резервный маршрут (Fallback)</dt>
                  <dd>{selectedRequest.fallbackUsed ? 'Да' : 'Нет'}</dd>
                </div>
                <div className="admin-drawer-dl-row">
                  <dt>Инициатор</dt>
                  <dd>
                    {selectedRequest.actorLabel
                      ? redactSecretTokens(selectedRequest.actorLabel).trim() || 'Системный вызов'
                      : 'Системный вызов'}
                  </dd>
                </div>
              </dl>
            </section>

            {selectedRequest.errorSummary && (
              <div className="admin-drawer-alert" role="note">
                <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <strong>Сводка сбоя (секреты скрыты)</strong>
                  <p>{redactSecretTokens(selectedRequest.errorSummary)}</p>
                </div>
              </div>
            )}

            <div className="admin-drawer-self-note">
              <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
              <div>
                <strong>Защита учётных данных</strong>
                <p>
                  Ключи API, заголовки авторизации и служебные токены не передаются в клиент и
                  автоматически маскируются в журнале.
                </p>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
