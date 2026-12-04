import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { OrgSubRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ORG_SUB_ROLES_KEY } from '../decorators/auth.decorators';
import type { RequestWithUser } from '../types/authenticated-user.interface';

@Injectable()
export class OrgMembershipGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    if (user.role === 'PLATFORM_ADMIN') {
      return true;
    }

    const orgId = request.params?.orgId;
    if (!orgId) {
      throw new ForbiddenException('Organization identifier is required');
    }

    const membership = await this.prisma.orgMember.findUnique({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: orgId,
        },
      },
      include: {
        organization: {
          select: {
            id: true,
            verificationStatus: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!membership || membership.status !== 'ACTIVE') {
      throw new ForbiddenException('Active organization membership is required');
    }

    if (
      !membership.organization ||
      membership.organization.deletedAt !== null ||
      membership.organization.verificationStatus !== 'APPROVED'
    ) {
      throw new ForbiddenException('Organization is not verified');
    }

    const requiredSubRoles = this.reflector.getAllAndOverride<OrgSubRole[]>(ORG_SUB_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (requiredSubRoles && requiredSubRoles.length > 0) {
      const hasSubRole = requiredSubRoles.some((role) => membership.subRoles.includes(role));
      if (!hasSubRole) {
        throw new ForbiddenException('Insufficient organization sub-role permissions');
      }
    }

    return true;
  }
}
