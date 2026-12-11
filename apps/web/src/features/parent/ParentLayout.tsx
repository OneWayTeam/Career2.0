import { getVisibleWebNav } from '@career-nav/domain';
import {
  Bell,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { env } from '@/config/env';
import { ThemeSelect } from '@/router/ThemeSelect';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { AppLayout, Button, useToast } from '@/ui';
import '@/ui/aerospace-shell.css';
import './parent.css';

const navIcons: Record<string, ReactNode> = {
  LayoutDashboard: <LayoutDashboard size={19} strokeWidth={1.75} aria-hidden="true" />,
  TrendingUp: <TrendingUp size={19} strokeWidth={1.75} aria-hidden="true" />,
  ShieldCheck: <ShieldCheck size={19} strokeWidth={1.75} aria-hidden="true" />,
  SlidersHorizontal: <SlidersHorizontal size={19} strokeWidth={1.75} aria-hidden="true" />,
};

function isNavItemCurrent(href: string, normalizedPath: string): 'page' | undefined {
  if (href === '/parent') {
    return normalizedPath === '/parent' || normalizedPath === '/parent/overview'
      ? 'page'
      : undefined;
  }
  return normalizedPath === href || normalizedPath.startsWith(`${href}/`) ? 'page' : undefined;
}

export function ParentLayout({ children }: { children: ReactNode }) {
  const { logout, isBusy } = useAuthStore();
  const { pathname } = useLocation();
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const { showToast } = useToast();

  const normalizedPath = pathname.replace(/\/$/, '') || '/';
  const navItems = getVisibleWebNav('PARENT').map(({ href, label, icon }) => ({
    href,
    label,
    icon: navIcons[icon],
    current: isNavItemCurrent(href, normalizedPath),
  }));

  return (
    <div className="parent-shell aero-shell">
      <AppLayout
        appName={env.appName}
        roleLabel="Кабинет родителя"
        variant="topbar"
        navItems={navItems}
        actions={
          <div className="parent-header-actions">
            <Link
              to="/parent/notifications"
              className="session-bell-link"
              aria-label={unread > 0 ? `Уведомления, непрочитанных: ${unread}` : 'Уведомления'}
            >
              <Bell size={19} strokeWidth={1.75} aria-hidden="true" />
              {unread > 0 && (
                <span className="session-bell-badge" aria-hidden="true">
                  {unread}
                </span>
              )}
            </Link>
            <ThemeSelect />
            <Link
              to="/parent/settings"
              className="ui-theme-toggle"
              aria-label="Настройки аккаунта"
              title="Настройки аккаунта"
            >
              <Settings size={18} strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Button
              variant="secondary"
              className="parent-header-logout"
              aria-label="Выйти"
              disabled={isBusy}
              onClick={() => {
                void logout().catch(() =>
                  showToast({ tone: 'error', message: 'Не удалось выйти. Попробуйте ещё раз' }),
                );
              }}
            >
              <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="parent-header-logout-label">Выйти</span>
            </Button>
          </div>
        }
      >
        {children}
      </AppLayout>
    </div>
  );
}
