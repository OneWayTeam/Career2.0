export interface ApiMeta {
  requestId: string;
  timestamp: string;
}

export interface ApiSuccessResponse<T> {
  data: T;
  meta: ApiMeta;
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
  error: {
    code: ApiErrorCode;
    message: string;
    fieldErrors?: ApiFieldError[];
    requestId: string;
    retryable: boolean;
  };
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
