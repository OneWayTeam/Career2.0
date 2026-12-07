import {
  Bell,
  BookOpen,
  Compass,
  GraduationCap,
  House,
  LayoutGrid,
  LogOut,
  Settings,
  UserCircle,
  WifiOff,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { env } from '@/config/env';
import { ThemeSelect } from '@/router/ThemeSelect';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { AppLayout, Avatar, Button, Modal, type NavItem, useToast } from '@/ui';
import './student.css';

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

function matchesAnyPrefix(path: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function StudentLayout({ children }: { children: ReactNode }) {
  const { user, logout, isBusy } = useAuthStore();
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const isOffline = useAppStore((state) => state.isOffline);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const normalizedPath = pathname.replace(/\/$/, '') || '/';
  const displayName = user?.fullName ?? 'Школьник';
  const displayEmail = user?.email ?? '';

  useEffect(() => {
    setMenuOpen(false);
  }, [normalizedPath]);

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

  const navItems: NavItem[] = [
    {
      href: '/student',
      label: 'Главная',
      icon: <House size={20} strokeWidth={1.75} />,
      current: normalizedPath === '/student' ? 'page' : undefined,
    },
    {
      href: '/student/learning',
      label: 'Обучение',
      icon: <BookOpen size={20} strokeWidth={1.75} />,
      current: matchesAnyPrefix(normalizedPath, LEARNING_PATHS) ? 'page' : undefined,
    },
    {
      href: '/student/admission',
      label: 'Поступление',
      icon: <GraduationCap size={20} strokeWidth={1.75} />,
      current: matchesAnyPrefix(normalizedPath, ADMISSION_PATHS) ? 'page' : undefined,
    },
    {
      href: '/student/navi',
      label: 'Нави',
      icon: <Compass size={20} strokeWidth={1.75} />,
      current:
        normalizedPath === '/student/navi' || normalizedPath.startsWith('/student/navi/')
          ? 'page'
          : undefined,
    },
    {
      href: '/student/more',
      label: 'Сервисы',
      icon: <LayoutGrid size={20} strokeWidth={1.75} />,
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
      <AppLayout
        appName={env.appName}
        navItems={navItems}
        actions={
          <div className="student-header-actions">
            <Link
              to="/student/notifications"
              className="session-bell-link"
              aria-label={unread > 0 ? `Центр уведомлений (${unread})` : 'Центр уведомлений'}
            >
              <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
              {unread > 0 && <span className="session-bell-badge">{unread}</span>}
            </Link>
            <ThemeSelect />
            <div className="student-avatar-menu" ref={menuRef}>
              <button
                type="button"
                className="student-avatar-trigger"
                aria-label={`Меню аккаунта: ${displayName}`}
                title={displayName}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                <Avatar name={displayName} src={user?.avatarUrl} size="sm" />
              </button>
              {menuOpen && (
                <div className="student-avatar-popover" role="menu" aria-label="Меню аккаунта">
                  <div className="student-avatar-popover-head">
                    <strong>{displayName}</strong>
                    {displayEmail && <span>{displayEmail}</span>}
                  </div>
                  <Link
                    to="/student/profile"
                    role="menuitem"
                    className="student-avatar-popover-item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <UserCircle size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span>Профиль</span>
                  </Link>
                  <Link
                    to="/student/settings"
                    role="menuitem"
                    className="student-avatar-popover-item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Settings size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span>Настройки</span>
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isBusy}
                    className="student-avatar-popover-item student-avatar-popover-item--danger"
                    onClick={() => {
                      setMenuOpen(false);
                      setLogoutOpen(true);
                    }}
                  >
                    <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span>Выйти</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        }
      >
        {isOffline && (
          <div className="student-offline-banner" role="status">
            <WifiOff size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>Нет подключения к сети. Показаны сохранённые данные кабинета</span>
          </div>
        )}
        {children}
      </AppLayout>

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
