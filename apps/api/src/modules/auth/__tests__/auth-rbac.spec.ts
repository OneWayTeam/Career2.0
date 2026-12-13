import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  AuthenticatedUser,
  decryptMfaSecret,
  encryptMfaSecret,
  generateBase32Secret,
  generateTotpCode,
  getCookieValue,
  hashPassword,
  JwtAuthGuard,
  ORG_SUB_ROLES_KEY,
  OrgMembershipGuard,
  ParentChildGuard,
  parseCookies,
  sha256Hash,
  verifyPassword,
  verifyTotpCode,
} from '../../../common';
import { PrismaService } from '../../../database/prisma.service';
import { EmailAdapter } from '../../../integrations/email/email.adapter';
import { AuditService } from '../../audit/audit.service';
import { getEnvConfig } from '../../../config/env.config';
import { AuthService } from '../auth.service';
import type { RegisterDto } from '../auth.dto';

function createMockExecutionContext(
  user: AuthenticatedUser | undefined,
  params: Record<string, string> = {},
): ExecutionContext {
  const request = {
    user,
    params,
    headers: {},
  };

  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => ({}),
    }),
    getHandler: () => (() => undefined) as unknown as ReturnType<ExecutionContext['getHandler']>,
    getClass: () => class MockController {} as unknown as ReturnType<ExecutionContext['getClass']>,
  } as unknown as ExecutionContext;
}

describe('Auth & RBAC Security Suite', () => {
  describe('Password hashing & verification (scrypt)', () => {
    it('hashes and verifies a password with random salt', async () => {
      const hash1 = await hashPassword('GuapStrongPass123!');
      const hash2 = await hashPassword('GuapStrongPass123!');

      expect(hash1.startsWith('scrypt$')).toBe(true);
      expect(hash1).not.toEqual(hash2);
      expect(await verifyPassword('GuapStrongPass123!', hash1)).toBe(true);
      expect(await verifyPassword('GuapStrongPass123!', hash2)).toBe(true);
      expect(await verifyPassword('WrongPassword!', hash1)).toBe(false);
    });

    it('rejects malformed hashes safely', async () => {
      expect(await verifyPassword('any', '')).toBe(false);
      expect(await verifyPassword('any', 'bcrypt$invalid$hash')).toBe(false);
      expect(await verifyPassword('any', 'scrypt$salt$short')).toBe(false);
    });
  });

  describe('AuthService — registration & refresh token rotation', () => {
    let authService: AuthService;
    let mockPrisma: {
      user: { findFirst: jest.Mock };
      session: {
        findUnique: jest.Mock;
        updateMany: jest.Mock;
        create: jest.Mock;
        update: jest.Mock;
      };
      $transaction: jest.Mock;
    };
    let mockAudit: { log: jest.Mock };
    let jwtService: JwtService;

    beforeEach(() => {
      mockPrisma = {
        user: { findFirst: jest.fn() },
        session: {
          findUnique: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 2 }),
          create: jest.fn(),
          update: jest.fn(),
        },
        $transaction: jest.fn(),
      };
      mockAudit = {
        log: jest.fn().mockResolvedValue(undefined),
      };
      jwtService = new JwtService({
        secret: 'dev-only-jwt-access-secret-do-not-use-in-production-32ch',
      });
      authService = new AuthService(
        mockPrisma as unknown as PrismaService,
        jwtService,
        mockAudit as unknown as AuditService,
      );
    });

    it('rejects PLATFORM_ADMIN self-escalation during registration', async () => {
      const maliciousPayload = {
        email: 'attacker@example.com',
        password: 'StrongPassword123!',
        fullName: 'Attacker',
        role: 'PLATFORM_ADMIN',
      } as unknown as RegisterDto;

      await expect(authService.register(maliciousPayload)).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.user.findFirst).not.toHaveBeenCalled();
    });

    it('rotates a valid refresh token and revokes the previous session', async () => {
      const rawRefreshToken = 'valid-refresh-token-value-with-enough-entropy-12345';
      const tokenHash = sha256Hash(rawRefreshToken);

      mockPrisma.session.findUnique.mockResolvedValue({
        id: 'session-old-id',
        userId: 'user-1',
        tokenFamilyId: 'family-1',
        refreshTokenHash: tokenHash,
        parentSessionId: null,
        replacedBySessionId: null,
        mfaVerified: false,
        deviceInfo: 'iOS',
        ipHash: null,
        userAgent: 'jest',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        revokeReason: null,
        user: {
          id: 'user-1',
          email: 'student@guap-demo.ru',
          fullName: 'Алексей Соколов',
          role: 'STUDENT',
          status: 'ACTIVE',
          deletedAt: null,
        },
      });

      const txSessionCreate = jest.fn().mockResolvedValue({ id: 'session-new-id' });
      const txSessionUpdate = jest.fn().mockResolvedValue({ id: 'session-old-id' });

      mockPrisma.$transaction.mockImplementation(
        async (
          cb: (tx: { session: { create: jest.Mock; update: jest.Mock } }) => Promise<unknown>,
        ) => cb({ session: { create: txSessionCreate, update: txSessionUpdate } }),
      );

      const result = await authService.refresh({ refreshToken: rawRefreshToken });

      expect(result.accessToken).toBeTruthy();
      expect(result.refreshToken).toBeTruthy();
      expect(result.refreshToken).not.toBe(rawRefreshToken);
      expect(txSessionCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-1',
            tokenFamilyId: 'family-1',
            parentSessionId: 'session-old-id',
          }),
        }),
      );
      expect(txSessionUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'session-old-id' },
          data: expect.objectContaining({
            replacedBySessionId: 'session-new-id',
            revokeReason: 'ROTATED',
          }),
        }),
      );
    });

    it('detects refresh token reuse and revokes the entire session family', async () => {
      const reusedToken = 'already-rotated-refresh-token-value-1234567890';
      const tokenHash = sha256Hash(reusedToken);

      mockPrisma.session.findUnique.mockResolvedValue({
        id: 'session-old-id',
        userId: 'user-1',
        tokenFamilyId: 'family-compromised',
        refreshTokenHash: tokenHash,
        replacedBySessionId: 'session-new-id',
        revokedAt: new Date(Date.now() - 5_000),
        revokeReason: 'ROTATED',
        expiresAt: new Date(Date.now() + 60_000),
        user: {
          id: 'user-1',
          email: 'student@guap-demo.ru',
          fullName: 'Алексей Соколов',
          role: 'STUDENT',
          status: 'ACTIVE',
          deletedAt: null,
        },
      });

      await expect(authService.refresh({ refreshToken: reusedToken })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tokenFamilyId: 'family-compromised',
            revokedAt: null,
          },
          data: expect.objectContaining({
            revokeReason: 'TOKEN_REUSE_DETECTED',
          }),
        }),
      );
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'REFRESH_TOKEN_REUSE_DETECTED',
          severity: 'CRITICAL',
          actorUserId: 'user-1',
        }),
      );
    });
  });

  describe('OrgMembershipGuard — tenant isolation & sub-role enforcement', () => {
    let guard: OrgMembershipGuard;
    let mockReflector: { getAllAndOverride: jest.Mock };
    let mockPrisma: { orgMember: { findUnique: jest.Mock } };

    beforeEach(() => {
      mockReflector = { getAllAndOverride: jest.fn() };
      mockPrisma = { orgMember: { findUnique: jest.fn() } };
      guard = new OrgMembershipGuard(
        mockReflector as unknown as Reflector,
        mockPrisma as unknown as PrismaService,
      );
    });

    it('blocks cross-organization access with 403 Forbidden', async () => {
      mockReflector.getAllAndOverride.mockReturnValue(['ORG_ADMIN']);
      mockPrisma.orgMember.findUnique.mockResolvedValue(null);

      const user: AuthenticatedUser = {
        id: 'org-user-1',
        email: 'org.admin@guap-demo.ru',
        role: 'ORG_MEMBER',
        sessionId: 'sess-1',
      };
      const ctx = createMockExecutionContext(user, { orgId: 'other-org-uuid' });

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('blocks TEACHER_REVIEWER from invoking an ORG_ADMIN endpoint with 403 Forbidden', async () => {
      mockReflector.getAllAndOverride.mockImplementation((key: string) =>
        key === ORG_SUB_ROLES_KEY ? ['ORG_ADMIN'] : undefined,
      );
      mockPrisma.orgMember.findUnique.mockResolvedValue({
        id: 'member-1',
        userId: 'reviewer-1',
        organizationId: 'guap-org-id',
        subRoles: ['TEACHER_REVIEWER'],
        status: 'ACTIVE',
        organization: {
          id: 'guap-org-id',
          verificationStatus: 'APPROVED',
          deletedAt: null,
        },
      });

      const user: AuthenticatedUser = {
        id: 'reviewer-1',
        email: 'org.reviewer@guap-demo.ru',
        role: 'ORG_MEMBER',
        sessionId: 'sess-2',
      };
      const ctx = createMockExecutionContext(user, { orgId: 'guap-org-id' });

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('allows ORG_ADMIN of an APPROVED organization', async () => {
      mockReflector.getAllAndOverride.mockReturnValue(['ORG_ADMIN']);
      mockPrisma.orgMember.findUnique.mockResolvedValue({
        id: 'member-2',
        userId: 'admin-org-1',
        organizationId: 'guap-org-id',
        subRoles: ['ORG_ADMIN'],
        status: 'ACTIVE',
        organization: {
          id: 'guap-org-id',
          verificationStatus: 'APPROVED',
          deletedAt: null,
        },
      });

      const user: AuthenticatedUser = {
        id: 'admin-org-1',
        email: 'org.admin@guap-demo.ru',
        role: 'ORG_MEMBER',
        sessionId: 'sess-3',
      };
      const ctx = createMockExecutionContext(user, { orgId: 'guap-org-id' });

      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    });
  });

  describe('ParentChildGuard — IDOR protection', () => {
    let guard: ParentChildGuard;
    let mockPrisma: { parentChildLink: { findUnique: jest.Mock } };

    beforeEach(() => {
      mockPrisma = { parentChildLink: { findUnique: jest.fn() } };
      guard = new ParentChildGuard(mockPrisma as unknown as PrismaService);
    });

    it('blocks access to an unlinked child with 403 Forbidden', async () => {
      mockPrisma.parentChildLink.findUnique.mockResolvedValue(null);

      const parent: AuthenticatedUser = {
        id: 'parent-1',
        email: 'parent@guap-demo.ru',
        role: 'PARENT',
        sessionId: 'sess-p1',
      };
      const ctx = createMockExecutionContext(parent, { studentId: 'unrelated-student-id' });

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('allows access to an actively linked child', async () => {
      mockPrisma.parentChildLink.findUnique.mockResolvedValue({
        id: 'link-1',
        status: 'ACTIVE',
      });

      const parent: AuthenticatedUser = {
        id: 'parent-1',
        email: 'parent@guap-demo.ru',
        role: 'PARENT',
        sessionId: 'sess-p1',
      };
      const ctx = createMockExecutionContext(parent, { studentId: 'linked-student-id' });

      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    });
  });

  describe('Cookie parsing, JwtAuthGuard cookie fallback & RFC 6238 TOTP MFA', () => {
    it('parses cookies and extracts cn_access_token fallback in JwtAuthGuard', async () => {
      const cookies = parseCookies('foo=bar; cn_access_token=jwt.token.value; theme=dark');
      expect(cookies.cn_access_token).toBe('jwt.token.value');
      expect(getCookieValue('cn_access_token=abc%3D123; other=1', 'cn_access_token')).toBe(
        'abc=123',
      );

      const env = getEnvConfig();
      const jwtService = new JwtService({
        secret: env.JWT_ACCESS_SECRET,
      });
      const token = await jwtService.signAsync({
        sub: 'user-cookie-1',
        email: 'web@guap-demo.ru',
        role: 'STUDENT',
        sid: 'sess-cookie-1',
      });

      const reflector = new Reflector();
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      const mockPrisma = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'user-cookie-1',
            status: 'ACTIVE',
            deletedAt: null,
          }),
        },
        session: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'sess-cookie-1',
            userId: 'user-cookie-1',
            tokenFamilyId: 'fam-cookie-1',
            replacedBySessionId: null,
            revokedAt: null,
            revokeReason: null,
            expiresAt: new Date(Date.now() + 60_000),
          }),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        orgMember: { findMany: jest.fn().mockResolvedValue([]) },
      };
      const guard = new JwtAuthGuard(reflector, jwtService, mockPrisma as unknown as PrismaService);

      const request: { headers: Record<string, string>; user?: AuthenticatedUser } = {
        headers: {
          cookie: `cn_access_token=${token}; Path=/`,
        },
      };
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => request,
        }),
        getHandler: () =>
          (() => undefined) as unknown as ReturnType<ExecutionContext['getHandler']>,
        getClass: () => class MockCtrl {} as unknown as ReturnType<ExecutionContext['getClass']>,
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(request.user?.id).toBe('user-cookie-1');
      expect(request.user?.role).toBe('STUDENT');

      // Suspended account with otherwise valid JWT is rejected immediately with SESSION_EXPIRED
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-cookie-1',
        status: 'SUSPENDED',
        deletedAt: null,
      });
      await expect(guard.canActivate(ctx)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'SESSION_EXPIRED' }),
      });

      // Explicitly revoked session (e.g. admin revocation / logout) is rejected immediately with SESSION_EXPIRED
      mockPrisma.session.findUnique.mockResolvedValueOnce({
        id: 'sess-cookie-1',
        userId: 'user-cookie-1',
        tokenFamilyId: 'fam-cookie-1',
        replacedBySessionId: null,
        revokedAt: new Date(),
        revokeReason: 'ADMIN_SUSPENDED',
        expiresAt: new Date(Date.now() + 60_000),
      });
      await expect(guard.canActivate(ctx)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'SESSION_EXPIRED' }),
      });

      // Normal rotation (ROTATED + active successor in family) returns retryable UNAUTHORIZED, NOT SESSION_EXPIRED
      mockPrisma.session.findUnique.mockResolvedValueOnce({
        id: 'sess-cookie-1',
        userId: 'user-cookie-1',
        tokenFamilyId: 'fam-cookie-1',
        replacedBySessionId: 'sess-cookie-2',
        revokedAt: new Date(),
        revokeReason: 'ROTATED',
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockPrisma.session.findFirst.mockResolvedValueOnce({ id: 'sess-cookie-2' });
      await expect(guard.canActivate(ctx)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'UNAUTHORIZED' }),
      });

      // Rotated session whose entire family was subsequently revoked returns SESSION_EXPIRED
      mockPrisma.session.findUnique.mockResolvedValueOnce({
        id: 'sess-cookie-1',
        userId: 'user-cookie-1',
        tokenFamilyId: 'fam-cookie-1',
        replacedBySessionId: 'sess-cookie-2',
        revokedAt: new Date(),
        revokeReason: 'ROTATED',
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockPrisma.session.findFirst.mockResolvedValueOnce(null);
      await expect(guard.canActivate(ctx)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'SESSION_EXPIRED' }),
      });

      // Expired previous rotated session while successor in family is STILL active returns retryable UNAUTHORIZED
      mockPrisma.session.findUnique.mockResolvedValueOnce({
        id: 'sess-cookie-1',
        userId: 'user-cookie-1',
        tokenFamilyId: 'fam-cookie-1',
        replacedBySessionId: 'sess-cookie-2',
        revokedAt: new Date(Date.now() - 120_000),
        revokeReason: 'ROTATED',
        expiresAt: new Date(Date.now() - 60_000),
      });
      mockPrisma.session.findFirst.mockResolvedValueOnce({ id: 'sess-cookie-2' });
      await expect(guard.canActivate(ctx)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'UNAUTHORIZED' }),
      });

      // Actually expired unrotated session returns terminal SESSION_EXPIRED
      mockPrisma.session.findUnique.mockResolvedValueOnce({
        id: 'sess-cookie-1',
        userId: 'user-cookie-1',
        tokenFamilyId: 'fam-cookie-1',
        replacedBySessionId: null,
        revokedAt: null,
        revokeReason: null,
        expiresAt: new Date(Date.now() - 60_000),
      });
      await expect(guard.canActivate(ctx)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'SESSION_EXPIRED' }),
      });
    });

    it('encrypts/decrypts MFA secrets (AES-256-GCM) and verifies RFC 6238 TOTP codes', () => {
      const secret = generateBase32Secret();
      const encrypted = encryptMfaSecret(secret);
      const decrypted = decryptMfaSecret(encrypted);
      expect(decrypted).toBe(secret);

      const nowMs = 1_765_000_000_000;
      const code = generateTotpCode(secret, nowMs);
      expect(code).toMatch(/^\d{6}$/);
      expect(verifyTotpCode(secret, code, { timestampMs: nowMs })).toBe(true);
      expect(verifyTotpCode(secret, '000000', { timestampMs: nowMs, window: 0 })).toBe(
        code === '000000',
      );
    });

    it('requires TOTP for PLATFORM_ADMIN login and verifies operatorLogin', async () => {
      const passwordHash = await hashPassword('AdminPass123!');
      const secret = 'JBSWY3DPEHPK3PXP';
      const encryptedMfa = encryptMfaSecret(secret);
      const validTotp = generateTotpCode(secret);

      const mockPrisma = {
        user: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'admin-1',
            email: 'admin@guap-demo.ru',
            fullName: 'Администратор',
            role: 'PLATFORM_ADMIN',
            status: 'ACTIVE',
            passwordHash,
            failedLoginAttempts: 0,
            lockedUntil: null,
          }),
          update: jest.fn().mockResolvedValue({}),
        },
        userMfaSecret: {
          findUnique: jest.fn().mockResolvedValue({
            secretEncrypted: encryptedMfa.secretEncrypted,
            iv: encryptedMfa.iv,
            authTag: encryptedMfa.authTag,
            isEnabled: true,
          }),
        },
        session: {
          create: jest.fn().mockResolvedValue({ id: 'admin-sess-1' }),
        },
        $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
          cb({
            user: { update: jest.fn().mockResolvedValue({}) },
            session: { create: jest.fn().mockResolvedValue({ id: 'admin-sess-1' }) },
          }),
        ),
      };
      const mockAudit = { log: jest.fn().mockResolvedValue(undefined) };
      const env = getEnvConfig();
      const jwtService = new JwtService({
        secret: env.JWT_ACCESS_SECRET,
      });
      const authService = new AuthService(
        mockPrisma as unknown as PrismaService,
        jwtService,
        mockAudit as unknown as AuditService,
      );

      await expect(
        authService.login({ email: 'admin@guap-demo.ru', password: 'AdminPass123!' }),
      ).rejects.toThrow(ForbiddenException);

      const opRes = await authService.operatorLogin({
        email: 'admin@guap-demo.ru',
        password: 'AdminPass123!',
        totpCode: validTotp,
      });
      expect(opRes.mfaVerified).toBe(true);
      expect(opRes.idleTimeoutMinutes).toBe(30);
      expect(opRes.accessToken).toBeTruthy();
    });

    it('sends password reset link via EmailAdapter and rotates previous unconsumed tokens', async () => {
      const mockPrisma = {
        user: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-reset-1',
            email: 'student.reset@guap.ru',
            fullName: 'Артём Соколов',
          }),
        },
        verificationToken: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          create: jest.fn().mockResolvedValue({ id: 'vt-1' }),
          update: jest.fn().mockResolvedValue({ id: 'vt-1' }),
        },
      };
      const mockAudit = { log: jest.fn().mockResolvedValue(undefined) };
      const emailAdapter = new EmailAdapter();
      const jwtService = new JwtService({
        secret: getEnvConfig().JWT_ACCESS_SECRET,
      });
      const authService = new AuthService(
        mockPrisma as unknown as PrismaService,
        jwtService,
        mockAudit as unknown as AuditService,
        emailAdapter,
      );

      await authService.forgotPassword(
        { email: 'Student.Reset@GUAP.ru' },
        { origin: 'http://localhost:3001' },
      );

      expect(mockPrisma.verificationToken.updateMany).toHaveBeenCalledTimes(1);
      expect(mockPrisma.verificationToken.create).toHaveBeenCalledTimes(1);
      const sent = emailAdapter.getLatestFallbackEmail('student.reset@guap.ru');
      expect(sent).toBeDefined();
      expect(sent?.textBody).toContain('http://localhost:3001/reset-password?token=');
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          actorUserId: 'student-reset-1',
          action: 'AUTH_PASSWORD_RESET_REQUESTED',
        }),
      );
    });
  });
});
