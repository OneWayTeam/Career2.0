import type { OrgSubRole, User, UserRole } from '@career-nav/shared-types';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { resetDemoAdminState } from '@/services/adminRepository';
import type { OrganizationVerification } from '@/services/authRepository';
import { orgDashboardRepository } from '@/services/orgDashboardRepository';
import { orgStaffRepository } from '@/services/orgStaffRepository';
import { notificationsRepository } from '@/services/notificationsRepository';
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

function useApiSession() {
  const { session } = useAuthStore.getState();
  if (!session) throw new Error('В тесте нужна сессия организации');
  useAuthStore.setState({ session: { ...session, source: 'api' } });
  vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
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
  resetDemoAdminState();
  queryClient.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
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
  async ({ role, home, path }) => {
    authenticate(role, role === 'ORGANIZATION' ? 'METHODIST' : undefined);
    open(path);

    const expectedHome = role === 'PLATFORM_ADMIN' ? '/admin/overview' : home;
    expect(screen.getByLabelText('Текущий URL').textContent).toBe(expectedHome);
    const heading =
      role === 'ORGANIZATION'
        ? 'Колледж (ФПТИ) СПО ГУАП'
        : role === 'PARENT'
          ? 'Кабинет родителя'
          : role === 'STUDENT'
            ? 'Информационные системы и программирование'
            : 'Пульт оператора';
    expect(await screen.findByRole('heading', { name: heading })).toBeVisible();
  },
);

const orgSections = [
  'team',
  'settings',
  'courses',
  'reviews',
  'groups',
  'admissions',
  'analytics',
] as const;
type OrgSection = (typeof orgSections)[number];

const authorizedSections: Record<OrgSubRole, readonly OrgSection[]> = {
  ORG_ADMIN: ['team', 'settings', 'courses', 'reviews', 'groups', 'admissions', 'analytics'],
  METHODIST: ['courses'],
  TEACHER_REVIEWER: ['reviews'],
  CURATOR: ['groups'],
  ADMISSIONS_CAREER: ['admissions', 'analytics'],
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

test('организация без назначенных подролей не открывает кабинет', () => {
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
  useApiSession();
  const dashboard = vi.spyOn(orgDashboardRepository, 'get');
  open('/org/dashboard');
  expect(dashboard).not.toHaveBeenCalled();
  expect(screen.queryByRole('region', { name: 'Показатели организации' })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Организация на проверке' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Сотрудники' })).not.toBeInTheDocument();
});

test.each(subRoles)('боковое меню %s содержит только разрешённые ссылки', (role) => {
  authenticate('ORGANIZATION', role);
  open('/org');
  const sidebar = screen.getByRole('navigation', { name: 'Основная навигация' });
  const hrefs = within(sidebar)
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'));
  const expected = [
    '/org/dashboard',
    ...authorizedSections[role].map((section) => `/org/${section}`),
  ];
  if (role !== 'ORG_ADMIN') expected.push('/org/profile');
  expect(hrefs.sort()).toEqual(expected.sort());
});

function authenticateWithMultipleSubRoles() {
  authenticate('ORGANIZATION', 'METHODIST');
  const { session } = useAuthStore.getState();
  if (!session) throw new Error('В тесте нужна сессия организации');
  const user: User = { ...session.user, orgSubRoles: ['METHODIST', 'CURATOR'] };
  useAuthStore.setState({ user, session: { ...session, user } });
}

test('меню объединяет назначенные подроли без переключателя и дубликатов', () => {
  authenticateWithMultipleSubRoles();
  open('/org');

  const nav = within(screen.getByRole('navigation', { name: 'Основная навигация' }));
  const hrefs = nav.getAllByRole('link').map((link) => link.getAttribute('href'));
  expect(hrefs).toEqual(['/org/dashboard', '/org/courses', '/org/groups', '/org/profile']);
  expect(screen.queryByLabelText('Активная подроль')).not.toBeInTheDocument();
});

test('поиск показывает все доступные разделы и открывает результат с клавиатуры', () => {
  authenticate('ORGANIZATION', 'ORG_ADMIN');
  open('/org');
  const trigger = screen.getByRole('button', { name: 'Поиск по разделам' });
  fireEvent.click(trigger);
  const input = screen.getByRole('combobox', { name: 'Запрос для поиска по разделам' });
  expect(input).toHaveFocus();
  const results = within(screen.getByRole('listbox', { name: 'Результаты поиска' }));
  expect(results.getAllByRole('option')).toHaveLength(8);
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(trigger).toHaveFocus();

  fireEvent.click(trigger);
  const reopened = screen.getByRole('combobox', { name: 'Запрос для поиска по разделам' });
  fireEvent.change(reopened, { target: { value: 'аналитика' } });
  fireEvent.keyDown(reopened, { key: 'ArrowDown' });
  expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Аналитика');
  fireEvent.keyDown(reopened, { key: 'Enter' });
  expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/org/analytics');
});

test('дашборд показывает четыре показателя, а задачи на проверку видны рецензенту', () => {
  authenticate('ORGANIZATION', 'TEACHER_REVIEWER');
  open('/org/dashboard');

  const metrics = within(screen.getByRole('region', { name: 'Показатели организации' }));
  expect(metrics.getAllByRole('term').map((term) => term.textContent)).toEqual([
    'Активные школьники в профпробах',
    'Работы на проверке',
    'Опубликованные профпробы',
    'Заявки на поступление',
  ]);
  for (const value of ['37', '8', '5', '12'])
    expect(metrics.getByText(value, { exact: true })).toBeVisible();
  expect(screen.getByRole('link', { name: /Проверить работы/ })).toHaveAttribute(
    'href',
    '/org/reviews',
  );
  expect(screen.queryByRole('link', { name: /Рассмотреть заявки/ })).not.toBeInTheDocument();
});

function installNativeDialogMethods() {
  const panel = HTMLDialogElement.prototype;
  const show = Object.getOwnPropertyDescriptor(panel, 'showModal');
  const close = Object.getOwnPropertyDescriptor(panel, 'close');
  Object.defineProperties(panel, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  return () => {
    cleanup();
    if (show) Object.defineProperty(panel, 'showModal', show);
    else Reflect.deleteProperty(panel, 'showModal');
    if (close) Object.defineProperty(panel, 'close', close);
    else Reflect.deleteProperty(panel, 'close');
  };
}

test('реестр ищет по имени и email, применяет фильтр и сбрасывает пустой результат', () => {
  authenticate('ORGANIZATION', 'ORG_ADMIN');
  open('/org/team');

  const list = within(screen.getByRole('list', { name: 'Реестр сотрудников' }));
  const search = screen.getByRole('searchbox');
  fireEvent.change(search, { target: { value: 'ОРЛОВ' } });
  expect(list.getAllByRole('listitem')).toHaveLength(1);
  expect(list.getByText('Дмитрий Орлов')).toBeVisible();

  fireEvent.change(search, { target: { value: 'OLGA@' } });
  expect(list.getByText('Ольга Соколова')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /^Методист$/ }));
  expect(screen.getByRole('heading', { name: 'Сотрудники не найдены' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Сбросить поиск и фильтры' }));
  expect(search).toHaveValue('');
  expect(
    within(screen.getByRole('list', { name: 'Реестр сотрудников' })).getAllByRole('listitem'),
  ).toHaveLength(4);
});

test('приглашение передаёт имя, адрес и подроли, пустой набор не отправляется', async () => {
  const restore = installNativeDialogMethods();
  authenticate('ORGANIZATION', 'ORG_ADMIN');
  useApiSession();
  vi.spyOn(orgStaffRepository, 'list').mockResolvedValue([]);
  const invite = vi
    .spyOn(orgStaffRepository, 'invite')
    .mockResolvedValue({ inviteToken: 'test-addressed-invite' });

  try {
    open('/org/team');
    fireEvent.click(screen.getByRole('button', { name: 'Пригласить сотрудника' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('Имя и фамилия'), {
      target: { value: 'Новый сотрудник' },
    });
    fireEvent.change(dialog.getByLabelText('Электронная почта'), {
      target: { value: 'NEW@EXAMPLE.TEST' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'Создать приглашение' }));
    expect(dialog.getByText('Выберите хотя бы одну подроль')).toBeVisible();
    expect(invite).not.toHaveBeenCalled();

    fireEvent.click(dialog.getByRole('checkbox', { name: 'Методист' }));
    fireEvent.click(dialog.getByRole('checkbox', { name: 'Куратор' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Создать приглашение' }));
    await waitFor(() =>
      expect(dialog.getByLabelText('Ссылка на приглашение')).toHaveAttribute(
        'value',
        expect.stringMatching(/#test-addressed-invite$/),
      ),
    );
    expect(invite).toHaveBeenCalledWith('guap', {
      fullName: 'Новый сотрудник',
      email: 'new@example.test',
      subRoles: ['METHODIST', 'CURATOR'],
    });
  } finally {
    restore();
  }
});

test('редактирование запрещает снять все подроли и обновляет строку после сохранения', () => {
  const restore = installNativeDialogMethods();
  try {
    authenticate('ORGANIZATION', 'ORG_ADMIN');
    open('/org/team');
    const row = screen.getByText('Дмитрий Орлов').closest('li');
    if (!row) throw new Error('В тесте нужна строка сотрудника');
    fireEvent.click(within(row).getByRole('button', { name: 'Изменить подроли' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.click(dialog.getByRole('checkbox', { name: 'Методист' }));
    fireEvent.click(dialog.getByRole('checkbox', { name: 'Преподаватель-рецензент' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Сохранить' }));
    expect(dialog.getByText('Выберите хотя бы одну подроль')).toBeVisible();

    fireEvent.click(dialog.getByRole('checkbox', { name: 'Куратор' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Сохранить' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(row).getByText('Куратор')).toBeVisible();
    expect(within(row).queryByText('Методист')).not.toBeInTheDocument();
  } finally {
    restore();
  }
});

test('дашборд отображает показатели из API и учитывает права приёмной кампании', async () => {
  authenticate('ORGANIZATION', 'ADMISSIONS_CAREER');
  useApiSession();
  const fetchDashboard = vi.spyOn(orgDashboardRepository, 'get').mockResolvedValue({
    organization: { fullName: 'Колледж ГУАП', verificationStatus: 'APPROVED' },
    activeStudents: 31,
    pendingReviews: 6,
    publishedTrials: 4,
    admissionApplications: 10,
  });
  open('/org/dashboard');

  expect(await screen.findByRole('heading', { name: 'Колледж ГУАП' })).toBeVisible();
  expect(fetchDashboard).toHaveBeenCalledWith('guap', expect.any(AbortSignal));
  const metrics = within(screen.getByRole('region', { name: 'Показатели организации' }));
  for (const value of ['31', '6', '4', '10'])
    expect(metrics.getByText(value, { exact: true })).toBeVisible();
  expect(screen.getByRole('link', { name: /Рассмотреть заявки на поступление/ })).toHaveAttribute(
    'href',
    '/org/admissions',
  );
  expect(screen.queryByRole('link', { name: /Проверить работы/ })).not.toBeInTheDocument();
});

test('отключение требует подтверждения и защищает последнего администратора', () => {
  const restore = installNativeDialogMethods();
  try {
    authenticate('ORGANIZATION', 'ORG_ADMIN');
    open('/org/team');
    const list = within(screen.getByRole('list', { name: 'Реестр сотрудников' }));
    const byName = (name: string) => {
      const row = list.getByText(name, { exact: true }).closest('li');
      if (!row) throw new Error('В тесте нужна строка сотрудника');
      return within(row);
    };
    fireEvent.click(byName('Марина Волкова').getByRole('button', { name: 'Отключить доступ' }));
    expect(screen.getByRole('button', { name: 'Подтвердить отключение' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /^Закрыть$/ }));

    const methodist = byName('Дмитрий Орлов');
    fireEvent.click(methodist.getByRole('button', { name: 'Отключить доступ' }));
    expect(methodist.getByText('Активен')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить отключение' }));
    expect(methodist.getByText('Отключён')).toBeVisible();
  } finally {
    restore();
  }
});

test('созданное приглашение сразу появляется в реестре со статусом Ожидает и его можно отозвать', () => {
  const restore = installNativeDialogMethods();
  try {
    authenticate('ORGANIZATION', 'ORG_ADMIN');
    open('/org/team');
    fireEvent.click(screen.getByRole('button', { name: 'Пригласить сотрудника' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('Имя и фамилия'), {
      target: { value: 'Елена Новикова' },
    });
    fireEvent.change(dialog.getByLabelText('Электронная почта'), {
      target: { value: 'elena@example.test' },
    });
    fireEvent.click(dialog.getByRole('checkbox', { name: 'Куратор' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Создать приглашение' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Готово' }));

    const list = within(screen.getByRole('list', { name: 'Реестр сотрудников' }));
    const invitedRow = list.getByText('Елена Новикова').closest('li');
    if (!invitedRow) throw new Error('Ожидалась строка нового приглашённого сотрудника');
    expect(within(invitedRow).getByText('Ожидает')).toBeVisible();

    fireEvent.click(within(invitedRow).getByRole('button', { name: 'Отозвать приглашение' }));
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить отзыв' }));
    expect(list.queryByText('Елена Новикова')).not.toBeInTheDocument();
  } finally {
    restore();
  }
});

test.each(['/org/courses', '/org/groups'])(
  'прямой переход %s учитывает весь список назначенных подролей',
  (path) => {
    authenticateWithMultipleSubRoles();
    open(path);
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent(path);
    expect(screen.queryByRole('heading', { name: 'Недостаточно прав' })).not.toBeInTheDocument();
  },
);

test('несколько подролей не дают доступ за пределами их полномочий', () => {
  authenticateWithMultipleSubRoles();
  open('/org/team');
  expect(screen.getByRole('heading', { name: 'Недостаточно прав' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Сотрудники' })).not.toBeInTheDocument();
});

test('страница приглашения показывает смену аккаунта при несовпадении email и форму регистрации для гостя', async () => {
  const token = 'abcdefghijklmnop123456';
  vi.spyOn(orgStaffRepository, 'preview').mockResolvedValue({
    organizationName: 'Колледж ГУАП',
    recipientEmail: 'invited@guap.example',
    recipientName: 'Иван Петров',
    subRoles: ['CURATOR'],
  });

  authenticate('STUDENT');
  useApiSession();
  open(`/org-invitation#${token}`);

  expect(await screen.findByText(/Приглашение адресовано на invited@guap\.example/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Принять приглашение' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Выйти и сменить аккаунт' })).toBeEnabled();

  cleanup();
  useAuthStore.setState({
    ...useAuthStore.getInitialState(),
    status: 'guest',
  });
  open(`/org-invitation#${token}`);

  expect(
    await screen.findByRole('button', { name: 'Создать аккаунт и принять приглашение' }),
  ).toBeVisible();
  expect(screen.getByLabelText('Электронная почта')).toHaveValue('invited@guap.example');
  expect(screen.getByRole('link', { name: 'Войти' })).toHaveAttribute('href', '/login');
});

test('разделы /org/settings, /org/profile и /org/notifications открывают реальные страницы вместо заглушек', () => {
  authenticate('ORGANIZATION', 'ORG_ADMIN');
  open('/org/settings');
  expect(screen.queryByText('Этот раздел ещё не подключён к веб-кабинету')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /Настройки/ })).toBeVisible();

  cleanup();
  authenticate('ORGANIZATION', 'METHODIST');
  open('/org/profile');
  expect(screen.getByRole('heading', { name: /Настройки/ })).toBeVisible();

  cleanup();
  authenticate('ORGANIZATION', 'METHODIST');
  open('/org/notifications');
  expect(screen.getByRole('heading', { name: /Уведомления/ })).toBeVisible();
});

test('разделы /parent/reports и /parent/consents открывают реальные страницы вместо заглушек', async () => {
  authenticate('PARENT');
  open('/parent/reports');
  expect(screen.queryByText('Этот раздел ещё не подключён к веб-кабинету')).not.toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: 'Сводный отчёт' })).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Распечатать отчёт' })).toBeVisible();

  cleanup();
  authenticate('PARENT');
  open('/parent/consents');
  expect(screen.queryByText('Этот раздел ещё не подключён к веб-кабинету')).not.toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: 'Согласия родителей' })).toBeVisible();
  expect(await screen.findByRole('tab', { name: /Все\s*\(/ })).toBeVisible();
});

test('/admin/overview открывает реальный AdminOverviewPage внутри AdminLayout', async () => {
  authenticate('PLATFORM_ADMIN');
  open('/admin/overview');

  expect(screen.getByLabelText('Текущий URL').textContent).toBe('/admin/overview');
  expect(screen.getByRole('heading', { name: 'Пульт оператора' })).toBeVisible();
  expect(await screen.findByRole('article', { name: 'Пользователи' })).toBeVisible();
  expect(screen.getByRole('article', { name: 'Организации на верификации' })).toBeVisible();
  expect(screen.getByTestId('admin-session-countdown')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Продлить на 30 минут' })).toBeVisible();

  const sidebar = document.querySelector('.ui-sidebar');
  if (!sidebar) throw new Error('Ожидалась боковая навигация AdminLayout');
  const nav = within(sidebar as HTMLElement);
  expect(nav.getByRole('link', { name: 'Обзор' })).toHaveAttribute('href', '/admin/overview');
  expect(nav.getByRole('link', { name: /Организации/ })).toHaveAttribute(
    'href',
    '/admin/organizations',
  );
  expect(nav.getByRole('link', { name: 'Контент' })).toHaveAttribute('href', '/admin/content');
  expect(nav.getByRole('link', { name: 'AI Монитор' })).toHaveAttribute('href', '/admin/ai');
  expect(nav.getByRole('link', { name: 'Аудит' })).toHaveAttribute('href', '/admin/audit');
});

test('/admin/organizations открывает реальный AdminOrgsUsersPage на вкладках «Организации» и «Пользователи»', async () => {
  authenticate('PLATFORM_ADMIN');
  open('/admin/organizations');

  expect(screen.getByLabelText('Текущий URL').textContent).toBe('/admin/organizations');
  expect(screen.getByRole('heading', { name: 'Организации и пользователи' })).toBeVisible();
  expect(screen.getByRole('tab', { name: 'Организации' })).toHaveAttribute('aria-selected', 'true');
  expect(await screen.findByText('Колледж ГУАП')).toBeVisible();
  expect(screen.getByText('ИТ-Колледж Невского района')).toBeVisible();

  cleanup();
  authenticate('PLATFORM_ADMIN');
  open('/admin/organizations?tab=users');

  expect(screen.getByLabelText('Текущий URL').textContent).toBe('/admin/organizations?tab=users');
  expect(screen.getByRole('tab', { name: 'Пользователи' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(screen.getByRole('heading', { name: 'Реестр пользователей' })).toBeVisible();
  expect(await screen.findByText('Алина Соколова')).toBeVisible();
  expect(screen.getByText('Марина Волкова')).toBeVisible();
});

test('/admin/settings открывает SettingsPage внутри AdminLayout с доступной навигацией и выходом', async () => {
  const restore = installNativeDialogMethods();
  try {
    authenticate('PLATFORM_ADMIN');
    open('/admin/settings');

    expect(screen.getByLabelText('Текущий URL').textContent).toBe('/admin/settings');
    expect(await screen.findByRole('heading', { name: 'Настройки аккаунта' })).toBeVisible();

    const sidebar = document.querySelector('.ui-sidebar');
    if (!sidebar) throw new Error('Ожидалась боковая навигация AdminLayout');
    const nav = within(sidebar as HTMLElement);
    expect(nav.getByRole('link', { name: 'Обзор' })).toHaveAttribute('href', '/admin/overview');
    expect(nav.getByRole('link', { name: /Организации/ })).toHaveAttribute(
      'href',
      '/admin/organizations',
    );
    expect(nav.getByRole('link', { name: 'Контент' })).toHaveAttribute('href', '/admin/content');
    expect(nav.getByRole('link', { name: 'AI Монитор' })).toHaveAttribute('href', '/admin/ai');
    expect(nav.getByRole('link', { name: 'Аудит' })).toHaveAttribute('href', '/admin/audit');

    const header = document.querySelector('.ui-topbar');
    if (!header) throw new Error('Ожидалась верхняя шапка AdminLayout');
    const headerScope = within(header as HTMLElement);
    fireEvent.click(headerScope.getByRole('button', { name: /Меню аккаунта/ }));
    expect(headerScope.getByRole('menuitem', { name: 'Настройки' })).toHaveAttribute(
      'href',
      '/admin/settings',
    );

    fireEvent.click(headerScope.getByRole('menuitem', { name: 'Выйти' }));
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Выход из пульта оператора' }),
    ).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  } finally {
    restore();
  }
});

const PROHIBITED_LEGAL_REGEX =
  /152-?\s*фз|фз-?\s*152|федеральн[а-яё\w]*\s+закон[а-яё\w]*|ст\.\s*9/i;

test('/admin/content открывает реальный AdminContentDiagnosticsPage внутри AdminLayout на обеих вкладках', async () => {
  authenticate('PLATFORM_ADMIN');
  open('/admin/content');

  expect(screen.getByLabelText('Текущий URL').textContent).toBe('/admin/content');
  expect(screen.queryByText('Этот раздел ещё не подключён к веб-кабинету')).not.toBeInTheDocument();
  expect(screen.queryByText('Раздел не найден')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Контент и документы' })).toBeVisible();
  expect(screen.getByRole('tab', { name: 'Вопросы диагностики' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  const questionsTable = await screen.findByRole('table', {
    name: 'Список вопросов адаптивной диагностики',
  });
  expect(within(questionsTable).getByText('Q-001')).toBeVisible();

  const sidebar = document.querySelector('.ui-sidebar');
  if (!sidebar) throw new Error('Ожидалась боковая навигация AdminLayout');
  const nav = within(sidebar as HTMLElement);
  expect(nav.getByRole('link', { name: 'Обзор' })).toHaveAttribute('href', '/admin/overview');
  expect(nav.getByRole('link', { name: 'Контент' })).toHaveAttribute('href', '/admin/content');
  expect(nav.getByRole('link', { name: 'Контент' })).toHaveAttribute('aria-current', 'page');
  expect(nav.getByRole('link', { name: 'AI Монитор' })).toHaveAttribute('href', '/admin/ai');
  expect(nav.getByRole('link', { name: 'Аудит' })).toHaveAttribute('href', '/admin/audit');
  expect(document.querySelector('.admin-header-actions')).not.toBeNull();
  expect(PROHIBITED_LEGAL_REGEX.test(document.body.textContent ?? '')).toBe(false);

  cleanup();
  authenticate('PLATFORM_ADMIN');
  open('/admin/content?tab=documents');

  expect(screen.getByLabelText('Текущий URL').textContent).toBe('/admin/content?tab=documents');
  expect(screen.getByRole('tab', { name: 'Документы и согласия' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const docsTable = await screen.findByRole('table', {
    name: 'Реестр документов и согласий',
  });
  expect(within(docsTable).getByText('Политика обработки данных платформы ГУАП')).toBeVisible();
  expect(PROHIBITED_LEGAL_REGEX.test(document.body.textContent ?? '')).toBe(false);
});

test('/admin/ai открывает реальный AdminAiMonitorPage внутри AdminLayout', async () => {
  authenticate('PLATFORM_ADMIN');
  open('/admin/ai');

  expect(screen.getByLabelText('Текущий URL').textContent).toBe('/admin/ai');
  expect(screen.queryByText('Этот раздел ещё не подключён к веб-кабинету')).not.toBeInTheDocument();
  expect(screen.queryByText('Раздел не найден')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'AI Монитор' })).toBeVisible();

  expect(await screen.findByRole('article', { name: 'Всего запросов' })).toBeVisible();
  expect(screen.getByRole('article', { name: 'Провайдер OpenAI' })).toBeVisible();
  expect(screen.getByRole('article', { name: 'Провайдер Gemini' })).toBeVisible();
  expect(screen.getByRole('article', { name: 'Провайдер GigaChat' })).toBeVisible();
  expect(screen.getByRole('article', { name: 'Провайдер Local/Mock' })).toBeVisible();
  expect(
    screen.getByRole('list', { name: 'График запросов к ИИ за последние 7 дней' }),
  ).toBeVisible();

  const sidebar = document.querySelector('.ui-sidebar');
  if (!sidebar) throw new Error('Ожидалась боковая навигация AdminLayout');
  const nav = within(sidebar as HTMLElement);
  expect(nav.getByRole('link', { name: 'AI Монитор' })).toHaveAttribute('href', '/admin/ai');
  expect(nav.getByRole('link', { name: 'AI Монитор' })).toHaveAttribute('aria-current', 'page');
  expect(document.querySelector('.admin-header-actions')).not.toBeNull();
  expect(PROHIBITED_LEGAL_REGEX.test(document.body.textContent ?? '')).toBe(false);
});

test('/admin/audit открывает реальный AdminAuditLogPage внутри AdminLayout', async () => {
  authenticate('PLATFORM_ADMIN');
  open('/admin/audit');

  expect(screen.getByLabelText('Текущий URL').textContent).toBe('/admin/audit');
  expect(screen.queryByText('Этот раздел ещё не подключён к веб-кабинету')).not.toBeInTheDocument();
  expect(screen.queryByText('Раздел не найден')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Журнал аудита' })).toBeVisible();

  const table = await screen.findByRole('table', { name: 'Журнал событий безопасности' });
  expect(within(table).getAllByRole('row').slice(1).length).toBeGreaterThan(0);
  expect(screen.getByRole('button', { name: 'Экспорт CSV' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Экспорт JSON' })).toBeVisible();

  const sidebar = document.querySelector('.ui-sidebar');
  if (!sidebar) throw new Error('Ожидалась боковая навигация AdminLayout');
  const nav = within(sidebar as HTMLElement);
  expect(nav.getByRole('link', { name: 'Аудит' })).toHaveAttribute('href', '/admin/audit');
  expect(nav.getByRole('link', { name: 'Аудит' })).toHaveAttribute('aria-current', 'page');
  expect(document.querySelector('.admin-header-actions')).not.toBeNull();
  expect(PROHIBITED_LEGAL_REGEX.test(document.body.textContent ?? '')).toBe(false);
});

const blockedAdminRoleCases: ReadonlyArray<{
  label: string;
  role: Role;
  subRole?: OrgSubRole;
  adminPath: string;
  homePath: string;
}> = [
  { label: 'STUDENT', role: 'STUDENT', adminPath: '/admin/overview', homePath: '/student' },
  { label: 'STUDENT', role: 'STUDENT', adminPath: '/admin/organizations', homePath: '/student' },
  { label: 'STUDENT', role: 'STUDENT', adminPath: '/admin/content', homePath: '/student' },
  { label: 'STUDENT', role: 'STUDENT', adminPath: '/admin/ai', homePath: '/student' },
  { label: 'STUDENT', role: 'STUDENT', adminPath: '/admin/audit', homePath: '/student' },
  { label: 'PARENT', role: 'PARENT', adminPath: '/admin/overview', homePath: '/parent' },
  { label: 'PARENT', role: 'PARENT', adminPath: '/admin/organizations', homePath: '/parent' },
  { label: 'PARENT', role: 'PARENT', adminPath: '/admin/content', homePath: '/parent' },
  { label: 'PARENT', role: 'PARENT', adminPath: '/admin/ai', homePath: '/parent' },
  { label: 'PARENT', role: 'PARENT', adminPath: '/admin/audit', homePath: '/parent' },
  {
    label: 'ORG_MEMBER (ORG_ADMIN)',
    role: 'ORGANIZATION',
    subRole: 'ORG_ADMIN',
    adminPath: '/admin/overview',
    homePath: '/org',
  },
  {
    label: 'ORG_MEMBER (ORG_ADMIN)',
    role: 'ORGANIZATION',
    subRole: 'ORG_ADMIN',
    adminPath: '/admin/organizations',
    homePath: '/org',
  },
  {
    label: 'ORG_MEMBER (ORG_ADMIN)',
    role: 'ORGANIZATION',
    subRole: 'ORG_ADMIN',
    adminPath: '/admin/content',
    homePath: '/org',
  },
  {
    label: 'ORG_MEMBER (ORG_ADMIN)',
    role: 'ORGANIZATION',
    subRole: 'ORG_ADMIN',
    adminPath: '/admin/ai',
    homePath: '/org',
  },
  {
    label: 'ORG_MEMBER (METHODIST)',
    role: 'ORGANIZATION',
    subRole: 'METHODIST',
    adminPath: '/admin/audit',
    homePath: '/org',
  },
];

test.each(blockedAdminRoleCases)(
  'роль $label заблокирована на $adminPath и перенаправляется в $homePath',
  ({ role, subRole, adminPath, homePath }) => {
    authenticate(role, subRole);
    open(adminPath);

    expect(screen.getByLabelText('Текущий URL').textContent).toBe(homePath);
    expect(document.querySelector('.admin-header-actions')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Пульт оператора' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Организации и пользователи' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Контент и документы' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'AI Монитор' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Журнал аудита' })).not.toBeInTheDocument();
  },
);
