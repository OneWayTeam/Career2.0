import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { UserRole } from '@prisma/client';
import { getEnvConfig } from '../../config/env.config';
import { PrismaService } from '../../database/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/auth.decorators';
import { assertSessionAccount } from '../utils/session-account';
import { getCookieValue } from '../utils/tokens';
import type {
  AuthenticatedUser,
  AuthenticatedUserMembership,
  RequestWithUser,
} from '../types/authenticated-user.interface';

export interface JwtAccessPayload {
  sub: string;
  email: string;
  role: UserRole;
  sid: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException('Authentication token is required');
    }

    let payload: JwtAccessPayload;
    try {
      const env = getEnvConfig();
      payload = await this.jwtService.verifyAsync<JwtAccessPayload>(token, {
        secret: env.JWT_ACCESS_SECRET,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired authentication token');
    }

    if (!payload.sub || !payload.email || !payload.role || !payload.sid) {
      throw new UnauthorizedException('Malformed authentication token');
    }

    assertSessionAccount(request.headers['x-expected-user-id'], payload.sub);

    let memberships: AuthenticatedUserMembership[] = [];
    if (payload.role === 'ORG_MEMBER') {
      const orgMembers = await this.prisma.orgMember.findMany({
        where: {
          userId: payload.sub,
          status: 'ACTIVE',
        },
        select: {
          organizationId: true,
          subRoles: true,
          status: true,
        },
      });

      memberships = orgMembers.flatMap((member) =>
        member.subRoles.map((subRole) => ({
          organizationId: member.organizationId,
          subRole,
          status: member.status,
        })),
      );
    }

    const user: AuthenticatedUser = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      sessionId: payload.sid,
      memberships,
    };

    request.user = user;
    return true;
  }

  private extractToken(request: RequestWithUser): string | null {
    const authHeader = request.headers?.authorization;
    const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
    if (raw && raw.startsWith('Bearer ')) {
      const token = raw.slice(7).trim();
      if (token.length > 0) {
        return token;
      }
    }

    return getCookieValue(request.headers?.cookie, 'cn_access_token');
  }
}
