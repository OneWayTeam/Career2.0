import { ApiError } from '@career-nav/api-contracts';
import { ChevronRight, LogOut, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { subRoleNames } from '@/router/roles';
import {
  notificationsRepository,
  type WebNotificationPreferences,
} from '@/services/notificationsRepository';
import { roleNames, useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar, Button, ErrorState, Modal, SegmentedTabs, Skeleton, Switch, useToast } from '@/ui';
import './settings.css';

const THEME_TABS = [
  { value: 'system', label: 'Системная' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
] as const;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeToMotion(notify: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {};
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

function getReducedMotion() {
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export function SettingsPage() {
  const { mode, resolvedMode, setMode } = useTheme();
  const { user, logout, isBusy } = useAuthStore();
  const { showToast } = useToast();
  const reduceMotion = useSyncExternalStore(subscribeToMotion, getReducedMotion);

  const [prefs, setPrefs] = useState<WebNotificationPreferences | null>(null);
  const [prefsStatus, setPrefsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [prefsError, setPrefsError] = useState('');
  const [logoutOpen, setLogoutOpen] = useState(false);
  const committedPrefsRef = useRef<WebNotificationPreferences | null>(null);
  const fieldSeqRef = useRef<Partial<Record<keyof WebNotificationPreferences, number>>>({});

  const loadPreferences = useCallback(async () => {
    setPrefsStatus('loading');
    setPrefsError('');
    try {
      const data = await notificationsRepository.getPreferences();
      committedPrefsRef.current = data;
      fieldSeqRef.current = {};
      setPrefs(data);
      setPrefsStatus('ready');
    } catch (error) {
      setPrefsError(
        error instanceof ApiError
          ? error.message
          : 'Не удалось загрузить настройки каналов уведомлений',
      );
      setPrefsStatus('error');
    }
  }, []);

  useEffect(() => {
    void loadPreferences();
  }, [loadPreferences]);

  async function handleToggleChannel(key: keyof WebNotificationPreferences, value: boolean) {
    if (!prefs) return;
    const nextSeq = (fieldSeqRef.current[key] ?? 0) + 1;
    fieldSeqRef.current[key] = nextSeq;
    setPrefs((current) => (current ? { ...current, [key]: value } : current));
    try {
      const saved = await notificationsRepository.updatePreferences({ [key]: value });
      if (fieldSeqRef.current[key] !== nextSeq) return;
      const confirmedValue = saved[key];
      committedPrefsRef.current = committedPrefsRef.current
        ? { ...committedPrefsRef.current, [key]: confirmedValue }
        : { ...saved };
      setPrefs((current) => (current ? { ...current, [key]: confirmedValue } : current));
    } catch {
      if (fieldSeqRef.current[key] !== nextSeq) return;
      const fallbackValue = committedPrefsRef.current?.[key] ?? !value;
      setPrefs((current) => (current ? { ...current, [key]: fallbackValue } : current));
      showToast({ tone: 'error', message: 'Не удалось сохранить настройки уведомлений' });
    }
  }

  async function handleConfirmLogout() {
    try {
      await logout();
      setLogoutOpen(false);
      showToast({ tone: 'info', message: 'Вы вышли из аккаунта' });
    } catch {
      showToast({ tone: 'error', message: 'Не удалось завершить сессию' });
    }
  }

  const displayName = user?.fullName ?? 'Пользователь ГУАП';
  const displayEmail = user?.email ?? 'account@guap.ru';

  return (
    <div className="settings-shell">
      <header className="settings-header">
        <h1>Настройки аккаунта</h1>
        <p>Управление профилем, темой оформления и каналами оповещений</p>
      </header>

      <div className="settings-layout">
        <aside className="settings-profile-col" aria-labelledby="settings-account-heading">
          <div className="settings-panel">
            <h2 id="settings-account-heading" className="settings-panel-eyebrow">
              Аккаунт
            </h2>

            <div className="settings-account-row">
              <Avatar name={displayName} src={user?.avatarUrl} size="md" />
              <div className="settings-account-info">
                <strong>{displayName}</strong>
                <span>{displayEmail}</span>
              </div>
            </div>

            {user && user.role !== 'GUEST' && (
              <div className="settings-role-tags">
                <span className="settings-role-tag">{roleNames[user.role]}</span>
                {user.orgSubRoles.map((subRole) => (
                  <span key={subRole} className="settings-role-tag settings-role-tag-muted">
                    {subRoleNames[subRole]}
                  </span>
                ))}
              </div>
            )}

            {user?.role === 'STUDENT' && (
              <Link to="/student/profile-setup" className="settings-shortcut-link">
                <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Анкета и направления обучения</span>
                <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            )}

            <div className="settings-account-footer">
              <Button
                variant="danger"
                className="settings-logout-btn"
                onClick={() => setLogoutOpen(true)}
              >
                <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Выйти из аккаунта</span>
              </Button>
            </div>
          </div>
        </aside>

        <div className="settings-main-col">
          <section className="settings-panel" aria-labelledby="settings-theme-heading">
            <div className="settings-panel-block">
              <div className="settings-row-split">
                <div>
                  <h2 id="settings-theme-heading" className="settings-block-title">
                    Тема оформления
                  </h2>
                  <p className="settings-block-hint">
                    {resolvedMode === 'dark'
                      ? 'Сейчас активна тёмная тема'
                      : 'Сейчас активна светлая тема'}
                  </p>
                </div>

                <SegmentedTabs
                  label="Выбор темы оформления"
                  tabs={THEME_TABS}
                  value={mode}
                  onChange={(next) => {
                    if (next === 'system' || next === 'light' || next === 'dark') setMode(next);
                  }}
                />
              </div>
            </div>

            <div className="settings-panel-block settings-panel-divider">
              <div className="settings-row-split">
                <div>
                  <strong className="settings-block-title">Уменьшение анимаций</strong>
                  <p className="settings-block-hint">
                    Автоматически следует системной настройке уменьшения движения
                  </p>
                </div>
                <span
                  className="settings-status-tag"
                  data-active={reduceMotion ? 'true' : undefined}
                >
                  {reduceMotion ? 'Включено' : 'Стандартно'}
                </span>
              </div>
            </div>
          </section>

          <section
            className="settings-panel settings-panel-flush"
            aria-labelledby="settings-notif-heading"
          >
            <div className="settings-flush-head">
              <h2 id="settings-notif-heading" className="settings-block-title">
                Уведомления
              </h2>
              <p className="settings-block-hint">Изменения сохраняются автоматически</p>
            </div>

            {prefsStatus === 'loading' && (
              <div className="settings-flush-pad">
                <Skeleton />
                <Skeleton />
                <Skeleton />
              </div>
            )}

            {prefsStatus === 'error' && (
              <div className="settings-flush-pad">
                <ErrorState
                  title="Не удалось загрузить каналы уведомлений"
                  description={prefsError}
                  onRetry={() => void loadPreferences()}
                />
              </div>
            )}

            {prefsStatus === 'ready' && prefs && (
              <div className="settings-prefs-groups">
                <div className="settings-pref-group-label">Каналы доставки</div>
                <div className="settings-pref-row">
                  <Switch
                    label="Push-уведомления"
                    description="Оперативные оповещения в браузере"
                    checked={prefs.pushEnabled}
                    onChange={(next) => void handleToggleChannel('pushEnabled', next)}
                  />
                </div>
                <div className="settings-pref-row">
                  <Switch
                    label="Письма на электронную почту"
                    description="Сводки прогресса и сертификаты профпроб"
                    checked={prefs.emailEnabled}
                    onChange={(next) => void handleToggleChannel('emailEnabled', next)}
                  />
                </div>

                <div className="settings-pref-group-label">События платформы</div>
                <div className="settings-pref-row">
                  <Switch
                    label="Профпробы и проверка заданий"
                    description="Ответы преподавателей ГУАП и новые уроки"
                    checked={prefs.learning}
                    onChange={(next) => void handleToggleChannel('learning', next)}
                  />
                </div>
                <div className="settings-pref-row">
                  <Switch
                    label="Приёмная кампания ГУАП"
                    description="Сроки подачи документов и обновление проходных баллов"
                    checked={prefs.admission}
                    onChange={(next) => void handleToggleChannel('admission', next)}
                  />
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <Modal
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title="Выйти из аккаунта"
        footer={
          <>
            <Button variant="secondary" disabled={isBusy} onClick={() => setLogoutOpen(false)}>
              Отмена
            </Button>
            <Button variant="danger" disabled={isBusy} onClick={() => void handleConfirmLogout()}>
              Выйти
            </Button>
          </>
        }
      >
        <p>Сессия на этом устройстве будет завершена. Вы сможете снова войти в любой момент.</p>
      </Modal>
    </div>
  );
}
