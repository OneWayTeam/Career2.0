export interface ApiMeta {
  requestId?: string;
  timestamp?: string;
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  [key: string]: unknown;
}

export interface ApiSuccessResponse<T> {
  success?: true;
  data: T;
  meta?: ApiMeta;
  correlationId?: string;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
}

export type PaginatedResponse<T> = PaginatedResult<T>;

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'MFA_REQUIRED'
  | 'SESSION_EXPIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'NETWORK_OFFLINE'
  | 'INTERNAL_ERROR';

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorEnvelope {
  success?: false;
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
    fieldErrors?: ApiFieldError[];
    requestId?: string;
    retryable?: boolean;
  };
  correlationId?: string;
}

export class ApiError extends Error {
  public readonly code: ApiErrorCode;
  public readonly statusCode: number;
  public readonly fieldErrors?: ApiFieldError[];
  public readonly requestId: string;
  public readonly retryable: boolean;

  constructor(params: {
    code: ApiErrorCode;
    message: string;
    statusCode?: number;
    fieldErrors?: ApiFieldError[];
    requestId?: string;
    retryable?: boolean;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.code = params.code;
    this.statusCode = params.statusCode ?? 400;
    this.fieldErrors = params.fieldErrors;
    this.requestId = params.requestId ?? 'local';
    this.retryable = params.retryable ?? false;
  }
}
