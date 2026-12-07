import type { createApiClient as ApiClientFactory } from '@/services/apiClient';

export const TEST_API_BASE_URL = 'https://api.example/api/v1';

export const ORG_FORM_FAILURE_MATRIX = [400, 403, 500, 'timeout'] as const;

export type OrgFormFailure = (typeof ORG_FORM_FAILURE_MATRIX)[number];

type ApiClientFactoryFn = typeof ApiClientFactory;
type FormTestApiClient = ReturnType<ApiClientFactoryFn>;
type HttpFailureStatus = Exclude<OrgFormFailure, 'timeout'>;

const FAILURE_ENVELOPES: Record<HttpFailureStatus, { error: { code: string; message: string } }> = {
  400: {
    error: {
      code: 'BAD_REQUEST',
      message: 'Bad request',
    },
  },
  403: {
    error: {
      code: 'FORBIDDEN',
      message: 'Forbidden',
    },
  },
  500: {
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
    },
  },
};

export function failFormRequest(
  failure: OrgFormFailure,
  signal: AbortSignal | null | undefined,
): Promise<Response> {
  if (failure === 'timeout') {
    if (!signal) {
      throw new Error('failFormRequest("timeout") requires an AbortSignal');
    }

    if (signal.aborted) {
      return Promise.reject(signal.reason);
    }

    return new Promise<Response>((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
  }

  return Promise.resolve(
    new Response(JSON.stringify(FAILURE_ENVELOPES[failure]), {
      status: failure,
      headers: {
        'content-type': 'application/json',
      },
    }),
  );
}

export function createFormTestApiClient(
  factory: ApiClientFactoryFn,
  fetcher: typeof fetch,
): FormTestApiClient {
  const client = factory(TEST_API_BASE_URL, fetcher);
  const request: typeof client.request = (path, schema, options) =>
    client.request(path, schema, { timeoutMs: 100, ...options });
  return { ...client, request };
}
