import { QueryClient } from '@tanstack/react-query';
import { ApiError, type ApiErrorCode, type Repositories } from '@career-nav/api-contracts';
import { ZodError } from 'zod';
import { getErrorMessageByCode } from '@/localization';
import { httpRepositories } from './http';
import { mockRepositories } from './mock';

export type DataSourceMode = 'mock' | 'api';

/**
 * Resolves whether the mobile app should talk to the live HTTP backend (`'api'`)
 * or the in-memory GUAP mock repositories (`'mock'`).
 *
 * - Uses `'api'` when `EXPO_PUBLIC_API_URL` is configured (or `EXPO_PUBLIC_DATA_SOURCE === 'api'`)
 *   and `EXPO_PUBLIC_USE_MOCKS !== 'true'` and `NODE_ENV !== 'test'`.
 * - Defaults to `'mock'` in Jest (`NODE_ENV === 'test'`) or when `EXPO_PUBLIC_USE_MOCKS === 'true'`.
 */
export function resolveDataSourceMode(
  env: Record<string, string | undefined> = process.env,
): DataSourceMode {
  if (env.EXPO_PUBLIC_USE_MOCKS === 'true') {
    return 'mock';
  }
  if (env.EXPO_PUBLIC_DATA_SOURCE === 'api') {
    return 'api';
  }
  if (env.NODE_ENV === 'test') {
    return 'mock';
  }
  if (env.EXPO_PUBLIC_API_URL && env.EXPO_PUBLIC_API_URL.trim().length > 0) {
    return 'api';
  }
  return 'mock';
}

export const DATA_SOURCE_MODE: DataSourceMode = resolveDataSourceMode();

export const IS_MOCK_MODE: boolean = DATA_SOURCE_MODE === 'mock';

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|authorization|cookie|totp|accesscode|inn|birthdate/i;

function redactValue(value: unknown, depth: number = 0): unknown {
  if (depth > 4 || value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    if (/^Bearer\s+/i.test(value) || /^mock_(access|refresh)_/i.test(value)) {
      return '[REDACTED]';
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entryVal] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactValue(entryVal, depth + 1);
      }
    }
    return out;
  }
  return value;
}

const isSilentTestEnv = process.env.NODE_ENV === 'test';

export const logger = {
  debug(message: string, meta?: Record<string, unknown>): void {
    if (isSilentTestEnv) {
      return;
    }
    const safeMeta = meta ? redactValue(meta) : undefined;
    console.debug(`[CareerNav][DEBUG] ${message}`, safeMeta ?? '');
  },

  info(message: string, meta?: Record<string, unknown>): void {
    if (isSilentTestEnv) {
      return;
    }
    const safeMeta = meta ? redactValue(meta) : undefined;
    console.info(`[CareerNav][INFO] ${message}`, safeMeta ?? '');
  },

  warn(message: string, meta?: Record<string, unknown>): void {
    if (isSilentTestEnv) {
      return;
    }
    const safeMeta = meta ? redactValue(meta) : undefined;
    console.warn(`[CareerNav][WARN] ${message}`, safeMeta ?? '');
  },

  error(message: string, error?: unknown, meta?: Record<string, unknown>): void {
    if (isSilentTestEnv) {
      return;
    }
    const safeMeta = meta ? redactValue(meta) : undefined;
    const errSummary =
      error instanceof Error ? { name: error.name, message: error.message } : redactValue(error);
    console.error(`[CareerNav][ERROR] ${message}`, errSummary ?? '', safeMeta ?? '');
  },

  redact: redactValue,
};

export function normalizeError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    return err;
  }

  if (err instanceof ZodError) {
    const fieldErrors = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'form',
      message: issue.message,
    }));
    return new ApiError({
      code: 'VALIDATION_ERROR',
      message: fieldErrors[0]?.message ?? getErrorMessageByCode('VALIDATION_ERROR'),
      statusCode: 400,
      fieldErrors,
      retryable: false,
    });
  }

  if (err instanceof Error) {
    const lower = err.message.toLowerCase();
    const isNetwork =
      err.name === 'AbortError' ||
      lower.includes('network request failed') ||
      lower.includes('offline') ||
      lower.includes('failed to fetch') ||
      lower.includes('timed out') ||
      lower.includes('aborted');

    const code: ApiErrorCode = isNetwork ? 'NETWORK_OFFLINE' : 'INTERNAL_ERROR';
    return new ApiError({
      code,
      message: isNetwork ? getErrorMessageByCode('NETWORK_OFFLINE') : err.message,
      statusCode: isNetwork ? 0 : 500,
      retryable: isNetwork,
    });
  }

  return new ApiError({
    code: 'INTERNAL_ERROR',
    message: getErrorMessageByCode('INTERNAL_ERROR'),
    statusCode: 500,
    retryable: true,
  });
}

/**
 * Active repository container.
 * Uses `httpRepositories` when `DATA_SOURCE_MODE === 'api'` (production with `EXPO_PUBLIC_API_URL`
 * and `EXPO_PUBLIC_USE_MOCKS !== 'true'`), and `mockRepositories` in test/mock mode.
 *
 * When Demo Mode is activated at runtime via `setForceMockMode(true)`, the dynamic `Proxy`
 * transparently routes every repository call to `mockRepositories` even if `EXPO_PUBLIC_API_URL`
 * was configured in the environment.
 */
let baseRepositories: Repositories = IS_MOCK_MODE ? mockRepositories : httpRepositories;
let forceMockMode: boolean = false;

function resolveActiveRepositories(): Repositories {
  return forceMockMode ? mockRepositories : baseRepositories;
}

export const repositories: Repositories = new Proxy({} as Repositories, {
  get(_target, prop, receiver) {
    const active = resolveActiveRepositories();
    return Reflect.get(active, prop, receiver);
  },
  has(_target, prop) {
    return Reflect.has(resolveActiveRepositories(), prop);
  },
  ownKeys() {
    return Reflect.ownKeys(resolveActiveRepositories());
  },
  getOwnPropertyDescriptor(_target, prop) {
    return Reflect.getOwnPropertyDescriptor(resolveActiveRepositories(), prop);
  },
});

export function setForceMockMode(enabled: boolean): void {
  forceMockMode = enabled;
}

export function isForceMockMode(): boolean {
  return forceMockMode;
}

export function configureRepositories(nextRepositories: Repositories): void {
  forceMockMode = false;
  baseRepositories = nextRepositories;
}

export function resetRepositoriesToMock(): void {
  forceMockMode = false;
  baseRepositories = mockRepositories;
}

export function resetRepositoriesToHttp(): void {
  forceMockMode = false;
  baseRepositories = httpRepositories;
}

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        gcTime: 10 * 60 * 1000,
        refetchOnReconnect: true,
        retry: (failureCount, error) => {
          const normalized = normalizeError(error);
          if (!normalized.retryable) {
            return false;
          }
          return failureCount < 2;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export const queryClient: QueryClient = createAppQueryClient();
