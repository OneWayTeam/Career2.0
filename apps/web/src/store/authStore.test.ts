import { afterEach, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { apiClient } from '@/services/apiClient';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from './appStore';
import { useAuthStore } from './authStore';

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

afterEach(() => {
  apiClient.clearSession();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  queryClient.clear();
  backendFetch.mockReset();
});

const account = {
  id: 'parent-id',
  role: 'PARENT',
  fullName: 'Родитель',
  email: 'parent@guap.example',
};

function data(payload: unknown) {
  return Response.json({ success: true, data: payload });
}

test('отказ refresh сбрасывает токен, сессию, активного ребёнка, счётчик и кеш пользователя', async () => {
  let revoked = false;
  backendFetch.mockImplementation(async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/api/v1/auth/login') {
      return data({ user: account, accessToken: 'parent-token', expiresIn: 60 });
    }
    if (path === '/api/v1/me' && !revoked) {
      return data({
        ...account,
        status: 'ACTIVE',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        parentProfile: { activeChildId: 'child-id' },
        orgMemberships: [],
      });
    }
    return Response.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Session expired' } },
      { status: 401 },
    );
  });

  await useAuthStore.getState().login({ email: account.email, password: 'unit-test' });
  expect(useAuthStore.getState()).toMatchObject({
    status: 'authenticated',
    session: { user: { id: account.id }, source: 'api' },
  });
  expect(useAppStore.getState().selectedChildId).toBe('child-id');
  useAppStore.getState().setUnreadCount(3);
  queryClient.setQueryData(['parent', 'profile'], { id: account.id });

  revoked = true;
  await expect(apiClient.request('/me', z.unknown())).rejects.toMatchObject({
    code: 'SESSION_EXPIRED',
  });
  expect(useAuthStore.getState()).toMatchObject({
    status: 'guest',
    session: null,
    user: null,
    activeOrgSubRole: undefined,
  });
  expect(useAppStore.getState()).toMatchObject({
    selectedChildId: null,
    unreadNotificationsCount: 0,
    hasSyncedUnreadCount: false,
  });
  expect(queryClient.getQueryData(['parent', 'profile'])).toBeUndefined();

  backendFetch.mockResolvedValueOnce(data({}));
  await apiClient.request('/me', z.unknown());
  expect(new Headers(backendFetch.mock.lastCall?.[1]?.headers).has('Authorization')).toBe(false);
});

test('выход при истёкшей серверной сессии завершается локально', async () => {
  backendFetch.mockImplementation(async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/api/v1/auth/login') {
      return data({ user: account, accessToken: 'parent-token', expiresIn: 60 });
    }
    if (
      path === '/api/v1/me' &&
      !backendFetch.mock.calls.some(([previous]) => String(previous).endsWith('/auth/logout'))
    ) {
      return data({
        ...account,
        status: 'ACTIVE',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        orgMemberships: [],
      });
    }
    return Response.json({ error: { message: 'Session expired' } }, { status: 401 });
  });
  await useAuthStore.getState().login({ email: account.email, password: 'unit-test' });
  await expect(useAuthStore.getState().logout()).resolves.toBeUndefined();
  expect(useAuthStore.getState()).toMatchObject({ status: 'guest', session: null, isBusy: false });
});
