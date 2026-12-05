import type { User } from '@career-nav/shared-types';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AppRouter } from '@/router/AppRouter';
import { apiClient } from '@/services/apiClient';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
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

const initialItems = [
  {
    id: 'n1',
    category: 'LEARNING',
    status: 'UNREAD',
    title: 'Открыт доступ к профпробе',
    body: 'Новый урок по беспилотным системам',
    createdAt: '2026-12-05T10:00:00.000Z',
    readAt: null,
  },
  {
    id: 'n2',
    category: 'ADMISSION',
    status: 'UNREAD',
    title: 'Обновлены квоты приёма',
    body: 'Проверьте проходные баллы аттестата',
    createdAt: '2026-12-05T11:00:00.000Z',
    readAt: null,
  },
  {
    id: 'n3',
    category: 'SYSTEM',
    status: 'READ',
    title: 'Добро пожаловать',
    body: 'Профиль активирован',
    createdAt: '2026-12-04T09:00:00.000Z',
    readAt: '2026-12-04T09:05:00.000Z',
  },
];

function renderNotifications() {
  const student: User = {
    id: 'student-1',
    role: 'STUDENT',
    fullName: 'Артём Соколов',
    email: 'artem@guap.ru',
    orgSubRoles: [],
    emailVerified: true,
    mfaEnabled: false,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };
  useAuthStore.setState({
    user: student,
    session: { user: student, source: 'api', onboardingCompleted: true },
    status: 'authenticated',
  });
  useAppStore.getState().setUnreadCount(2);

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/student/notifications']}>
        <ThemeProvider>
          <ToastProvider>
            <AppRouter />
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
  apiClient.clearSession();
  queryClient.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  backendFetch.mockReset();
  vi.unstubAllGlobals();
});

test('центр уведомлений фильтрует непрочитанные и после «Прочитать все» мгновенно сбрасывает счётчик в appStore и UI', async () => {
  let items = initialItems.map((item) => ({ ...item }));
  backendFetch.mockImplementation(async (url, init) => {
    const parsed = new URL(String(url));
    if (parsed.pathname === '/api/v1/notifications' && parsed.searchParams.get('limit') === '1') {
      const unreadCount = items.filter((item) => item.status !== 'READ').length;
      return Response.json({ success: true, data: { unreadCount } });
    }
    if (parsed.pathname === '/api/v1/notifications') {
      return Response.json({
        success: true,
        data: {
          items,
          unreadCount: items.filter((item) => item.status !== 'READ').length,
        },
      });
    }
    if (parsed.pathname === '/api/v1/notifications/n1/read' && init?.method === 'PATCH') {
      items = items.map((item) => (item.id === 'n1' ? { ...item, status: 'READ' } : item));
      return Response.json({ success: true, data: items[0] });
    }
    if (parsed.pathname === '/api/v1/notifications/read-all' && init?.method === 'POST') {
      items = items.map((item) => ({ ...item, status: 'READ' }));
      return Response.json({ success: true, data: { updatedCount: 1 } });
    }
    return Response.json({ success: false, error: { message: 'Not found' } }, { status: 404 });
  });

  const user = userEvent.setup();
  renderNotifications();

  await waitFor(() => {
    expect(screen.getByText('Непрочитанных: 2')).toBeVisible();
  });
  expect(screen.getByRole('link', { name: 'Центр уведомлений (2)' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Уведомления 2' })).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Непрочитанные (2)' }));
  expect(screen.queryByText('Добро пожаловать')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Непрочитано: Открыт доступ к профпробе' }));
  await waitFor(() => {
    expect(useAppStore.getState().unreadNotificationsCount).toBe(1);
  });
  expect(screen.getByRole('link', { name: 'Центр уведомлений (1)' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Уведомления 1' })).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Прочитать все' }));
  await waitFor(() => {
    expect(useAppStore.getState().unreadNotificationsCount).toBe(0);
  });
  expect(screen.getByText('Все прочитано')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Центр уведомлений' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Уведомления' })).toBeVisible();
  expect(screen.getByRole('list', { name: 'Уведомления' })).toHaveTextContent(
    'Все уведомления прочитаны',
  );
});
