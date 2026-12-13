import { expect, test, vi } from 'vitest';
import { z } from 'zod';
import { createApiClient } from './apiClient';

const base = 'https://api.example/api/v1';
const result = z.object({ saved: z.boolean() });
const oldToken = { accessToken: 'old', expiresIn: 60, user: { id: 'student' } };
const newToken = { ...oldToken, accessToken: 'new' };

function success(data: unknown) {
  return Response.json({ success: true, data });
}

function failure(status: number, body?: { error?: { code?: string; message?: string } }) {
  return Response.json(
    {
      success: false,
      error: body?.error ?? { message: 'Запрос отклонён' },
    },
    { status },
  );
}

test('Bearer прикрепляется к защищённому запросу и отсутствует в публичном', async () => {
  const fetcher = vi.fn<typeof fetch>(async () => success({ saved: true }));
  const api = createApiClient(base, fetcher);
  api.acceptToken(oldToken);

  await api.request('/me', result);
  await api.request('/auth/login', result, { public: true, method: 'POST', body: {} });
  expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer old');
  expect(new Headers(fetcher.mock.calls[1]?.[1]?.headers).has('Authorization')).toBe(false);
});

test('параллельные 401 и поздний ответ используют обновлённый токен и исходные параметры запроса', async () => {
  let resolveLate: (response: Response) => void = () => {};
  const late = new Promise<Response>((resolve) => {
    resolveLate = resolve;
  });
  let resolveRefresh: (response: Response) => void = () => {};
  const refreshResponse = new Promise<Response>((resolve) => {
    resolveRefresh = resolve;
  });
  const fetcher = vi.fn<typeof fetch>(async (url, init) => {
    const headers = new Headers(init?.headers);
    if (url === `${base}/auth/refresh`) return refreshResponse;
    if (headers.get('Authorization') === 'Bearer new') return success({ saved: true });
    if (url === `${base}/slow`) return late;
    return failure(401);
  });
  const api = createApiClient(base, fetcher);
  api.acceptToken(oldToken);
  const pending = api.request('/slow', result);
  const writesInFlight = Promise.all([
    api.request('/write', result, { method: 'POST', body: { value: 42 }, query: { active: true } }),
    api.request('/second', result),
  ]);
  const refreshCalls = () => fetcher.mock.calls.filter(([url]) => url === `${base}/auth/refresh`);
  await vi.waitFor(() => expect(refreshCalls().length).toBeGreaterThan(0));
  resolveRefresh(success(newToken));
  await writesInFlight;
  resolveLate(failure(401));
  await expect(pending).resolves.toEqual({ saved: true });

  const writes = fetcher.mock.calls.filter(([url]) => url === `${base}/write?active=true`);
  expect(writes).toHaveLength(2);
  const first = new Headers(writes[0]?.[1]?.headers);
  const retry = new Headers(writes[1]?.[1]?.headers);
  expect(first.get('Authorization')).toBe('Bearer old');
  expect(retry.get('Authorization')).toBe('Bearer new');
  expect(retry.get('Idempotency-Key')).toBe(first.get('Idempotency-Key'));
  expect(retry.get('X-Correlation-Id')).toBe(first.get('X-Correlation-Id'));
  expect(writes[1]?.[1]?.body).toBe(writes[0]?.[1]?.body);
  const refreshes = refreshCalls();
  expect(refreshes).toHaveLength(1);
  expect(refreshes[0]?.[1]).toMatchObject({ credentials: 'include', method: 'POST', body: '{}' });
  expect(new Headers(refreshes[0]?.[1]?.headers).has('Authorization')).toBe(false);
});

test('отказ обновления завершает сессию один раз, ошибка сервера допускает повтор', async () => {
  let refreshStatus = 503;
  const fetcher = vi.fn<typeof fetch>(async (url) =>
    failure(url === `${base}/auth/refresh` ? refreshStatus : 401),
  );
  const api = createApiClient(base, fetcher);
  const expired = vi.fn();
  api.setSessionExpiredHandler(expired);
  api.acceptToken(oldToken);

  await expect(api.request('/me', result)).rejects.toMatchObject({
    statusCode: 503,
    retryable: true,
  });
  expect(expired).not.toHaveBeenCalled();
  refreshStatus = 401;
  const responses = await Promise.allSettled([
    api.request('/me', result),
    api.request('/other', result),
  ]);
  expect(responses).toEqual([
    expect.objectContaining({
      status: 'rejected',
      reason: expect.objectContaining({ code: 'SESSION_EXPIRED' }),
    }),
    expect.objectContaining({
      status: 'rejected',
      reason: expect.objectContaining({ code: 'SESSION_EXPIRED' }),
    }),
  ]);
  expect(expired).toHaveBeenCalledTimes(1);
});

test('ошибка публичного запроса сохраняет код, поля и идентификатор без refresh', async () => {
  const fetcher = vi.fn<typeof fetch>(async () =>
    Response.json(
      {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Проверьте почту',
          details: { email: ['Некорректный адрес'] },
        },
        correlationId: 'server-1234',
      },
      { status: 400 },
    ),
  );
  const api = createApiClient(base, fetcher);
  await expect(
    api.request('/auth/login', result, { public: true, body: {}, method: 'POST' }),
  ).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
    fieldErrors: [{ field: 'email', message: 'Некорректный адрес' }],
    requestId: 'server-1234',
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test('таймаут применяется при чтении тела даже с внешним сигналом', async () => {
  const fetcher = vi.fn<typeof fetch>(async (_url, init) => {
    const stream = new ReadableStream({
      start(controller) {
        init?.signal?.addEventListener('abort', () => controller.error(init.signal?.reason));
      },
    });
    return new Response(stream, { status: 200 });
  });
  const api = createApiClient(base, fetcher);
  const controller = new AbortController();
  await expect(
    api.request('/me', result, { timeoutMs: 10, signal: controller.signal }),
  ).rejects.toMatchObject({ statusCode: 408, retryable: true });
  expect(controller.signal.aborted).toBe(false);
});

test('cookie-only запрос со старым пользователем завершает локальную сессию без refresh', async () => {
  const fetcher = vi.fn<typeof fetch>(async () =>
    Response.json(
      {
        success: false,
        error: { code: 'SESSION_EXPIRED', message: 'Session belongs to a different account' },
      },
      { status: 401 },
    ),
  );
  const api = createApiClient(base, fetcher);
  const expired = vi.fn();
  api.setPrincipal('first-account');
  api.setSessionExpiredHandler(expired);

  await expect(api.request('/notifications', z.unknown())).rejects.toMatchObject({
    code: 'SESSION_EXPIRED',
  });
  expect(expired).toHaveBeenCalledTimes(1);
  expect(fetcher).toHaveBeenCalledTimes(1);
  const headers = new Headers(fetcher.mock.lastCall?.[1]?.headers);
  expect(headers.get('X-Expected-User-Id')).toBe('first-account');
  expect(headers.has('Authorization')).toBe(false);
});

test('две вкладки восстанавливают сессию с одним refresh и без лишней проверки первой вкладки', async () => {
  const key = `career-nav:refresh:${base}`;
  localStorage.removeItem(key);
  let lock = Promise.resolve();
  vi.stubGlobal('navigator', {
    locks: {
      request(_key: string, callback: () => Promise<void>) {
        const acquired = lock.then(callback);
        lock = acquired.catch(() => undefined);
        return acquired;
      },
    },
  });
  let activeCookie = false;
  const calls: string[] = [];
  const fetcher = vi.fn<typeof fetch>(async (url) => {
    const path = new URL(String(url)).pathname;
    calls.push(path);
    if (path.endsWith('/auth/refresh')) {
      activeCookie = true;
      return success(newToken);
    }
    return activeCookie ? success({ id: 'student' }) : failure(401);
  });
  try {
    const first = createApiClient(base, fetcher);
    const second = createApiClient(base, fetcher);
    const me = z.object({ id: z.string() });
    await expect(
      Promise.all([first.request('/me', me), second.request('/me', me)]),
    ).resolves.toEqual([{ id: 'student' }, { id: 'student' }]);
    expect(calls.slice(0, 3)).toEqual(['/api/v1/me', '/api/v1/me', '/api/v1/auth/refresh']);
    expect(calls.filter((path) => path.endsWith('/auth/refresh'))).toHaveLength(1);
  } finally {
    localStorage.removeItem(key);
    vi.unstubAllGlobals();
  }
});

test('ручное refreshSession разделяет single-flight блокировку с фоновой ротацией 401 и обновляет sessionExpiresAt', async () => {
  const serverExpiresAt = '2026-12-07T18:30:00.000Z';
  let refreshCount = 0;
  let protectedAttempts = 0;
  let releaseRefresh!: () => void;
  const refreshGate = new Promise<void>((resolve) => {
    releaseRefresh = resolve;
  });

  const fetcher = vi.fn<typeof fetch>(async (url) => {
    const path = new URL(String(url)).pathname;
    if (path.endsWith('/auth/refresh')) {
      refreshCount += 1;
      await refreshGate;
      return success({
        ...newToken,
        sessionExpiresAt: serverExpiresAt,
        idleTimeoutMinutes: 30,
      });
    }
    protectedAttempts += 1;
    if (protectedAttempts === 1) return failure(401);
    return success({ ok: true });
  });

  const client = createApiClient(base, fetcher);
  const timings: Array<string | null> = [];
  client.subscribeSessionTiming((timing) => timings.push(timing.expiresAt));

  const bgRequest = client.request('/admin/dashboard', z.object({ ok: z.boolean() }));
  await Promise.resolve();
  await Promise.resolve();
  const manualExtend = client.refreshSession();
  releaseRefresh();

  const [bgRes, extendRes] = await Promise.all([bgRequest, manualExtend]);
  expect(bgRes).toEqual({ ok: true });
  expect(refreshCount).toBe(1);
  expect(extendRes.sessionExpiresAt).toBe(serverExpiresAt);
  expect(extendRes.idleTimeoutMinutes).toBe(30);
  expect(timings).toContain(serverExpiresAt);
});

test('запрос в полёте со старым токеном во время штатного refresh не сбрасывает сессию, а повторяется с новым токеном', async () => {
  let releaseInFlight!: () => void;
  const inFlightGate = new Promise<void>((resolve) => {
    releaseInFlight = resolve;
  });
  let refreshCalls = 0;
  const expiredSpy = vi.fn();
  const seenAuthHeaders: Array<string | null> = [];

  const fetcher = vi.fn<typeof fetch>(async (url, init) => {
    const path = new URL(String(url)).pathname;
    const auth = new Headers(init?.headers).get('Authorization');
    if (path.endsWith('/auth/refresh')) {
      refreshCalls += 1;
      return success({
        accessToken: 'rotated-access-token',
        expiresIn: 900,
        sessionExpiresAt: '2026-12-07T19:00:00.000Z',
        user: { id: 'admin-1' },
      });
    }
    seenAuthHeaders.push(auth);
    if (auth === 'Bearer old-access-token') {
      await inFlightGate;
      // Server rotated S1 -> S2 while this request was in flight and returns retryable UNAUTHORIZED
      return failure(401, {
        error: { code: 'UNAUTHORIZED', message: 'Access token superseded by session rotation' },
      });
    }
    if (auth === 'Bearer rotated-access-token') {
      return success({ ok: true });
    }
    return failure(401);
  });

  const client = createApiClient(base, fetcher);
  client.setSessionExpiredHandler(expiredSpy);
  client.acceptToken({
    accessToken: 'old-access-token',
    expiresIn: 900,
    user: { id: 'admin-1' },
  });

  // Start request with old token while manual refresh rotates the session
  const inFlightReq = client.request('/admin/dashboard', z.object({ ok: z.boolean() }));
  await client.refreshSession();
  releaseInFlight();

  await expect(inFlightReq).resolves.toEqual({ ok: true });
  expect(expiredSpy).not.toHaveBeenCalled();
  expect(refreshCalls).toBe(1);
  expect(seenAuthHeaders).toEqual(['Bearer old-access-token', 'Bearer rotated-access-token']);
});

test('запрос со старым токеном из соседней вкладки после ротации cookie подхватывает новую сессию без разлогина, а отзыв администратором завершает сессию сразу', async () => {
  const key = `career-nav:refresh:${base}`;
  localStorage.removeItem(key);
  vi.stubGlobal('navigator', {
    locks: {
      request: async (_name: string, callback: () => Promise<unknown>) => callback(),
    },
  });

  try {
    const expiredTab2 = vi.fn();
    let adminRevoked = false;
    let refreshCount = 0;

    const fetcher = vi.fn<typeof fetch>(async (url, init) => {
      const path = new URL(String(url)).pathname;
      const auth = new Headers(init?.headers).get('Authorization');

      if (adminRevoked) {
        return failure(401, {
          error: { code: 'SESSION_EXPIRED', message: 'User account is suspended or inactive' },
        });
      }
      if (path.endsWith('/auth/refresh')) {
        refreshCount += 1;
        return success({
          accessToken: 'tab2-fresh-token',
          expiresIn: 900,
          user: { id: 'admin-1' },
        });
      }
      // Tab 2 sends stale in-memory Bearer from before Tab 1's rotation -> server returns retryable UNAUTHORIZED
      if (auth === 'Bearer tab2-stale-token') {
        return failure(401, {
          error: { code: 'UNAUTHORIZED', message: 'Access token superseded by session rotation' },
        });
      }
      // Cookie-only probe (/me) and retry without stale Bearer succeed using Tab 1's rotated HttpOnly cookie
      if (!auth && path.endsWith('/me')) {
        return success({ id: 'admin-1', sessionExpiresAt: '2026-12-07T19:15:00.000Z' });
      }
      if (!auth && path.endsWith('/admin/users')) {
        return success({ items: ['ok'] });
      }
      return failure(401);
    });

    const tab2 = createApiClient(base, fetcher);
    tab2.setSessionExpiredHandler(expiredTab2);
    tab2.acceptToken({
      accessToken: 'tab2-stale-token',
      expiresIn: 900,
      user: { id: 'admin-1' },
    });

    // Sibling tab recovers via shared rotated HttpOnly cookie without triggering logout or extra /auth/refresh
    await expect(
      tab2.request('/admin/users', z.object({ items: z.array(z.string()) })),
    ).resolves.toEqual({ items: ['ok'] });
    expect(expiredTab2).not.toHaveBeenCalled();
    expect(refreshCount).toBe(0);
    expect(tab2.getSessionTiming().expiresAt).toBe('2026-12-07T19:15:00.000Z');

    // Now admin suspends/revokes the user -> immediate SESSION_EXPIRED logout without refresh
    adminRevoked = true;
    await expect(
      tab2.request('/admin/users', z.object({ items: z.array(z.string()) })),
    ).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(expiredTab2).toHaveBeenCalledTimes(1);
    expect(refreshCount).toBe(0);
  } finally {
    localStorage.removeItem(key);
    vi.unstubAllGlobals();
  }
});
