import { ApiError } from '@career-nav/api-contracts';
import { canAccessRoute, getVisibleWebNav } from '@career-nav/domain';
import type { OrgSubRole, User, UserRole } from '@career-nav/shared-types';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { adminDemoData, adminRepository, resetDemoAdminState } from '@/services/adminRepository';
import type { OrganizationVerification } from '@/services/authRepository';
import { notificationsRepository } from '@/services/notificationsRepository';
import { orgDashboardRepository } from '@/services/orgDashboardRepository';
import { orgStaffRepository } from '@/services/orgStaffRepository';
import {
  type ParentChildReport,
  type ParentChildSummary,
  parentDemoData,
  parentRepository,
  resetDemoParentState,
} from '@/services/parentRepository';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { AppRouter } from './AppRouter';

vi.mock('@/config/env', () => ({
  env: {
    apiUrl: 'https://api.example/api/v1',
    dataSource: 'api',
    appName: 'Карьерный навигатор ГУАП',
  },
}));

type AuthenticatedRole = Exclude<UserRole, 'GUEST'>;

const PROHIBITED_LEGAL_REGEX = new RegExp(
  ['152', '-?\\s*фз|фз-?\\s*', '152', '|федеральн[а-яё\\w]*\\s+закон[а-яё\\w]*|ст\\.\\s*9'].join(
    '',
  ),
  'i',
);

const DEMO_FALLBACK_LEAK_MARKERS = [
  'Алексей Соколов',
  'Мария Соколова',
  '4.68',
  '4.85',
  '09.02.07',
  '10.02.05',
  'Онлайн-профпроба: Разработка веб-интерфейсов',
  'Очная смена: Киберполигон Колледжа ГУАП',
] as const;

const ADMIN_ROUTES = [
  '/admin',
  '/admin/overview',
  '/admin/organizations',
  '/admin/content',
  '/admin/ai',
  '/admin/audit',
  '/admin/settings',
] as const;

const PARENT_ROUTES = [
  '/parent',
  '/parent/overview',
  '/parent/progress',
  '/parent/reports',
  '/parent/consents',
  '/parent/more',
  '/parent/notifications',
  '/parent/settings',
] as const;

const PARENT_MAIN_ROUTES = [
  '/parent',
  '/parent/progress',
  '/parent/reports',
  '/parent/consents',
  '/parent/more',
] as const;

const ORG_BLOCKED_ROUTES = ['/org', '/org/dashboard', '/org/trials', '/org/admissions'] as const;

const STUDENT_BLOCKED_ROUTES = ['/student', '/student/diagnostics'] as const;

function authenticate(
  role: AuthenticatedRole,
  options: {
    activeOrgSubRole?: OrgSubRole;
    source?: 'api' | 'mock';
    organizationVerification?: OrganizationVerification;
  } = {},
) {
  const { activeOrgSubRole, source = 'api', organizationVerification = 'APPROVED' } = options;
  const user: User = {
    id: `test-${role.toLowerCase()}-user`,
    role,
    fullName: 'Тестовый пользователь',
    email: `${role.toLowerCase()}@guap.example`,
    orgSubRoles: activeOrgSubRole ? [activeOrgSubRole] : [],
    activeOrgSubRole,
    organizationId: role === 'ORGANIZATION' ? 'guap' : undefined,
    emailVerified: true,
    mfaEnabled: role === 'PLATFORM_ADMIN',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  useAuthStore.setState({
    user,
    activeOrgSubRole,
    session: {
      user,
      source,
      onboardingCompleted: true,
      organizationVerification,
    },
    status: 'authenticated',
    isBusy: false,
  });
}

function CurrentPath() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="Текущий URL">{pathname + search + hash}</output>;
}

function openRoute(path: string) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <ThemeProvider>
          <ToastProvider>
            <AppRouter />
            <CurrentPath />
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function spyAdminRepositories() {
  return {
    getDashboard: vi.spyOn(adminRepository, 'getDashboard'),
    listOrganizations: vi.spyOn(adminRepository, 'listOrganizations'),
    listUsers: vi.spyOn(adminRepository, 'listUsers'),
    listDiagnosticQuestions: vi.spyOn(adminRepository, 'listDiagnosticQuestions'),
    listLegalDocuments: vi.spyOn(adminRepository, 'listLegalDocuments'),
    getAiMonitor: vi.spyOn(adminRepository, 'getAiMonitor'),
    listAuditLogs: vi.spyOn(adminRepository, 'listAuditLogs'),
  };
}

function spyParentRepositories() {
  return {
    listChildren: vi.spyOn(parentRepository, 'listChildren'),
    getChildOverview: vi.spyOn(parentRepository, 'getChildOverview'),
    getChildReport: vi.spyOn(parentRepository, 'getChildReport'),
    listConsents: vi.spyOn(parentRepository, 'listConsents'),
    getMoreSummary: vi.spyOn(parentRepository, 'getMoreSummary'),
  };
}

function assertNoAdminUiRendered() {
  expect(document.querySelector('.admin-header-actions')).toBeNull();
  expect(screen.queryByTestId('admin-session-countdown')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Пульт оператора' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('heading', { name: 'Организации и пользователи' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Контент и документы' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'AI Монитор' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Журнал аудита' })).not.toBeInTheDocument();
}

function assertNoParentUiRendered() {
  expect(screen.queryByRole('heading', { name: 'Кабинет родителя' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Прогресс ребёнка' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Сводный отчёт' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Согласия родителей' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Сводка по ребёнку' })).not.toBeInTheDocument();
  expect(screen.queryByText('Алексей Соколов')).not.toBeInTheDocument();
}

function assertNoOrgUiRendered() {
  expect(
    screen.queryByRole('heading', { name: 'Колледж (ФПТИ) СПО ГУАП' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Показатели организации' })).not.toBeInTheDocument();
  expect(screen.queryByRole('list', { name: 'Реестр сотрудников' })).not.toBeInTheDocument();
}

function assertNoStudentUiRendered() {
  expect(
    screen.queryByRole('region', { name: 'Целевая траектория поступления в Колледж ГУАП' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Нави' })).not.toBeInTheDocument();
}

function assertNoDemoOrProhibitedLeakage(rawSecrets: readonly string[] = []) {
  const bodyText = document.body.textContent ?? '';
  for (const marker of DEMO_FALLBACK_LEAK_MARKERS) {
    expect(bodyText).not.toContain(marker);
  }
  for (const secret of rawSecrets) {
    expect(bodyText).not.toContain(secret);
  }
  expect(PROHIBITED_LEGAL_REGEX.test(bodyText)).toBe(false);
}

function createUnlinkedChildSummary(studentId: string): ParentChildSummary {
  return {
    linkId: `stale-link-${studentId}`,
    studentId,
    status: 'ACTIVE',
    linkedAt: '2026-09-01T10:00:00.000Z',
    visibilityScope: {
      canViewDiagnostics: true,
      canViewTrials: true,
      canViewRoadmap: true,
    },
    student: {
      id: studentId,
      fullName: 'Олег Кузнецов',
      email: 'oleg@guap.example',
      educationStage: 'SCHOOL_9',
      gradeOrCourse: '9 класс',
      city: 'Санкт-Петербург',
      gpa: null,
      enrollmentStatus: 'NOT_APPLIED',
      xp: 0,
      level: 1,
    },
  };
}

function createCustomLinkedChildAndReport(): {
  child: ParentChildSummary;
  report: ParentChildReport;
} {
  const baseReport = structuredClone(parentDemoData.getReport('demo-student-alexey'));
  const child: ParentChildSummary = {
    linkId: 'link-darya-1',
    studentId: 'student-darya-1',
    status: 'ACTIVE',
    linkedAt: '2026-09-01T10:00:00.000Z',
    visibilityScope: {
      canViewDiagnostics: true,
      canViewTrials: true,
      canViewRoadmap: true,
    },
    student: {
      id: 'student-darya-1',
      fullName: 'Дарья Иванова',
      email: 'darya@guap.example',
      educationStage: 'SCHOOL_9',
      gradeOrCourse: '9 класс',
      city: 'Санкт-Петербург',
      gpa: 4.91,
      enrollmentStatus: 'NOT_APPLIED',
      xp: 640,
      level: 4,
    },
  };

  const report: ParentChildReport = {
    ...baseReport,
    student: {
      ...child.student,
      baseGrade: 'GRADE_9',
      streakDays: 9,
    },
    targetSpecialty: baseReport.targetSpecialty
      ? {
          ...baseReport.targetSpecialty,
          id: 'spec-15-02-10',
          code: '15.02.10',
          title: 'Мехатроника и робототехника',
        }
      : null,
    roadmapSummary: baseReport.roadmapSummary
      ? {
          ...baseReport.roadmapSummary,
          currentGoalTitle: 'Поступление в Колледж ГУАП на 15.02.10',
        }
      : null,
    trialsSummary: baseReport.trialsSummary
      ? {
          ...baseReport.trialsSummary,
          items: baseReport.trialsSummary.items.map((item, idx) => ({
            ...item,
            id: `darya-trial-${idx}`,
            title: idx === 0 ? 'Робототехнический практикум' : 'Сборка датчиков',
          })),
        }
      : null,
    diagnosticsSummary: baseReport.diagnosticsSummary
      ? {
          ...baseReport.diagnosticsSummary,
          recommendedSpecialties: [
            {
              id: 'spec-15-02-10',
              code: '15.02.10',
              title: 'Мехатроника и робототехника',
              instituteName: 'Колледж (ФПТИ) СПО ГУАП',
              organizationName: 'ГУАП',
              level: 'SPO',
              passingGpa: 4.35,
              budgetPlaces: 40,
              paidPlaces: 20,
            },
          ],
        }
      : null,
    recommendations: [
      {
        id: 'rec-darya-1',
        category: 'GPA',
        priority: 'MEDIUM',
        title: 'Сохранить высокий балл аттестата для 15.02.10',
        description: 'Текущий балл 4.91 уверенно превышает ориентир приёмной кампании.',
        timeframe: 'До старта приёма',
        actionRoute: null,
      },
    ],
  };

  return { child, report };
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  resetDemoAdminState();
  resetDemoParentState();
  queryClient.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  resetDemoAdminState();
  resetDemoParentState();
  queryClient.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('@career-nav/domain RBAC matrix across all roles for /parent/* and /admin/*', () => {
  const roleSubjects: ReadonlyArray<{
    label: string;
    role: UserRole;
    subRole?: OrgSubRole;
  }> = [
    { label: 'GUEST', role: 'GUEST' },
    { label: 'STUDENT', role: 'STUDENT' },
    { label: 'PARENT', role: 'PARENT' },
    { label: 'ORGANIZATION (ORG_ADMIN)', role: 'ORGANIZATION', subRole: 'ORG_ADMIN' },
    { label: 'ORGANIZATION (METHODIST)', role: 'ORGANIZATION', subRole: 'METHODIST' },
    { label: 'ORGANIZATION (no subRole)', role: 'ORGANIZATION', subRole: undefined },
    { label: 'PLATFORM_ADMIN', role: 'PLATFORM_ADMIN' },
  ];

  const parentMatrixCases = roleSubjects.flatMap((subject) =>
    PARENT_ROUTES.map((path) => ({
      ...subject,
      path,
      expected: subject.role === 'PARENT',
    })),
  );

  test.each(parentMatrixCases)(
    'canAccessRoute($label, $path) === $expected',
    ({ role, subRole, path, expected }) => {
      expect(canAccessRoute(role, subRole, path)).toBe(expected);
    },
  );

  const adminMatrixCases = roleSubjects.flatMap((subject) =>
    ADMIN_ROUTES.map((path) => ({
      ...subject,
      path,
      expected: subject.role === 'PLATFORM_ADMIN',
    })),
  );

  test.each(adminMatrixCases)(
    'canAccessRoute($label, $path) === $expected',
    ({ role, subRole, path, expected }) => {
      expect(canAccessRoute(role, subRole, path)).toBe(expected);
    },
  );

  test('PARENT and PLATFORM_ADMIN are strictly denied /org/* and /student/* routes in domain matrix', () => {
    const crossPaths = [...ORG_BLOCKED_ROUTES, '/org/team', ...STUDENT_BLOCKED_ROUTES];
    for (const path of crossPaths) {
      expect(canAccessRoute('PARENT', undefined, path)).toBe(false);
      expect(canAccessRoute('PLATFORM_ADMIN', undefined, path)).toBe(false);
    }
  });

  test('getVisibleWebNav exposes strictly role-scoped hrefs without cross-role leakage', () => {
    const parentHrefs = getVisibleWebNav('PARENT').map((item) => item.href);
    expect(parentHrefs.length).toBeGreaterThan(0);
    expect(parentHrefs.every((href) => href.startsWith('/parent'))).toBe(true);

    const adminHrefs = getVisibleWebNav('PLATFORM_ADMIN').map((item) => item.href);
    expect(adminHrefs.length).toBeGreaterThan(0);
    expect(adminHrefs.every((href) => href.startsWith('/admin'))).toBe(true);

    const studentHrefs = getVisibleWebNav('STUDENT').map((item) => item.href);
    expect(
      studentHrefs.some((href) => href.startsWith('/parent') || href.startsWith('/admin')),
    ).toBe(false);

    for (const subRole of ['ORG_ADMIN', 'METHODIST'] as const) {
      const orgHrefs = getVisibleWebNav('ORGANIZATION', subRole).map((item) => item.href);
      expect(orgHrefs.every((href) => href.startsWith('/org'))).toBe(true);
    }
  });
});

describe('1. Parent cross-role route blocking via AppRouter', () => {
  const parentBlockedPaths = [
    ...ADMIN_ROUTES,
    ...ORG_BLOCKED_ROUTES,
    ...STUDENT_BLOCKED_ROUTES,
  ] as const;

  test.each(parentBlockedPaths)(
    'PARENT attempting %s is redirected cleanly to /parent with zero admin/org/student UI or API calls',
    async (blockedPath) => {
      authenticate('PARENT');
      vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
      vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([]);
      const adminSpies = spyAdminRepositories();
      const orgDashboardSpy = vi.spyOn(orgDashboardRepository, 'get');
      const orgStaffSpy = vi.spyOn(orgStaffRepository, 'list');

      openRoute(blockedPath);

      expect(screen.getByLabelText('Текущий URL').textContent).toBe('/parent');
      expect(await screen.findByRole('heading', { name: 'Кабинет родителя' })).toBeVisible();
      assertNoAdminUiRendered();
      assertNoOrgUiRendered();
      assertNoStudentUiRendered();

      for (const spy of Object.values(adminSpies)) {
        expect(spy).not.toHaveBeenCalled();
      }
      expect(orgDashboardSpy).not.toHaveBeenCalled();
      expect(orgStaffSpy).not.toHaveBeenCalled();
    },
  );
});

describe('2. Student, Organization, Platform Admin and Guest cross-role route blocking', () => {
  const studentBlockedPaths = [...ADMIN_ROUTES, ...PARENT_MAIN_ROUTES] as const;

  test.each(studentBlockedPaths)(
    'STUDENT attempting %s is redirected to /student with zero admin/parent UI or API calls',
    (blockedPath) => {
      authenticate('STUDENT');
      vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
      const adminSpies = spyAdminRepositories();
      const parentSpies = spyParentRepositories();

      openRoute(blockedPath);

      expect(screen.getByLabelText('Текущий URL').textContent).toBe('/student');
      expect(screen.getByRole('button', { name: /Меню аккаунта:/ })).toBeVisible();
      expect(screen.getByRole('link', { name: 'Нави' })).toBeVisible();
      assertNoAdminUiRendered();
      assertNoParentUiRendered();

      for (const spy of [...Object.values(adminSpies), ...Object.values(parentSpies)]) {
        expect(spy).not.toHaveBeenCalled();
      }
    },
  );

  const orgSubRoles: readonly OrgSubRole[] = ['ORG_ADMIN', 'METHODIST'];
  const orgBlockedCases = orgSubRoles.flatMap((subRole) =>
    [...ADMIN_ROUTES, ...PARENT_MAIN_ROUTES].map((blockedPath) => ({
      subRole,
      blockedPath,
    })),
  );

  test.each(orgBlockedCases)(
    'ORGANIZATION ($subRole) attempting $blockedPath is redirected to /org with zero admin/parent UI or API calls',
    async ({ subRole, blockedPath }) => {
      authenticate('ORGANIZATION', { activeOrgSubRole: subRole });
      vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
      vi.spyOn(orgDashboardRepository, 'get').mockResolvedValue({
        organization: { fullName: 'Колледж ГУАП', verificationStatus: 'APPROVED' },
        activeStudents: 15,
        pendingReviews: 2,
        publishedTrials: 3,
        admissionApplications: 4,
      });
      const adminSpies = spyAdminRepositories();
      const parentSpies = spyParentRepositories();

      openRoute(blockedPath);

      expect(screen.getByLabelText('Текущий URL').textContent).toBe('/org');
      expect(await screen.findByRole('heading', { name: 'Колледж ГУАП' })).toBeVisible();
      assertNoAdminUiRendered();
      assertNoParentUiRendered();

      for (const spy of [...Object.values(adminSpies), ...Object.values(parentSpies)]) {
        expect(spy).not.toHaveBeenCalled();
      }
    },
  );

  const adminBlockedPaths = [
    ...PARENT_MAIN_ROUTES,
    ...ORG_BLOCKED_ROUTES,
    '/org/team',
    ...STUDENT_BLOCKED_ROUTES,
  ] as const;

  test.each(adminBlockedPaths)(
    'PLATFORM_ADMIN attempting %s is redirected to /admin/overview with zero parent/org/student UI or API calls',
    async (blockedPath) => {
      authenticate('PLATFORM_ADMIN');
      vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
      vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(adminDemoData.getDashboard());
      const parentSpies = spyParentRepositories();
      const orgDashboardSpy = vi.spyOn(orgDashboardRepository, 'get');
      const orgStaffSpy = vi.spyOn(orgStaffRepository, 'list');

      openRoute(blockedPath);

      expect(screen.getByLabelText('Текущий URL').textContent).toBe('/admin/overview');
      expect(await screen.findByRole('heading', { name: 'Пульт оператора' })).toBeVisible();
      assertNoParentUiRendered();
      assertNoOrgUiRendered();
      assertNoStudentUiRendered();

      for (const spy of Object.values(parentSpies)) {
        expect(spy).not.toHaveBeenCalled();
      }
      expect(orgDashboardSpy).not.toHaveBeenCalled();
      expect(orgStaffSpy).not.toHaveBeenCalled();
    },
  );

  const guestProtectedPaths = [...PARENT_MAIN_ROUTES, ...ADMIN_ROUTES] as const;

  test.each(guestProtectedPaths)(
    'unauthenticated GUEST attempting %s is redirected to /login with zero parent/admin UI or API calls',
    (protectedPath) => {
      useAuthStore.setState({ status: 'guest', user: null, session: null });
      const adminSpies = spyAdminRepositories();
      const parentSpies = spyParentRepositories();

      openRoute(protectedPath);

      expect(screen.getByLabelText('Текущий URL').textContent).toBe('/login');
      expect(screen.getByRole('heading', { name: /^Вход$/ })).toBeVisible();
      assertNoAdminUiRendered();
      assertNoParentUiRendered();

      for (const spy of [...Object.values(adminSpies), ...Object.values(parentSpies)]) {
        expect(spy).not.toHaveBeenCalled();
      }
    },
  );
});

describe('3. Unlinked child 403 / 404 error handling without data leakage', () => {
  const unlinkedErrorCases = [
    {
      statusCode: 403 as const,
      code: 'FORBIDDEN' as const,
      rawServerMessage:
        'Forbidden: student unlinked-student-secret-403 belongs to another guardian',
      expectedDescription:
        'Доступ к профилю ученика ограничен. Проверьте подключение профиля ребёнка в кабинете.',
      expectedReportDescription: 'Недостаточно прав для выполнения этого действия.',
    },
    {
      statusCode: 404 as const,
      code: 'NOT_FOUND' as const,
      rawServerMessage: 'Not Found: student unlinked-student-secret-404 does not exist',
      expectedDescription: 'Профиль ученика не найден или связь с ним была отозвана.',
      expectedReportDescription:
        'Документ или запись не найдены. Обновите страницу и повторите попытку.',
    },
  ] as const;

  test.each(unlinkedErrorCases)(
    'ParentReportsPage handles $statusCode ($code) with clean ErrorState and zero demo/metric leakage',
    async ({ statusCode, code, rawServerMessage, expectedReportDescription }) => {
      const unlinkedId = `unlinked-student-secret-${statusCode}`;
      authenticate('PARENT');
      vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
      vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([
        createUnlinkedChildSummary(unlinkedId),
      ]);
      const reportSpy = vi.spyOn(parentRepository, 'getChildReport').mockRejectedValue(
        new ApiError({
          code,
          statusCode,
          message: rawServerMessage,
        }),
      );

      openRoute('/parent/reports');

      const errorHeading = await screen.findByRole('heading', {
        name: 'Не удалось сформировать сводный отчёт',
      });
      const alert = errorHeading.closest('[role="alert"]');
      expect(alert).not.toBeNull();
      expect(errorHeading).toBeVisible();
      expect(within(alert as HTMLElement).getByText(expectedReportDescription)).toBeVisible();
      expect(screen.getByRole('button', { name: 'Повторить' })).toBeVisible();
      expect(reportSpy).toHaveBeenCalledTimes(1);
      expect(reportSpy).toHaveBeenCalledWith(unlinkedId, expect.anything());

      expect(
        screen.queryByRole('heading', { name: 'Целевая специальность и условия приёма' }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Средний балл аттестата')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Распечатать отчёт' })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Маршрут подготовки' })).not.toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'Диагностика и профиль навыков' }),
      ).not.toBeInTheDocument();

      assertNoDemoOrProhibitedLeakage([unlinkedId, rawServerMessage]);
    },
  );

  test.each(unlinkedErrorCases)(
    'ParentDashboardPage handles $statusCode ($code) with clean ErrorState and zero demo/metric leakage',
    async ({ statusCode, code, rawServerMessage, expectedDescription }) => {
      const unlinkedId = `unlinked-student-secret-${statusCode}`;
      authenticate('PARENT');
      vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
      vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([
        createUnlinkedChildSummary(unlinkedId),
      ]);
      const overviewSpy = vi.spyOn(parentRepository, 'getChildOverview').mockRejectedValue(
        new ApiError({
          code,
          statusCode,
          message: rawServerMessage,
        }),
      );

      openRoute('/parent');

      const errorHeading = await screen.findByRole('heading', {
        name: 'Не удалось загрузить кабинет родителя',
      });
      const alert = errorHeading.closest('[role="alert"]');
      expect(alert).not.toBeNull();
      expect(errorHeading).toBeVisible();
      expect(within(alert as HTMLElement).getByText(expectedDescription)).toBeVisible();
      expect(screen.getByRole('button', { name: 'Повторить' })).toBeVisible();
      expect(overviewSpy).toHaveBeenCalledTimes(1);
      expect(overviewSpy).toHaveBeenCalledWith(unlinkedId, expect.anything());

      expect(screen.queryByRole('region', { name: 'Сводка по ребёнку' })).not.toBeInTheDocument();
      expect(screen.queryByText('Средний балл аттестата')).not.toBeInTheDocument();
      expect(screen.queryByText('Прогресс маршрута')).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Активные профпробы' })).not.toBeInTheDocument();

      assertNoDemoOrProhibitedLeakage([unlinkedId, rawServerMessage]);
    },
  );

  test.each(unlinkedErrorCases)(
    'ParentProgressPage handles $statusCode ($code) with clean ErrorState and zero demo/metric leakage',
    async ({ statusCode, code, rawServerMessage, expectedDescription }) => {
      const unlinkedId = `unlinked-student-secret-${statusCode}`;
      authenticate('PARENT');
      vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
      vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([
        createUnlinkedChildSummary(unlinkedId),
      ]);
      const overviewSpy = vi.spyOn(parentRepository, 'getChildOverview').mockRejectedValue(
        new ApiError({
          code,
          statusCode,
          message: rawServerMessage,
        }),
      );

      openRoute('/parent/progress');

      const errorHeading = await screen.findByRole('heading', {
        name: 'Не удалось загрузить прогресс ребёнка',
      });
      const alert = errorHeading.closest('[role="alert"]');
      expect(alert).not.toBeNull();
      expect(errorHeading).toBeVisible();
      expect(within(alert as HTMLElement).getByText(expectedDescription)).toBeVisible();
      expect(screen.getByRole('button', { name: 'Повторить' })).toBeVisible();
      expect(overviewSpy).toHaveBeenCalledTimes(1);
      expect(overviewSpy).toHaveBeenCalledWith(unlinkedId, expect.anything());

      expect(
        screen.queryByRole('tablist', { name: 'Разделы прогресса ребёнка' }),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Итоги диагностики' })).not.toBeInTheDocument();
      expect(screen.queryByText('Профильные навыки')).not.toBeInTheDocument();
      expect(screen.queryByText('Рекомендованные специальности')).not.toBeInTheDocument();

      assertNoDemoOrProhibitedLeakage([unlinkedId, rawServerMessage]);
    },
  );

  test('switching from a valid child to a revoked/unlinked child on /parent/reports clears prior child metrics and renders 403 ErrorState', async () => {
    const user = userEvent.setup();
    const { child: linkedChild, report: linkedReport } = createCustomLinkedChildAndReport();
    const revokedChild = createUnlinkedChildSummary('revoked-student-403');

    authenticate('PARENT');
    vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([linkedChild, revokedChild]);
    vi.spyOn(parentRepository, 'setActiveChild').mockResolvedValue(undefined);
    vi.spyOn(parentRepository, 'getChildReport').mockImplementation(async (studentId) => {
      if (studentId === linkedChild.studentId) {
        return linkedReport;
      }
      throw new ApiError({
        code: 'FORBIDDEN',
        statusCode: 403,
        message: 'Forbidden: parent link revoked for revoked-student-403',
      });
    });

    openRoute('/parent/reports');

    expect(
      await screen.findByRole('heading', { name: 'Мехатроника и робототехника' }),
    ).toBeVisible();
    expect(screen.getAllByText('15.02.10').length).toBeGreaterThan(0);

    const switcher = within(screen.getByRole('region', { name: 'Выбор ребёнка' }));
    await user.click(switcher.getByRole('button', { name: /Олег Кузнецов/ }));

    const errorHeading = await screen.findByRole('heading', {
      name: 'Не удалось сформировать сводный отчёт',
    });
    const alert = errorHeading.closest('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(errorHeading).toBeVisible();
    expect(
      within(alert as HTMLElement).getByText('Недостаточно прав для выполнения этого действия.'),
    ).toBeVisible();

    expect(screen.queryByText('Мехатроника и робототехника')).not.toBeInTheDocument();
    expect(screen.queryByText('15.02.10')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Распечатать отчёт' })).not.toBeInTheDocument();
    assertNoDemoOrProhibitedLeakage(['revoked-student-403']);
  });

  test('stale unlinked selectedChildId in store with empty listChildren resets cleanly without demo fallback leakage', async () => {
    authenticate('PARENT');
    useAppStore.getState().setSelectedChild('tampered-foreign-student-id');
    vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([]);
    vi.spyOn(parentRepository, 'getChildReport').mockRejectedValue(
      new ApiError({
        code: 'FORBIDDEN',
        statusCode: 403,
        message: 'Forbidden: tampered-foreign-student-id',
      }),
    );

    openRoute('/parent/reports');

    expect(await screen.findByRole('heading', { name: 'Отчёты пока недоступны' })).toBeVisible();
    await waitFor(() => {
      expect(useAppStore.getState().selectedChildId).toBeNull();
    });
    assertNoDemoOrProhibitedLeakage(['tampered-foreign-student-id']);
  });
});
