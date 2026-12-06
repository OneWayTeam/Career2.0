import { canAccessRoute, getVisibleWebNav } from '@career-nav/domain';
import { type ReactNode, useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { App } from '@/App';
import { env } from '@/config/env';
import { useAppStore } from '@/store/appStore';
import { isDemoMode, roleNames, useAuthStore } from '@/store/authStore';
import { SessionEffects } from '@/store/SessionEffects';
import { AppLayout, Button, Card, EmptyState, ErrorState, Skeleton, useToast } from '@/ui';
import { DemoRolePicker, LoginForm, RegistrationForm } from './AuthPages';
import { homeFor, roleHomes, subRoleNames } from './roles';
import { OrgDashboardPage, PendingVerification } from './OrgDashboardPage';
import { OrgCoursesPage } from './OrgCoursesPage';
import { OrgStaffPage } from './OrgStaffPage';
import { invitationPath, OrgInvitationPage } from './OrgInvitationPage';
import { OrgLayout } from './OrgLayout';
import { ThemeSelect } from './ThemeSelect';
import './session.css';

type WorkspaceRole = keyof typeof roleHomes;

function SessionLoading() {
  return (
    <main className="session-panel" aria-busy="true">
      <Card>
        <p role="status">Проверяем сессию</p>
        <Skeleton />
      </Card>
    </main>
  );
}

function AuthPage({ page }: { page: 'login' | 'register' | 'operator' }) {
  const { status, user, activeOrgSubRole } = useAuthStore();
  const location = useLocation();

  if (status === 'idle' || status === 'loading') return <SessionLoading />;
  if (user) {
    const home = homeFor(user.role);
    const requested: unknown = location.state?.returnTo;
    if (typeof requested === 'string') {
      if (invitationPath.test(requested)) return <Navigate to={requested} replace />;
      const path = requested.split(/[?#]/, 1)[0] ?? '';
      if (
        (path === home || path.startsWith(`${home}/`)) &&
        canAccessRoute(user.role, activeOrgSubRole, path)
      ) {
        return <Navigate to={requested} replace />;
      }
    }
    return <Navigate to={home} replace />;
  }

  return (
    <AppLayout
      appName={env.appName}
      navItems={[{ href: '/', label: 'На главную' }]}
      actions={<ThemeSelect />}
    >
      <div className="session-panel">
        {isDemoMode ? (
          <Card>
            <h1>Демо-вход</h1>
            <DemoRolePicker />
          </Card>
        ) : page === 'register' ? (
          <RegistrationForm />
        ) : (
          <LoginForm key={page} operator={page === 'operator'} />
        )}
      </div>
    </AppLayout>
  );
}

function AccessRestricted({
  home,
  organization = false,
}: {
  home: string;
  organization?: boolean;
}) {
  return (
    <Card>
      <EmptyState
        title={organization ? 'Недостаточно прав' : 'Доступ ограничен'}
        description="У вашей роли нет доступа к этому разделу"
        action={<Link to={home}>Вернуться в кабинет</Link>}
      />
    </Card>
  );
}

function WorkspaceLayout({ children, role }: { children: ReactNode; role: WorkspaceRole }) {
  const { logout, isBusy } = useAuthStore();
  const { showToast } = useToast();
  if (role === 'ORGANIZATION') return <OrgLayout>{children}</OrgLayout>;

  return (
    <AppLayout
      appName={env.appName}
      navItems={[{ href: homeFor(role), label: 'Личный кабинет' }]}
      actions={<ThemeSelect />}
    >
      <div className="session-panel">
        {children}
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
    </AppLayout>
  );
}

function RoleGuard({ role, children }: { role: WorkspaceRole; children: ReactNode }) {
  const { pathname, search, hash } = useLocation();
  const { status, user, activeOrgSubRole, restore, session } = useAuthStore();

  if (status === 'idle' || status === 'loading') return <SessionLoading />;
  if (status === 'unavailable') {
    return (
      <main className="session-panel">
        <ErrorState
          title="Связь с сервером недоступна"
          description="Не удалось проверить вашу сессию"
          onRetry={() => void restore()}
        />
      </main>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ returnTo: pathname + search + hash }} />;
  }
  const home = homeFor(user.role);
  if (user.role !== role) return <Navigate to={home} replace />;
  const verification = session?.organizationVerification;
  if (role === 'ORGANIZATION' && activeOrgSubRole && verification !== 'APPROVED') {
    return (
      <WorkspaceLayout role={role}>
        {verification === 'PENDING' ? (
          <PendingVerification />
        ) : (
          <Card>
            <EmptyState
              title="Доступ ограничен"
              description="Кабинет доступен сотрудникам одобренных организаций"
            />
          </Card>
        )}
      </WorkspaceLayout>
    );
  }

  if (!canAccessRoute(role, activeOrgSubRole, pathname)) {
    if (pathname === home || pathname === `${home}/`) {
      return (
        <WorkspaceLayout role={role}>
          <Card>
            <EmptyState
              title="Доступ ограничен"
              description="Для входа в кабинет нужна активная подроль организации"
            />
          </Card>
        </WorkspaceLayout>
      );
    }
    return (
      <WorkspaceLayout role={role}>
        <AccessRestricted home={home} organization={role === 'ORGANIZATION'} />
      </WorkspaceLayout>
    );
  }
  return <WorkspaceLayout role={role}>{children}</WorkspaceLayout>;
}

function Workspace({ role }: { role: WorkspaceRole }) {
  const { user, activeOrgSubRole } = useAuthStore();
  const { pathname } = useLocation();
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const unreadSynced = useAppStore((state) => state.hasSyncedUnreadCount);
  const offline = useAppStore((state) => state.isOffline);
  if (!user) return null;

  const normalizedPath = pathname.replace(/\/$/, '');
  const section =
    role === 'ORGANIZATION'
      ? getVisibleWebNav(role, activeOrgSubRole).find(({ href }) => href === normalizedPath)
      : undefined;
  if (role === 'ORGANIZATION' && normalizedPath === '/org/courses') return <OrgCoursesPage />;
  if (role === 'ORGANIZATION' && normalizedPath === '/org/team') return <OrgStaffPage />;
  if (role === 'ORGANIZATION' && normalizedPath === '/org/profile') {
    return (
      <Card>
        <h1>Настройки аккаунта</h1>
        <p>{user.fullName}</p>
        <p>{user.email}</p>
        <ThemeSelect />
      </Card>
    );
  }
  if (role === 'ORGANIZATION' && normalizedPath === '/org/notifications') {
    return (
      <Card>
        <h1>Уведомления</h1>
        <p>
          {unreadSynced
            ? `Непрочитанных: ${unread}`
            : offline
              ? 'Нет подключения к сети'
              : 'Счётчик пока недоступен'}
        </p>
      </Card>
    );
  }
  const isHome = normalizedPath === roleHomes[role] || section?.id === 'dashboard';

  if (role === 'ORGANIZATION' && isHome) return <OrgDashboardPage />;

  if (!isHome) {
    return (
      <Card>
        <EmptyState
          title={section ? section.label : 'Раздел не найден'}
          description={
            section
              ? 'Этот раздел ещё не подключён к веб-кабинету'
              : 'Проверьте адрес или вернитесь в кабинет'
          }
          action={<Link to={homeFor(role)}>Вернуться в кабинет</Link>}
        />
      </Card>
    );
  }

  return (
    <Card>
      <div className="auth-form">
        <h1>Личный кабинет</h1>
        {offline && <p role="status">Нет подключения к сети</p>}
        <dl className="session-details">
          <div>
            <dt>Пользователь</dt>
            <dd>{user.fullName}</dd>
          </div>
          <div>
            <dt>Роль</dt>
            <dd>{roleNames[role]}</dd>
          </div>
          {activeOrgSubRole && (
            <div>
              <dt>Подроль</dt>
              <dd>{subRoleNames[activeOrgSubRole]}</dd>
            </div>
          )}
          {unreadSynced && (
            <div>
              <dt>Непрочитанные уведомления</dt>
              <dd>{unread}</dd>
            </div>
          )}
        </dl>
        {isDemoMode && <DemoRolePicker />}
      </div>
    </Card>
  );
}

const workspaces: readonly WorkspaceRole[] = [
  'STUDENT',
  'PARENT',
  'ORGANIZATION',
  'PLATFORM_ADMIN',
];

export function AppRouter() {
  const restore = useAuthStore((state) => state.restore);
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname !== '/') void restore();
  }, [pathname, restore]);

  return (
    <>
      <SessionEffects />
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/login" element={<AuthPage page="login" />} />
        <Route path="/register" element={<AuthPage page="register" />} />
        <Route path="/operator/login" element={<AuthPage page="operator" />} />
        <Route path="/org-invitation" element={<OrgInvitationPage />} />
        {workspaces.map((role) => (
          <Route
            key={role}
            caseSensitive
            path={`${roleHomes[role]}/*`}
            element={
              <RoleGuard role={role}>
                <Workspace role={role} />
              </RoleGuard>
            }
          />
        ))}
        <Route
          path="*"
          element={
            <main className="session-panel">
              <EmptyState
                title="Страница не найдена"
                description="Проверьте адрес или вернитесь на главную"
                action={<Link to="/">На главную</Link>}
              />
            </main>
          }
        />
      </Routes>
    </>
  );
}
