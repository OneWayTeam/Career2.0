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
import { clearOperatorSessionDeadline } from './operatorSessionTimer';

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
  clearOperatorSessionDeadline();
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
  clearOperatorSessionDeadline();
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
    await user.click(within(header as HTMLElement).getByRole('button', { name: /Меню аккаунта/ }));
    const settingsLink = within(header as HTMLElement).getByRole('menuitem', { name: 'Настройки' });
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

  it('preserves operator session countdown across screen switches and page remounts', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(createDashboardFixture());

    const firstMount = renderAdminShell('/admin/overview');

    const countdown = await screen.findByTestId('admin-session-countdown');
    expect(countdown).toHaveTextContent('30:00');

    act(() => {
      vi.advanceTimersByTime(65_000);
    });
    expect(countdown).toHaveTextContent('28:55');

    const sidebar = getSidebarNav();
    await user.click(sidebar.getByRole('link', { name: /Организации/ }));
    expect(screen.getByText('Раздел организаций')).toBeVisible();

    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    await user.click(sidebar.getByRole('link', { name: 'Обзор' }));
    const countdownAfterReturn = await screen.findByTestId('admin-session-countdown');
    expect(countdownAfterReturn).toHaveTextContent('28:25');

    firstMount.unmount();

    renderAdminShell('/admin/overview');
    const countdownAfterReload = await screen.findByTestId('admin-session-countdown');
    expect(countdownAfterReload).toHaveTextContent('28:25');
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
    await user.click(within(header as HTMLElement).getByRole('button', { name: /Меню аккаунта/ }));
    await user.click(within(header as HTMLElement).getByRole('menuitem', { name: 'Выйти' }));

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Выход из пульта оператора' }),
    ).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);

    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    expect(logoutSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/admin/audit');

    await user.click(within(header as HTMLElement).getByRole('button', { name: /Меню аккаунта/ }));
    await user.click(within(header as HTMLElement).getByRole('menuitem', { name: 'Выйти' }));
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

  it('navigates to /admin/settings and opens AdminLayout logout confirmation from AdminOverviewPage account card', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const logoutSpy = vi.fn().mockResolvedValue(undefined);
    useAuthStore.setState({ logout: logoutSpy });
    vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(createDashboardFixture());

    renderAdminShell('/admin/overview');

    const accountCard = (
      await screen.findByRole('heading', { name: 'Настройки аккаунта и выход' })
    ).closest('section');
    if (!accountCard) throw new Error('Ожидалась карточка настроек аккаунта');
    const cardScope = within(accountCard);

    await user.click(cardScope.getByRole('button', { name: 'Выйти из аккаунта' }));
    const logoutDialog = screen.getByRole('dialog');
    expect(
      within(logoutDialog).getByRole('heading', { name: 'Выход из пульта оператора' }),
    ).toBeVisible();
    await user.click(within(logoutDialog).getByRole('button', { name: 'Отмена' }));
    expect(logoutSpy).not.toHaveBeenCalled();

    await user.click(cardScope.getByRole('link', { name: 'Настройки аккаунта' }));
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/admin/settings');
    expect(screen.getByText('Настройки оператора')).toBeVisible();

    await user.click(getSidebarNav().getByRole('link', { name: 'Обзор' }));
    const overviewCard = (
      await screen.findByRole('heading', { name: 'Настройки аккаунта и выход' })
    ).closest('section');
    if (!overviewCard) throw new Error('Ожидалась карточка настроек аккаунта');
    await user.click(within(overviewCard).getByRole('button', { name: 'Выйти из аккаунта' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Выйти из аккаунта' }),
    );

    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/login');
    });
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

  it('counts down operator session timer, calls unified apiClient.refreshSession and resets to server expiresAt with Toast on «Продлить на 30 минут»', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(createDashboardFixture());
    const refreshSpy = vi.spyOn(apiClient, 'refreshSession').mockImplementation(async () => ({
      sessionExpiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
      idleTimeoutMinutes: 30,
      user: {
        id: 'admin-user-1',
        email: 'admin@guap-demo.ru',
        fullName: 'Сергей Волков',
      },
    }));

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
      expect(refreshSpy).toHaveBeenCalledTimes(1);
      expect(countdown).toHaveTextContent('30:00');
    });

    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(within(toastList).getByText('Сессия продлена на 30 минут')).toBeVisible();
  });

  it('syncs operator countdown with actual server expiresAt on restore and automatic background refresh', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const twelveMinLater = new Date(Date.now() + 12 * 60_000).toISOString();
    authenticateAdmin('api');
    useAuthStore.setState({ sessionExpiresAt: twelveMinLater });
    vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(createDashboardFixture());

    renderWithProviders(<AdminOverviewPage />);

    const countdown = await screen.findByTestId('admin-session-countdown');
    expect(countdown).toHaveTextContent('12:00');

    // Simulate background 401 token refresh updating server sessionExpiresAt via apiClient
    const twentyEightMinLater = new Date(Date.now() + 28 * 60_000).toISOString();
    act(() => {
      apiClient.setSessionExpiresAt(twentyEightMinLater, 30);
    });

    await waitFor(() => {
      expect(countdown).toHaveTextContent('28:00');
    });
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

  it('extends operator session via unified apiClient.refreshSession and returns server expiresAt', async () => {
    authenticateAdmin('api');
    const serverExpiresAt = new Date(Date.now() + 25 * 60_000).toISOString();
    const refreshSpy = vi.spyOn(apiClient, 'refreshSession').mockResolvedValue({
      sessionExpiresAt: serverExpiresAt,
      idleTimeoutMinutes: 30,
      user: {
        id: 'admin-user-1',
        email: 'admin@guap-demo.ru',
        fullName: 'Сергей Волков',
      },
    });

    const result = await adminRepository.extendOperatorSession();

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(result.extended).toBe(true);
    expect(result.sessionTtlMinutes).toBe(30);
    expect(result.expiresAt).toBe(serverExpiresAt);
  });
});

describe('AdminOrgsUsersPage organizations registry & requisites drawer (3.3.2)', () => {
  it('supports pagination controls across pages in the organizations registry', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const baseItems = adminDemoData.listOrganizations().items;
    const listSpy = vi
      .spyOn(adminRepository, 'listOrganizations')
      .mockImplementation(async (params) => {
        const page = params?.page ?? 1;
        return {
          items: page === 1 ? [baseItems[0]!] : [baseItems[1]!],
          total: 25,
          page,
          pageSize: 20,
          totalPages: 2,
          counts: { all: 25, pending: 5, approved: 18, rejected: 2 },
        };
      });

    renderWithProviders(<AdminOrgsUsersPage />, { initialEntries: ['/admin/organizations'] });

    expect(await screen.findByText('Страница 1 из 2')).toBeVisible();
    const nextBtn = screen.getByRole('button', { name: 'Вперёд' });
    const prevBtn = screen.getByRole('button', { name: 'Назад' });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).not.toBeDisabled();

    await user.click(nextBtn);
    expect(await screen.findByText('Страница 2 из 2')).toBeVisible();
    expect(listSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, pageSize: 20 }),
      expect.anything(),
    );
  });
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
    vi.spyOn(adminRepository, 'listUsers').mockImplementation(async (params) =>
      adminDemoData.listUsers(params),
    );

    renderWithProviders(<AdminOrgsUsersPage />, {
      initialEntries: ['/admin/organizations?tab=users'],
    });

    expect(screen.getByRole('tab', { name: 'Пользователи' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'Реестр пользователей' })).toBeVisible();
    expect(await screen.findByText('Алина Соколова')).toBeVisible();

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

describe('AdminOrgsUsersPage users registry, pagination & block/unblock with self-block guard (3.3.4)', () => {
  it('filters users by role and status, searches by ФИО and email, and navigates pagination', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const listUsersSpy = vi
      .spyOn(adminRepository, 'listUsers')
      .mockImplementation(async (params) => adminDemoData.listUsers(params));

    renderWithProviders(<AdminOrgsUsersPage />, {
      initialEntries: ['/admin/organizations?tab=users'],
    });

    expect(await screen.findByText('Алина Соколова')).toBeVisible();
    expect(screen.getByText('Страница 1 из 2')).toBeVisible();
    expect(screen.getAllByText('Показано 1–10 из 12').length).toBeGreaterThan(0);

    const prevButton = screen.getByRole('button', { name: 'Назад' });
    const nextButton = screen.getByRole('button', { name: 'Вперёд' });
    expect(prevButton).toBeDisabled();
    expect(nextButton).toBeEnabled();

    await user.click(nextButton);
    await waitFor(() => {
      expect(listUsersSpy).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2, pageSize: 10 }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText('Страница 2 из 2')).toBeVisible();
      expect(screen.getByText('Алексей Морозов')).toBeVisible();
      expect(screen.getByText('Дмитрий Ковалёв')).toBeVisible();
    });
    expect(screen.getByRole('button', { name: 'Вперёд' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Назад' }));
    await waitFor(() => {
      expect(screen.getByText('Страница 1 из 2')).toBeVisible();
      expect(screen.getByText('Алина Соколова')).toBeVisible();
    });

    const roleGroup = within(screen.getByRole('group', { name: 'Фильтр пользователей по роли' }));
    expect(roleGroup.getByRole('button', { name: /Все\s*12/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(roleGroup.getByRole('button', { name: /Школьники\s*4/ })).toBeVisible();
    expect(roleGroup.getByRole('button', { name: /Родители\s*3/ })).toBeVisible();
    expect(roleGroup.getByRole('button', { name: /Организации\s*3/ })).toBeVisible();
    expect(roleGroup.getByRole('button', { name: /Администраторы\s*2/ })).toBeVisible();

    await user.click(roleGroup.getByRole('button', { name: /Организации/ }));
    await waitFor(() => {
      expect(listUsersSpy).toHaveBeenCalledWith(
        expect.objectContaining({ role: 'ORG_MEMBER', page: 1 }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText('Марина Волкова')).toBeVisible();
      expect(screen.getByText('Колледж ГУАП')).toBeVisible();
      expect(screen.queryByText('Алина Соколова')).not.toBeInTheDocument();
    });

    await user.click(roleGroup.getByRole('button', { name: /Школьники/ }));
    await waitFor(() => {
      expect(listUsersSpy).toHaveBeenCalledWith(
        expect.objectContaining({ role: 'STUDENT', page: 1 }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText('Алина Соколова')).toBeVisible();
      expect(screen.queryByText('Марина Волкова')).not.toBeInTheDocument();
    });

    await user.click(roleGroup.getByRole('button', { name: /Родители/ }));
    await waitFor(() => {
      expect(listUsersSpy).toHaveBeenCalledWith(
        expect.objectContaining({ role: 'PARENT', page: 1 }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText('Елена Соколова')).toBeVisible();
    });

    await user.click(roleGroup.getByRole('button', { name: /Администраторы/ }));
    await waitFor(() => {
      expect(listUsersSpy).toHaveBeenCalledWith(
        expect.objectContaining({ role: 'PLATFORM_ADMIN', page: 1 }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText('Сергей Волков')).toBeVisible();
    });

    await user.click(roleGroup.getByRole('button', { name: /Все/ }));
    await waitFor(() => {
      expect(screen.getByText('Алина Соколова')).toBeVisible();
    });

    const statusGroup = within(
      screen.getByRole('group', { name: 'Фильтр пользователей по статусу' }),
    );
    expect(statusGroup.getByRole('button', { name: /Все статусы\s*12/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(statusGroup.getByRole('button', { name: /Активные\s*10/ })).toBeVisible();
    expect(statusGroup.getByRole('button', { name: /Заблокированные\s*2/ })).toBeVisible();

    await user.click(statusGroup.getByRole('button', { name: /Заблокированные/ }));
    await waitFor(() => {
      expect(listUsersSpy).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'BLOCKED', page: 1 }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText('Дарья Смирнова')).toBeVisible();
      expect(screen.getByText('Ольга Павлова')).toBeVisible();
      expect(screen.queryByText('Алина Соколова')).not.toBeInTheDocument();
    });

    await user.click(statusGroup.getByRole('button', { name: /Активные/ }));
    await waitFor(() => {
      expect(listUsersSpy).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'ACTIVE', page: 1 }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText('Алина Соколова')).toBeVisible();
      expect(screen.queryByText('Дарья Смирнова')).not.toBeInTheDocument();
      expect(screen.queryByText('Ольга Павлова')).not.toBeInTheDocument();
    });

    await user.click(statusGroup.getByRole('button', { name: /Все статусы/ }));
    await waitFor(() => {
      expect(screen.getByText('Алина Соколова')).toBeVisible();
    });

    const searchBox = screen.getByRole('searchbox', {
      name: 'Поиск пользователей по ФИО или email',
    });
    await user.type(searchBox, 'college@guap.ru');
    await waitFor(() => {
      expect(listUsersSpy).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'college@guap.ru', page: 1 }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText('Марина Волкова')).toBeVisible();
      expect(screen.queryByText('Алина Соколова')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Очистить поиск' }));
    await waitFor(() => {
      expect(screen.getByText('Алина Соколова')).toBeVisible();
    });

    await user.type(searchBox, 'Максим Орлов');
    await waitFor(() => {
      expect(screen.getByText('Максим Орлов')).toBeVisible();
      expect(screen.queryByText('Алина Соколова')).not.toBeInTheDocument();
    });

    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('enforces strict self-block protection in table row, detail drawer, and demo mutation', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api', {
      id: 'different-live-id',
      email: 'ADMIN@GUAP-DEMO.RU',
      fullName: 'Сергей Волков',
    });
    vi.spyOn(adminRepository, 'listUsers').mockImplementation(async (params) =>
      adminDemoData.listUsers(params),
    );
    const updateStatusSpy = vi.spyOn(adminRepository, 'updateUserStatus');

    renderWithProviders(<AdminOrgsUsersPage />, {
      initialEntries: ['/admin/organizations?tab=users'],
    });

    const selfNameNode = await screen.findByText('Сергей Волков');
    const selfRow = selfNameNode.closest('tr');
    if (!selfRow) throw new Error('Ожидалась строка текущего администратора в таблице');

    expect(within(selfRow).getByText('Текущий аккаунт')).toBeVisible();
    const selfBlockBtn = within(selfRow).getByRole('button', {
      name: 'Нельзя заблокировать текущий аккаунт Сергей Волков',
    });
    expect(selfBlockBtn).toBeDisabled();

    await user.click(
      within(selfRow).getByRole('button', { name: 'Карточка пользователя Сергей Волков' }),
    );

    const drawer = screen.getByRole('dialog', { name: 'Сергей Волков' });
    const drawerScope = within(drawer);
    expect(drawerScope.getByText('Текущий аккаунт')).toBeVisible();
    expect(drawerScope.getByText('Защита текущего оператора')).toBeVisible();
    expect(
      drawerScope.getByRole('button', { name: 'Нельзя заблокировать текущий аккаунт' }),
    ).toBeDisabled();
    expect(
      screen.queryByRole('dialog', { name: 'Заблокировать пользователя' }),
    ).not.toBeInTheDocument();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
    expect(updateStatusSpy).not.toHaveBeenCalled();

    expect(() => adminDemoData.updateUserStatus('admin-user-1', 'SUSPENDED')).toThrow(
      /собственной учётной записи/i,
    );
  });

  it('enforces self-block protection by user id match even when email differs', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api', {
      id: 'admin-user-1',
      email: 'alias-operator@guap-demo.ru',
      fullName: 'Сергей Волков',
    });
    vi.spyOn(adminRepository, 'listUsers').mockImplementation(async (params) =>
      adminDemoData.listUsers(params),
    );

    renderWithProviders(<AdminOrgsUsersPage />, {
      initialEntries: ['/admin/organizations?tab=users'],
    });

    const selfRow = (await screen.findByText('Сергей Волков')).closest('tr');
    if (!selfRow) throw new Error('Ожидалась строка текущего администратора');
    expect(
      within(selfRow).getByRole('button', {
        name: 'Нельзя заблокировать текущий аккаунт Сергей Волков',
      }),
    ).toBeDisabled();

    await user.click(
      within(selfRow).getByRole('button', { name: 'Карточка пользователя Сергей Волков' }),
    );
    const drawerScope = within(screen.getByRole('dialog', { name: 'Сергей Волков' }));
    expect(
      drawerScope.getByRole('button', { name: 'Нельзя заблокировать текущий аккаунт' }),
    ).toBeDisabled();
  });

  it('shows empty state and ErrorState recovery on Users tab', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const listUsersSpy = vi
      .spyOn(adminRepository, 'listUsers')
      .mockRejectedValueOnce(
        new ApiError({ code: 'INTERNAL_ERROR', statusCode: 500, message: 'Users unavailable' }),
      )
      .mockImplementation(async (params) => adminDemoData.listUsers(params));

    renderWithProviders(<AdminOrgsUsersPage />, {
      initialEntries: ['/admin/organizations?tab=users'],
    });

    expect(
      await screen.findByRole('heading', { name: 'Не удалось загрузить реестр пользователей' }),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await screen.findByText('Алина Соколова')).toBeVisible();
    expect(listUsersSpy).toHaveBeenCalledTimes(2);

    const searchBox = screen.getByRole('searchbox', {
      name: 'Поиск пользователей по ФИО или email',
    });
    await user.type(searchBox, 'no-such-user-xyz@example.invalid');
    expect(await screen.findByRole('heading', { name: 'Пользователи не найдены' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Сбросить поиск и фильтры' }));
    expect(await screen.findByText('Алина Соколова')).toBeVisible();
    expect(searchBox).toHaveValue('');
  });

  it('blocks and unblocks another user via confirmation modal, updates drawer/table/counts and shows Toasts', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listUsers').mockImplementation(async (params) =>
      adminDemoData.listUsers(params),
    );
    const updateStatusSpy = vi
      .spyOn(adminRepository, 'updateUserStatus')
      .mockImplementation(async (id, status, reason) =>
        adminDemoData.updateUserStatus(id, status, reason),
      );

    renderWithProviders(<AdminOrgsUsersPage />, {
      initialEntries: ['/admin/organizations?tab=users'],
    });

    expect(await screen.findByText('Алина Соколова')).toBeVisible();

    const statusGroup = within(
      screen.getByRole('group', { name: 'Фильтр пользователей по статусу' }),
    );
    expect(statusGroup.getByRole('button', { name: /Активные\s*10/ })).toBeVisible();
    expect(statusGroup.getByRole('button', { name: /Заблокированные\s*2/ })).toBeVisible();

    await user.click(
      screen.getByRole('button', { name: 'Заблокировать пользователя Алина Соколова' }),
    );

    const blockModal = screen.getByRole('dialog', { name: 'Заблокировать пользователя' });
    const blockScope = within(blockModal);
    expect(blockScope.getByText('Алина Соколова')).toBeVisible();
    expect(blockScope.getByText('alina.sokolova@school9.ru')).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);

    const reasonTextarea = blockScope.getByLabelText('Причина блокировки');
    await user.type(reasonTextarea, 'Проверка службы безопасности');
    await user.click(blockScope.getByRole('button', { name: 'Заблокировать' }));

    await waitFor(() => {
      expect(updateStatusSpy).toHaveBeenCalledWith(
        'demo-student-1',
        'SUSPENDED',
        'Проверка службы безопасности',
        false,
      );
      expect(
        screen.queryByRole('dialog', { name: 'Заблокировать пользователя' }),
      ).not.toBeInTheDocument();
    });

    const alinaRow = screen.getByText('Алина Соколова').closest('tr');
    if (!alinaRow) throw new Error('Ожидалась строка пользователя Алина Соколова');
    expect(within(alinaRow).getByText('Заблокирован')).toBeVisible();
    expect(statusGroup.getByRole('button', { name: /Активные\s*9/ })).toBeVisible();
    expect(statusGroup.getByRole('button', { name: /Заблокированные\s*3/ })).toBeVisible();

    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(within(toastList).getByText('Пользователь заблокирован')).toBeVisible();

    await user.click(
      within(alinaRow).getByRole('button', { name: 'Карточка пользователя Алина Соколова' }),
    );
    const drawer = screen.getByRole('dialog', { name: 'Алина Соколова' });
    const drawerScope = within(drawer);
    expect(drawerScope.getByText('alina.sokolova@school9.ru')).toBeVisible();
    expect(drawerScope.getByText('+7 (921) 412-18-04')).toBeVisible();
    expect(drawerScope.getByText('Заблокирован')).toBeVisible();

    await user.click(drawerScope.getByRole('button', { name: 'Разблокировать' }));
    const unblockModal = screen.getByRole('dialog', { name: 'Разблокировать пользователя' });
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
    await user.click(within(unblockModal).getByRole('button', { name: 'Разблокировать' }));

    await waitFor(() => {
      expect(updateStatusSpy).toHaveBeenCalledWith('demo-student-1', 'ACTIVE', undefined, false);
      expect(
        screen.queryByRole('dialog', { name: 'Разблокировать пользователя' }),
      ).not.toBeInTheDocument();
      expect(drawerScope.getByText('Активен')).toBeVisible();
    });

    expect(statusGroup.getByRole('button', { name: /Активные\s*10/ })).toBeVisible();
    expect(statusGroup.getByRole('button', { name: /Заблокированные\s*2/ })).toBeVisible();
    expect(within(toastList).getByText('Пользователь разблокирован')).toBeVisible();
  });

  it('calls GET /admin/users and PATCH /admin/users/:id/status and resets demo state cleanly', async () => {
    const sampleList = adminDemoData.listUsers({ page: 1, pageSize: 10 });
    const sampleUpdated = {
      ...sampleList.items[2]!,
      status: 'SUSPENDED',
      isBlocked: true,
      countsByStatus: { ALL: 12, ACTIVE: 9, BLOCKED: 3 },
    };

    const requestSpy = vi
      .spyOn(apiClient, 'request')
      .mockResolvedValueOnce(sampleList)
      .mockResolvedValueOnce(sampleUpdated);

    const listResult = await adminRepository.listUsers({
      search: '  alina  ',
      role: 'STUDENT',
      status: 'ACTIVE',
      page: 1,
      pageSize: 10,
    });
    expect(requestSpy).toHaveBeenNthCalledWith(1, '/admin/users', expect.anything(), {
      query: {
        search: 'alina',
        role: 'STUDENT',
        status: 'ACTIVE',
        page: 1,
        pageSize: 10,
      },
      signal: undefined,
    });
    expect(listResult.items.length).toBe(10);

    const statusResult = await adminRepository.updateUserStatus(
      'user-uuid-1',
      'SUSPENDED',
      '  Нарушение правил  ',
    );
    expect(requestSpy).toHaveBeenNthCalledWith(
      2,
      '/admin/users/user-uuid-1/status',
      expect.anything(),
      {
        method: 'PATCH',
        body: {
          status: 'SUSPENDED',
          reason: 'Нарушение правил',
        },
      },
    );
    expect(statusResult.isBlocked).toBe(true);
    expect(statusResult.countsByStatus?.BLOCKED).toBe(3);

    await adminRepository.updateUserStatus('demo-student-1', 'SUSPENDED', 'Тест', true);
    expect(adminDemoData.listUsers().countsByStatus.BLOCKED).toBe(3);
    resetDemoAdminState();
    expect(adminDemoData.listUsers().countsByStatus.BLOCKED).toBe(2);
  });
});

describe('Admin prohibited legal wording regression guard (3.3.5)', () => {
  it('verifies prohibited legal regex is false across all admin pages, drawers and modals', async () => {
    const user = userEvent.setup();
    authenticateAdmin('mock');

    const assertNoProhibitedCopy = () => {
      expect(PROHIBITED_LEGAL_REGEX.test(document.body.textContent ?? '')).toBe(false);
    };

    renderWithProviders(
      <Routes>
        <Route
          path="/admin/*"
          element={
            <AdminLayout>
              <Routes>
                <Route path="overview" element={<AdminOverviewPage />} />
                <Route path="organizations" element={<AdminOrgsUsersPage />} />
              </Routes>
            </AdminLayout>
          }
        />
      </Routes>,
      { initialEntries: ['/admin/overview'] },
    );

    expect(await screen.findByRole('heading', { name: 'Пульт оператора' })).toBeVisible();
    assertNoProhibitedCopy();

    const header = document.querySelector('.ui-topbar');
    if (!header) throw new Error('Ожидалась верхняя шапка .ui-topbar');
    await user.click(within(header as HTMLElement).getByRole('button', { name: /Меню аккаунта/ }));
    await user.click(within(header as HTMLElement).getByRole('menuitem', { name: 'Выйти' }));
    expect(screen.getByRole('dialog')).toBeVisible();
    assertNoProhibitedCopy();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Отмена' }));

    const sidebar = document.querySelector('.ui-sidebar');
    if (!sidebar) throw new Error('Ожидалась боковая навигация .ui-sidebar');
    await user.click(within(sidebar as HTMLElement).getByRole('link', { name: /Организации/ }));
    expect(await screen.findByText('Колледж ГУАП')).toBeVisible();
    assertNoProhibitedCopy();

    await user.click(
      screen.getByRole('button', { name: 'Реквизиты организации Учебный центр «Орбита»' }),
    );
    expect(screen.getByRole('dialog', { name: 'Учебный центр «Орбита»' })).toBeVisible();
    assertNoProhibitedCopy();
    const orgDrawerButtons = within(
      screen.getByRole('dialog', { name: 'Учебный центр «Орбита»' }),
    ).getAllByRole('button', { name: 'Закрыть' });
    const closeOrgDrawerBtn = orgDrawerButtons[orgDrawerButtons.length - 1];
    if (!closeOrgDrawerBtn) throw new Error('Ожидалась кнопка закрытия drawer организации');
    await user.click(closeOrgDrawerBtn);

    await user.click(
      screen.getByRole('button', { name: 'Одобрить организацию ИТ-Колледж Невского района' }),
    );
    expect(
      screen.getByRole('dialog', { name: 'Подтвердить верификацию организации' }),
    ).toBeVisible();
    assertNoProhibitedCopy();
    await user.click(
      within(screen.getByRole('dialog', { name: 'Подтвердить верификацию организации' })).getByRole(
        'button',
        { name: 'Отмена' },
      ),
    );

    await user.click(
      screen.getByRole('button', { name: 'Отклонить заявку ИТ-Колледж Невского района' }),
    );
    expect(screen.getByRole('dialog', { name: 'Отклонить заявку организации' })).toBeVisible();
    assertNoProhibitedCopy();
    await user.click(
      within(screen.getByRole('dialog', { name: 'Отклонить заявку организации' })).getByRole(
        'button',
        { name: 'Отмена' },
      ),
    );

    await user.click(screen.getByRole('tab', { name: 'Пользователи' }));
    expect(await screen.findByText('Алина Соколова')).toBeVisible();
    assertNoProhibitedCopy();

    await user.click(screen.getByRole('button', { name: 'Карточка пользователя Сергей Волков' }));
    expect(screen.getByRole('dialog', { name: 'Сергей Волков' })).toBeVisible();
    assertNoProhibitedCopy();
    const selfDrawerButtons = within(
      screen.getByRole('dialog', { name: 'Сергей Волков' }),
    ).getAllByRole('button', { name: 'Закрыть' });
    const closeSelfDrawerBtn = selfDrawerButtons[selfDrawerButtons.length - 1];
    if (!closeSelfDrawerBtn) throw new Error('Ожидалась кнопка закрытия drawer пользователя');
    await user.click(closeSelfDrawerBtn);

    await user.click(
      screen.getByRole('button', { name: 'Заблокировать пользователя Алина Соколова' }),
    );
    expect(screen.getByRole('dialog', { name: 'Заблокировать пользователя' })).toBeVisible();
    assertNoProhibitedCopy();
    await user.click(
      within(screen.getByRole('dialog', { name: 'Заблокировать пользователя' })).getByRole(
        'button',
        { name: 'Отмена' },
      ),
    );

    await user.click(
      screen.getByRole('button', { name: 'Разблокировать пользователя Дарья Смирнова' }),
    );
    expect(screen.getByRole('dialog', { name: 'Разблокировать пользователя' })).toBeVisible();
    assertNoProhibitedCopy();
    await user.click(
      within(screen.getByRole('dialog', { name: 'Разблокировать пользователя' })).getByRole(
        'button',
        { name: 'Отмена' },
      ),
    );
  });
});
