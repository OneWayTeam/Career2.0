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

    const now = new Date();
    const [account, session] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, status: true, deletedAt: true },
      }),
      this.prisma.session.findUnique({
        where: { id: payload.sid },
        select: {
          id: true,
          userId: true,
          tokenFamilyId: true,
          replacedBySessionId: true,
          revokedAt: true,
          revokeReason: true,
          expiresAt: true,
        },
      }),
    ]);

    if (!account || account.deletedAt !== null || account.status !== 'ACTIVE') {
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'User account is suspended or inactive',
      });
    }

    if (!session || session.userId !== payload.sub) {
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'Session has been revoked or expired',
      });
    }

    if (session.revokedAt !== null) {
      if (session.revokeReason === 'ROTATED' && session.replacedBySessionId !== null) {
        const activeFamilySession = await this.prisma.session.findFirst({
          where: {
            userId: payload.sub,
            tokenFamilyId: session.tokenFamilyId,
            revokedAt: null,
            expiresAt: { gt: now },
          },
          select: { id: true },
        });
        if (activeFamilySession) {
          throw new UnauthorizedException({
            code: 'UNAUTHORIZED',
            message: 'Access token superseded by session rotation',
          });
        }
      }
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'Session has been revoked or expired',
      });
    }

    if (session.expiresAt <= now) {
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'Session has been revoked or expired',
      });
    }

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
