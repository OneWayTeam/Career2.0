import type { OrgSubRole, User, UserRole } from '@career-nav/shared-types';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { OrganizationVerification } from '@/services/authRepository';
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

const workspaces = [
  ['STUDENT', '/student', '/student/diagnostic'],
  ['PARENT', '/parent', '/parent/consents'],
  ['ORGANIZATION', '/org', '/org/team'],
  ['PLATFORM_ADMIN', '/admin', '/admin/audit'],
] as const;

type Role = Exclude<UserRole, 'GUEST'>;

function authenticate(
  role: Role,
  activeOrgSubRole?: OrgSubRole,
  organizationVerification: OrganizationVerification = 'APPROVED',
) {
  const user: User = {
    id: 'test-user',
    role,
    fullName: 'Тестовый пользователь',
    email: 'account@guap.example',
    orgSubRoles: activeOrgSubRole ? [activeOrgSubRole] : [],
    activeOrgSubRole,
    organizationId: role === 'ORGANIZATION' ? 'guap' : undefined,
    emailVerified: true,
    mfaEnabled: role === 'PLATFORM_ADMIN',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };
  useAuthStore.setState({
    user,
    activeOrgSubRole,
    session: { user, source: 'mock', organizationVerification },
    status: 'authenticated',
  });
}

function CurrentPath() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="Текущий URL">{pathname + search + hash}</output>;
}

function open(path: string) {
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

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

const roleMatrix = workspaces.flatMap(([role, home]) =>
  workspaces.map(([targetRole, targetHome, nestedPath]) => ({
    role,
    home,
    path: role === targetRole ? targetHome : nestedPath,
  })),
);

test.each(roleMatrix)(
  '$role при открытии $path получает доступ только к своему кабинету',
  ({ role, home, path }) => {
    authenticate(role, role === 'ORGANIZATION' ? 'METHODIST' : undefined);
    open(path);

    expect(screen.getByLabelText('Текущий URL').textContent).toBe(home);
    const heading = role === 'ORGANIZATION' ? 'Колледж (ФПТИ) СПО ГУАП' : 'Личный кабинет';
    expect(screen.getByRole('heading', { name: heading })).toBeVisible();
    if (role !== 'ORGANIZATION') expect(screen.getByText('Тестовый пользователь')).toBeVisible();
  },
);

const orgSections = [
  'team',
  'settings',
  'courses',
  'reviews',
  'groups',
  'admissions',
  'reports',
] as const;
type OrgSection = (typeof orgSections)[number];

const authorizedSections: Record<OrgSubRole, readonly OrgSection[]> = {
  ORG_ADMIN: ['team', 'settings', 'courses', 'reviews', 'groups', 'admissions', 'reports'],
  METHODIST: ['courses'],
  TEACHER_REVIEWER: ['reviews'],
  CURATOR: ['groups'],
  ADMISSIONS_CAREER: ['admissions', 'reports'],
};

const subRoles = [
  'ORG_ADMIN',
  'METHODIST',
  'TEACHER_REVIEWER',
  'CURATOR',
  'ADMISSIONS_CAREER',
] as const;
const orgMatrix = subRoles.flatMap((subRole) => {
  const allowed = authorizedSections[subRole];
  return orgSections.map((section) => ({ subRole, section, permitted: allowed.includes(section) }));
});

test.each(orgMatrix)(
  '$subRole → /org/$section, разрешено: $permitted',
  ({ subRole, section, permitted }) => {
    authenticate('ORGANIZATION', subRole);
    const path = `/org/${section}`;
    open(path);

    expect(screen.getByLabelText('Текущий URL').textContent).toBe(path);
    const accessDenied = screen.queryByRole('heading', { name: 'Недостаточно прав' });
    if (permitted) expect(accessDenied).not.toBeInTheDocument();
    else expect(accessDenied).toBeVisible();
  },
);

test('организация без активной подроли не открывает кабинет', () => {
  authenticate('ORGANIZATION');
  open('/org');

  expect(screen.getByRole('heading', { name: 'Доступ ограничен' })).toBeVisible();
  expect(screen.queryByText('Тестовый пользователь')).not.toBeInTheDocument();
});

test.each(workspaces)(
  'гость вместо кабинета %s попадает на страницу входа',
  (_role, _home, path) => {
    useAuthStore.setState({ status: 'guest' });
    open(`${path}?source=link#details`);

    expect(screen.getByLabelText('Текущий URL').textContent).toBe('/login');
    expect(screen.getByRole('heading', { name: /^Вход$/ })).toBeVisible();
  },
);

test('организация на проверке не открывает защищённый раздел', () => {
  authenticate('ORGANIZATION', 'ORG_ADMIN', 'PENDING');
  open('/org/team');
  expect(screen.getByRole('heading', { name: 'Организация на проверке' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Сотрудники' })).not.toBeInTheDocument();
});

test.each([
  ['ORG_ADMIN', true],
  ['METHODIST', false],
  ['TEACHER_REVIEWER', false],
  ['CURATOR', false],
  ['ADMISSIONS_CAREER', true],
] as const)('аналитика в боковом меню для %s: %s', (role, allowed) => {
  authenticate('ORGANIZATION', role);
  open('/org');
  const reports = screen
    .getByRole('navigation', { name: 'Основная навигация' })
    .querySelector('a[href="/org/reports"]');
  if (allowed) expect(reports).toHaveAttribute('href', '/org/reports');
  else expect(reports).not.toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: 'Настройки аккаунта' })[0]).toHaveAttribute(
    'href',
    '/org/profile',
  );
});

test('выбор подроли действует только внутри назначенного членства', () => {
  authenticate('ORGANIZATION', 'METHODIST');
  const { session } = useAuthStore.getState();
  if (!session) throw new Error('В тесте нужна сессия организации');
  const user = { ...session.user, orgSubRoles: ['METHODIST', 'CURATOR'] as OrgSubRole[] };
  useAuthStore.setState({ user, session: { ...session, source: 'api', user } });
  useAuthStore.getState().selectOrgSubRole('ORG_ADMIN');
  expect(useAuthStore.getState().activeOrgSubRole).toBe('METHODIST');
  useAuthStore.getState().selectOrgSubRole('CURATOR');
  expect(useAuthStore.getState().session?.user.activeOrgSubRole).toBe('CURATOR');
});

test('дашборд показывает четыре показателя, а задачи на проверку видны рецензенту', () => {
  authenticate('ORGANIZATION', 'TEACHER_REVIEWER');
  open('/org/dashboard');

  expect(
    screen.getByRole('region', { name: 'Показатели организации' }).querySelectorAll('dt'),
  ).toHaveLength(4);
  expect(screen.getByRole('link', { name: /Проверить работы/ })).toHaveAttribute(
    'href',
    '/org/reviews',
  );
  expect(screen.queryByRole('link', { name: /Рассмотреть заявки/ })).not.toBeInTheDocument();
});
