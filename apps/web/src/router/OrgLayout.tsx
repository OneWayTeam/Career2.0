import { getVisibleWebNav } from '@career-nav/domain';
import { Bell } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { env } from '@/config/env';
import { useAppStore } from '@/store/appStore';
import { isDemoMode, useAuthStore } from '@/store/authStore';
import { AppLayout, Badge, Button, useToast } from '@/ui';
import { subRoleNames } from './roles';

export function OrgLayout({ children }: { children: ReactNode }) {
  const { user, session, activeOrgSubRole, selectOrgSubRole, logout, isBusy } = useAuthStore();
  const { pathname } = useLocation();
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const { showToast } = useToast();
  const approved = session?.organizationVerification === 'APPROVED' && Boolean(activeOrgSubRole);
  const nav = approved ? getVisibleWebNav('ORGANIZATION', activeOrgSubRole) : [];
  const settings = { href: '/org/profile', label: 'Настройки' };
  const navItems = nav.some((item) => item.id === 'settings')
    ? nav
    : approved
      ? [...nav, settings]
      : [];
  const choices =
    isDemoMode && session?.source === 'mock'
      ? (Object.keys(subRoleNames) as (keyof typeof subRoleNames)[])
      : (user?.orgSubRoles ?? []);

  return (
    <AppLayout
      appName={env.appName}
      navItems={navItems.map(({ href, label }) => ({
        href,
        label,
        current:
          pathname === href || (href === '/org/dashboard' && pathname === '/org')
            ? 'page'
            : undefined,
      }))}
      actions={
        <div className="org-layout-actions">
          {approved && activeOrgSubRole && (
            <>
              <Badge>{subRoleNames[activeOrgSubRole]}</Badge>
              {choices.length > 1 && (
                <select
                  className="ui-theme-select"
                  aria-label="Активная подроль"
                  value={activeOrgSubRole}
                  disabled={isBusy}
                  onChange={(event) => {
                    const role = choices.find((item) => item === event.currentTarget.value);
                    if (role) selectOrgSubRole(role);
                  }}
                >
                  {choices.map((role) => (
                    <option key={role} value={role}>
                      {subRoleNames[role]}
                    </option>
                  ))}
                </select>
              )}
              <Link
                className="org-layout-bell"
                to="/org/notifications"
                aria-label={`Уведомления, непрочитанных: ${unread}`}
              >
                <Bell size={20} aria-hidden="true" />
                {unread > 0 && <span aria-hidden="true">{unread}</span>}
              </Link>
              <Link to="/org/profile">Настройки аккаунта</Link>
            </>
          )}
          <Button
            variant="secondary"
            disabled={isBusy}
            onClick={() => {
              void logout().catch(() =>
                showToast({ tone: 'error', message: 'Не удалось выйти. Попробуйте ещё раз' }),
              );
            }}
          >
            Выйти
          </Button>
        </div>
      }
    >
      {children}
    </AppLayout>
  );
}
