import { sha256Hash } from '../../../common';
import {
  AdminService,
  AUDIT_CATEGORY_LABELS,
  buildAuditCategoryWhere,
  buildAuditSearchWhere,
  classifyAuditCategory,
  formatSafeAuditIp,
  sanitizeAuditDetails,
  sanitizeAuditString,
  translateAuditAction,
} from '../admin.service';

describe('Admin 3.4.4 audit log helpers', () => {
  const dirtyTokenA = '152-\u0424\u0417';
  const dirtyTokenB = '\u0424\u0417-152';
  const dirtyLawPhrase =
    '\u0424\u0435\u0434\u0435\u0440\u0430\u043B\u044C\u043D\u044B\u0439 \u0437\u0430\u043A\u043E\u043D';
  const dirtyArticle = '\u0421\u0442. 9';
  const forbiddenCitationRegex = new RegExp(
    '152[\\s-]*\\u0444\\u0437|\\u0444\\u0437[\\s-]*152|\\u0444\\u0435\\u0434\\u0435\\u0440\\u0430\\u043B\\u044C\\u043D[\\u0430-\\u044F\\u0451]*\\s+\\u0437\\u0430\\u043A\\u043E\\u043D|\\u0441\\u0442\\.\\s*9',
    'iu',
  );

  describe('classifyAuditCategory', () => {
    it('classifies AUTH actions and targets', () => {
      expect(classifyAuditCategory('AUTH_LOGIN', 'Session')).toBe('AUTH');
      expect(classifyAuditCategory('AUTH_OPERATOR_LOGIN', 'Session')).toBe('AUTH');
      expect(classifyAuditCategory('AUTH_OPERATOR_SESSION_EXTENDED', 'Session')).toBe('AUTH');
      expect(classifyAuditCategory('AUTH_LOGOUT_ALL', 'User')).toBe('AUTH');
      expect(classifyAuditCategory('AUTH_REGISTER', 'User')).toBe('AUTH');
      expect(classifyAuditCategory('AUTH_PASSWORD_RESET', 'User')).toBe('AUTH');
      expect(classifyAuditCategory('REFRESH_TOKEN_REUSE_DETECTED', 'Session')).toBe('AUTH');
      expect(classifyAuditCategory('MFA_ENABLED', 'UserMfaSecret')).toBe('AUTH');
    });

    it('classifies ORGANIZATIONS actions and targets', () => {
      expect(classifyAuditCategory('ORGANIZATION_APPROVED', 'Organization')).toBe('ORGANIZATIONS');
      expect(classifyAuditCategory('ORGANIZATION_REJECTED', 'Organization')).toBe('ORGANIZATIONS');
      expect(classifyAuditCategory('ORG_INVITE_CREATED', 'OrgInvite')).toBe('ORGANIZATIONS');
      expect(classifyAuditCategory('ORG_MEMBER_ROLES_UPDATED', 'OrgMember')).toBe('ORGANIZATIONS');
      expect(classifyAuditCategory('ADMISSION_ENROLLMENT_CONFIRMED', 'EnrollmentRequest')).toBe(
        'ORGANIZATIONS',
      );
      expect(classifyAuditCategory('SPECIALTY_PASSING_SCORES_UPDATED', 'Specialty')).toBe(
        'ORGANIZATIONS',
      );
    });

    it('classifies CONTENT actions and targets', () => {
      expect(classifyAuditCategory('ADMIN_DIAGNOSTIC_QUESTION_CREATE', 'DiagnosticQuestion')).toBe(
        'CONTENT',
      );
      expect(classifyAuditCategory('ADMIN_DIAGNOSTIC_QUESTIONS_IMPORT', 'Diagnostic')).toBe(
        'CONTENT',
      );
      expect(classifyAuditCategory('COURSE_PUBLISHED', 'Course')).toBe('CONTENT');
      expect(classifyAuditCategory('LESSON_UPDATED', 'Lesson')).toBe('CONTENT');
      expect(classifyAuditCategory('SUBMISSION_EVALUATED', 'AssignmentSubmission')).toBe('CONTENT');
    });

    it('classifies DOCUMENTS actions and targets', () => {
      expect(classifyAuditCategory('ADMIN_LEGAL_DOCUMENT_PUBLISH', 'LegalDocument')).toBe(
        'DOCUMENTS',
      );
      expect(classifyAuditCategory('PARENT_CONSENT_SIGNED', 'Consent')).toBe('DOCUMENTS');
      expect(classifyAuditCategory('STUDENT_CONSENT_SIGNED', 'Consent')).toBe('DOCUMENTS');
      expect(classifyAuditCategory('PRIVACY_POLICY_UPDATED', 'Document')).toBe('DOCUMENTS');
    });

    it('falls back to ADMIN for user status, feature flags, roles, and system events', () => {
      expect(classifyAuditCategory('USER_SUSPENDED', 'User')).toBe('ADMIN');
      expect(classifyAuditCategory('USER_ACTIVATED', 'User')).toBe('ADMIN');
      expect(classifyAuditCategory('ADMIN_FEATURE_FLAG_UPDATE', 'FeatureFlag')).toBe('ADMIN');
      expect(classifyAuditCategory('USER_ROLE_UPDATED', 'User')).toBe('ADMIN');
      expect(classifyAuditCategory('AUDIT_LOG_EXPORTED', 'AuditLog')).toBe('ADMIN');
      expect(classifyAuditCategory('UNKNOWN_CUSTOM_EVENT', 'System')).toBe('ADMIN');
    });

    it('provides Russian labels for every category', () => {
      expect(AUDIT_CATEGORY_LABELS).toEqual({
        AUTH: 'Авторизация',
        ORGANIZATIONS: 'Организации',
        CONTENT: 'Контент',
        DOCUMENTS: 'Документы и согласия',
        ADMIN: 'Администрирование',
      });
    });
  });

  describe('translateAuditAction', () => {
    it('translates known platform actions into Russian without forbidden citations', () => {
      const actions = [
        'AUTH_LOGIN',
        'AUTH_OPERATOR_SESSION_EXTENDED',
        'ORGANIZATION_APPROVED',
        'ADMIN_DIAGNOSTIC_QUESTION_CREATE',
        'ADMIN_LEGAL_DOCUMENT_PUBLISH',
        'PARENT_CONSENT_SIGNED',
        'USER_SUSPENDED',
        'ADMIN_FEATURE_FLAG_UPDATE',
      ];
      for (const action of actions) {
        const label = translateAuditAction(action);
        expect(label).toMatch(/[А-Яа-яЁё]/);
        expect(forbiddenCitationRegex.test(label)).toBe(false);
      }
    });

    it('provides a clean Russian fallback for unknown actions and strips forbidden tokens', () => {
      const fallback = translateAuditAction('CUSTOM_REPORT_CREATED');
      expect(fallback).toContain('Создание записи');
      expect(forbiddenCitationRegex.test(fallback)).toBe(false);

      const dirtyFallback = translateAuditAction(`CUSTOM_${dirtyTokenA}_UPDATE`);
      expect(forbiddenCitationRegex.test(dirtyFallback)).toBe(false);
    });
  });

  describe('sanitizeAuditDetails and sanitizeAuditString', () => {
    it('recursively redacts secrets and strips forbidden statutory citations', () => {
      const sanitized = sanitizeAuditDetails({
        password: 'SuperSecretPassword123!',
        accessToken: 'tok_live_abc123',
        client_secret: 'giga_secret_777',
        authorization: 'Bearer sk-openai-live-987654321',
        nested: {
          refresh_token: 'rt_999',
          rawHeader: 'Authorization: Bearer sk-nested-key-111; AIzaNestedGoogleKey222',
          legalNote: `Документ обновлён в соответствии с ${dirtyLawPhrase} (${dirtyTokenA}, ${dirtyTokenB}, ${dirtyArticle}).`,
          entries: [
            {
              apiKey: 'raw_api_key_555',
              comment: `password=inline_pwd_444 token=inline_tok_555 ${dirtyTokenA}`,
            },
          ],
        },
        totalTokens: 350,
        reason: 'Проверка пройдена',
      });

      expect(sanitized.password).toBe('[REDACTED]');
      expect(sanitized.accessToken).toBe('[REDACTED]');
      expect(sanitized.client_secret).toBe('[REDACTED]');
      expect(sanitized.authorization).toBe('[REDACTED]');
      expect(sanitized.totalTokens).toBe(350);
      expect(sanitized.reason).toBe('Проверка пройдена');

      const serialized = JSON.stringify(sanitized);
      expect(serialized).not.toContain('SuperSecretPassword123!');
      expect(serialized).not.toContain('tok_live_abc123');
      expect(serialized).not.toContain('giga_secret_777');
      expect(serialized).not.toContain('sk-openai-live-987654321');
      expect(serialized).not.toContain('rt_999');
      expect(serialized).not.toContain('sk-nested-key-111');
      expect(serialized).not.toContain('AIzaNestedGoogleKey222');
      expect(serialized).not.toContain('raw_api_key_555');
      expect(serialized).not.toContain('inline_pwd_444');
      expect(serialized).not.toContain('inline_tok_555');
      expect(forbiddenCitationRegex.test(serialized)).toBe(false);
    });

    it('sanitizes standalone strings with JWTs and secrets', () => {
      const output = sanitizeAuditString(
        'Failed with eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
      );
      expect(output).toBe('Failed with [REDACTED]');
    });
  });

  describe('formatSafeAuditIp', () => {
    it('formats SHA-256 hashes as a safe prefix and preserves direct IP strings', () => {
      const hash = 'a1b2c3d4e5f67890a1b2c3d4e5f67890a1b2c3d4e5f67890a1b2c3d4e5f67890';
      expect(formatSafeAuditIp(hash)).toBe('sha256:a1b2c3d4e5f6');
      expect(formatSafeAuditIp('192.168.10.25')).toBe('192.168.10.25');
      expect(formatSafeAuditIp(null)).toBeNull();
      expect(formatSafeAuditIp('   ')).toBeNull();
    });
  });

  describe('buildAuditSearchWhere & buildAuditCategoryWhere (PR #18 regression)', () => {
    it('matches raw IP addresses against their SHA-256 hash in DB queries', () => {
      const where = buildAuditSearchWhere('203.0.113.42');
      expect(where).not.toBeNull();
      const orClauses = (where as { OR: Array<Record<string, unknown>> }).OR;
      expect(orClauses).toContainEqual({
        ipHash: { equals: sha256Hash('203.0.113.42') },
      });
    });

    it('strips sha256: prefix when searching by displayed safe IP hash prefix', () => {
      const where = buildAuditSearchWhere('sha256:a1b2c3d4e5f6');
      const orClauses = (where as { OR: Array<Record<string, unknown>> }).OR;
      expect(orClauses).toContainEqual({
        ipHash: { contains: 'a1b2c3d4e5f6', mode: 'insensitive' },
      });
    });

    it('builds DB-level Prisma where predicates for every audit category', () => {
      expect(buildAuditCategoryWhere('DOCUMENTS')).toHaveProperty('OR');
      expect(buildAuditCategoryWhere('AUTH')).toHaveProperty('AND');
      expect(buildAuditCategoryWhere('CONTENT')).toHaveProperty('AND');
      expect(buildAuditCategoryWhere('ORGANIZATIONS')).toHaveProperty('AND');
      expect(buildAuditCategoryWhere('ADMIN')).toHaveProperty('NOT');
    });

    it('keeps mobile contract compatibility: listLegalDocuments returns an array and listAuditLogs includes sanitized metadata mirror', async () => {
      const now = new Date('2026-12-07T12:00:00.000Z');
      const prismaMock = {
        legalDocument: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'doc-1',
              type: 'PRIVACY_POLICY',
              version: '1.0',
              title: 'Политика обработки данных',
              contentMarkdown: '# Политика',
              isCurrent: true,
              effectiveFrom: now,
              createdAt: now,
              _count: { consents: 3 },
            },
          ]),
        },
        auditLog: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'audit-1',
              createdAt: now,
              action: 'AUTH_LOGIN',
              severity: 'INFO',
              actorUserId: 'user-1',
              actorRole: 'PLATFORM_ADMIN',
              actor: { fullName: 'Иван Операторов', email: 'op@guap.test', role: 'PLATFORM_ADMIN' },
              ipHash: null,
              targetType: 'Session',
              targetId: 'sess-1',
              metadata: {
                password: 'secret-value',
                sessionId: 'sess-1',
              },
            },
          ]),
          count: jest.fn().mockResolvedValue(1),
        },
      };

      const service = new AdminService(prismaMock as never, { log: jest.fn() } as never);

      const legacyDocs = await service.listLegalDocuments();
      expect(Array.isArray(legacyDocs)).toBe(true);
      expect(legacyDocs).toHaveLength(1);
      expect(legacyDocs[0]?.signaturesCount).toBe(3);

      const versionsPayload = await service.listLegalVersions();
      expect(versionsPayload.items).toHaveLength(1);
      expect(versionsPayload.total).toBe(1);
      expect(versionsPayload.activeCount).toBe(1);

      const auditRes = await service.listAuditLogs({});
      expect(auditRes.items).toHaveLength(1);
      expect(auditRes.items[0]?.details).toEqual({
        password: '[REDACTED]',
        sessionId: 'sess-1',
      });
      expect(auditRes.items[0]?.metadata).toEqual(auditRes.items[0]?.details);
    });
  });
});
