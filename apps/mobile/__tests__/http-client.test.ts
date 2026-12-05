import { ApiError } from '@career-nav/api-contracts';
import type { Session } from '@career-nav/shared-types';
import {
  DATA_SOURCE_MODE,
  IS_MOCK_MODE,
  isForceMockMode,
  repositories,
  resetRepositoriesToHttp,
  resetRepositoriesToMock,
  resolveDataSourceMode,
  setForceMockMode,
} from '@/services/api';
import {
  DEFAULT_TIMEOUT_MS,
  apiClient,
  clearOfflineQueue,
  enqueueOfflineMutation,
  flushOfflineQueue,
  getOfflineQueueLength,
  httpRepositories,
  setApiBaseUrl,
  setSessionExpiredHandler,
} from '@/services/http';
import { secureStorage } from '@/storage/secureStorage';
import { useAuthStore } from '@/store';

function makeSession(overrides?: Partial<Session>): Session {
  const now = new Date().toISOString();
  return {
    accessToken: 'access-token-v1',
    refreshToken: 'refresh-token-v1-opaque-1234567890',
    expiresAt: new Date(Date.now() + 900_000).toISOString(),
    mfaVerified: true,
    idleTimeoutMinutes: 30,
    user: {
      id: 'user-1',
      email: 'student@guap.ru',
      fullName: 'Иван Студентов',
      role: 'STUDENT',
      orgSubRoles: [],
      emailVerified: true,
      mfaEnabled: false,
      createdAt: now,
      updatedAt: now,
    },
    ...overrides,
  };
}

function mockJsonResponse(body: unknown, status: number = 200): Response {
  const serialized = JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => serialized,
    json: async () => body,
    headers: new Headers({ 'content-type': 'application/json' }),
  } as unknown as Response;
}

describe('Mobile HTTP apiClient, offlineQueue & data-source switching', () => {
  const originalFetch = global.fetch;

  beforeEach(async () => {
    secureStorage.clearMemoryFallback();
    await secureStorage.clearSession();
    await clearOfflineQueue();
    setApiBaseUrl('https://api.guap-navigator.test/api/v1');
    setSessionExpiredHandler(null);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    setApiBaseUrl(null);
    setSessionExpiredHandler(null);
    jest.restoreAllMocks();
  });

  it('attaches Bearer token, X-Correlation-Id, and Idempotency-Key on mutations and unwraps envelope', async () => {
    await secureStorage.saveSession(makeSession());

    const fetchMock = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      mockJsonResponse({
        success: true,
        data: { id: 'profile-1', fullName: 'Иван Студентов' },
        correlationId: 'corr-12345678',
      }),
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const getRes = await apiClient.get<{ id: string }>('/student/profile');
    expect(getRes).toEqual({ id: 'profile-1', fullName: 'Иван Студентов' });

    const getInit = fetchMock.mock.calls[0]?.[1];
    const getHeaders = (getInit?.headers ?? {}) as Record<string, string>;
    expect(getHeaders.Authorization).toBe('Bearer access-token-v1');
    expect(getHeaders['X-Correlation-Id']).toMatch(/^mob-/);
    expect(getHeaders['Idempotency-Key']).toBeUndefined();

    await apiClient.patch('/student/profile', { city: 'Санкт-Петербург' });
    const patchInit = fetchMock.mock.calls[1]?.[1];
    const patchHeaders = (patchInit?.headers ?? {}) as Record<string, string>;
    expect(patchHeaders.Authorization).toBe('Bearer access-token-v1');
    expect(patchHeaders['Idempotency-Key']).toBeTruthy();
  });

  it('throws normalized ApiError on backend error envelope', async () => {
    const fetchMock = jest.fn(async () =>
      mockJsonResponse(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid payload',
            details: { email: ['Must be a valid email'] },
          },
          correlationId: 'corr-err-001',
        },
        400,
      ),
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      apiClient.post('/auth/login', { email: 'bad' }, { skipAuth: true }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      requestId: 'corr-err-001',
      fieldErrors: [{ field: 'email', message: 'Must be a valid email' }],
    });
  });

  it('handles concurrent 401s with single-flight refresh rotation and transparent retry', async () => {
    await secureStorage.saveSession(makeSession());

    let refreshCallCount = 0;
    const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;

      if (url.endsWith('/auth/refresh')) {
        refreshCallCount += 1;
        return mockJsonResponse({
          success: true,
          data: {
            accessToken: 'access-token-v2',
            refreshToken: 'refresh-token-v2-opaque-0987654321',
            expiresIn: 900,
            user: {
              id: 'user-1',
              email: 'student@guap.ru',
              fullName: 'Иван Студентов',
              role: 'STUDENT',
            },
          },
        });
      }

      if (headers.Authorization === 'Bearer access-token-v1') {
        return mockJsonResponse(
          {
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Token expired' },
          },
          401,
        );
      }

      if (headers.Authorization === 'Bearer access-token-v2') {
        return mockJsonResponse({
          success: true,
          data: { ok: true, path: url },
        });
      }

      return mockJsonResponse({ success: false, error: { code: 'UNAUTHORIZED' } }, 401);
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const [res1, res2] = await Promise.all([
      apiClient.get<{ ok: boolean; path: string }>('/student/profile'),
      apiClient.get<{ ok: boolean; path: string }>('/roadmap'),
    ]);

    expect(refreshCallCount).toBe(1);
    expect(res1.ok).toBe(true);
    expect(res2.ok).toBe(true);

    const updatedSession = await secureStorage.loadSession();
    expect(updatedSession?.accessToken).toBe('access-token-v2');
    expect(updatedSession?.refreshToken).toBe('refresh-token-v2-opaque-0987654321');
  });

  it('clears session and invokes session-expired callback when refresh fails', async () => {
    await secureStorage.saveSession(makeSession());

    const onSessionExpired = jest.fn();
    setSessionExpiredHandler(onSessionExpired);

    const fetchMock = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        return mockJsonResponse(
          {
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Refresh token revoked' },
          },
          401,
        );
      }
      return mockJsonResponse(
        {
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Expired access token' },
        },
        401,
      );
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(apiClient.get('/student/profile')).rejects.toThrow(ApiError);
    await expect(secureStorage.loadSession()).resolves.toBeNull();
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('deduplicates offline mutations by idempotencyKey and flushes in FIFO order', async () => {
    const first = await enqueueOfflineMutation({
      method: 'POST',
      path: '/lessons/lesson-1/complete',
      body: { trialId: 'trial-1' },
      idempotencyKey: 'lesson-complete-1',
    });
    const duplicate = await enqueueOfflineMutation({
      method: 'POST',
      path: '/lessons/lesson-1/complete',
      body: { trialId: 'trial-1' },
      idempotencyKey: 'lesson-complete-1',
    });
    await enqueueOfflineMutation({
      method: 'PATCH',
      path: '/notifications/n-1/read',
      idempotencyKey: 'notif-read-1',
    });

    expect(duplicate.idempotencyKey).toBe(first.idempotencyKey);
    expect(await getOfflineQueueLength()).toBe(2);

    const sentHeaders: Record<string, string>[] = [];
    const fetchMock = jest.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      sentHeaders.push((init?.headers ?? {}) as Record<string, string>);
      return mockJsonResponse({ success: true, data: { ok: true } });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await flushOfflineQueue();
    expect(result).toEqual({ flushed: 2, remaining: 0, failed: 0 });
    expect(await getOfflineQueueLength()).toBe(0);
    expect(sentHeaders[0]?.['Idempotency-Key']).toBe('lesson-complete-1');
    expect(sentHeaders[1]?.['Idempotency-Key']).toBe('notif-read-1');
  });

  it('switches IS_MOCK_MODE / resolveDataSourceMode correctly based on environment', () => {
    // Jest environment defaults to mock mode so existing tests stay isolated
    expect(IS_MOCK_MODE).toBe(true);
    expect(DATA_SOURCE_MODE).toBe('mock');

    // Production with EXPO_PUBLIC_API_URL -> api mode
    expect(
      resolveDataSourceMode({
        NODE_ENV: 'production',
        EXPO_PUBLIC_API_URL: 'https://api.guap.ru/api/v1',
      }),
    ).toBe('api');

    // Explicit EXPO_PUBLIC_USE_MOCKS=true overrides EXPO_PUBLIC_API_URL
    expect(
      resolveDataSourceMode({
        NODE_ENV: 'production',
        EXPO_PUBLIC_API_URL: 'https://api.guap.ru/api/v1',
        EXPO_PUBLIC_USE_MOCKS: 'true',
      }),
    ).toBe('mock');

    // Test environment keeps mock mode even if EXPO_PUBLIC_API_URL is set
    expect(
      resolveDataSourceMode({
        NODE_ENV: 'test',
        EXPO_PUBLIC_API_URL: 'https://api.guap.ru/api/v1',
      }),
    ).toBe('mock');

    // All 10 repository namespaces exist on httpRepositories
    expect(Object.keys(httpRepositories).sort()).toEqual([
      'admin',
      'aiAssistant',
      'auth',
      'career',
      'diagnostics',
      'education',
      'notifications',
      'organization',
      'parent',
      'student',
    ]);
  });

  it('aborts hanging fetch requests after timeout and rejects with NETWORK_OFFLINE', async () => {
    expect(DEFAULT_TIMEOUT_MS).toBe(8000);

    const fetchMock = jest.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('The operation was aborted.');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        }),
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      apiClient.get('/student/profile', undefined, { skipAuth: true, timeoutMs: 25 }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'NETWORK_OFFLINE',
      statusCode: 0,
      retryable: true,
    });
  });

  it('routes repositories to mockRepositories when Demo Mode activates setForceMockMode even if HTTP mode is configured', async () => {
    const fetchMock = jest.fn(async () => {
      throw new Error('Should not hit network in Demo Mode');
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    resetRepositoriesToHttp();
    setForceMockMode(true);
    expect(isForceMockMode()).toBe(true);

    const page = await repositories.career.listSpecialties({ page: 1, pageSize: 5 });
    expect(page.items.length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();

    await useAuthStore.getState().switchDemoRole('STUDENT');
    expect(isForceMockMode()).toBe(true);
    const profile = await repositories.student.getProfile();
    expect(profile.userId).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    await useAuthStore.getState().logout();
    expect(isForceMockMode()).toBe(false);
    resetRepositoriesToMock();
  });

  it('calls updated backend endpoints for operatorLogin, admission GPA, enrollment, quota, and uppercase push platform', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({
        url,
        method: init?.method ?? 'GET',
        body: typeof init?.body === 'string' ? init.body : undefined,
      });

      if (url.endsWith('/auth/operator/login')) {
        return mockJsonResponse({
          success: true,
          data: {
            accessToken: 'op-access',
            refreshToken: 'op-refresh',
            expiresIn: 1800,
            user: { id: 'admin-1', email: 'admin@guap.ru', role: 'PLATFORM_ADMIN' },
          },
        });
      }
      return mockJsonResponse({ success: true, data: {} });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await httpRepositories.auth.operatorLogin({
      email: 'admin@guap.ru',
      password: 'Password123',
      totpCode: '123456',
    });

    await secureStorage.saveSession(
      makeSession({
        user: {
          ...makeSession().user,
          role: 'ORGANIZATION',
          organizationId: 'org-guap-uuid',
        },
      }),
    );

    await httpRepositories.career.calculateAdmission({
      specialtyId: 'spec_09_02_07',
      certificateGpa: 4.65,
      baseGrade: 9,
      honorsCertificate: true,
    });
    await httpRepositories.career.submitEnrollmentRequest({
      organizationId: 'org-guap-uuid',
      specialtyId: 'spec_09_02_07',
      examScore: 4.65,
      certificateGpa: 4.65,
      baseGrade: 9,
      fundingType: 'BUDGET',
    });
    await httpRepositories.career.getEnrollmentStatus();
    await httpRepositories.organization.updateSpecialtyQuota?.({
      specialtyId: 'spec_09_02_07',
      cutoffBudgetGpa: 4.68,
      cutoffPaidGpa: 3.85,
      budgetSeats: 50,
      paidSeats: 45,
    });
    await httpRepositories.notifications.registerDeviceToken('push-token-1', 'ios');

    expect(calls[0]?.url).toContain('/auth/operator/login');
    expect(calls[1]?.url).toContain(
      '/specialties/spec_09_02_07/admission-chance?gpa=4.65&baseGrade=GRADE_9&honorsCertificate=true',
    );
    expect(calls[2]?.url).toContain('/admission/enrollment');
    expect(calls[2]?.body).toContain('"certificateGpa":4.65');
    expect(calls[3]?.url).toContain('/admission/status');
    expect(calls[4]?.url).toContain('/org/org-guap-uuid/specialties/spec_09_02_07/quota');
    expect(calls[5]?.url).toContain('/notifications/push-subscriptions');
    expect(calls[5]?.body).toContain('"platform":"IOS"');
  });
});
