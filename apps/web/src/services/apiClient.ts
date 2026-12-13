import { ApiError, type ApiErrorCode } from '@career-nav/api-contracts';
import { z } from 'zod';
import { env } from '@/config/env';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
type Query = Record<string, string | number | boolean | undefined>;

interface RequestOptions {
  method?: Method;
  query?: Query;
  body?: unknown;
  public?: boolean;
  cookieOnly?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
  idempotencyKey?: string;
}

type PreparedRequest = Omit<RequestOptions, 'body'> & { body?: string };

const fields = z.array(z.object({ field: z.string(), message: z.string() }));
const errorEnvelope = z.object({
  error: z.object({
    code: z.string().optional(),
    message: z.string().optional(),
    details: z.unknown(),
    fieldErrors: fields.optional(),
    requestId: z.string().optional(),
    retryable: z.boolean().optional(),
  }),
  correlationId: z.string().optional(),
});

const statusCodes: Partial<Record<number, ApiErrorCode>> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'VALIDATION_ERROR',
  429: 'RATE_LIMITED',
};
const specialCodes = z.enum([
  'MFA_REQUIRED',
  'SESSION_EXPIRED',
  'VALIDATION_ERROR',
  'RATE_LIMITED',
]);
const errorDetails = z.union([
  z.array(z.string()),
  z.record(z.union([z.string(), z.array(z.string())])),
]);
const tokenSchema = z.object({
  accessToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
  sessionExpiresAt: z.string().optional(),
  idleTimeoutMinutes: z.number().int().positive().optional(),
  user: z.object({
    id: z.string().min(1),
    fullName: z.string().optional(),
    email: z.string().optional(),
  }),
});

export interface ApiSessionTiming {
  expiresAt: string | null;
  idleTimeoutMinutes: number | null;
}

function readError(response: Response, body: unknown, correlationId: string) {
  const parsed = errorEnvelope.safeParse(body);
  const error = parsed.data?.error;
  const detail = errorDetails.safeParse(error?.details);
  const code = specialCodes.safeParse(error?.code);
  const fieldsByName = Array.isArray(detail.data) ? { form: detail.data } : detail.data;
  return new ApiError({
    code: code.data ?? statusCodes[response.status] ?? 'INTERNAL_ERROR',
    message: error?.message ?? `HTTP ${response.status}`,
    statusCode: response.status,
    requestId: parsed.data?.correlationId ?? error?.requestId ?? correlationId,
    retryable: error?.retryable ?? (response.status === 429 || response.status >= 500),
    fieldErrors:
      error?.fieldErrors ??
      (fieldsByName
        ? Object.entries(fieldsByName).flatMap(([field, messages]) =>
            [messages].flat().map((message) => ({ field, message })),
          )
        : undefined),
  });
}

function sessionExpired() {
  return new ApiError({ code: 'SESSION_EXPIRED', statusCode: 401, message: 'Сессия завершена' });
}

function newRequestId() {
  return (
    globalThis.crypto?.randomUUID?.() ?? `web-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

export function createApiClient(
  baseUrl: string,
  fetcher: typeof fetch = globalThis.fetch.bind(globalThis),
) {
  const base = baseUrl.replace(/\/+$/, '');
  const refreshKey = `career-nav:refresh:${base}`;
  let accessToken: string | null = null;
  let principalId: string | null = null;
  let sessionExpiresAt: string | null = null;
  let idleTimeoutMinutes: number | null = null;
  let lastRefreshedUser: { id: string; fullName?: string; email?: string } | null = null;
  let generation = 0;
  let credentialVersion = 0;
  let refreshFlight: Promise<void> | null = null;
  let onExpired = () => {};
  const sessionTimingListeners = new Set<(timing: ApiSessionTiming) => void>();

  function emitSessionTiming() {
    const timing: ApiSessionTiming = {
      expiresAt: sessionExpiresAt,
      idleTimeoutMinutes,
    };
    for (const listener of sessionTimingListeners) {
      listener(timing);
    }
  }

  function setSessionTiming(nextExpiresAt: string | null, nextIdleMinutes?: number | null) {
    let changed = false;
    if (nextExpiresAt !== sessionExpiresAt) {
      sessionExpiresAt = nextExpiresAt;
      changed = true;
    }
    if (nextIdleMinutes !== undefined && nextIdleMinutes !== idleTimeoutMinutes) {
      idleTimeoutMinutes = nextIdleMinutes;
      changed = true;
    }
    if (changed) {
      emitSessionTiming();
    }
  }

  function clearSession() {
    generation += 1;
    credentialVersion += 1;
    principalId = null;
    accessToken = null;
    lastRefreshedUser = null;
    setSessionTiming(null, null);
  }

  function expireSession() {
    clearSession();
    onExpired();
  }

  async function send(
    path: string,
    options: PreparedRequest,
    correlationId: string,
    bearer: string | null,
    expectedAccount?: string | null,
  ): Promise<unknown> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) params.set(key, String(value));
    }
    const query = params.size > 0 ? `?${params}` : '';
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), options.timeoutMs ?? 8000);
    const signal = options.signal
      ? AbortSignal.any([options.signal, timeout.signal])
      : timeout.signal;
    const headers = new Headers({ Accept: 'application/json', 'X-Correlation-Id': correlationId });
    if (options.body !== undefined) headers.set('Content-Type', 'application/json');
    if (bearer) headers.set('Authorization', `Bearer ${bearer}`);
    if (expectedAccount) headers.set('X-Expected-User-Id', expectedAccount);
    if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);

    try {
      const response = await fetcher(`${base}/${path.replace(/^\/+/, '')}${query}`, {
        method: options.method ?? 'GET',
        credentials: 'include',
        headers,
        signal,
        body: options.body,
      });
      const body: unknown =
        response.status === 204
          ? undefined
          : await response.json().catch((error: unknown) => {
              if (error instanceof SyntaxError) return undefined;
              throw error;
            });
      if (!response.ok) throw readError(response, body, correlationId);
      if (response.status === 204) return undefined;
      const envelope = z
        .object({ success: z.literal(true).optional(), data: z.unknown() })
        .safeParse(body);
      if (!envelope.success || envelope.data.data === undefined) {
        throw new ApiError({
          code: 'INTERNAL_ERROR',
          statusCode: 502,
          message: 'Некорректный ответ API',
          requestId: correlationId,
        });
      }
      return envelope.data.data;
    } catch (error) {
      if (options.signal?.aborted) throw options.signal.reason;
      if (error instanceof ApiError) throw error;
      throw new ApiError({
        code: timeout.signal.aborted ? 'INTERNAL_ERROR' : 'NETWORK_OFFLINE',
        statusCode: timeout.signal.aborted ? 408 : 0,
        message: timeout.signal.aborted
          ? 'Сервер не ответил вовремя'
          : 'Не удалось подключиться к серверу',
        requestId: correlationId,
        retryable: true,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  function acceptToken(payload: z.infer<typeof tokenSchema>) {
    if (principalId && principalId !== payload.user.id) {
      expireSession();
      throw sessionExpired();
    }
    principalId = payload.user.id;
    accessToken = payload.accessToken;
    lastRefreshedUser = payload.user;
    credentialVersion += 1;
    if (payload.sessionExpiresAt !== undefined || payload.idleTimeoutMinutes !== undefined) {
      setSessionTiming(
        payload.sessionExpiresAt ?? sessionExpiresAt,
        payload.idleTimeoutMinutes ?? idleTimeoutMinutes,
      );
    }
  }

  async function renew(expectedGeneration: number, checkCookie: boolean) {
    if (generation !== expectedGeneration) throw sessionExpired();
    if (checkCookie) {
      try {
        // Another tab may already have rotated the shared HttpOnly cookie.
        const me = z
          .object({ id: z.string(), sessionExpiresAt: z.string().nullish() })
          .parse(await send('/me', {}, newRequestId(), null, principalId));
        if (generation !== expectedGeneration) throw sessionExpired();
        if (principalId && principalId !== me.id) {
          expireSession();
          throw sessionExpired();
        }
        principalId = me.id;
        accessToken = null;
        credentialVersion += 1;
        if (me.sessionExpiresAt) {
          setSessionTiming(me.sessionExpiresAt);
        }
        return;
      } catch (error) {
        if (generation !== expectedGeneration || !(error instanceof ApiError)) throw error;
        if (error.code === 'SESSION_EXPIRED') {
          expireSession();
          throw error;
        }
        if (error.statusCode !== 401) throw error;
      }
    }

    try {
      const data = await send(
        '/auth/refresh',
        { method: 'POST', body: '{}' },
        newRequestId(),
        null,
        principalId,
      );
      if (generation !== expectedGeneration) throw sessionExpired();
      const tokens = tokenSchema.safeParse(data);
      if (!tokens.success) {
        throw new ApiError({
          code: 'INTERNAL_ERROR',
          statusCode: 502,
          message: 'Некорректный ответ обновления сессии',
        });
      }
      acceptToken(tokens.data);
      try {
        // The marker contains no session data. Tabs use it to detect a completed rotation.
        globalThis.localStorage.setItem(refreshKey, newRequestId());
      } catch {
        // Cookie probing remains available when storage is disabled.
      }
    } catch (error) {
      if (
        generation === expectedGeneration &&
        error instanceof ApiError &&
        [401, 403].includes(error.statusCode)
      ) {
        expireSession();
        throw sessionExpired();
      }
      throw error;
    }
  }

  function readRefreshMarker() {
    try {
      return globalThis.localStorage.getItem(refreshKey);
    } catch {
      return undefined;
    }
  }

  function refresh(expectedGeneration: number, markerAtRequest: string | null | undefined) {
    if (!refreshFlight) {
      const locks = globalThis.navigator?.locks;
      refreshFlight = (
        locks
          ? locks.request(refreshKey, () =>
              renew(
                expectedGeneration,
                markerAtRequest === undefined || readRefreshMarker() !== markerAtRequest,
              ),
            )
          : renew(expectedGeneration, false)
      ).finally(() => {
        refreshFlight = null;
      });
    }
    return refreshFlight;
  }

  return {
    clearSession,
    acceptToken,
    setPrincipal(userId: string) {
      principalId = userId;
    },
    setSessionExpiresAt(expiresAt: string | null, idleMinutes?: number | null) {
      setSessionTiming(expiresAt, idleMinutes);
    },
    getSessionTiming(): ApiSessionTiming {
      return {
        expiresAt: sessionExpiresAt,
        idleTimeoutMinutes,
      };
    },
    subscribeSessionTiming(listener: (timing: ApiSessionTiming) => void) {
      sessionTimingListeners.add(listener);
      return () => {
        sessionTimingListeners.delete(listener);
      };
    },
    setSessionExpiredHandler(handler: () => void) {
      onExpired = handler;
    },
    async waitForRefresh() {
      await refreshFlight?.catch(() => undefined);
    },
    async refreshSession() {
      const currentGeneration = generation;
      if (!refreshFlight) {
        const locks = globalThis.navigator?.locks;
        refreshFlight = (
          locks
            ? locks.request(refreshKey, () => renew(currentGeneration, false))
            : renew(currentGeneration, false)
        ).finally(() => {
          refreshFlight = null;
        });
      }
      await refreshFlight;
      if (generation !== currentGeneration) throw sessionExpired();
      return {
        sessionExpiresAt,
        idleTimeoutMinutes,
        user: lastRefreshedUser,
      };
    },
    async request<T>(path: string, schema: z.ZodType<T>, options: RequestOptions = {}): Promise<T> {
      const currentGeneration = generation;
      const versionUsed = credentialVersion;
      const correlationId = newRequestId();
      const request: PreparedRequest = { ...options, body: JSON.stringify(options.body) };
      if (request.method && request.method !== 'GET') request.idempotencyKey ??= newRequestId();
      const bearer = request.public || request.cookieOnly ? null : accessToken;
      const expectedAccount = request.public ? null : principalId;
      // A guest's cookie-only GET /me already established that the access cookie is absent or invalid.
      const markerAtRequest =
        !request.public &&
        !bearer &&
        path === '/me' &&
        (!request.method || request.method === 'GET') &&
        globalThis.navigator?.locks
          ? readRefreshMarker()
          : undefined;
      let data: unknown;
      try {
        data = await send(path, request, correlationId, bearer, expectedAccount);
      } catch (error) {
        if (request.public || !(error instanceof ApiError) || error.statusCode !== 401) throw error;
        if (generation !== currentGeneration) throw sessionExpired();
        if (error.code === 'SESSION_EXPIRED') {
          expireSession();
          throw error;
        }
        if (credentialVersion === versionUsed) await refresh(currentGeneration, markerAtRequest);
        if (generation !== currentGeneration) throw sessionExpired();
        if (request.signal?.aborted) throw request.signal.reason;
        try {
          data = await send(
            path,
            request,
            correlationId,
            request.cookieOnly ? null : accessToken,
            principalId,
          );
        } catch (retryError) {
          if (
            generation === currentGeneration &&
            retryError instanceof ApiError &&
            retryError.code === 'SESSION_EXPIRED'
          )
            expireSession();
          throw retryError;
        }
      }
      if (!request.public && generation !== currentGeneration) throw sessionExpired();
      const parsed = schema.safeParse(data);
      if (!parsed.success) {
        throw new ApiError({
          code: 'INTERNAL_ERROR',
          statusCode: 502,
          message: 'Некорректные данные API',
          requestId: correlationId,
        });
      }
      return parsed.data;
    },
  };
}

export const apiClient = createApiClient(env.apiUrl);
