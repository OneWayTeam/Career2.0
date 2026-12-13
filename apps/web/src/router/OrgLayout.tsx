import { getVisibleWebNav } from '@career-nav/domain';
import {
  Bell,
  BookOpen,
  ChartNoAxesColumn,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  Settings,
  UserCog,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { env } from '@/config/env';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { AerospaceAccountMenu, AerospaceCommandSearch, AppLayout, useToast } from '@/ui';
import '@/ui/aerospace-shell.css';
import { subRoleNames } from './roles';

const navIcons: Record<string, ReactNode> = {
  LayoutDashboard: <LayoutDashboard size={20} strokeWidth={1.75} />,
  UserCog: <UserCog size={20} strokeWidth={1.75} />,
  BookOpen: <BookOpen size={20} strokeWidth={1.75} />,
  ClipboardCheck: <ClipboardCheck size={20} strokeWidth={1.75} />,
  Users: <Users size={20} strokeWidth={1.75} />,
  GraduationCap: <GraduationCap size={20} strokeWidth={1.75} />,
  ChartNoAxesColumn: <ChartNoAxesColumn size={20} strokeWidth={1.75} />,
  Settings: <Settings size={20} strokeWidth={1.75} />,
};

export function OrgLayout({ children }: { children: ReactNode }) {
  const { user, session, logout, isBusy } = useAuthStore();
  const { pathname } = useLocation();
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const { showToast } = useToast();
  const subRoles = user?.orgSubRoles ?? [];
  const displaySubRole = subRoles.length === 1 ? subRoles[0] : undefined;
  const approved = session?.organizationVerification === 'APPROVED' && subRoles.length > 0;
  const nav = approved ? getVisibleWebNav('ORGANIZATION', subRoles) : [];
  const settings = { id: 'profile', href: '/org/profile', label: 'Настройки', icon: 'Settings' };
  const navItems = nav.some((item) => item.id === 'settings')
    ? nav
    : approved
      ? [...nav, settings]
      : [];
  return (
    <div
      className="org-shell aero-shell"
      data-org-subrole={displaySubRole ?? (approved ? undefined : 'pending')}
    >
      <AppLayout
        appName={env.appName}
        roleLabel={displaySubRole ? subRoleNames[displaySubRole] : 'Организация'}
        variant="topbar"
        navItems={navItems.map(({ href, label, icon }) => ({
          href,
          label,
          icon: navIcons[icon],
          current:
            pathname === href || (href === '/org/dashboard' && pathname === '/org')
              ? 'page'
              : undefined,
        }))}
        actions={
          <div className="org-layout-actions">
            {approved && navItems.length > 0 && (
              <AerospaceCommandSearch
                items={navItems.map((item) => ({
                  id: item.id,
                  title: item.label,
                  description: `Раздел кабинета организации · ${item.label}`,
                  href: item.href,
                }))}
              />
            )}
            {approved && (
              <Link
                className="session-bell-link"
                to="/org/notifications"
                aria-label={`Уведомления, непрочитанных: ${unread}`}
              >
                <Bell size={18} strokeWidth={1.75} aria-hidden="true" />
                {unread > 0 && (
                  <span className="session-bell-badge" aria-hidden="true">
                    {unread}
                  </span>
                )}
              </Link>
            )}
            <AerospaceAccountMenu
              fullName={user?.fullName ?? 'Организация'}
              email={user?.email}
              avatarUrl={user?.avatarUrl}
              roleCaption={displaySubRole ? subRoleNames[displaySubRole] : 'Организация'}
              settingsHref="/org/profile"
              settingsLabel="Настройки"
              notificationsHref={approved ? '/org/notifications' : undefined}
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
