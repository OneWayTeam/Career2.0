import { getVisibleWebNav } from '@career-nav/domain';
import { Bell, LayoutDashboard, ShieldCheck, SlidersHorizontal, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { env } from '@/config/env';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { AerospaceAccountMenu, AerospaceCommandSearch, AppLayout, useToast } from '@/ui';
import '@/ui/aerospace-shell.css';
import './parent.css';

const PARENT_SEARCH_ITEMS = [
  {
    id: 'overview',
    title: 'Главная',
    description: 'Сводка по ребёнку, балл аттестата и маршрут',
    href: '/parent',
  },
  {
    id: 'progress',
    title: 'Прогресс',
    description: 'Маршрут поступления, диагностика и профпробы',
    href: '/parent/progress',
  },
  {
    id: 'reports',
    title: 'Отчёты',
    description: 'Навыки и рекомендации по специальностям СПО',
    href: '/parent/reports',
  },
  {
    id: 'consents',
    title: 'Согласия',
    description: 'Подтверждение документов и доступов',
    href: '/parent/consents',
  },
  {
    id: 'services',
    title: 'Сервисы',
    description: 'Профиль, добавление ребёнка и настройки',
    href: '/parent/more',
  },
  {
    id: 'notifications',
    title: 'Уведомления',
    description: 'События по этапам и профпробам',
    href: '/parent/notifications',
  },
  {
    id: 'settings',
    title: 'Настройки аккаунта',
    description: 'Безопасность, тема и параметры входа',
    href: '/parent/settings',
  },
] as const;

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
  const { user, logout, isBusy } = useAuthStore();
  const { pathname } = useLocation();
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const { showToast } = useToast();

  const normalizedPath = pathname.replace(/\/$/, '') || '/';
  const navItems = getVisibleWebNav('PARENT').map(({ href, label, icon }) => ({
    href,
    label: label === 'Ещё' ? 'Сервисы' : label,
    icon: navIcons[icon],
    current: isNavItemCurrent(href, normalizedPath),
  }));

  return (
    <div className="parent-shell aero-shell">
      <AppLayout
        appName={env.appName}
        variant="topbar"
        navItems={navItems}
        actions={
          <div className="parent-header-actions">
            <AerospaceCommandSearch items={PARENT_SEARCH_ITEMS} />
            <Link
              to="/parent/notifications"
              className="session-bell-link"
              aria-label={unread > 0 ? `Уведомления, непрочитанных: ${unread}` : 'Уведомления'}
            >
              <Bell size={18} strokeWidth={1.75} aria-hidden="true" />
              {unread > 0 && (
                <span className="session-bell-badge" aria-hidden="true">
                  {unread}
                </span>
              )}
            </Link>
            <AerospaceAccountMenu
              fullName={user?.fullName ?? 'Родитель'}
              email={user?.email}
              avatarUrl={user?.avatarUrl}
              roleCaption="Родитель"
              settingsHref="/parent/settings"
              settingsLabel="Настройки аккаунта"
              notificationsHref="/parent/notifications"
              unreadCount={unread}
              isBusy={isBusy}
              onLogout={() => {
                void logout().catch(() =>
                  showToast({ tone: 'error', message: 'Не удалось выйти. Попробуйте ещё раз' }),
                );
              }}
            />
          </div>
        }
      >
        {children}
      </AppLayout>
    </div>
  );
}
