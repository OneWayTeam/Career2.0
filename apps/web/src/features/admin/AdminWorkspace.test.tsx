import { ApiError } from '@career-nav/api-contracts';
import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type AdminDashboard, adminDemoData, adminRepository } from '@/services/adminRepository';
import { apiClient } from '@/services/apiClient';
import { queryClient as appQueryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { AdminLayout } from './AdminLayout';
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
