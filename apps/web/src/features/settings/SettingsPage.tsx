import { ApiError } from '@career-nav/api-contracts';
import type { ThemeMode } from '@career-nav/design-tokens';
import { Eye, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { subRoleNames } from '@/router/roles';
import {
  notificationsRepository,
  type WebNotificationPreferences,
} from '@/services/notificationsRepository';
import { roleNames, useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme/ThemeProvider';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorState,
  Modal,
  SegmentedTabs,
  Skeleton,
  Switch,
  useToast,
} from '@/ui';
import './settings.css';

const THEME_TABS = [
  { value: 'system', label: 'Системная' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
] as const;

const PREVIEW_OPTIONS: ReadonlyArray<{
  mode: ThemeMode;
  shortLabel: string;
}> = [
  { mode: 'system', shortLabel: 'Авто' },
  { mode: 'light', shortLabel: 'Дневная' },
  { mode: 'dark', shortLabel: 'Ночная' },
];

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
  const { user, activeOrgSubRole, logout, isBusy } = useAuthStore();
  const { showToast } = useToast();
  const reduceMotion = useSyncExternalStore(subscribeToMotion, getReducedMotion);

  const [prefs, setPrefs] = useState<WebNotificationPreferences | null>(null);
  const [prefsStatus, setPrefsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [prefsError, setPrefsError] = useState('');
  const [logoutOpen, setLogoutOpen] = useState(false);

  const loadPreferences = useCallback(async () => {
    setPrefsStatus('loading');
    setPrefsError('');
    try {
      const data = await notificationsRepository.getPreferences();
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
    const previous = prefs;
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try {
      const saved = await notificationsRepository.updatePreferences({ [key]: value });
      setPrefs(saved);
    } catch {
      setPrefs(previous);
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
      <div className="settings-header">
        <h1>Настройки аккаунта</h1>
      </div>

      <section className="settings-section" aria-labelledby="settings-account-heading">
        <h2 id="settings-account-heading" className="settings-section-title">
          Аккаунт
        </h2>
        <Card variant="goal">
          <div className="settings-account-row">
            <Avatar name={displayName} src={user?.avatarUrl} size="md" />
            <div className="settings-account-info">
              <strong>{displayName}</strong>
              <span>{displayEmail}</span>
              {user && user.role !== 'GUEST' && (
                <div className="settings-badges">
                  <Badge tone="brand">{roleNames[user.role]}</Badge>
                  {activeOrgSubRole && (
                    <Badge tone="info">{subRoleNames[activeOrgSubRole]}</Badge>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="settings-account-actions">
            <Button variant="danger" onClick={() => setLogoutOpen(true)}>
              <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
              Выйти из аккаунта
            </Button>
          </div>
        </Card>
      </section>

      <section className="settings-section" aria-labelledby="settings-theme-heading">
        <h2 id="settings-theme-heading" className="settings-section-title">
          Тема оформления
        </h2>
        <p className="settings-section-hint">
          Выбор сохраняется в браузере и применяется сразу
        </p>

        <SegmentedTabs
          label="Выбор темы оформления"
          tabs={THEME_TABS}
          value={mode}
          onChange={(next) => {
            if (next === 'system' || next === 'light' || next === 'dark') setMode(next);
          }}
        />

        <Card>
          <div className="settings-preview-header">
            <strong>Предпросмотр палитры</strong>
            <Badge tone="brand">
              {resolvedMode === 'dark' ? 'Активна тёмная' : 'Активна светлая'}
            </Badge>
          </div>
          <div className="settings-preview-grid" role="radiogroup" aria-label="Быстрый режим темы">
            {PREVIEW_OPTIONS.map((item) => {
              const selected = mode === item.mode;
              return (
                <button
                  key={item.mode}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`Режим: ${item.shortLabel}`}
                  className="settings-preview-chip"
                  onClick={() => setMode(item.mode)}
                >
                  {item.mode === 'system' ? (
                    <Monitor size={16} strokeWidth={1.75} aria-hidden="true" />
                  ) : item.mode === 'light' ? (
                    <Sun size={16} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Moon size={16} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </Card>
      </section>

      <section className="settings-section" aria-labelledby="settings-notif-heading">
        <h2 id="settings-notif-heading" className="settings-section-title">
          Уведомления
        </h2>

        {prefsStatus === 'loading' && (
          <Card>
            <div className="settings-section">
              <Skeleton />
              <Skeleton />
              <Skeleton />
            </div>
          </Card>
        )}

        {prefsStatus === 'error' && (
          <Card>
            <ErrorState
              title="Не удалось загрузить каналы уведомлений"
              description={prefsError}
              onRetry={() => void loadPreferences()}
            />
          </Card>
        )}

        {prefsStatus === 'ready' && prefs && (
          <Card className="settings-prefs-card">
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
          </Card>
        )}
      </section>

      <section className="settings-section" aria-labelledby="settings-comfort-heading">
        <h2 id="settings-comfort-heading" className="settings-section-title">
          Анимации и комфорт
        </h2>
        <Card>
          <div className="settings-motion-row">
            <span className="settings-motion-icon" aria-hidden="true">
              <Eye size={18} strokeWidth={1.75} />
            </span>
            <div className="settings-motion-copy">
              <strong>Уменьшение анимаций</strong>
              <p>
                Если в настройках системы включён режим уменьшения движения, интерфейс автоматически
                отключает плавные переходы и эффекты
              </p>
            </div>
            <Badge tone={reduceMotion ? 'info' : 'neutral'}>
              {reduceMotion ? 'Включено' : 'Стандартно'}
            </Badge>
          </div>
        </Card>
      </section>

      <div>
        <Button variant="danger" onClick={() => setLogoutOpen(true)}>
          <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
          Выйти из аккаунта
        </Button>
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
        <p>
          Сессия на этом устройстве будет завершена. Вы сможете снова войти в любой момент.
        </p>
      </Modal>
    </div>
  );
}
