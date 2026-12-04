import { QueryClient } from '@tanstack/react-query';
import { ApiError, type ApiErrorCode, type Repositories } from '@career-nav/api-contracts';
import { ZodError } from 'zod';
import { getErrorMessageByCode } from '@/localization';
import { mockRepositories } from './mock';

export type DataSourceMode = 'mock' | 'api';

/**
 * Explicit data source marker.
 * Currently backed by stateful in-memory GUAP mock repositories (`mockRepositories`).
 * Never pretends a remote server was called when running in `'mock'` mode.
 */
export const DATA_SOURCE_MODE: DataSourceMode =
  process.env.EXPO_PUBLIC_DATA_SOURCE === 'api' ? 'api' : 'mock';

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
      lower.includes('network request failed') ||
      lower.includes('offline') ||
      lower.includes('failed to fetch');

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
 * Uses `mockRepositories` by default and can be swapped via DI (`configureRepositories`)
 * when an HTTP backend implementation is attached.
 */
export let repositories: Repositories = mockRepositories;

export function configureRepositories(nextRepositories: Repositories): void {
  repositories = nextRepositories;
}

export function resetRepositoriesToMock(): void {
  repositories = mockRepositories;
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
