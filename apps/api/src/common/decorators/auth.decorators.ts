import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { OrgSubRole, UserRole } from '@prisma/client';
import type { AuthenticatedUser, RequestWithUser } from '../types/authenticated-user.interface';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';
export const ORG_SUB_ROLES_KEY = 'orgSubRoles';
export const REQUIRE_ENROLLED_KEY = 'requireEnrolled';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const OrgSubRoles = (...subRoles: OrgSubRole[]) => SetMetadata(ORG_SUB_ROLES_KEY, subRoles);

export const RequireEnrolled = () => SetMetadata(REQUIRE_ENROLLED_KEY, true);

export const CurrentUser = createParamDecorator(
  (data: keyof AuthenticatedUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;
    return data ? user?.[data] : user;
  },
);
