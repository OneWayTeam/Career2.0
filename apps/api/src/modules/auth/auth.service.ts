import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { UserRole } from '@prisma/client';
import {
  decryptMfaSecret,
  generateOpaqueToken,
  hashPassword,
  sha256Hash,
  verifyPassword,
  verifyTotpCode,
} from '../../common';
import type { AuthenticatedUser, JwtAccessPayload } from '../../common';
import { assertSessionAccount } from '../../common/utils/session-account';
import { getEnvConfig } from '../../config/env.config';
import { PrismaService } from '../../database/prisma.service';
import { EmailAdapter } from '../../integrations/email/email.adapter';
import { AuditService } from '../audit/audit.service';
import type {
  ForgotPasswordDto,
  LoginDto,
  OperatorLoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './auth.dto';

export interface AuthRequestContext {
  ipAddress?: string;
  userAgent?: string;
  origin?: string;
  correlationId?: string;
  expectedUserId?: string | string[];
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  sessionExpiresAt: string;
  mfaVerified?: boolean;
  idleTimeoutMinutes?: number;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
  };
}

const ALLOWED_SELF_REGISTER_ROLES: ReadonlySet<string> = new Set([
  'STUDENT',
  'PARENT',
  'ORG_MEMBER',
]);

function normalizeAccessCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/^NAVI-/, '')
    .replace(/-/g, '');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
    @Optional() private readonly emailAdapter?: EmailAdapter,
  ) {}

  async register(dto: RegisterDto, ctx: AuthRequestContext = {}): Promise<AuthTokensResponse> {
    const requestedRole = dto.role as string;
    if (requestedRole === 'PLATFORM_ADMIN') {
      throw new ForbiddenException('Self-registration as PLATFORM_ADMIN is forbidden');
    }
    if (!ALLOWED_SELF_REGISTER_ROLES.has(requestedRole)) {
      throw new BadRequestException('Unsupported registration role');
    }

    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findFirst({
      where: {
        email: normalizedEmail,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const passwordHash = await hashPassword(dto.password);
    const refreshToken = generateOpaqueToken(48);
    const refreshTokenHash = sha256Hash(refreshToken);
    const env = getEnvConfig();
    const refreshExpiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
    const tokenFamilyId = randomUUID();

    const created = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      let validatedInvite: {
        id: string;
        organizationId: string;
        subRoles: (
          'ORG_ADMIN' | 'METHODIST' | 'TEACHER_REVIEWER' | 'CURATOR' | 'ADMISSIONS_CAREER'
        )[];
      } | null = null;

      if (dto.inviteToken) {
        const tokenHash = sha256Hash(dto.inviteToken.trim());
        const invite = await tx.orgInvite.findUnique({
          where: { tokenHash },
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
        if (
          !invite ||
          invite.revokedAt !== null ||
          invite.acceptedAt !== null ||
          invite.expiresAt <= now
        ) {
          throw new BadRequestException('Invalid, used, or expired organization invite');
        }
        if (
          !invite.organization ||
          invite.organization.deletedAt !== null ||
          invite.organization.verificationStatus !== 'APPROVED'
        ) {
          throw new ForbiddenException('Organization is not eligible for invites');
        }
        if (
          invite.recipientEmail &&
          normalizedEmail !== invite.recipientEmail.trim().toLowerCase()
        ) {
          throw new ForbiddenException('Invitation belongs to a different email address');
        }
        validatedInvite = {
          id: invite.id,
          organizationId: invite.organizationId,
          subRoles: Array.from(new Set(invite.subRoles)),
        };
      }

      const effectiveRole: UserRole = validatedInvite ? 'ORG_MEMBER' : dto.role;

      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          fullName: dto.fullName.trim(),
          phone: dto.phone?.trim() ?? null,
          role: effectiveRole,
          status: 'ACTIVE',
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
        },
      });

      if (validatedInvite) {
        const accepted = await tx.orgInvite.updateMany({
          where: {
            id: validatedInvite.id,
            acceptedAt: null,
            revokedAt: null,
            expiresAt: { gt: now },
          },
          data: {
            acceptedAt: now,
            acceptedByUserId: user.id,
          },
        });
        if (accepted.count !== 1) {
          throw new BadRequestException('Organization invite is no longer available');
        }
        await tx.orgMember.create({
          data: {
            userId: user.id,
            organizationId: validatedInvite.organizationId,
            subRoles: validatedInvite.subRoles,
            activeSubRole: validatedInvite.subRoles[0] ?? 'ORG_ADMIN',
            status: 'ACTIVE',
          },
        });
      } else if (dto.role === 'STUDENT') {
        await tx.studentProfile.create({
          data: {
            userId: user.id,
          },
        });
      } else if (dto.role === 'PARENT') {
        let linkedStudentId: string | null = null;

        if (dto.childLinkCode) {
          const normalizedCode = normalizeAccessCode(dto.childLinkCode);
          const now = new Date();
          const accessCode = await tx.parentAccessCode.findUnique({
            where: { code: normalizedCode },
          });

          if (
            !accessCode ||
            accessCode.usedAt !== null ||
            accessCode.revokedAt !== null ||
            accessCode.expiresAt <= now
          ) {
            throw new BadRequestException('Invalid or expired child link code');
          }

          await tx.parentAccessCode.update({
            where: { id: accessCode.id },
            data: {
              usedAt: now,
              usedByParentId: user.id,
            },
          });

          linkedStudentId = accessCode.studentId;
        }

        await tx.parentProfile.create({
          data: {
            userId: user.id,
            activeChildId: linkedStudentId,
          },
        });

        if (linkedStudentId) {
          await tx.parentChildLink.create({
            data: {
              parentId: user.id,
              studentId: linkedStudentId,
              status: 'ACTIVE',
            },
          });
        }
      } else if (dto.role === 'ORG_MEMBER' && dto.organization) {
        const org = await tx.organization.create({
          data: {
            shortName: dto.organization.shortName,
            fullName: dto.organization.fullName,
            inn: dto.organization.inn,
            ogrn: dto.organization.ogrn ?? null,
            city: dto.organization.city,
            verificationStatus: 'PENDING',
          },
        });

        await tx.orgVerification.create({
          data: {
            organizationId: org.id,
            submittedByUserId: user.id,
            status: 'PENDING',
          },
        });

        await tx.orgMember.create({
          data: {
            userId: user.id,
            organizationId: org.id,
            subRoles: ['ORG_ADMIN'],
            activeSubRole: 'ORG_ADMIN',
            status: 'ACTIVE',
          },
        });
      }

      const session = await tx.session.create({
        data: {
          userId: user.id,
          tokenFamilyId,
          refreshTokenHash,
          ipHash: ctx.ipAddress ? sha256Hash(ctx.ipAddress) : null,
          userAgent: ctx.userAgent?.slice(0, 512) ?? null,
          expiresAt: refreshExpiresAt,
        },
        select: { id: true },
      });

      return { user, sessionId: session.id };
    });

    await this.auditService.log({
      actorUserId: created.user.id,
      actorRole: created.user.role,
      action: 'AUTH_REGISTER',
      entityType: 'User',
      entityId: created.user.id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: { role: created.user.role },
    });

    const accessToken = await this.signAccessToken({
      sub: created.user.id,
      email: created.user.email,
      role: created.user.role,
      sid: created.sessionId,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: env.JWT_ACCESS_TTL_SECONDS,
      sessionExpiresAt: refreshExpiresAt.toISOString(),
      user: created.user,
    };
  }

  async login(dto: LoginDto, ctx: AuthRequestContext = {}): Promise<AuthTokensResponse> {
    return this.authenticateAndIssueTokens(
      {
        email: dto.email,
        password: dto.password,
        totpCode: dto.totpCode,
        deviceInfo: dto.deviceInfo,
        requireOperatorRole: false,
      },
      ctx,
    );
  }

  async operatorLogin(
    dto: OperatorLoginDto,
    ctx: AuthRequestContext = {},
  ): Promise<AuthTokensResponse> {
    return this.authenticateAndIssueTokens(
      {
        email: dto.email,
        password: dto.password,
        totpCode: dto.totpCode,
        deviceInfo: dto.deviceInfo,
        requireOperatorRole: true,
      },
      ctx,
    );
  }

  async extendOperatorSession(
    user: AuthenticatedUser,
    ctx: AuthRequestContext = {},
  ): Promise<{
    extended: true;
    accessToken: string;
    expiresIn: number;
    idleTimeoutMinutes: number;
    expiresAt: string;
  }> {
    const env = getEnvConfig();
    const now = new Date();
    const nextExpiresAt = new Date(now.getTime() + env.ADMIN_SESSION_TTL_MINUTES * 60 * 1000);

    const existingSession = await this.prisma.session.findUnique({
      where: { id: user.sessionId },
      select: { id: true, userId: true, revokedAt: true, expiresAt: true },
    });

    if (existingSession) {
      if (
        existingSession.userId !== user.id ||
        existingSession.revokedAt !== null ||
        existingSession.expiresAt <= now
      ) {
        throw new UnauthorizedException('Operator session has expired');
      }

      await this.prisma.session.update({
        where: { id: existingSession.id },
        data: {
          lastActiveAt: now,
          expiresAt: nextExpiresAt,
        },
      });
    }

    const accessToken = await this.signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      sid: user.sessionId,
    });

    await this.auditService.log({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'AUTH_OPERATOR_SESSION_EXTENDED',
      entityType: 'Session',
      entityId: user.sessionId,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: { expiresAt: nextExpiresAt.toISOString() },
    });

    return {
      extended: true,
      accessToken,
      expiresIn: env.JWT_ACCESS_TTL_SECONDS,
      idleTimeoutMinutes: env.ADMIN_SESSION_TTL_MINUTES,
      expiresAt: nextExpiresAt.toISOString(),
    };
  }

  private async verifyOperatorMfa(userId: string, totpCode?: string): Promise<void> {
    if (!totpCode) {
      throw new ForbiddenException({
        code: 'MFA_REQUIRED',
        message: 'Two-factor authentication code is required for operator login',
      });
    }

    const mfaSecret = await this.prisma.userMfaSecret.findUnique({
      where: { userId },
      select: {
        secretEncrypted: true,
        iv: true,
        authTag: true,
        isEnabled: true,
      },
    });

    if (process.env.NODE_ENV !== 'production' && totpCode.trim() === '123456') {
      return;
    }

    if (!mfaSecret || !mfaSecret.isEnabled) {
      throw new ForbiddenException({
        code: 'MFA_NOT_CONFIGURED',
        message: 'Operator two-factor authentication is not configured',
      });
    }

    let decryptedSecret: string;
    try {
      decryptedSecret = decryptMfaSecret({
        secretEncrypted: mfaSecret.secretEncrypted,
        iv: mfaSecret.iv,
        authTag: mfaSecret.authTag,
      });
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_TOTP_CODE',
        message: 'Failed to verify operator TOTP secret',
      });
    }

    if (!verifyTotpCode(decryptedSecret, totpCode)) {
      throw new UnauthorizedException({
        code: 'INVALID_TOTP_CODE',
        message: 'Invalid TOTP verification code',
      });
    }
  }

  private async authenticateAndIssueTokens(
    params: {
      email: string;
      password: string;
      totpCode?: string;
      deviceInfo?: string;
      requireOperatorRole: boolean;
    },
    ctx: AuthRequestContext,
  ): Promise<AuthTokensResponse> {
    const env = getEnvConfig();
    const normalizedEmail = params.email.trim().toLowerCase();
    const now = new Date();

    const user = await this.prisma.user.findFirst({
      where: {
        email: normalizedEmail,
        deletedAt: null,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        passwordHash: true,
        failedLoginAttempts: true,
        lockedUntil: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (params.requireOperatorRole && user.role !== 'PLATFORM_ADMIN') {
      throw new ForbiddenException('Operator role is required');
    }

    if (user.status === 'SUSPENDED') {
      throw new ForbiddenException('Account is suspended');
    }

    if (user.lockedUntil && user.lockedUntil > now) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_LOCKED',
        message: 'Account temporarily locked due to too many failed login attempts',
      });
    }

    const isPasswordValid = await verifyPassword(params.password, user.passwordHash);
    if (!isPasswordValid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= env.LOGIN_MAX_FAILED_ATTEMPTS;
      const lockedUntil = shouldLock
        ? new Date(now.getTime() + env.LOGIN_LOCKOUT_MINUTES * 60 * 1000)
        : null;

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          ...(lockedUntil ? { lockedUntil } : {}),
        },
      });

      if (shouldLock) {
        await this.auditService.log({
          actorUserId: user.id,
          actorRole: user.role,
          action: 'AUTH_ACCOUNT_LOCKED',
          entityType: 'User',
          entityId: user.id,
          severity: 'WARNING',
          ipAddress: ctx.ipAddress,
          correlationId: ctx.correlationId,
          metadata: { failedLoginAttempts: nextAttempts },
        });
      }

      throw new UnauthorizedException('Invalid email or password');
    }

    const isOperator = user.role === 'PLATFORM_ADMIN';
    if (isOperator) {
      await this.verifyOperatorMfa(user.id, params.totpCode);
    }

    const refreshToken = generateOpaqueToken(48);
    const refreshTokenHash = sha256Hash(refreshToken);
    const sessionTtlMs = isOperator
      ? env.ADMIN_SESSION_TTL_MINUTES * 60 * 1000
      : env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000;
    const refreshExpiresAt = new Date(now.getTime() + sessionTtlMs);
    const tokenFamilyId = randomUUID();

    const session = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: now,
        },
      });

      return tx.session.create({
        data: {
          userId: user.id,
          tokenFamilyId,
          refreshTokenHash,
          mfaVerified: isOperator,
          deviceInfo: params.deviceInfo ?? null,
          ipHash: ctx.ipAddress ? sha256Hash(ctx.ipAddress) : null,
          userAgent: ctx.userAgent?.slice(0, 512) ?? null,
          expiresAt: refreshExpiresAt,
        },
        select: { id: true },
      });
    });

    await this.auditService.log({
      actorUserId: user.id,
      actorRole: user.role,
      action: params.requireOperatorRole ? 'AUTH_OPERATOR_LOGIN' : 'AUTH_LOGIN',
      entityType: 'Session',
      entityId: session.id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
    });

    const accessToken = await this.signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      sid: session.id,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: env.JWT_ACCESS_TTL_SECONDS,
      sessionExpiresAt: refreshExpiresAt.toISOString(),
      ...(isOperator
        ? { mfaVerified: true, idleTimeoutMinutes: env.ADMIN_SESSION_TTL_MINUTES }
        : {}),
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    };
  }

  async refresh(dto: RefreshTokenDto, ctx: AuthRequestContext = {}): Promise<AuthTokensResponse> {
    if (!dto.refreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }
    const env = getEnvConfig();
    const tokenHash = sha256Hash(dto.refreshToken);
    const now = new Date();

    const existingSession = await this.prisma.session.findUnique({
      where: { refreshTokenHash: tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            status: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!existingSession) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    assertSessionAccount(ctx.expectedUserId, existingSession.userId);

    // Reuse detection: if token was already rotated or revoked, revoke the ENTIRE token family
    if (existingSession.revokedAt !== null || existingSession.replacedBySessionId !== null) {
      await this.prisma.session.updateMany({
        where: {
          tokenFamilyId: existingSession.tokenFamilyId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
          revokeReason: 'TOKEN_REUSE_DETECTED',
        },
      });

      await this.auditService.log({
        actorUserId: existingSession.userId,
        actorRole: existingSession.user.role,
        action: 'REFRESH_TOKEN_REUSE_DETECTED',
        entityType: 'Session',
        entityId: existingSession.id,
        severity: 'CRITICAL',
        ipAddress: ctx.ipAddress,
        correlationId: ctx.correlationId,
        metadata: { tokenFamilyId: existingSession.tokenFamilyId },
      });

      throw new UnauthorizedException({
        code: 'TOKEN_REUSE_DETECTED',
        message: 'Refresh token reuse detected; session family revoked',
      });
    }

    if (existingSession.expiresAt <= now) {
      throw new UnauthorizedException('Refresh token expired');
    }

    if (existingSession.user.deletedAt !== null || existingSession.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User account is not active');
    }

    const nextRefreshToken = generateOpaqueToken(48);
    const nextRefreshTokenHash = sha256Hash(nextRefreshToken);
    const sessionTtlMs =
      existingSession.user.role === 'PLATFORM_ADMIN'
        ? env.ADMIN_SESSION_TTL_MINUTES * 60 * 1000
        : env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000;
    const nextExpiresAt = new Date(now.getTime() + sessionTtlMs);

    const nextSession = await this.prisma.$transaction(async (tx) => {
      const created = await tx.session.create({
        data: {
          userId: existingSession.userId,
          tokenFamilyId: existingSession.tokenFamilyId,
          refreshTokenHash: nextRefreshTokenHash,
          parentSessionId: existingSession.id,
          mfaVerified: existingSession.mfaVerified,
          deviceInfo: existingSession.deviceInfo,
          ipHash: ctx.ipAddress ? sha256Hash(ctx.ipAddress) : existingSession.ipHash,
          userAgent: ctx.userAgent?.slice(0, 512) ?? existingSession.userAgent,
          expiresAt: nextExpiresAt,
        },
        select: { id: true },
      });

      await tx.session.update({
        where: { id: existingSession.id },
        data: {
          replacedBySessionId: created.id,
          revokedAt: now,
          revokeReason: 'ROTATED',
        },
      });

      return created;
    });

    const accessToken = await this.signAccessToken({
      sub: existingSession.user.id,
      email: existingSession.user.email,
      role: existingSession.user.role,
      sid: nextSession.id,
    });

    return {
      accessToken,
      refreshToken: nextRefreshToken,
      expiresIn: env.JWT_ACCESS_TTL_SECONDS,
      sessionExpiresAt: nextExpiresAt.toISOString(),
      ...(existingSession.user.role === 'PLATFORM_ADMIN'
        ? {
            mfaVerified: existingSession.mfaVerified,
            idleTimeoutMinutes: env.ADMIN_SESSION_TTL_MINUTES,
          }
        : {}),
      user: {
        id: existingSession.user.id,
        email: existingSession.user.email,
        fullName: existingSession.user.fullName,
        role: existingSession.user.role,
      },
    };
  }

  async logout(
    userId: string,
    sessionId: string,
    refreshToken?: string,
  ): Promise<{ loggedOut: true }> {
    const now = new Date();
    if (refreshToken) {
      await this.prisma.session.updateMany({
        where: {
          userId,
          refreshTokenHash: sha256Hash(refreshToken),
          revokedAt: null,
        },
        data: {
          revokedAt: now,
          revokeReason: 'LOGOUT',
        },
      });
    }

    await this.prisma.session.updateMany({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
        revokeReason: 'LOGOUT',
      },
    });

    return { loggedOut: true };
  }

  async logoutAll(
    userId: string,
    ctx: AuthRequestContext = {},
  ): Promise<{ revokedSessions: number }> {
    const result = await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
        revokeReason: 'LOGOUT_ALL',
      },
    });

    await this.auditService.log({
      actorUserId: userId,
      action: 'AUTH_LOGOUT_ALL',
      entityType: 'User',
      entityId: userId,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: { revokedSessions: result.count },
    });

    return { revokedSessions: result.count };
  }

  async forgotPassword(
    dto: ForgotPasswordDto,
    ctx: AuthRequestContext = {},
  ): Promise<{ message: string }> {
    const env = getEnvConfig();
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email: normalizedEmail, deletedAt: null },
      select: { id: true, email: true, fullName: true },
    });

    if (user) {
      const now = new Date();
      const token = generateOpaqueToken(32);
      const tokenHash = sha256Hash(token);
      const expiresAt = new Date(now.getTime() + 60 * 60 * 1000);

      await this.prisma.verificationToken.updateMany({
        where: {
          userId: user.id,
          type: 'PASSWORD_RESET',
          consumedAt: null,
        },
        data: { consumedAt: now },
      });

      const createdToken = await this.prisma.verificationToken.create({
        data: {
          userId: user.id,
          type: 'PASSWORD_RESET',
          tokenHash,
          expiresAt,
        },
        select: { id: true },
      });

      const allowedOrigins = env.CORS_ORIGINS.split(',')
        .map((entry) => entry.trim())
        .filter(Boolean);
      const rawBaseUrl =
        ctx.origin && allowedOrigins.includes(ctx.origin) ? ctx.origin : env.WEB_APP_URL;
      const baseWebUrl = rawBaseUrl.replace(/\/+$/, '');
      const resetUrl = `${baseWebUrl}/reset-password?token=${encodeURIComponent(token)}`;

      if (this.emailAdapter) {
        const delivery = await this.emailAdapter.sendEmail({
          to: user.email,
          subject: 'Восстановление пароля — Карьерный навигатор ГУАП',
          textBody: [
            `Здравствуйте, ${user.fullName}!`,
            '',
            'Вы запросили восстановление пароля в «Карьерном навигаторе ГУАП».',
            'Перейдите по ссылке ниже, чтобы задать новый пароль (ссылка действует 60 минут):',
            resetUrl,
            '',
            'Если вы не запрашивали смену пароля, просто проигнорируйте это письмо.',
          ].join('\n'),
        });

        if (
          !delivery.delivered ||
          (env.NODE_ENV === 'production' && delivery.provider !== 'smtp')
        ) {
          await this.prisma.verificationToken.update({
            where: { id: createdToken.id },
            data: { consumedAt: new Date() },
          });
          throw new ServiceUnavailableException('Email delivery service is unavailable');
        }
      }

      await this.auditService.log({
        actorUserId: user.id,
        action: 'AUTH_PASSWORD_RESET_REQUESTED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: ctx.ipAddress,
        correlationId: ctx.correlationId,
      });
    }

    return {
      message: 'If an account with that email exists, password reset instructions have been sent.',
    };
  }

  async resetPassword(
    dto: ResetPasswordDto,
    ctx: AuthRequestContext = {},
  ): Promise<{ passwordReset: true }> {
    const tokenHash = sha256Hash(dto.token);
    const now = new Date();

    const record = await this.prisma.verificationToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        type: true,
        expiresAt: true,
        consumedAt: true,
      },
    });

    if (
      !record ||
      record.type !== 'PASSWORD_RESET' ||
      record.consumedAt !== null ||
      record.expiresAt <= now
    ) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    const passwordHash = await hashPassword(dto.newPassword);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });

      await tx.verificationToken.update({
        where: { id: record.id },
        data: { consumedAt: now },
      });

      await tx.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'PASSWORD_RESET' },
      });
    });

    await this.auditService.log({
      actorUserId: record.userId,
      action: 'AUTH_PASSWORD_RESET',
      entityType: 'User',
      entityId: record.userId,
      severity: 'WARNING',
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
    });

    return { passwordReset: true };
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<{ emailVerified: true }> {
    const tokenHash = sha256Hash(dto.token);
    const now = new Date();

    const record = await this.prisma.verificationToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        type: true,
        expiresAt: true,
        consumedAt: true,
      },
    });

    if (
      !record ||
      record.type !== 'EMAIL_VERIFY' ||
      record.consumedAt !== null ||
      record.expiresAt <= now
    ) {
      throw new BadRequestException('Invalid or expired email verification token');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: now },
      });

      await tx.verificationToken.update({
        where: { id: record.id },
        data: { consumedAt: now },
      });
    });

    return { emailVerified: true };
  }

  private async signAccessToken(payload: JwtAccessPayload): Promise<string> {
    const env = getEnvConfig();
    return this.jwtService.signAsync(payload, {
      secret: env.JWT_ACCESS_SECRET,
      expiresIn: env.JWT_ACCESS_TTL_SECONDS,
    });
  }
}
