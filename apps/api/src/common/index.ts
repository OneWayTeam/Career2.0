export type {
  AuthenticatedUser,
  AuthenticatedUserMembership,
  RequestWithUser,
} from './types/authenticated-user.interface';

export {
  CurrentUser,
  IS_PUBLIC_KEY,
  ORG_SUB_ROLES_KEY,
  OrgSubRoles,
  Public,
  REQUIRE_ENROLLED_KEY,
  RequireEnrolled,
  ROLES_KEY,
  Roles,
} from './decorators/auth.decorators';

export { JwtAuthGuard } from './guards/jwt-auth.guard';
export type { JwtAccessPayload } from './guards/jwt-auth.guard';
export { RolesGuard } from './guards/roles.guard';
export { OrgMembershipGuard } from './guards/org-membership.guard';
export { ParentChildGuard } from './guards/parent-child.guard';
export { EnrolledStudentGuard } from './guards/enrolled-student.guard';

export { CorrelationIdInterceptor } from './interceptors/correlation-id.interceptor';
export { TransformResponseInterceptor } from './interceptors/transform-response.interceptor';
export type { ApiSuccessEnvelope } from './interceptors/transform-response.interceptor';
export { GlobalExceptionFilter } from './filters/global-exception.filter';
export type { ApiErrorEnvelope } from './filters/global-exception.filter';
export { ZodValidationPipe } from './pipes/zod-validation.pipe';

export { hashPassword, verifyPassword } from './utils/password';
export { generateOpaqueToken, getCookieValue, parseCookies, sha256Hash } from './utils/tokens';
export {
  decodeBase32,
  decryptMfaSecret,
  encryptMfaSecret,
  generateBase32Secret,
  generateTotpCode,
  verifyTotpCode,
} from './utils/totp';
export { buildPaginationMeta, parsePagination } from './utils/pagination';
export type { PaginationMeta, PaginationQuery, ParsedPagination } from './utils/pagination';
