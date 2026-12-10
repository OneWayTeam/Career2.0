import type { ThemeMode } from '@career-nav/design-tokens';
import { skipToken, useQuery } from '@tanstack/react-query';
import {
  Bell,
  BookOpen,
  ChevronDown,
  Compass,
  GraduationCap,
  House,
  LayoutGrid,
  LogOut,
  type LucideIcon,
  Menu,
  Monitor,
  Moon,
  Settings,
  Sun,
  UserCircle,
  WifiOff,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { env } from '@/config/env';
import { type StudentProfileFull, studentQueryKeys } from '@/services/studentRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar, BrandLogo, Button, Drawer, Modal, useToast } from '@/ui';
import { StudentCommandSearch } from './StudentCommandSearch';
import './student.css';
import './student-shell.css';

const LEARNING_PATHS = [
  '/student/learning',
  '/student/trials',
  '/student/diagnostics',
  '/student/skills',
  '/student/roadmap',
] as const;

const ADMISSION_PATHS = [
  '/student/admission',
  '/student/specialties',
  '/student/calculator',
  '/student/matching',
  '/student/admission-analytics',
] as const;

const SERVICES_PATHS = [
  '/student/more',
  '/student/profile',
  '/student/achievements',
  '/student/notifications',
  '/student/settings',
] as const;

const THEME_OPTIONS: ReadonlyArray<{ value: ThemeMode; label: string; Icon: LucideIcon }> = [
  { value: 'light', label: 'Светлая', Icon: Sun },
  { value: 'system', label: 'Системная', Icon: Monitor },
  { value: 'dark', label: 'Тёмная', Icon: Moon },
];

interface StudentNavEntry {
  href: string;
  label: string;
  Icon: LucideIcon;
  badge?: number;
  current?: 'page';
}

function matchesAnyPrefix(path: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

function formatCompactName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? 'Школьник';
  const firstName = parts[0] ?? 'Школьник';
  const lastInitial = parts[1]?.[0];
  return lastInitial ? `${firstName} ${lastInitial}.` : firstName;
}

function extractCachedCaption(cached: unknown): string | null {
  if (cached && typeof cached === 'object' && 'profile' in cached) {
    const profile = (cached as Partial<StudentProfileFull>).profile;
    if (profile && typeof profile.gradeOrCourse === 'string' && profile.gradeOrCourse.trim()) {
      return profile.gradeOrCourse.trim();
    }
  }
  return null;
}

function ThemeSegmentedControl({
  mode,
  onSelect,
}: {
  mode: ThemeMode;
  onSelect: (next: ThemeMode) => void;
}) {
  return (
    <div className="sd-theme-row">
      <span className="sd-theme-label">Тема</span>
      <div className="sd-theme-segmented" role="group" aria-label="Тема оформления">
        {THEME_OPTIONS.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            className="sd-theme-option"
            aria-label={label}
            title={label}
            aria-pressed={mode === value}
            onClick={() => onSelect(value)}
          >
            <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function StudentLayout({ children }: { children: ReactNode }) {
  const { user, logout, isBusy } = useAuthStore();
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const isOffline = useAppStore((state) => state.isOffline);
  const { mode, setMode } = useTheme();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Read-only subscriptions to cached student queries (never trigger extra network requests).
  const cachedProfileQuery = useQuery<unknown>({
    queryKey: studentQueryKeys.profile,
    queryFn: skipToken,
  });
  const cachedDashboardQuery = useQuery<unknown>({
    queryKey: studentQueryKeys.dashboard,
    queryFn: skipToken,
  });

  const normalizedPath = pathname.replace(/\/$/, '') || '/';
  const displayName = user?.fullName ?? 'Школьник';
  const compactName = formatCompactName(displayName);
  const displayCaption =
    extractCachedCaption(cachedProfileQuery.data) ??
    extractCachedCaption(cachedDashboardQuery.data);
  const displayEmail = user?.email ?? '';

  useEffect(() => {
    setMenuOpen(false);
    setDrawerOpen(false);
    setSearchOpen(false);
  }, [normalizedPath]);

  useEffect(() => {
    if (!drawerOpen || typeof window.matchMedia !== 'function') return;
    const desktop = window.matchMedia('(min-width: 56rem)');
    const handleChange = () => {
      if (desktop.matches) setDrawerOpen(false);
    };
    desktop.addEventListener('change', handleChange);
    return () => desktop.removeEventListener('change', handleChange);
  }, [drawerOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const navItems: readonly StudentNavEntry[] = [
    {
      href: '/student',
      label: 'Главная',
      Icon: House,
      current: normalizedPath === '/student' ? 'page' : undefined,
    },
    {
      href: '/student/learning',
      label: 'Обучение',
      Icon: BookOpen,
      current: matchesAnyPrefix(normalizedPath, LEARNING_PATHS) ? 'page' : undefined,
    },
    {
      href: '/student/admission',
      label: 'Поступление',
      Icon: GraduationCap,
      current: matchesAnyPrefix(normalizedPath, ADMISSION_PATHS) ? 'page' : undefined,
    },
    {
      href: '/student/navi',
      label: 'Нави',
      Icon: Compass,
      current:
        normalizedPath === '/student/navi' || normalizedPath.startsWith('/student/navi/')
          ? 'page'
          : undefined,
    },
    {
      href: '/student/more',
      label: 'Сервисы',
      Icon: LayoutGrid,
      badge: unread > 0 ? unread : undefined,
      current: matchesAnyPrefix(normalizedPath, SERVICES_PATHS) ? 'page' : undefined,
    },
  ];

  async function handleConfirmLogout() {
    try {
      await logout();
      setLogoutOpen(false);
      showToast({ tone: 'info', message: 'Вы вышли из аккаунта' });
      navigate('/login', { replace: true });
    } catch {
      showToast({ tone: 'error', message: 'Не удалось выйти. Попробуйте ещё раз' });
    }
  }

  return (
    <div className="student-shell">
      <a className="ui-skip-link" href="#main-content">
        К содержанию
      </a>

      <header className="sd-header" data-search-open={searchOpen ? 'true' : undefined}>
        <div className="sd-header-inner">
          <div className="sd-header-start">
            <button
              type="button"
              className="sd-icon-btn sd-menu-btn"
              aria-label="Открыть меню"
              aria-haspopup="dialog"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>

            <Link to="/" className="sd-brand" aria-label={env.appName}>
              <BrandLogo size={36} alt="" />
              <span className="sd-brand-wordmark" aria-hidden="true">
                <span>КАРЬЕРНЫЙ</span>
                <span>НАВИГАТОР ГУАП</span>
              </span>
            </Link>
          </div>

          <nav aria-label="Основная навигация" className="sd-nav">
            {navItems.map(({ href, label, badge, current }) => (
              <Link key={href} to={href} className="sd-nav-link" aria-current={current}>
                <span>{label}</span>
                {badge !== undefined && (
                  <>
                    {' '}
                    <span className="sd-nav-count">{badge}</span>
                  </>
                )}
              </Link>
            ))}
          </nav>

          <div className="sd-actions">
            <StudentCommandSearch
              open={searchOpen}
              onOpenChange={setSearchOpen}
              onBeforeOpen={() => setMenuOpen(false)}
            />

            <Link
              to="/student/notifications"
              className="sd-icon-btn"
              aria-label={unread > 0 ? `Центр уведомлений (${unread})` : 'Центр уведомлений'}
            >
              <Bell size={16} strokeWidth={1.75} aria-hidden="true" />
              {unread > 0 && <span className="sd-bell-badge">{unread}</span>}
            </Link>

            <div className="sd-profile-menu" ref={menuRef}>
              <button
                type="button"
                className="sd-profile-trigger"
                aria-label={`Меню аккаунта: ${displayName}`}
                title={displayName}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => {
                  setSearchOpen(false);
                  setMenuOpen((prev) => !prev);
                }}
              >
                <span className="sd-profile-avatar-wrap" aria-hidden="true">
                  <Avatar name={displayName} src={user?.avatarUrl} size="sm" />
                </span>
                <span className="sd-profile-meta" aria-hidden="true">
                  <span className="sd-profile-name">{compactName}</span>
                  {displayCaption && <span className="sd-profile-caption">{displayCaption}</span>}
                </span>
                <ChevronDown
                  size={16}
                  strokeWidth={1.75}
                  className="sd-profile-chevron"
                  aria-hidden="true"
                />
              </button>

              {menuOpen && (
                <div className="sd-popover" role="menu" aria-label="Меню аккаунта">
                  <div className="sd-popover-head">
                    <span className="sd-profile-avatar-wrap" aria-hidden="true">
                      <Avatar name={displayName} src={user?.avatarUrl} size="sm" />
                    </span>
                    <div className="sd-popover-identity">
                      <strong>{displayName}</strong>
                      {displayEmail && <span>{displayEmail}</span>}
                    </div>
                  </div>

                  <Link
                    to="/student/profile"
                    role="menuitem"
                    className="sd-popover-item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <UserCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Профиль</span>
                  </Link>
                  <Link
                    to="/student/settings"
                    role="menuitem"
                    className="sd-popover-item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Настройки</span>
                  </Link>
                  <Link
                    to="/student/notifications"
                    role="menuitem"
                    className="sd-popover-item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Bell size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Уведомления</span>
                    {unread > 0 && <span className="sd-popover-item-badge">{unread}</span>}
                  </Link>

                  <div className="sd-popover-divider" role="separator" />
                  <ThemeSegmentedControl mode={mode} onSelect={setMode} />
                  <div className="sd-popover-divider" role="separator" />

                  <button
                    type="button"
                    role="menuitem"
                    disabled={isBusy}
                    className="sd-popover-item sd-popover-item--danger"
                    onClick={() => {
                      setMenuOpen(false);
                      setLogoutOpen(true);
                    }}
                  >
                    <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Выйти</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <Drawer title="Разделы" open={drawerOpen} onClose={() => setDrawerOpen(false)} side="start">
        {drawerOpen && (
          <div className="sd-drawer-content">
            <nav aria-label="Мобильная навигация" className="sd-drawer-nav">
              {navItems.map(({ href, label, Icon, badge, current }) => (
                <Link
                  key={href}
                  to={href}
                  className="sd-drawer-link"
                  aria-current={current}
                  onClick={() => setDrawerOpen(false)}
                >
                  <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span>{label}</span>
                  {badge !== undefined && <span className="sd-drawer-link-badge">{badge}</span>}
                </Link>
              ))}
            </nav>

            <div className="sd-drawer-footer">
              <ThemeSegmentedControl mode={mode} onSelect={setMode} />
            </div>
          </div>
        )}
      </Drawer>

      <main id="main-content" className="sd-main" tabIndex={-1}>
        {isOffline && (
          <div className="sd-offline-banner" role="status">
            <WifiOff size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Нет подключения к сети. Показаны сохранённые данные кабинета</span>
          </div>
        )}
        {children}
      </main>

      <Modal
        open={logoutOpen}
        onClose={() => {
          if (!isBusy) setLogoutOpen(false);
        }}
        title="Выйти из аккаунта"
        footer={
          <div className="student-modal-footer-actions">
            <Button variant="secondary" disabled={isBusy} onClick={() => setLogoutOpen(false)}>
              Отмена
            </Button>
            <Button variant="danger" disabled={isBusy} onClick={() => void handleConfirmLogout()}>
              {isBusy ? 'Выход…' : 'Выйти'}
            </Button>
          </div>
        }
      >
        <p className="student-modal-copy">
          Сессия на этом устройстве будет завершена. Вы сможете снова войти в кабинет школьника в
          любой момент.
        </p>
      </Modal>
    </div>
  );
}
