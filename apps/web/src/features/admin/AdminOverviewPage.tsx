import { ApiError } from '@career-nav/api-contracts';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  Building2,
  ClipboardList,
  Clock,
  FileText,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  type AdminDashboard,
  adminDemoData,
  adminQueryKeys,
  adminRepository,
} from '@/services/adminRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { Button, Card, ErrorState, Modal, Skeleton, useToast } from '@/ui';
import collegeHero from '../../../../mobile/assets/images/hero-college.jpg';
import { useAdminShell } from './AdminLayout';
import {
  DEFAULT_OPERATOR_SESSION_MINUTES,
  useOperatorSessionCountdown,
} from './operatorSessionTimer';

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function formatUpdatedTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function formatPercent(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" className="admin-skeleton-stack">
      <div className="admin-showcase">
        <div className="admin-showcase-session">
          <Skeleton variant="line" />
          <Skeleton variant="block" />
        </div>
        <div className="admin-showcase-session">
          <Skeleton variant="line" />
          <Skeleton variant="block" />
        </div>
      </div>
      <div className="admin-kpi-grid">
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
    </div>
  );
}

export function AdminOverviewPage() {
  const { user, session, sessionExpiresAt, logout, isBusy } = useAuthStore();
  const isOffline = useAppStore((state) => state.isOffline);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const adminShell = useAdminShell();

  const isDemo = session?.source === 'mock';

  const dashboardQuery = useQuery({
    queryKey: adminQueryKeys.dashboard,
    queryFn: ({ signal }) =>
      isDemo ? Promise.resolve(adminDemoData.getDashboard()) : adminRepository.getDashboard(signal),
    retry: false,
    staleTime: 30_000,
  });

  const dashboard: AdminDashboard | null = dashboardQuery.data ?? null;
  const standaloneCountdown = useOperatorSessionCountdown({
    userId: user?.id,
    ttlMinutes: dashboard?.sessionTtlMinutes,
    sessionExpiresAt: sessionExpiresAt ?? session?.expiresAt ?? null,
    enabled: !adminShell,
  });

  const sessionTtlMinutes =
    adminShell?.sessionTtlMinutes ??
    dashboard?.sessionTtlMinutes ??
    DEFAULT_OPERATOR_SESSION_MINUTES;
  const remainingSeconds = adminShell
    ? adminShell.sessionRemainingSeconds
    : standaloneCountdown.remainingSeconds;
  const [extendingSession, setExtendingSession] = useState(false);
  const [localLogoutOpen, setLocalLogoutOpen] = useState(false);

  async function handleExtendSession() {
    if (extendingSession) return;
    setExtendingSession(true);
    try {
      const result = await adminRepository.extendOperatorSession();
      if (adminShell) {
        adminShell.resetSessionCountdown(result.sessionTtlMinutes, result.expiresAt);
      } else {
        standaloneCountdown.resetCountdown(result.sessionTtlMinutes, result.expiresAt);
      }
      showToast({ tone: 'success', message: 'Сессия продлена на 30 минут' });
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Не удалось продлить сессию. Попробуйте ещё раз';
      showToast({ tone: 'error', message });
    } finally {
      setExtendingSession(false);
    }
  }

  function handleRequestLogout() {
    if (adminShell) {
      adminShell.openLogoutModal();
      return;
    }
    setLocalLogoutOpen(true);
  }

  async function handleConfirmLocalLogout() {
    try {
      await logout();
      setLocalLogoutOpen(false);
      showToast({ tone: 'info', message: 'Вы вышли из аккаунта' });
      navigate('/login', { replace: true });
    } catch {
      showToast({ tone: 'error', message: 'Не удалось завершить сессию. Попробуйте ещё раз' });
    }
  }

  const totalSessionSeconds = sessionTtlMinutes * 60;
  const sessionRatio =
    totalSessionSeconds > 0
      ? Math.min(100, Math.max(0, Math.round((remainingSeconds / totalSessionSeconds) * 100)))
      : 0;
  const sessionTone =
    remainingSeconds === 0 ? 'danger' : remainingSeconds <= 5 * 60 ? 'warning' : 'success';
  const sessionStatusLabel =
    remainingSeconds === 0
      ? 'Сессия истекла'
      : remainingSeconds <= 5 * 60
        ? 'Скоро завершится'
        : 'Сессия активна';

  const updatedLabel = dashboard ? formatUpdatedTime(dashboard.generatedAt) : '';

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div className="admin-page-header-copy">
          <span className="admin-masthead-kicker">
            Администрирование экосистемы · Карьерный навигатор ГУАП
          </span>
          <h1>Пульт оператора</h1>
        </div>

        <div className="admin-page-header-meta">
          {updatedLabel && (
            <span className="admin-updated-at">Снимок обновлён в {updatedLabel}</span>
          )}
          <Button
            variant="secondary"
            disabled={dashboardQuery.isFetching}
            onClick={() => void dashboardQuery.refetch()}
          >
            <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{dashboardQuery.isFetching ? 'Обновление…' : 'Обновить'}</span>
          </Button>
        </div>
      </header>

      {isOffline && (
        <div className="admin-offline-banner" role="status">
          <WifiOff size={16} strokeWidth={1.65} aria-hidden="true" />
          <span>Нет подключения к сети. Показаны последние загруженные метрики платформы</span>
        </div>
      )}

      {dashboardQuery.isPending ? (
        <DashboardSkeleton />
      ) : dashboardQuery.isError || !dashboard ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить сводку платформы"
            description="Проверьте подключение к серверу API и повторите попытку"
            onRetry={() => void dashboardQuery.refetch()}
          />
        </Card>
      ) : (
        <>
          <section className="admin-showcase" aria-label="Сводка и сессия оператора">
            <div className="admin-showcase-visual">
              <img
                className="admin-showcase-photo"
                src={collegeHero}
                alt=""
                width={1372}
                height={764}
                decoding="async"
              />
              <div className="admin-showcase-visual-inner">
                <div className="admin-showcase-top">
                  <span className="admin-showcase-eyebrow">
                    {user?.fullName
                      ? `${user.fullName} · Контур администрирования ГУАП`
                      : 'Контур администрирования ГУАП'}
                  </span>
                  <span className="admin-twofa-pill">
                    <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
                    <span>2FA подтверждена</span>
                  </span>
                </div>

                <div className="admin-showcase-heading">
                  <h2>Контур управления платформой</h2>
                  <p>
                    Единый контроль пользователей, верификации образовательных организаций,
                    показателей ИИ-навигатора «Нави» и системного аудита.
                  </p>
                </div>

                <div className="admin-showcase-summary">
                  <div className="admin-showcase-summary-item">
                    <span>Всего пользователей</span>
                    <strong>{dashboard.users.total}</strong>
                  </div>
                  <div className="admin-showcase-summary-item">
                    <span>Одобрено организаций</span>
                    <strong>{dashboard.organizations.approved}</strong>
                  </div>
                  <div className="admin-showcase-summary-item">
                    <span>Критично за 24 ч</span>
                    <strong>{dashboard.audit.criticalLast24h}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="admin-showcase-session" aria-label="Таймер операторской сессии">
              <div className="admin-session-head">
                <span className="admin-session-label">
                  <Clock size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Операторская сессия</span>
                </span>
                <span className="admin-status-inline" data-tone={sessionTone}>
                  <span className="admin-status-dot" aria-hidden="true" />
                  <span>{sessionStatusLabel}</span>
                </span>
              </div>

              <div className="admin-session-readout">
                <output
                  className="admin-session-countdown"
                  aria-label="Оставшееся время сессии"
                  data-testid="admin-session-countdown"
                >
                  {formatCountdown(remainingSeconds)}
                </output>
                <span className="admin-session-ttl">Лимит: {sessionTtlMinutes} мин</span>
              </div>

              <div
                className="admin-session-track"
                role="progressbar"
                aria-label="Запас времени операторской сессии"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={sessionRatio}
              >
                <div
                  className="admin-session-fill"
                  data-tone={sessionTone === 'success' ? undefined : sessionTone}
                  style={{ inlineSize: `${sessionRatio}%` }}
                />
              </div>

              <p className="admin-session-hint">
                Продление обновляет токен доступа и сбрасывает таймер неактивности до{' '}
                {sessionTtlMinutes}:00.
              </p>

              <Button
                className="admin-session-extend-btn"
                disabled={extendingSession}
                onClick={() => void handleExtendSession()}
              >
                <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{extendingSession ? 'Продление…' : 'Продлить на 30 минут'}</span>
              </Button>
            </div>
          </section>

          <section className="admin-section" aria-labelledby="admin-kpi-heading">
            <div className="admin-section-head">
              <h2 id="admin-kpi-heading">Ключевые метрики платформы</h2>
              <p className="admin-section-subtitle">
                Актуальный срез пользователей, верификации, ИИ-навигатора и журнала аудита
              </p>
            </div>

            <div className="admin-kpi-grid">
              <article className="admin-kpi-card admin-kpi-card-wide" aria-label="Пользователи">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">
                    <Users size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Пользователи по ролям</span>
                  </span>
                  <span className="admin-status-inline" data-tone="brand">
                    <span className="admin-status-dot" aria-hidden="true" />
                    <span>
                      Активных: {dashboard.users.active} · Заблокировано: {dashboard.users.blocked}
                    </span>
                  </span>
                </div>

                <div className="admin-kpi-value-row">
                  <strong className="admin-kpi-figure">{dashboard.users.total}</strong>
                  <span className="admin-kpi-subvalue">
                    Активные школьники: {dashboard.users.activeStudents}
                  </span>
                </div>

                <div className="admin-role-grid">
                  <div className="admin-role-cell">
                    <span className="admin-role-cell-label">Школьники</span>
                    <strong className="admin-role-cell-value">
                      {dashboard.users.byRole.STUDENT}
                    </strong>
                    <span className="admin-role-cell-note">Всего профилей</span>
                  </div>
                  <div className="admin-role-cell">
                    <span className="admin-role-cell-label">Активные школьники</span>
                    <strong className="admin-role-cell-value">
                      {dashboard.users.activeStudents}
                    </strong>
                    <span className="admin-role-cell-note">В работе на платформе</span>
                  </div>
                  <div className="admin-role-cell">
                    <span className="admin-role-cell-label">Родители</span>
                    <strong className="admin-role-cell-value">
                      {dashboard.users.byRole.PARENT}
                    </strong>
                    <span className="admin-role-cell-note">Сопровождение СПО</span>
                  </div>
                  <div className="admin-role-cell">
                    <span className="admin-role-cell-label">Организации</span>
                    <strong className="admin-role-cell-value">
                      {dashboard.users.byRole.ORG_MEMBER}
                    </strong>
                    <span className="admin-role-cell-note">Сотрудники площадок</span>
                  </div>
                  <div className="admin-role-cell">
                    <span className="admin-role-cell-label">Администраторы</span>
                    <strong className="admin-role-cell-value">
                      {dashboard.users.byRole.PLATFORM_ADMIN}
                    </strong>
                    <span className="admin-role-cell-note">Операторы платформы</span>
                  </div>
                </div>
              </article>

              <article className="admin-kpi-card" aria-label="Организации на верификации">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">
                    <Building2 size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Организации на верификации</span>
                  </span>
                  <span
                    className="admin-status-inline"
                    data-tone={dashboard.organizations.pending > 0 ? 'warning' : 'success'}
                  >
                    <span className="admin-status-dot" aria-hidden="true" />
                    <span>
                      {dashboard.organizations.pending > 0 ? 'Требуют проверки' : 'Очередь пуста'}
                    </span>
                  </span>
                </div>

                <div className="admin-kpi-value-row">
                  <strong className="admin-kpi-figure">{dashboard.organizations.pending}</strong>
                  <span className="admin-kpi-subvalue">
                    Всего в реестре: {dashboard.organizations.total}
                  </span>
                </div>

                <dl className="admin-kpi-meta-list">
                  <div className="admin-kpi-meta-row">
                    <dt>Одобрено</dt>
                    <dd>{dashboard.organizations.approved}</dd>
                  </div>
                  <div className="admin-kpi-meta-row">
                    <dt>Отклонено</dt>
                    <dd>{dashboard.organizations.rejected}</dd>
                  </div>
                </dl>
              </article>

              <article className="admin-kpi-card" aria-label="AI-запросы">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">
                    <Activity size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>AI-запросы</span>
                  </span>
                  <span
                    className="admin-status-inline"
                    data-tone={dashboard.ai.avgLatencyMs <= 900 ? 'success' : 'warning'}
                  >
                    <span className="admin-status-dot" aria-hidden="true" />
                    <span>{dashboard.ai.avgLatencyMs} мс</span>
                  </span>
                </div>

                <div className="admin-kpi-value-row">
                  <strong className="admin-kpi-figure">{dashboard.ai.totalRequests}</strong>
                  <span className="admin-kpi-subvalue">
                    За 7 дней: {dashboard.ai.requestsLast7Days}
                  </span>
                </div>

                <dl className="admin-kpi-meta-list">
                  <div className="admin-kpi-meta-row">
                    <dt>Доля fallback</dt>
                    <dd>{formatPercent(dashboard.ai.fallbackRatePercent)}</dd>
                  </div>
                  <div className="admin-kpi-meta-row">
                    <dt>Средняя задержка</dt>
                    <dd>{dashboard.ai.avgLatencyMs} мс</dd>
                  </div>
                  <div className="admin-kpi-meta-row">
                    <dt>Ошибки модели</dt>
                    <dd>{dashboard.ai.errorCount}</dd>
                  </div>
                </dl>
              </article>

              <article className="admin-kpi-card" aria-label="События аудита (24 ч)">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">
                    <ClipboardList size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>События аудита (24 ч)</span>
                  </span>
                  <span
                    className="admin-status-inline"
                    data-tone={dashboard.audit.criticalLast24h > 0 ? 'warning' : 'success'}
                  >
                    <span className="admin-status-dot" aria-hidden="true" />
                    <span>Критических: {dashboard.audit.criticalLast24h}</span>
                  </span>
                </div>

                <div className="admin-kpi-value-row">
                  <strong className="admin-kpi-figure">{dashboard.audit.totalLast24h}</strong>
                  <span className="admin-kpi-subvalue">За последние 24 часа</span>
                </div>

                <dl className="admin-kpi-meta-list">
                  <div className="admin-kpi-meta-row">
                    <dt>Вопросы диагностики</dt>
                    <dd>{dashboard.content.diagnosticQuestionsCount}</dd>
                  </div>
                  <div className="admin-kpi-meta-row">
                    <dt>Активные документы</dt>
                    <dd>{dashboard.content.activeLegalDocumentsCount}</dd>
                  </div>
                </dl>
              </article>
            </div>
          </section>

          <section className="admin-section" aria-labelledby="admin-quick-nav-heading">
            <div className="admin-section-head">
              <h2 id="admin-quick-nav-heading">Оперативные разделы</h2>
              <p className="admin-section-subtitle">
                Быстрый переход к ключевым инструментам администрирования
              </p>
            </div>

            <nav aria-label="Быстрые разделы оператора" className="admin-command-matrix">
              <Link to="/admin/organizations" className="admin-command-cell">
                <div className="admin-command-top">
                  <span className="admin-command-meta">
                    <Building2 size={17} strokeWidth={1.65} aria-hidden="true" />
                    <span className="admin-command-index">01</span>
                  </span>
                  {dashboard.organizations.pending > 0 ? (
                    <span className="admin-command-badge" data-tone="warning">
                      На проверке: {dashboard.organizations.pending}
                    </span>
                  ) : (
                    <ArrowUpRight
                      className="admin-command-arrow"
                      size={16}
                      strokeWidth={1.65}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <strong>Организации</strong>
                <p>Верификация колледжей, партнёрских площадок ГУАП и реестр пользователей</p>
              </Link>

              <Link to="/admin/content" className="admin-command-cell">
                <div className="admin-command-top">
                  <span className="admin-command-meta">
                    <FileText size={17} strokeWidth={1.65} aria-hidden="true" />
                    <span className="admin-command-index">02</span>
                  </span>
                  <span className="admin-command-badge">
                    {dashboard.content.diagnosticQuestionsCount} вопр.
                  </span>
                </div>
                <strong>Контент</strong>
                <p>Управление банком вопросов диагностики и публикация версий документов</p>
              </Link>

              <Link to="/admin/ai" className="admin-command-cell">
                <div className="admin-command-top">
                  <span className="admin-command-meta">
                    <Activity size={17} strokeWidth={1.65} aria-hidden="true" />
                    <span className="admin-command-index">03</span>
                  </span>
                  <span className="admin-command-badge">{dashboard.ai.avgLatencyMs} мс</span>
                </div>
                <strong>AI Монитор</strong>
                <p>Контроль задержки ИИ-навигатора «Нави», доли fallback-ответов и квот</p>
              </Link>

              <Link to="/admin/audit" className="admin-command-cell">
                <div className="admin-command-top">
                  <span className="admin-command-meta">
                    <ClipboardList size={17} strokeWidth={1.65} aria-hidden="true" />
                    <span className="admin-command-index">04</span>
                  </span>
                  <span className="admin-command-badge">{dashboard.audit.totalLast24h} / 24 ч</span>
                </div>
                <strong>Аудит</strong>
                <p>Хронология критических действий операторов и изменений прав доступа</p>
              </Link>
            </nav>
          </section>

          <section className="admin-account-card" aria-labelledby="admin-account-heading">
            <div className="admin-account-copy">
              <span className="admin-account-icon" aria-hidden="true">
                <Settings size={19} strokeWidth={1.75} />
              </span>
              <div className="admin-account-text">
                <h2 id="admin-account-heading">Настройки аккаунта и выход</h2>
                <p>
                  Управление профилем оператора, переключение темы оформления, каналы уведомлений и
                  безопасное завершение текущей сессии.
                </p>
              </div>
            </div>

            <div className="admin-account-actions">
              <Link to="/admin/settings" className="admin-account-settings-btn">
                <Settings size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Настройки аккаунта</span>
              </Link>
              <Button variant="danger" disabled={isBusy} onClick={handleRequestLogout}>
                <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Выйти из аккаунта</span>
              </Button>
            </div>
          </section>
        </>
      )}

      {!adminShell && (
        <Modal
          open={localLogoutOpen}
          onClose={() => {
            if (!isBusy) setLocalLogoutOpen(false);
          }}
          title="Выход из пульта оператора"
        >
          <div className="admin-modal-form">
            <p className="admin-modal-hint">
              Текущая операторская сессия будет завершена. Для повторного входа потребуется
              подтвердить доступ оператора.
            </p>
            <div className="admin-modal-actions">
              <Button
                variant="secondary"
                disabled={isBusy}
                onClick={() => setLocalLogoutOpen(false)}
              >
                Отмена
              </Button>
              <Button
                variant="danger"
                disabled={isBusy}
                onClick={() => void handleConfirmLocalLogout()}
              >
                {isBusy ? 'Выход…' : 'Выйти из аккаунта'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
