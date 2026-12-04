import { ApiError, type ApiErrorCode, type ApiFieldError } from '@career-nav/api-contracts';
import type { OrgSubRole, Session, User, UserRole } from '@career-nav/shared-types';
import { secureStorage } from '@/storage/secureStorage';

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface ApiRequestOptions {
  method?: HttpMethod;
  path: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  idempotencyKey?: string;
  correlationId?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
  correlationId?: string;
}

export interface ApiFailureEnvelope {
  success: false;
  error: {
    code?: string;
    message?: string;
    details?: unknown;
    fieldErrors?: ApiFieldError[];
  };
  correlationId?: string;
}

export interface BackendAuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt?: string;
  expiresIn?: number;
  mfaVerified?: boolean;
  idleTimeoutMinutes?: number;
  user?: Partial<User> & {
    id?: string;
    email?: string;
    fullName?: string;
    role?: string;
    orgSubRoles?: OrgSubRole[];
    organizationId?: string;
  };
}

export type SessionExpiredHandler = () => void;

export const DEFAULT_TIMEOUT_MS = 8000;

const MUTATION_METHODS: ReadonlySet<HttpMethod> = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  if (init.signal || typeof AbortController === 'undefined') {
    return fetch(url, init);
  }

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutHandle);
  }
}

let customBaseUrl: string | null = null;
let sessionExpiredHandler: SessionExpiredHandler | null = null;
let activeRefreshPromise: Promise<Session> | null = null;

export function getApiBaseUrl(): string {
  const configured =
    customBaseUrl ?? process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';
  return configured.replace(/\/+$/, '');
}

export function setApiBaseUrl(url: string | null): void {
  customBaseUrl = url;
}

export function setSessionExpiredHandler(handler: SessionExpiredHandler | null): void {
  sessionExpiredHandler = handler;
}

export function generateCorrelationId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `mob-${timePart}-${randomPart}`;
}

export function generateIdempotencyKey(prefix: string = 'idem'): string {
  const randomPart = Math.random().toString(36).slice(2, 12);
  const timePart = Date.now().toString(36);
  return `${prefix}-${timePart}-${randomPart}`;
}

function mapBackendRole(role?: string): UserRole {
  if (role === 'ORG_MEMBER' || role === 'ORGANIZATION') {
    return 'ORGANIZATION';
  }
  if (role === 'STUDENT' || role === 'PARENT' || role === 'PLATFORM_ADMIN' || role === 'GUEST') {
    return role;
  }
  return 'STUDENT';
}

export function normalizeSessionPayload(
  payload: BackendAuthResponse,
  previousSession?: Session | null,
): Session {
  const nowIso = new Date().toISOString();
  const expiresAt =
    payload.expiresAt ?? new Date(Date.now() + (payload.expiresIn ?? 900) * 1000).toISOString();

  const prevUser = previousSession?.user;
  const incomingUser = payload.user;

  const user: User = {
    id: incomingUser?.id ?? prevUser?.id ?? 'unknown',
    email: incomingUser?.email ?? prevUser?.email ?? '',
    fullName: incomingUser?.fullName ?? prevUser?.fullName ?? '',
    phone: incomingUser?.phone ?? prevUser?.phone,
    avatarUrl: incomingUser?.avatarUrl ?? prevUser?.avatarUrl,
    role: incomingUser?.role ? mapBackendRole(incomingUser.role) : (prevUser?.role ?? 'STUDENT'),
    orgSubRoles: incomingUser?.orgSubRoles ?? prevUser?.orgSubRoles ?? [],
    activeOrgSubRole: incomingUser?.activeOrgSubRole ?? prevUser?.activeOrgSubRole,
    organizationId: incomingUser?.organizationId ?? prevUser?.organizationId,
    emailVerified: incomingUser?.emailVerified ?? prevUser?.emailVerified ?? true,
    mfaEnabled: incomingUser?.mfaEnabled ?? prevUser?.mfaEnabled ?? false,
    createdAt: incomingUser?.createdAt ?? prevUser?.createdAt ?? nowIso,
    updatedAt: incomingUser?.updatedAt ?? nowIso,
  };

  return {
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    expiresAt,
    user,
    mfaVerified: payload.mfaVerified ?? previousSession?.mfaVerified ?? true,
    idleTimeoutMinutes: payload.idleTimeoutMinutes ?? previousSession?.idleTimeoutMinutes ?? 30,
  };
}

function mapBackendErrorCode(code: string | undefined, status: number): ApiErrorCode {
  switch (code) {
    case 'VALIDATION_ERROR':
    case 'BAD_REQUEST':
    case 'UNPROCESSABLE_ENTITY':
      return 'VALIDATION_ERROR';
    case 'UNAUTHORIZED':
      return 'UNAUTHORIZED';
    case 'MFA_REQUIRED':
      return 'MFA_REQUIRED';
    case 'SESSION_EXPIRED':
      return 'SESSION_EXPIRED';
    case 'FORBIDDEN':
      return 'FORBIDDEN';
    case 'NOT_FOUND':
      return 'NOT_FOUND';
    case 'CONFLICT':
      return 'CONFLICT';
    case 'TOO_MANY_REQUESTS':
    case 'RATE_LIMITED':
      return 'RATE_LIMITED';
    case 'NETWORK_OFFLINE':
      return 'NETWORK_OFFLINE';
    default:
      break;
  }

  if (status === 400 || status === 422) {
    return 'VALIDATION_ERROR';
  }
  if (status === 401) {
    return 'UNAUTHORIZED';
  }
  if (status === 403) {
    return 'FORBIDDEN';
  }
  if (status === 404) {
    return 'NOT_FOUND';
  }
  if (status === 409) {
    return 'CONFLICT';
  }
  if (status === 429) {
    return 'RATE_LIMITED';
  }
  return 'INTERNAL_ERROR';
}

function extractFieldErrors(details: unknown): ApiFieldError[] | undefined {
  if (!details || typeof details !== 'object') {
    return undefined;
  }
  if (Array.isArray(details)) {
    return details
      .filter((item): item is string => typeof item === 'string')
      .map((message) => ({ field: 'form', message }));
  }
  const fieldErrors: ApiFieldError[] = [];
  for (const [field, value] of Object.entries(details as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      for (const msg of value) {
        if (typeof msg === 'string') {
          fieldErrors.push({ field, message: msg });
        }
      }
    } else if (typeof value === 'string') {
      fieldErrors.push({ field, message: value });
    }
  }
  return fieldErrors.length > 0 ? fieldErrors : undefined;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const fullUrl = `${baseUrl}${normalizedPath}`;

  if (!query) {
    return fullUrl;
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, String(value));
    }
  }
  const qs = params.toString();
  return qs.length > 0 ? `${fullUrl}?${qs}` : fullUrl;
}

function isEnvelopeRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function buildApiErrorFromPayload(
  payload: unknown,
  status: number,
  fallbackCorrelationId: string,
): ApiError {
  if (isEnvelopeRecord(payload) && payload.success === false && isEnvelopeRecord(payload.error)) {
    const errObj = payload.error;
    const rawCode = typeof errObj.code === 'string' ? errObj.code : undefined;
    const message =
      typeof errObj.message === 'string' ? errObj.message : `Request failed with status ${status}`;
    const correlationId =
      typeof payload.correlationId === 'string' ? payload.correlationId : fallbackCorrelationId;
    const fieldErrors = Array.isArray(errObj.fieldErrors)
      ? (errObj.fieldErrors as ApiFieldError[])
      : extractFieldErrors(errObj.details);

    return new ApiError({
      code: mapBackendErrorCode(rawCode, status),
      message,
      statusCode: status,
      fieldErrors,
      requestId: correlationId,
      retryable: status >= 500 || status === 429,
    });
  }

  return new ApiError({
    code: mapBackendErrorCode(undefined, status),
    message:
      isEnvelopeRecord(payload) && typeof payload.message === 'string'
        ? payload.message
        : `HTTP request failed with status ${status}`,
    statusCode: status,
    requestId: fallbackCorrelationId,
    retryable: status >= 500 || status === 429,
  });
}

async function performSingleFlightRefresh(): Promise<Session> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    const currentSession = await secureStorage.loadSession();
    if (!currentSession?.refreshToken) {
      await secureStorage.clearSession();
      sessionExpiredHandler?.();
      throw new ApiError({
        code: 'SESSION_EXPIRED',
        message: 'Session has expired. Please sign in again.',
        statusCode: 401,
        retryable: false,
      });
    }

    const correlationId = generateCorrelationId();
    const url = buildUrl('/auth/refresh');

    let response: Response;
    try {
      response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Correlation-Id': correlationId,
        },
        body: JSON.stringify({ refreshToken: currentSession.refreshToken }),
      });
    } catch {
      throw new ApiError({
        code: 'NETWORK_OFFLINE',
        message: 'Network request failed while refreshing session',
        statusCode: 0,
        requestId: correlationId,
        retryable: true,
      });
    }

    const payload = await parseJsonSafe(response);

    if (!response.ok || (isEnvelopeRecord(payload) && payload.success === false)) {
      await secureStorage.clearSession();
      sessionExpiredHandler?.();
      throw new ApiError({
        code: 'SESSION_EXPIRED',
        message: 'Session expired. Please sign in again.',
        statusCode: 401,
        requestId: correlationId,
        retryable: false,
      });
    }

    const rawData =
      isEnvelopeRecord(payload) && payload.success === true
        ? (payload.data as BackendAuthResponse)
        : (payload as BackendAuthResponse);

    if (!rawData?.accessToken || !rawData?.refreshToken) {
      await secureStorage.clearSession();
      sessionExpiredHandler?.();
      throw new ApiError({
        code: 'SESSION_EXPIRED',
        message: 'Invalid refresh response from server',
        statusCode: 401,
        requestId: correlationId,
        retryable: false,
      });
    }

    const rotatedSession = normalizeSessionPayload(rawData, currentSession);
    await secureStorage.saveSession(rotatedSession);
    return rotatedSession;
  })();

  try {
    return await activeRefreshPromise;
  } finally {
    activeRefreshPromise = null;
  }
}

async function executeRequest<T>(
  options: ApiRequestOptions,
  hasRetriedAfterRefresh: boolean,
): Promise<{ data: T; meta?: Record<string, unknown>; correlationId: string }> {
  const method: HttpMethod = options.method ?? 'GET';
  const correlationId = options.correlationId ?? generateCorrelationId();
  const url = buildUrl(options.path, options.query);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Correlation-Id': correlationId,
    ...(options.headers ?? {}),
  };

  if (options.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (MUTATION_METHODS.has(method) && !headers['Idempotency-Key']) {
    headers['Idempotency-Key'] = options.idempotencyKey ?? generateIdempotencyKey();
  }

  if (!options.skipAuth) {
    const session = await secureStorage.loadSession();
    if (session?.accessToken) {
      headers.Authorization = `Bearer ${session.accessToken}`;
    }
  }

  let response: Response;
  try {
    response = await fetchWithTimeout(
      url,
      {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: options.signal,
      },
      options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    );
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'AbortError';
    const message = isTimeout
      ? 'Request timed out'
      : error instanceof Error
        ? error.message
        : 'Network request failed';
    throw new ApiError({
      code: 'NETWORK_OFFLINE',
      message,
      statusCode: 0,
      requestId: correlationId,
      retryable: true,
    });
  }

  if (response.status === 401 && !options.skipAuth && !hasRetriedAfterRefresh) {
    await performSingleFlightRefresh();
    return executeRequest<T>(options, true);
  }

  const payload = await parseJsonSafe(response);

  if (!response.ok) {
    throw buildApiErrorFromPayload(payload, response.status, correlationId);
  }

  if (isEnvelopeRecord(payload) && payload.success === false) {
    throw buildApiErrorFromPayload(payload, response.status || 400, correlationId);
  }

  if (isEnvelopeRecord(payload) && payload.success === true && 'data' in payload) {
    return {
      data: payload.data as T,
      meta: isEnvelopeRecord(payload.meta) ? payload.meta : undefined,
      correlationId:
        typeof payload.correlationId === 'string' ? payload.correlationId : correlationId,
    };
  }

  return {
    data: payload as T,
    correlationId,
  };
}

export const apiClient = {
  async request<T>(options: ApiRequestOptions): Promise<T> {
    const result = await executeRequest<T>(options, false);
    return result.data;
  },

  async requestEnvelope<T>(
    options: ApiRequestOptions,
  ): Promise<{ data: T; meta?: Record<string, unknown>; correlationId: string }> {
    return executeRequest<T>(options, false);
  },

  get<T>(
    path: string,
    query?: ApiRequestOptions['query'],
    options?: Omit<ApiRequestOptions, 'method' | 'path' | 'query'>,
  ): Promise<T> {
    return this.request<T>({ ...options, method: 'GET', path, query });
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'path' | 'body'>,
  ): Promise<T> {
    return this.request<T>({ ...options, method: 'POST', path, body });
  },

  patch<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'path' | 'body'>,
  ): Promise<T> {
    return this.request<T>({ ...options, method: 'PATCH', path, body });
  },

  put<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'path' | 'body'>,
  ): Promise<T> {
    return this.request<T>({ ...options, method: 'PUT', path, body });
  },

  delete<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'path' | 'body'>,
  ): Promise<T> {
    return this.request<T>({ ...options, method: 'DELETE', path, body });
  },
};
