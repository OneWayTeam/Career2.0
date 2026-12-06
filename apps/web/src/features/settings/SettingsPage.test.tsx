import type { OrgSubRole, User, UserRole } from '@career-nav/shared-types';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AppRouter } from '@/router/AppRouter';
import { apiClient } from '@/services/apiClient';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { THEME_STORAGE_KEY } from '@/theme/preference';
import { ToastProvider } from '@/ui';

const { backendFetch } = vi.hoisted(() => ({ backendFetch: vi.fn<typeof fetch>() }));

vi.mock('@/config/env', () => ({
  env: {
    apiUrl: 'https://api.example/api/v1',
    dataSource: 'api',
    appName: 'Карьерный навигатор ГУАП',
  },
}));

vi.mock('@/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/apiClient')>();
  return {
    ...actual,
    apiClient: actual.createApiClient('https://api.example/api/v1', backendFetch),
  };
});

type SignedInRole = Exclude<UserRole, 'GUEST'>;

function CurrentPath() {
  const { pathname } = useLocation();
  return <output aria-label="Текущий URL">{pathname}</output>;
}

function renderSettings(role: SignedInRole, path: string, subRole?: OrgSubRole) {
  const user: User = {
    id: 'user-1',
    role,
    fullName: 'Елена Соколова',
    email: 'elena@guap.ru',
    orgSubRoles: subRole ? [subRole] : [],
    activeOrgSubRole: subRole,
    organizationId: role === 'ORGANIZATION' ? 'guap' : undefined,
    emailVerified: true,
    mfaEnabled: role === 'PLATFORM_ADMIN',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };
  useAuthStore.setState({
    user,
    activeOrgSubRole: subRole,
    session: {
      user,
      source: 'api',
      organizationVerification: role === 'ORGANIZATION' ? 'APPROVED' : undefined,
      onboardingCompleted: true,
    },
    status: 'authenticated',
  });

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
  vi.stubGlobal('matchMedia', (query: string) =>
    Object.assign(new EventTarget(), {
      matches: query.includes('prefers-reduced-motion'),
    }),
  );

  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
  };
});

afterEach(() => {
  cleanup();
  apiClient.clearSession();
  queryClient.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  backendFetch.mockReset();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

test.each([
  ['STUDENT', '/student/settings', undefined],
  ['PARENT', '/parent/settings', undefined],
  ['ORGANIZATION', '/org/profile', 'METHODIST'],
  ['PLATFORM_ADMIN', '/admin/settings', undefined],
] as const)(
  'экран настроек доступен по прямому маршруту для роли %s',
  async (role, path, subRole) => {
    backendFetch.mockImplementation(async (url) => {
      const pathname = new URL(String(url)).pathname;
      if (pathname === '/api/v1/notifications/preferences') {
        return Response.json({
          success: true,
          data: {
            learning: true,
            admission: true,
            parentConsent: true,
            system: true,
            pushEnabled: true,
            emailEnabled: true,
          },
        });
      }
      return Response.json({ success: true, data: { unreadCount: 0 } });
    });

    renderSettings(role, path, subRole);
    expect(screen.getByRole('heading', { name: 'Настройки аккаунта' })).toBeVisible();
    expect(screen.getByText('Елена Соколова')).toBeVisible();
    expect(screen.getByText('elena@guap.ru')).toBeVisible();
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'Push-уведомления' })).toBeChecked();
    });
  },
);

test('SettingsPage переключает тему, каналы уведомлений, показывает reduced-motion и подтверждает logout с очисткой хранилищ', async () => {
  let prefs = {
    learning: true,
    admission: true,
    parentConsent: true,
    system: true,
    pushEnabled: true,
    emailEnabled: true,
  };

  backendFetch.mockImplementation(async (url, init) => {
    const pathname = new URL(String(url)).pathname;
    if (pathname === '/api/v1/notifications/preferences' && init?.method === 'PATCH') {
      prefs = { ...prefs, ...JSON.parse(String(init.body)) };
      return Response.json({ success: true, data: prefs });
    }
    if (pathname === '/api/v1/notifications/preferences') {
      return Response.json({ success: true, data: prefs });
    }
    if (pathname === '/api/v1/auth/logout') {
      return Response.json({ success: true, data: { loggedOut: true } });
    }
    return Response.json({ success: true, data: { unreadCount: 1 } });
  });

  const user = userEvent.setup();
  renderSettings('STUDENT', '/student/settings');
  queryClient.setQueryData(['student', 'profile'], { id: 'student-1' });

  await waitFor(() => {
    expect(screen.getByRole('switch', { name: 'Push-уведомления' })).toBeChecked();
  });

  expect(screen.getByText('Уменьшение анимаций')).toBeVisible();
  expect(screen.getByText('Включено')).toBeVisible();

  await user.click(screen.getByRole('tab', { name: 'Тёмная' }));
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

  const pushSwitch = screen.getByRole('switch', { name: 'Push-уведомления' });
  await user.click(pushSwitch);
  await waitFor(() => {
    expect(pushSwitch).not.toBeChecked();
  });

  await user.click(screen.getAllByRole('button', { name: 'Выйти из аккаунта' })[0]!);
  const dialog = screen.getByRole('dialog', { name: 'Выйти из аккаунта' });
  await user.click(within(dialog).getByRole('button', { name: 'Выйти' }));

  await waitFor(() => {
    expect(screen.getByLabelText('Текущий URL').textContent).toBe('/login');
  });
  expect(useAuthStore.getState()).toMatchObject({
    status: 'guest',
    user: null,
    session: null,
  });
  expect(useAppStore.getState()).toMatchObject({
    selectedChildId: null,
    unreadNotificationsCount: 0,
    hasSyncedUnreadCount: false,
  });
  expect(queryClient.getQueryData(['student', 'profile'])).toBeUndefined();
});

test('SettingsPage сохраняет оба выбора при обратном порядке ответов сервера для разных каналов', async () => {
  const initialPrefs = {
    learning: true,
    admission: true,
    parentConsent: true,
    system: true,
    pushEnabled: true,
    emailEnabled: true,
  };

  let resolveFirstPatch!: (response: Response) => void;
  let resolveSecondPatch!: (response: Response) => void;
  let patchCount = 0;

  backendFetch.mockImplementation(async (url, init) => {
    const pathname = new URL(String(url)).pathname;
    if (pathname === '/api/v1/notifications/preferences' && init?.method === 'PATCH') {
      patchCount += 1;
      if (patchCount === 1) {
        return new Promise<Response>((resolve) => {
          resolveFirstPatch = resolve;
        });
      }
      return new Promise<Response>((resolve) => {
        resolveSecondPatch = resolve;
      });
    }
    if (pathname === '/api/v1/notifications/preferences') {
      return Response.json({ success: true, data: initialPrefs });
    }
    return Response.json({ success: true, data: { unreadCount: 0 } });
  });

  const user = userEvent.setup();
  renderSettings('STUDENT', '/student/settings');

  const pushSwitch = await screen.findByRole('switch', { name: 'Push-уведомления' });
  const emailSwitch = screen.getByRole('switch', { name: 'Письма на электронную почту' });
  expect(pushSwitch).toBeChecked();
  expect(emailSwitch).toBeChecked();

  await user.click(pushSwitch);
  await user.click(emailSwitch);
  expect(pushSwitch).not.toBeChecked();
  expect(emailSwitch).not.toBeChecked();

  // Second request resolves first (server snapshot still has pushEnabled: true)
  resolveSecondPatch(
    Response.json({
      success: true,
      data: { ...initialPrefs, pushEnabled: true, emailEnabled: false },
    }),
  );
  await waitFor(() => {
    expect(emailSwitch).not.toBeChecked();
  });
  expect(pushSwitch).not.toBeChecked();

  // First request resolves later with a stale snapshot (emailEnabled: true)
  resolveFirstPatch(
    Response.json({
      success: true,
      data: { ...initialPrefs, pushEnabled: false, emailEnabled: true },
    }),
  );
  await waitFor(() => {
    expect(pushSwitch).not.toBeChecked();
    expect(emailSwitch).not.toBeChecked();
  });
});
