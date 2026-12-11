import { getVisibleWebNav } from '@career-nav/domain';
import { useQuery } from '@tanstack/react-query';
import {
  Bot,
  Building2,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings,
} from 'lucide-react';
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { env } from '@/config/env';
import { ThemeSelect } from '@/router/ThemeSelect';
import { adminDemoData, adminQueryKeys, adminRepository } from '@/services/adminRepository';
import { useAuthStore } from '@/store/authStore';
import { AppLayout, Button, Modal, useToast } from '@/ui';
import '@/ui/aerospace-shell.css';
import { useOperatorSessionCountdown } from './operatorSessionTimer';
import './admin.css';

interface AdminShellContextValue {
  openLogoutModal: () => void;
  sessionRemainingSeconds: number;
  sessionTtlMinutes: number;
  resetSessionCountdown: (ttlMinutes: number, expiresAtIso?: string | null) => void;
}

const AdminShellContext = createContext<AdminShellContextValue | null>(null);

export function useAdminShell(): AdminShellContextValue | null {
  return useContext(AdminShellContext);
}

const navIcons: Record<string, ReactNode> = {
  LayoutDashboard: <LayoutDashboard size={19} strokeWidth={1.75} aria-hidden="true" />,
  Building2: <Building2 size={19} strokeWidth={1.75} aria-hidden="true" />,
  FileText: <FileText size={19} strokeWidth={1.75} aria-hidden="true" />,
  Bot: <Bot size={19} strokeWidth={1.75} aria-hidden="true" />,
  ClipboardList: <ClipboardList size={19} strokeWidth={1.75} aria-hidden="true" />,
};

const navLabelOverrides: Record<string, string> = {
  overview: 'Обзор',
  organizations: 'Организации',
  content: 'Контент',
  ai: 'AI Монитор',
  audit: 'Аудит',
};

function isNavItemCurrent(href: string, normalizedPath: string): 'page' | undefined {
  if (href === '/admin/overview') {
    return normalizedPath === '/admin' || normalizedPath === '/admin/overview' ? 'page' : undefined;
  }
  return normalizedPath === href || normalizedPath.startsWith(`${href}/`) ? 'page' : undefined;
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const { session, sessionExpiresAt, logout, isBusy } = useAuthStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const isDemo = session?.source === 'mock';

  const dashboardQuery = useQuery({
    queryKey: adminQueryKeys.dashboard,
    queryFn: ({ signal }) =>
      isDemo ? Promise.resolve(adminDemoData.getDashboard()) : adminRepository.getDashboard(signal),
    retry: false,
    staleTime: 30_000,
  });

  const pendingOrgsCount = dashboardQuery.data?.organizations.pending ?? 0;

  const {
    remainingSeconds: sessionRemainingSeconds,
    sessionTtlMinutes,
    resetCountdown: resetSessionCountdown,
  } = useOperatorSessionCountdown({
    userId: session?.user.id,
    ttlMinutes: dashboardQuery.data?.sessionTtlMinutes,
    sessionExpiresAt: sessionExpiresAt ?? session?.expiresAt ?? null,
  });

  const normalizedPath = pathname.replace(/\/$/, '') || '/';
  const navItems = useMemo(
    () =>
      getVisibleWebNav('PLATFORM_ADMIN').map(({ id, href, label, icon }) => ({
        href,
        label: navLabelOverrides[id] ?? label,
        icon: navIcons[icon],
        badge: id === 'organizations' && pendingOrgsCount > 0 ? pendingOrgsCount : undefined,
        current: isNavItemCurrent(href, normalizedPath),
      })),
    [normalizedPath, pendingOrgsCount],
  );

  const openLogoutModal = useCallback(() => {
    setLogoutOpen(true);
  }, []);

  const contextValue = useMemo<AdminShellContextValue>(
    () => ({
      openLogoutModal,
      sessionRemainingSeconds,
      sessionTtlMinutes,
      resetSessionCountdown,
    }),
    [openLogoutModal, sessionRemainingSeconds, sessionTtlMinutes, resetSessionCountdown],
  );

  async function handleConfirmLogout() {
    try {
      await logout();
      setLogoutOpen(false);
      showToast({ tone: 'info', message: 'Вы вышли из аккаунта' });
      navigate('/login', { replace: true });
    } catch {
      showToast({ tone: 'error', message: 'Не удалось завершить сессию. Попробуйте ещё раз' });
    }
  }

  const isSettingsActive = normalizedPath === '/admin/settings';

  return (
    <AdminShellContext.Provider value={contextValue}>
      <div className="admin-shell aero-shell">
        <AppLayout
          appName={env.appName}
          roleLabel="Пульт оператора"
          variant="topbar"
          navItems={navItems}
          actions={
            <div className="admin-header-actions">
              <ThemeSelect />
              <Link
                to="/admin/settings"
                className="admin-header-settings-link"
                aria-label="Настройки"
                aria-current={isSettingsActive ? 'page' : undefined}
                title="Настройки аккаунта"
              >
                <Settings size={17} strokeWidth={1.75} aria-hidden="true" />
                <span className="admin-header-action-label">Настройки</span>
              </Link>
              <Button
                variant="secondary"
                className="admin-header-logout"
                aria-label="Выйти"
                disabled={isBusy}
                onClick={openLogoutModal}
              >
                <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="admin-header-logout-label">Выйти</span>
              </Button>
            </div>
          }
        >
          {children}
        </AppLayout>

        <Modal
          open={logoutOpen}
          onClose={() => {
            if (!isBusy) setLogoutOpen(false);
          }}
          title="Выход из пульта оператора"
        >
          <div className="admin-modal-form">
            <p className="admin-modal-hint">
              Текущая операторская сессия будет завершена. Для повторного входа потребуется
              подтвердить доступ оператора.
            </p>
            <div className="admin-modal-actions">
              <Button variant="secondary" disabled={isBusy} onClick={() => setLogoutOpen(false)}>
                Отмена
              </Button>
              <Button variant="danger" disabled={isBusy} onClick={() => void handleConfirmLogout()}>
                {isBusy ? 'Выход…' : 'Выйти из аккаунта'}
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </AdminShellContext.Provider>
  );
}
