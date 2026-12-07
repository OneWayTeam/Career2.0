import { ApiError } from '@career-nav/api-contracts';
import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type AdminDashboard,
  adminDemoData,
  adminRepository,
  resetDemoAdminState,
} from '@/services/adminRepository';
import { apiClient } from '@/services/apiClient';
import { queryClient as appQueryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { AdminLayout } from './AdminLayout';
import { AdminOrgsUsersPage } from './AdminOrgsUsersPage';
import { AdminOverviewPage } from './AdminOverviewPage';

vi.mock('@/config/env', () => ({
  env: {
    apiUrl: 'https://api.example/api/v1',
    dataSource: 'api',
    appName: 'Карьерный навигатор ГУАП',
  },
}));

const INITIAL_AUTH_STATE = useAuthStore.getState();
const PROHIBITED_LEGAL_REGEX = /152-?\s*фз|фз-?\s*152|федеральн\w*\s+закон|ст\.\s*9/i;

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

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
}

function authenticateAdmin(source: 'api' | 'mock' = 'api', overrides: Partial<User> = {}) {
  const user: User = {
    id: 'admin-user-1',
    role: 'PLATFORM_ADMIN',
    fullName: 'Сергей Волков',
    email: 'admin@guap-demo.ru',
    orgSubRoles: [],
    emailVerified: true,
    mfaEnabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
  useAuthStore.setState({
    user,
    activeOrgSubRole: undefined,
    session: { user, source, onboardingCompleted: true },
    status: 'authenticated',
    isBusy: false,
  });
  return user;
}

function createDashboardFixture(overrides: Partial<AdminDashboard> = {}): AdminDashboard {
  const base = adminDemoData.getDashboard();
  return {
    ...base,
    ...overrides,
  };
}

function CurrentPath() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="Текущий URL">{pathname + search + hash}</output>;
}

function renderWithProviders(
  ui: ReactNode,
  { initialEntries = ['/admin/overview'] }: { initialEntries?: string[] } = {},
) {
  const testQueryClient = createTestQueryClient();
  return {
    testQueryClient,
    ...render(
      <QueryClientProvider client={testQueryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <ThemeProvider>
            <ToastProvider>
              {ui}
              <CurrentPath />
            </ToastProvider>
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

let restoreDialogMethods: (() => void) | null = null;

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  restoreDialogMethods = installNativeDialogMethods();
  resetDemoAdminState();
  appQueryClient.clear();
  useAppStore.getState().resetSessionState();
  useAppStore.getState().setOffline(false);
  useAuthStore.setState(INITIAL_AUTH_STATE, true);
});

afterEach(() => {
  vi.useRealTimers();
  restoreDialogMethods?.();
  restoreDialogMethods = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetDemoAdminState();
  appQueryClient.clear();
  useAppStore.getState().resetSessionState();
  useAppStore.getState().setOffline(false);
  useAuthStore.setState(INITIAL_AUTH_STATE, true);
});

describe('AdminLayout shell, pending badge & header actions (3.3.1)', () => {
  function renderAdminShell(initialPath = '/admin/overview') {
    return renderWithProviders(
      <Routes>
        <Route
          path="/admin/*"
          element={
            <AdminLayout>
              <Routes>
                <Route path="overview" element={<AdminOverviewPage />} />
                <Route path="organizations" element={<div>Раздел организаций</div>} />
                <Route path="content" element={<div>Раздел контента</div>} />
                <Route path="ai" element={<div>Раздел AI Монитора</div>} />
                <Route path="audit" element={<div>Раздел аудита</div>} />
                <Route path="settings" element={<div>Настройки оператора</div>} />
              </Routes>
            </AdminLayout>
          }
        />
        <Route path="/login" element={<div>Экран входа</div>} />
      </Routes>,
      { initialEntries: [initialPath] },
    );
  }

  function getSidebarNav() {
    const sidebar = document.querySelector('.ui-sidebar');
    if (!sidebar) {
      throw new Error('Ожидалась боковая навигация .ui-sidebar');
    }
    return within(sidebar as HTMLElement);
  }

  it('renders all 5 admin routes, live pending organizations badge, and header Settings link', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(
      createDashboardFixture({
        organizations: { total: 22, pending: 4, approved: 16, rejected: 2 },
      }),
    );

    renderAdminShell('/admin/overview');

    const sidebar = getSidebarNav();
    expect(sidebar.getByRole('link', { name: 'Обзор' })).toHaveAttribute('href', '/admin/overview');
    const orgsLink = sidebar.getByRole('link', { name: /Организации/ });
    expect(orgsLink).toHaveAttribute('href', '/admin/organizations');
    expect(await within(orgsLink).findByText('4')).toBeVisible();
    expect(sidebar.getByRole('link', { name: 'Контент' })).toHaveAttribute(
      'href',
      '/admin/content',
    );
    expect(sidebar.getByRole('link', { name: 'AI Монитор' })).toHaveAttribute('href', '/admin/ai');
    expect(sidebar.getByRole('link', { name: 'Аудит' })).toHaveAttribute('href', '/admin/audit');

    const header = document.querySelector('.ui-topbar');
    if (!header) throw new Error('Ожидалась верхняя шапка .ui-topbar');
    const settingsLink = within(header as HTMLElement).getByRole('link', { name: 'Настройки' });
    expect(settingsLink).toHaveAttribute('href', '/admin/settings');

    await user.click(settingsLink);
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/admin/settings');
    expect(screen.getByText('Настройки оператора')).toBeVisible();
  });

  it('hides pending badge on «Организации» when pending === 0', async () => {
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(
      createDashboardFixture({
        organizations: { total: 14, pending: 0, approved: 14, rejected: 0 },
      }),
    );

    renderAdminShell('/admin/overview');

    await screen.findByRole('heading', { name: 'Пульт оператора' });
    const sidebar = getSidebarNav();
    const orgsLink = sidebar.getByRole('link', { name: 'Организации' });
    expect(orgsLink.querySelector('.ui-nav-badge')).toBeNull();
  });

  it('opens logout confirmation modal from header, cancels cleanly, and logs out on confirm', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const logoutSpy = vi.fn().mockResolvedValue(undefined);
    useAuthStore.setState({ logout: logoutSpy });
    vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(createDashboardFixture());

    renderAdminShell('/admin/audit');

    const header = document.querySelector('.ui-topbar');
    if (!header) throw new Error('Ожидалась верхняя шапка .ui-topbar');
    const logoutTrigger = within(header as HTMLElement).getByRole('button', { name: 'Выйти' });
    await user.click(logoutTrigger);

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Выход из пульта оператора' }),
    ).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);

    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    expect(logoutSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/admin/audit');

    await user.click(logoutTrigger);
    const confirmDialog = within(screen.getByRole('dialog'));
    await user.click(confirmDialog.getByRole('button', { name: 'Выйти из аккаунта' }));

    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/login');
    });
    expect(screen.getByText('Экран входа')).toBeVisible();
    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(within(toastList).getByText('Вы вышли из аккаунта')).toBeVisible();
  });
});

describe('AdminOverviewPage KPIs, session timer, quick nav & settings/logout (3.3.1)', () => {
  it('renders KPI breakdown by roles, organizations, AI metrics, audit stats, quick nav and zero prohibited legal copy', async () => {
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(
      createDashboardFixture({
        users: {
          total: 1520,
          active: 1498,
          blocked: 22,
          byRole: {
            STUDENT: 1010,
            PARENT: 410,
            ORG_MEMBER: 92,
            PLATFORM_ADMIN: 8,
          },
          activeStudents: 955,
        },
        organizations: { total: 25, pending: 5, approved: 18, rejected: 2 },
        ai: {
          totalRequests: 6410,
          requestsLast7Days: 840,
          avgLatencyMs: 580,
          fallbackRatePercent: 1.8,
          errorCount: 3,
        },
        content: {
          diagnosticQuestionsCount: 52,
          activeLegalDocumentsCount: 6,
        },
        audit: {
          totalLast24h: 215,
          criticalLast24h: 2,
        },
        sessionTtlMinutes: 30,
      }),
    );

    renderWithProviders(<AdminOverviewPage />);

    expect(await screen.findByRole('article', { name: 'Пользователи' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Пульт оператора' })).toBeVisible();

    const usersCard = within(screen.getByRole('article', { name: 'Пользователи' }));
    expect(usersCard.getByText('1520')).toBeVisible();
    expect(usersCard.getByText('Школьники')).toBeVisible();
    expect(usersCard.getByText('1010')).toBeVisible();
    expect(usersCard.getByText('Активные школьники')).toBeVisible();
    expect(usersCard.getByText('955')).toBeVisible();
    expect(usersCard.getByText('Родители')).toBeVisible();
    expect(usersCard.getByText('410')).toBeVisible();
    expect(usersCard.getByText('Организации')).toBeVisible();
    expect(usersCard.getByText('92')).toBeVisible();
    expect(usersCard.getByText('Администраторы')).toBeVisible();
    expect(usersCard.getByText('8')).toBeVisible();

    const orgsCard = within(screen.getByRole('article', { name: 'Организации на верификации' }));
    expect(orgsCard.getByText('5')).toBeVisible();
    expect(orgsCard.getByText('18')).toBeVisible();

    const aiCard = within(screen.getByRole('article', { name: 'AI-запросы' }));
    expect(aiCard.getByText('6410')).toBeVisible();
    expect(aiCard.getByText('1.8%')).toBeVisible();
    expect(aiCard.getAllByText('580 мс').length).toBeGreaterThan(0);

    const auditCard = within(screen.getByRole('article', { name: 'События аудита (24 ч)' }));
    expect(auditCard.getByText('215')).toBeVisible();
    expect(auditCard.getByText('Критических: 2')).toBeVisible();
    expect(auditCard.getByText('52')).toBeVisible();
    expect(auditCard.getByText('6')).toBeVisible();

    const quickNav = within(screen.getByRole('navigation', { name: 'Быстрые разделы оператора' }));
    const orgJump = quickNav.getByRole('link', { name: /Организации/ });
    expect(orgJump).toHaveAttribute('href', '/admin/organizations');
    expect(within(orgJump).getByText('На проверке: 5')).toBeVisible();
    expect(quickNav.getByRole('link', { name: /Контент/ })).toHaveAttribute(
      'href',
      '/admin/content',
    );
    expect(quickNav.getByRole('link', { name: /AI Монитор/ })).toHaveAttribute('href', '/admin/ai');
    expect(quickNav.getByRole('link', { name: /Аудит/ })).toHaveAttribute('href', '/admin/audit');

    expect(screen.getByRole('heading', { name: 'Настройки аккаунта и выход' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Настройки аккаунта' })).toHaveAttribute(
      'href',
      '/admin/settings',
    );

    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('counts down operator session timer and resets to 30:00 with Toast on «Продлить на 30 минут»', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(createDashboardFixture());
    const extendSpy = vi.spyOn(adminRepository, 'extendOperatorSession').mockResolvedValue({
      extended: true,
      sessionTtlMinutes: 30,
      expiresAt: '2026-12-07T04:00:00.000Z',
    });

    renderWithProviders(<AdminOverviewPage />);

    const countdown = await screen.findByTestId('admin-session-countdown');
    expect(countdown).toHaveTextContent('30:00');

    act(() => {
      vi.advanceTimersByTime(65_000);
    });
    expect(countdown).toHaveTextContent('28:55');

    const extendBtn = screen.getByRole('button', { name: 'Продлить на 30 минут' });
    fireEvent.click(extendBtn);

    await waitFor(() => {
      expect(extendSpy).toHaveBeenCalledTimes(1);
      expect(countdown).toHaveTextContent('30:00');
    });

    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(within(toastList).getByText('Сессия продлена на 30 минут')).toBeVisible();
  });

  it('triggers logout confirmation modal from «Настройки аккаунта и выход» card', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const logoutSpy = vi.fn().mockResolvedValue(undefined);
    useAuthStore.setState({ logout: logoutSpy });
    vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(createDashboardFixture());

    renderWithProviders(
      <Routes>
        <Route path="/admin/overview" element={<AdminOverviewPage />} />
        <Route path="/login" element={<div>Экран входа</div>} />
      </Routes>,
      { initialEntries: ['/admin/overview'] },
    );

    const cardLogoutBtn = await screen.findByRole('button', { name: 'Выйти из аккаунта' });
    await user.click(cardLogoutBtn);

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Выход из пульта оператора' }),
    ).toBeVisible();

    await user.click(within(dialog).getByRole('button', { name: 'Выйти из аккаунта' }));
    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/login');
    });
  });

  it('shows ErrorState on dashboard load failure and retries cleanly', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const getSpy = vi
      .spyOn(adminRepository, 'getDashboard')
      .mockRejectedValueOnce(
        new ApiError({ code: 'INTERNAL_ERROR', statusCode: 500, message: 'Server error' }),
      )
      .mockResolvedValueOnce(createDashboardFixture());

    renderWithProviders(<AdminOverviewPage />);

    expect(
      await screen.findByRole('heading', { name: 'Не удалось загрузить сводку платформы' }),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await screen.findByRole('article', { name: 'Пользователи' })).toBeVisible();
    expect(getSpy).toHaveBeenCalledTimes(2);
  });

  it('extends operator session via POST /auth/refresh and updates apiClient token', async () => {
    authenticateAdmin('api');
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
      accessToken: 'rotated-access-token',
      expiresIn: 900,
      user: {
        id: 'admin-user-1',
        email: 'admin@guap-demo.ru',
        fullName: 'Сергей Волков',
        role: 'PLATFORM_ADMIN',
      },
    });
    const acceptSpy = vi.spyOn(apiClient, 'acceptToken').mockImplementation(() => undefined);

    const result = await adminRepository.extendOperatorSession();

    expect(requestSpy).toHaveBeenCalledWith('/auth/refresh', expect.anything(), {
      method: 'POST',
      body: {},
      cookieOnly: true,
    });
    expect(acceptSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        accessToken: 'rotated-access-token',
        expiresIn: 900,
      }),
    );
    expect(result.extended).toBe(true);
    expect(result.sessionTtlMinutes).toBe(30);
  });
});

describe('AdminOrgsUsersPage organizations registry & requisites drawer (3.3.2)', () => {
  it('renders status filter counts, filters by status across all 4 buttons, and searches by name and INN', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const listSpy = vi
      .spyOn(adminRepository, 'listOrganizations')
      .mockImplementation(async (params) => adminDemoData.listOrganizations(params));

    renderWithProviders(<AdminOrgsUsersPage />, { initialEntries: ['/admin/organizations'] });

    expect(await screen.findByText('Колледж ГУАП')).toBeVisible();
    expect(screen.getByText('ИТ-Колледж Невского района')).toBeVisible();
    expect(screen.getByText('Учебный центр «Орбита»')).toBeVisible();

    const filterGroup = within(
      screen.getByRole('group', { name: 'Фильтр организаций по статусу' }),
    );
    expect(filterGroup.getByRole('button', { name: /Все\s*5/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(filterGroup.getByRole('button', { name: /На проверке\s*2/ })).toBeVisible();
    expect(filterGroup.getByRole('button', { name: /Одобрены\s*2/ })).toBeVisible();
    expect(filterGroup.getByRole('button', { name: /Отклонены\s*1/ })).toBeVisible();

    await user.click(filterGroup.getByRole('button', { name: /На проверке/ }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'PENDING' }),
        expect.any(AbortSignal),
      );
      expect(screen.queryByText('Колледж ГУАП')).not.toBeInTheDocument();
    });
    expect(screen.getByText('ИТ-Колледж Невского района')).toBeVisible();

    await user.click(filterGroup.getByRole('button', { name: /Одобрены/ }));
    await waitFor(() => {
      expect(screen.getByText('Колледж ГУАП')).toBeVisible();
      expect(screen.queryByText('ИТ-Колледж Невского района')).not.toBeInTheDocument();
    });

    await user.click(filterGroup.getByRole('button', { name: /Отклонены/ }));
    await waitFor(() => {
      expect(screen.getByText('Учебный центр «Орбита»')).toBeVisible();
      expect(screen.queryByText('Колледж ГУАП')).not.toBeInTheDocument();
    });

    await user.click(filterGroup.getByRole('button', { name: /Все/ }));
    await waitFor(() => {
      expect(screen.getByText('Колледж ГУАП')).toBeVisible();
    });

    const searchBox = screen.getByRole('searchbox', {
      name: 'Поиск организаций по названию или ИНН',
    });
    await user.type(searchBox, '7811456789');
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({ search: '7811456789' }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText('ИТ-Колледж Невского района')).toBeVisible();
      expect(screen.queryByText('Колледж ГУАП')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Очистить поиск' }));
    await waitFor(() => {
      expect(screen.getByText('Колледж ГУАП')).toBeVisible();
    });

    await user.type(searchBox, 'ГУАП');
    await waitFor(() => {
      expect(screen.getByText('Колледж ГУАП')).toBeVisible();
      expect(screen.queryByText('Учебный центр «Орбита»')).not.toBeInTheDocument();
    });

    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('shows empty state on unmatched search and resets filters cleanly', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listOrganizations').mockImplementation(async (params) =>
      adminDemoData.listOrganizations(params),
    );

    renderWithProviders(<AdminOrgsUsersPage />, { initialEntries: ['/admin/organizations'] });

    expect(await screen.findByText('Колледж ГУАП')).toBeVisible();
    const searchBox = screen.getByRole('searchbox', {
      name: 'Поиск организаций по названию или ИНН',
    });
    await user.type(searchBox, 'несуществующий-инн-999999');

    expect(await screen.findByRole('heading', { name: 'Организации не найдены' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Сбросить поиск и фильтры' }));

    expect(await screen.findByText('Колледж ГУАП')).toBeVisible();
    expect(searchBox).toHaveValue('');
  });

  it('opens requisites detail drawer with INN, OGRN, contacts, staff/programs counts, rejectionReason and zero prohibited legal copy', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listOrganizations').mockImplementation(async (params) =>
      adminDemoData.listOrganizations(params),
    );

    renderWithProviders(<AdminOrgsUsersPage />, { initialEntries: ['/admin/organizations'] });

    expect(await screen.findByText('Колледж ГУАП')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Реквизиты организации Колледж ГУАП' }));
    const dialog = screen.getByRole('dialog');
    const drawer = within(dialog);
    expect(drawer.getByRole('heading', { name: 'Колледж ГУАП' })).toBeVisible();
    expect(
      drawer.getByText('Факультет среднего профессионального образования — Колледж ГУАП'),
    ).toBeVisible();
    expect(drawer.getByText('7812003110')).toBeVisible();
    expect(drawer.getByText('1027810232680')).toBeVisible();
    expect(drawer.getByText('Марина Волкова')).toBeVisible();
    expect(drawer.getByText('college@guap.ru')).toBeVisible();
    expect(drawer.getByText('+7 (812) 494-70-15')).toBeVisible();
    expect(drawer.getByText('14')).toBeVisible();
    expect(drawer.getByText('9')).toBeVisible();
    expect(drawer.getByText('6')).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);

    const closeButtons = drawer.getAllByRole('button', { name: 'Закрыть' });
    const footerCloseButton = closeButtons[closeButtons.length - 1];
    if (!footerCloseButton) throw new Error('Ожидалась кнопка закрытия drawer');
    await user.click(footerCloseButton);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Реквизиты организации Учебный центр «Орбита»' }),
    );
    const rejectedDrawer = within(screen.getByRole('dialog'));
    expect(
      rejectedDrawer.getByText('Не приложена скан-копия лицензии на образовательную деятельность'),
    ).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('switches between Организации and Пользователи tabs via ?tab query param', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listOrganizations').mockImplementation(async (params) =>
      adminDemoData.listOrganizations(params),
    );

    renderWithProviders(<AdminOrgsUsersPage />, {
      initialEntries: ['/admin/organizations?tab=users'],
    });

    expect(screen.getByRole('tab', { name: 'Пользователи' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'Реестр пользователей' })).toBeVisible();

    await user.click(screen.getByRole('tab', { name: 'Организации' }));
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/admin/organizations');
    expect(await screen.findByText('Колледж ГУАП')).toBeVisible();
  });

  it('opens requisites drawer on row click and recovers cleanly via ErrorState retry', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const listSpy = vi
      .spyOn(adminRepository, 'listOrganizations')
      .mockRejectedValueOnce(
        new ApiError({ code: 'INTERNAL_ERROR', statusCode: 500, message: 'Server error' }),
      )
      .mockImplementation(async (params) => adminDemoData.listOrganizations(params));

    renderWithProviders(<AdminOrgsUsersPage />, { initialEntries: ['/admin/organizations'] });

    expect(
      await screen.findByRole('heading', { name: 'Не удалось загрузить реестр организаций' }),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    const orgCell = await screen.findByText('Техникум приборостроения');
    expect(listSpy).toHaveBeenCalledTimes(2);

    await user.click(orgCell);
    const drawer = within(screen.getByRole('dialog'));
    expect(drawer.getByRole('heading', { name: 'Техникум приборостроения' })).toBeVisible();
    expect(drawer.getByText('7805987654')).toBeVisible();
    expect(drawer.getByText('office@pribor-spo.ru')).toBeVisible();
  });
});

describe('AdminOrgsUsersPage organization approval & rejection modals (3.3.3)', () => {
  function renderOrgsInsideAdminShell() {
    return renderWithProviders(
      <Routes>
        <Route
          path="/admin/organizations"
          element={
            <AdminLayout>
              <AdminOrgsUsersPage />
            </AdminLayout>
          }
        />
      </Routes>,
      { initialEntries: ['/admin/organizations'] },
    );
  }

  function getSidebarNav() {
    const sidebar = document.querySelector('.ui-sidebar');
    if (!sidebar) {
      throw new Error('Ожидалась боковая навигация .ui-sidebar');
    }
    return within(sidebar as HTMLElement);
  }

  it('approves a PENDING organization via confirmation modal, syncs status/counts/sidebar badge immediately and shows Toast', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'getDashboard').mockImplementation(async () =>
      adminDemoData.getDashboard(),
    );
    vi.spyOn(adminRepository, 'listOrganizations').mockImplementation(async (params) =>
      adminDemoData.listOrganizations(params),
    );
    const approveSpy = vi
      .spyOn(adminRepository, 'approveOrganization')
      .mockImplementation(async (id) => adminDemoData.approveOrganization(id));

    renderOrgsInsideAdminShell();

    expect(await screen.findByText('ИТ-Колледж Невского района')).toBeVisible();

    const sidebar = getSidebarNav();
    const orgsNavLink = sidebar.getByRole('link', { name: /Организации/ });
    expect(await within(orgsNavLink).findByText('2')).toBeVisible();

    const filterGroup = within(
      screen.getByRole('group', { name: 'Фильтр организаций по статусу' }),
    );
    expect(filterGroup.getByRole('button', { name: /На проверке\s*2/ })).toBeVisible();
    expect(filterGroup.getByRole('button', { name: /Одобрены\s*2/ })).toBeVisible();

    await user.click(
      screen.getByRole('button', { name: 'Одобрить организацию ИТ-Колледж Невского района' }),
    );

    const modal = screen.getByRole('dialog', { name: 'Подтвердить верификацию организации' });
    const modalScope = within(modal);
    expect(modalScope.getByText('ИТ-Колледж Невского района')).toBeVisible();
    expect(modalScope.getByText(/ИНН 7811456789/)).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);

    await user.click(modalScope.getByRole('button', { name: 'Одобрить организацию' }));

    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith('demo-org-nevsky-it', undefined, false);
      expect(
        screen.queryByRole('dialog', { name: 'Подтвердить верификацию организации' }),
      ).not.toBeInTheDocument();
    });

    const orgRow = screen.getByText('ИТ-Колледж Невского района').closest('tr');
    if (!orgRow) throw new Error('Ожидалась строка организации в таблице');
    expect(within(orgRow).getByText('Одобрена')).toBeVisible();

    expect(filterGroup.getByRole('button', { name: /На проверке\s*1/ })).toBeVisible();
    expect(filterGroup.getByRole('button', { name: /Одобрены\s*3/ })).toBeVisible();
    expect(await within(orgsNavLink).findByText('1')).toBeVisible();

    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(within(toastList).getByText('Организация одобрена')).toBeVisible();
  });

  it('blocks empty/whitespace/short rejection reasons, submits valid reason, updates status/counts/rejectionReason and shows Toast', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'getDashboard').mockImplementation(async () =>
      adminDemoData.getDashboard(),
    );
    vi.spyOn(adminRepository, 'listOrganizations').mockImplementation(async (params) =>
      adminDemoData.listOrganizations(params),
    );
    const rejectSpy = vi
      .spyOn(adminRepository, 'rejectOrganization')
      .mockImplementation(async (id, reason) => adminDemoData.rejectOrganization(id, reason));

    renderOrgsInsideAdminShell();

    expect(await screen.findByText('Техникум приборостроения')).toBeVisible();

    const sidebar = getSidebarNav();
    const orgsNavLink = sidebar.getByRole('link', { name: /Организации/ });
    expect(await within(orgsNavLink).findByText('2')).toBeVisible();

    await user.click(
      screen.getByRole('button', { name: 'Отклонить заявку Техникум приборостроения' }),
    );

    const modal = screen.getByRole('dialog', { name: 'Отклонить заявку организации' });
    const modalScope = within(modal);
    expect(modalScope.getByText('Техникум приборостроения')).toBeVisible();
    expect(modalScope.getByText(/ИНН 7805987654/)).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);

    const reasonInput = modalScope.getByLabelText('Причина отклонения');
    const submitButton = modalScope.getByRole('button', { name: 'Отклонить заявку' });

    expect(submitButton).toBeDisabled();

    await user.type(reasonInput, '    ');
    expect(submitButton).toBeDisabled();

    await user.clear(reasonInput);
    await user.type(reasonInput, 'аб');
    expect(submitButton).toBeDisabled();
    expect(modalScope.getByText(/не менее 3 символов/i)).toBeVisible();

    const validReason = 'Отсутствует скан-копия действующей лицензии';
    await user.clear(reasonInput);
    await user.type(reasonInput, validReason);
    expect(submitButton).toBeEnabled();

    await user.click(submitButton);

    await waitFor(() => {
      expect(rejectSpy).toHaveBeenCalledWith('demo-org-pribor', validReason, false);
      expect(
        screen.queryByRole('dialog', { name: 'Отклонить заявку организации' }),
      ).not.toBeInTheDocument();
    });

    const orgRow = screen.getByText('Техникум приборостроения').closest('tr');
    if (!orgRow) throw new Error('Ожидалась строка организации в таблице');
    expect(within(orgRow).getByText('Отклонена')).toBeVisible();

    const filterGroup = within(
      screen.getByRole('group', { name: 'Фильтр организаций по статусу' }),
    );
    expect(filterGroup.getByRole('button', { name: /На проверке\s*1/ })).toBeVisible();
    expect(filterGroup.getByRole('button', { name: /Отклонены\s*2/ })).toBeVisible();
    expect(await within(orgsNavLink).findByText('1')).toBeVisible();

    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(within(toastList).getByText('Заявка отклонена')).toBeVisible();

    await user.click(
      screen.getByRole('button', { name: 'Реквизиты организации Техникум приборостроения' }),
    );
    const drawer = within(screen.getByRole('dialog', { name: 'Техникум приборостроения' }));
    expect(drawer.getByText(validReason)).toBeVisible();
  });

  it('allows approving from inside requisites detail drawer and updates open drawer status in place', async () => {
    const user = userEvent.setup();
    authenticateAdmin('mock');

    renderWithProviders(<AdminOrgsUsersPage />, { initialEntries: ['/admin/organizations'] });

    expect(await screen.findByText('Учебный центр «Орбита»')).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: 'Реквизиты организации Учебный центр «Орбита»' }),
    );

    const drawer = screen.getByRole('dialog', { name: 'Учебный центр «Орбита»' });
    const drawerScope = within(drawer);
    expect(
      drawerScope.getByText('Не приложена скан-копия лицензии на образовательную деятельность'),
    ).toBeVisible();

    await user.click(drawerScope.getByRole('button', { name: 'Одобрить организацию' }));

    const confirmModal = screen.getByRole('dialog', {
      name: 'Подтвердить верификацию организации',
    });
    await user.click(within(confirmModal).getByRole('button', { name: 'Одобрить организацию' }));

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Подтвердить верификацию организации' }),
      ).not.toBeInTheDocument();
      expect(drawerScope.getByText('Одобрена')).toBeVisible();
    });
    expect(
      drawerScope.queryByText('Не приложена скан-копия лицензии на образовательную деятельность'),
    ).not.toBeInTheDocument();
  });

  it('shows error Toast and preserves entered reason if rejection request fails', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listOrganizations').mockImplementation(async (params) =>
      adminDemoData.listOrganizations(params),
    );
    vi.spyOn(adminRepository, 'rejectOrganization').mockRejectedValueOnce(
      new ApiError({
        code: 'INTERNAL_ERROR',
        statusCode: 500,
        message: 'Сервис временно недоступен',
      }),
    );

    renderWithProviders(<AdminOrgsUsersPage />, { initialEntries: ['/admin/organizations'] });

    expect(await screen.findByText('ИТ-Колледж Невского района')).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: 'Отклонить заявку ИТ-Колледж Невского района' }),
    );

    const modal = screen.getByRole('dialog', { name: 'Отклонить заявку организации' });
    const modalScope = within(modal);
    const reasonInput = modalScope.getByLabelText('Причина отклонения');
    await user.type(reasonInput, 'Некорректный ИНН в документах');
    await user.click(modalScope.getByRole('button', { name: 'Отклонить заявку' }));

    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(await within(toastList).findByText('Сервис временно недоступен')).toBeVisible();
    expect(
      screen.getByRole('dialog', { name: 'Отклонить заявку организации' }),
    ).toBeInTheDocument();
    expect(reasonInput).toHaveValue('Некорректный ИНН в документах');
  });

  it('calls POST /admin/organizations/:id/approve & /reject and isolates demo state via resetDemoAdminState', async () => {
    const sampleApproved = {
      ...adminDemoData.listOrganizations().items[1]!,
      verificationStatus: 'APPROVED' as const,
      verifiedAt: '2026-12-07T04:00:00.000Z',
      rejectionReason: null,
      counts: { all: 5, pending: 1, approved: 3, rejected: 1 },
    };
    const sampleRejected = {
      ...adminDemoData.listOrganizations().items[2]!,
      verificationStatus: 'REJECTED' as const,
      verifiedAt: null,
      rejectionReason: 'Нет скан-копии лицензии',
      counts: { all: 5, pending: 1, approved: 2, rejected: 2 },
    };

    const requestSpy = vi
      .spyOn(apiClient, 'request')
      .mockResolvedValueOnce(sampleApproved)
      .mockResolvedValueOnce(sampleRejected);

    const approvedResult = await adminRepository.approveOrganization('org-uuid-1');
    expect(requestSpy).toHaveBeenNthCalledWith(
      1,
      '/admin/organizations/org-uuid-1/approve',
      expect.anything(),
      { method: 'POST', body: {} },
    );
    expect(approvedResult.verificationStatus).toBe('APPROVED');
    expect(approvedResult.counts?.pending).toBe(1);

    const rejectedResult = await adminRepository.rejectOrganization(
      'org-uuid-2',
      '  Нет скан-копии лицензии  ',
    );
    expect(requestSpy).toHaveBeenNthCalledWith(
      2,
      '/admin/organizations/org-uuid-2/reject',
      expect.anything(),
      { method: 'POST', body: { reason: 'Нет скан-копии лицензии' } },
    );
    expect(rejectedResult.verificationStatus).toBe('REJECTED');
    expect(rejectedResult.rejectionReason).toBe('Нет скан-копии лицензии');

    await adminRepository.approveOrganization('demo-org-nevsky-it', undefined, true);
    expect(adminDemoData.listOrganizations().counts.pending).toBe(1);
    resetDemoAdminState();
    expect(adminDemoData.listOrganizations().counts.pending).toBe(2);
  });
});
