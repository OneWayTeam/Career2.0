import { canAccessRoute, getVisibleWebNav } from '@career-nav/domain';
import { Bell, House, Settings } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { App } from '@/App';
import { env } from '@/config/env';
import {
  AdminAiMonitorPage,
  AdminAuditLogPage,
  AdminContentDiagnosticsPage,
  AdminLayout,
  AdminOrgsUsersPage,
  AdminOverviewPage,
} from '@/features/admin';
import { AuthShell } from '@/features/auth/AuthShell';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { OnboardingPage } from '@/features/onboarding/OnboardingPage';
import { ProfileSetupPage } from '@/features/onboarding/ProfileSetupPage';
import {
  ParentConsentsPage,
  ParentDashboardPage,
  ParentLayout,
  ParentMorePage,
  ParentProgressPage,
  ParentReportsPage,
} from '@/features/parent';
import { SettingsPage } from '@/features/settings/SettingsPage';
import {
  AchievementsPage,
  AdmissionAnalyticsPage,
  AdmissionCalculatorPage,
  AssignmentPage,
  CareerHubLayout,
  CareerRoadmapPage,
  DiagnosticResultsPage,
  DiagnosticRunnerPage,
  DiagnosticsHubPage,
  EducationHubLayout,
  LessonPage,
  MorePage,
  ProfilePage,
  SkillsProfilePage,
  SpecialtiesListPage,
  SpecialtyDetailPage,
  SpecialtyMatchingPage,
  StudentDashboardPage,
  StudentLayout,
  TrialDetailPage,
  TrialsListPage,
} from '@/features/student';
import { StudentGroupJoinPage } from '@/features/student/StudentGroupJoinPage';
import { useAppStore } from '@/store/appStore';
import { isDemoMode, roleNames, useAuthStore } from '@/store/authStore';
import { SessionEffects } from '@/store/SessionEffects';
import { AppLayout, Button, Card, EmptyState, ErrorState, Skeleton, useToast } from '@/ui';
import { DemoRolePicker } from './AuthPages';
import { homeFor, roleHomes, subRoleNames } from './roles';
import { OrgAnalyticsPage } from './OrgAnalyticsPage';
import { OrgAdmissionsPage } from './OrgAdmissionsPage';
import { OrgDashboardPage, PendingVerification } from './OrgDashboardPage';
import { OrgCoursesPage } from './OrgCoursesPage';
import { OrgTrialEditor } from './OrgTrialEditor';
import { OrgReviewDetailPage } from './OrgReviewDetailPage';
import { OrgGroupsStudentsPage } from './OrgGroupsStudentsPage';
import { OrgReviewsPage } from './OrgReviewsPage';
import { OrgStaffPage } from './OrgStaffPage';
import { invitationPath, OrgInvitationPage } from './OrgInvitationPage';
import { OrgLayout } from './OrgLayout';
import { ThemeSelect } from './ThemeSelect';
import './session.css';

type WorkspaceRole = keyof typeof roleHomes;

function decodeRouteParam(value?: string) {
  if (!value) return undefined;
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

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

function AuthPage({ page }: { page: 'login' | 'register' | 'operator' | 'forgot' | 'reset' }) {
  const { status, user, session, activeOrgSubRole } = useAuthStore();
  const location = useLocation();

  if (page !== 'reset' && (status === 'idle' || status === 'loading')) return <SessionLoading />;
  if (user && page !== 'reset') {
    const requested: unknown = location.state?.returnTo;
    if (typeof requested === 'string' && invitationPath.test(requested)) {
      return <Navigate to={requested} replace />;
    }
    if (user.role === 'STUDENT' && session?.onboardingCompleted === false) {
      return <Navigate to="/student/onboarding" replace />;
    }
    const home = homeFor(user.role);
    if (typeof requested === 'string') {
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
    <AuthShell mode={page}>
      {page === 'register' ? (
        <RegisterPage />
      ) : page === 'forgot' ? (
        <ForgotPasswordPage />
      ) : page === 'reset' ? (
        <ResetPasswordPage />
      ) : (
        <LoginPage key={page} operator={page === 'operator'} />
      )}
    </AuthShell>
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
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const { pathname } = useLocation();

  if (role === 'ORGANIZATION') return <OrgLayout>{children}</OrgLayout>;
  if (role === 'PARENT') return <ParentLayout>{children}</ParentLayout>;
  if (role === 'STUDENT') return <StudentLayout>{children}</StudentLayout>;
  if (role === 'PLATFORM_ADMIN') return <AdminLayout>{children}</AdminLayout>;

  const normalizedPath = pathname.replace(/\/$/, '') || '/';
  const home = homeFor(role);
  const notificationsPath = `${home}/notifications`;
  const settingsPath = `${home}/settings`;

  return (
    <AppLayout
      appName={env.appName}
      navItems={[
        {
          href: home,
          label: 'Личный кабинет',
          icon: <House size={20} strokeWidth={1.75} />,
          current: normalizedPath === home ? 'page' : undefined,
        },
        {
          href: notificationsPath,
          label: 'Уведомления',
          icon: <Bell size={20} strokeWidth={1.75} />,
          badge: unread > 0 ? unread : undefined,
          current: normalizedPath === notificationsPath ? 'page' : undefined,
        },
        {
          href: settingsPath,
          label: 'Настройки аккаунта',
          icon: <Settings size={20} strokeWidth={1.75} />,
          current: normalizedPath === settingsPath ? 'page' : undefined,
        },
      ]}
      actions={
        <>
          <Link
            to={notificationsPath}
            className="session-bell-link"
            aria-label={unread > 0 ? `Центр уведомлений (${unread})` : 'Центр уведомлений'}
          >
            <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
            {unread > 0 && <span className="session-bell-badge">{unread}</span>}
          </Link>
          <ThemeSelect />
        </>
      }
    >
      <div className={normalizedPath === home ? 'session-panel' : 'session-workspace'}>
        {children}
        {normalizedPath === home && (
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
        )}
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
  const { user, activeOrgSubRole, session } = useAuthStore();
  const { pathname } = useLocation();
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const unreadSynced = useAppStore((state) => state.hasSyncedUnreadCount);
  const offline = useAppStore((state) => state.isOffline);
  if (!user) return null;

  const normalizedPath = pathname.replace(/\/$/, '');
  const home = homeFor(role);
  if (normalizedPath === `${home}/notifications`) {
    return <NotificationsPage />;
  }
  const settingsPath = role === 'ORGANIZATION' ? '/org/profile' : `${home}/settings`;
  if (
    normalizedPath === settingsPath ||
    (role === 'ORGANIZATION' && normalizedPath === '/org/settings')
  ) {
    return <SettingsPage />;
  }
  if (role === 'STUDENT') {
    if (normalizedPath === '/student/onboarding') {
      if (session?.onboardingCompleted === true) {
        return <Navigate to="/student" replace />;
      }
      return <OnboardingPage />;
    }
    if (normalizedPath === '/student/profile-setup') {
      return <ProfileSetupPage />;
    }
    if (normalizedPath === '/student') {
      return <StudentDashboardPage />;
    }
    if (normalizedPath === '/student/groups/join') {
      return <StudentGroupJoinPage />;
    }
    if (normalizedPath === '/student/more') {
      return <MorePage />;
    }
    if (normalizedPath === '/student/profile') {
      return <ProfilePage />;
    }
    if (normalizedPath === '/student/achievements') {
      return <AchievementsPage />;
    }
    if (normalizedPath === '/student/roadmap') {
      return <CareerRoadmapPage />;
    }
    if (
      normalizedPath === '/student/learning' ||
      normalizedPath === '/student/courses' ||
      normalizedPath.startsWith('/student/courses/')
    ) {
      return <Navigate to="/student/trials" replace />;
    }
    if (normalizedPath === '/student/trials') {
      return (
        <EducationHubLayout activeTab="trials">
          <TrialsListPage />
        </EducationHubLayout>
      );
    }
    if (/^\/student\/trials\/[^/]+$/.test(normalizedPath)) {
      return <TrialDetailPage />;
    }
    if (/^\/student\/trials\/[^/]+\/lessons\/[^/]+$/.test(normalizedPath)) {
      return <LessonPage />;
    }
    if (/^\/student\/trials\/[^/]+\/assignments\/[^/]+$/.test(normalizedPath)) {
      return <AssignmentPage />;
    }
    if (normalizedPath === '/student/diagnostics') {
      return (
        <EducationHubLayout activeTab="diagnostics">
          <DiagnosticsHubPage />
        </EducationHubLayout>
      );
    }
    if (
      normalizedPath === '/student/diagnostics/run' ||
      normalizedPath.startsWith('/student/diagnostics/run/')
    ) {
      return <DiagnosticRunnerPage />;
    }
    if (
      normalizedPath === '/student/diagnostics/results' ||
      normalizedPath.startsWith('/student/diagnostics/results/')
    ) {
      return (
        <EducationHubLayout activeTab="diagnostics">
          <DiagnosticResultsPage />
        </EducationHubLayout>
      );
    }
    if (normalizedPath === '/student/skills') {
      return (
        <EducationHubLayout activeTab="skills">
          <SkillsProfilePage />
        </EducationHubLayout>
      );
    }
    if (normalizedPath === '/student/admission') {
      return <Navigate to="/student/specialties" replace />;
    }
    if (normalizedPath === '/student/specialties') {
      return (
        <CareerHubLayout activeTab="specialties">
          <SpecialtiesListPage />
        </CareerHubLayout>
      );
    }
    if (/^\/student\/specialties\/[^/]+$/.test(normalizedPath)) {
      return (
        <CareerHubLayout activeTab="specialties">
          <SpecialtyDetailPage />
        </CareerHubLayout>
      );
    }
    if (normalizedPath === '/student/calculator') {
      return (
        <CareerHubLayout activeTab="calculator">
          <AdmissionCalculatorPage />
        </CareerHubLayout>
      );
    }
    if (normalizedPath === '/student/matching') {
      return (
        <CareerHubLayout activeTab="matching">
          <SpecialtyMatchingPage />
        </CareerHubLayout>
      );
    }
    if (normalizedPath === '/student/admission-analytics') {
      return (
        <CareerHubLayout activeTab="analytics">
          <AdmissionAnalyticsPage />
        </CareerHubLayout>
      );
    }
    const studentSections: Record<string, { title: string; description: string }> = {
      '/student/navi': {
        title: 'Нави · Консультант',
        description:
          'Диалог с ИИ-консультантом по поступлению в ГУАП подключается в подгруппе 1.5.',
      },
    };
    const plannedSection = studentSections[normalizedPath];
    if (plannedSection) {
      return (
        <Card>
          <EmptyState
            title={plannedSection.title}
            description={plannedSection.description}
            action={<Link to="/student">Вернуться на главную</Link>}
          />
        </Card>
      );
    }
  }
  if (role === 'PARENT') {
    if (normalizedPath === '/parent' || normalizedPath === '/parent/overview') {
      return <ParentDashboardPage />;
    }
    if (normalizedPath === '/parent/progress') {
      return <ParentProgressPage />;
    }
    if (normalizedPath === '/parent/more') {
      return <ParentMorePage />;
    }
    if (normalizedPath === '/parent/consents') {
      return <ParentConsentsPage />;
    }
    if (normalizedPath === '/parent/reports') {
      return <ParentReportsPage />;
    }
  }

  if (role === 'PLATFORM_ADMIN') {
    if (normalizedPath === '/admin') {
      return <Navigate to="/admin/overview" replace />;
    }
    if (normalizedPath === '/admin/overview') {
      return <AdminOverviewPage />;
    }
    if (normalizedPath === '/admin/organizations') {
      return <AdminOrgsUsersPage />;
    }
    if (normalizedPath === '/admin/content') {
      return <AdminContentDiagnosticsPage />;
    }
    if (normalizedPath === '/admin/ai') {
      return <AdminAiMonitorPage />;
    }
    if (normalizedPath === '/admin/audit') {
      return <AdminAuditLogPage />;
    }
  }

  const section =
    role === 'ORGANIZATION'
      ? getVisibleWebNav(role, activeOrgSubRole).find(({ href }) => href === normalizedPath)
      : undefined;
  if (role === 'ORGANIZATION' && normalizedPath === '/org/courses') return <OrgCoursesPage />;
  if (role === 'ORGANIZATION') {
    const isNewCourse = normalizedPath === '/org/courses/new';
    const courseEditMatch = /^\/org\/courses\/([^/]+)\/edit$/.exec(normalizedPath);
    const lessonEditMatch = /^\/org\/courses\/([^/]+)\/lessons\/([^/]+)$/.exec(normalizedPath);
    const matchedCourseId = decodeRouteParam(courseEditMatch?.[1] ?? lessonEditMatch?.[1]);
    const matchedLessonId = decodeRouteParam(lessonEditMatch?.[2]);
    if (
      isNewCourse ||
      (matchedCourseId &&
        matchedCourseId !== 'new' &&
        (!lessonEditMatch || Boolean(matchedLessonId)))
    ) {
      return <OrgTrialEditor courseId={matchedCourseId} lessonId={matchedLessonId} />;
    }
  }
  if (
    role === 'ORGANIZATION' &&
    (normalizedPath === '/org/analytics' || normalizedPath === '/org/reports')
  )
    return <OrgAnalyticsPage />;
  if (role === 'ORGANIZATION' && normalizedPath === '/org/admissions') return <OrgAdmissionsPage />;
  if (role === 'ORGANIZATION' && normalizedPath === '/org/reviews') return <OrgReviewsPage />;
  const reviewId = /^\/org\/reviews\/([0-9a-f-]{36})$/i.exec(normalizedPath)?.[1];
  if (role === 'ORGANIZATION' && reviewId) return <OrgReviewDetailPage id={reviewId} />;
  if (role === 'ORGANIZATION' && normalizedPath === '/org/groups') return <OrgGroupsStudentsPage />;
  if (role === 'ORGANIZATION' && normalizedPath === '/org/team') return <OrgStaffPage />;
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
        <Route path="/forgot-password" element={<AuthPage page="forgot" />} />
        <Route path="/reset-password" element={<AuthPage page="reset" />} />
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
