import { Prisma, PrismaClient } from '@prisma/client';
import { deterministicUuid } from './seed-data';

const ALLOWED_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'postgres']);
const DEDICATED_E2E_DB_NAME_RE = /(^|[_-])(e2e|test|ci)([_-]|$)/i;

export const E2E_LEGAL_VERSION = '9.1.0-e2e';
export const E2E_DIAGNOSTIC_QUESTION_PROMPT =
  '[E2E] Какая лабораторная практика ГУАП ближе всего к твоим интересам?';

function resolveDedicatedE2eDatabaseUrl(): string {
  const urlRaw = process.env.E2E_FULLSTACK_DATABASE_URL?.trim();
  if (!urlRaw) {
    throw new Error(
      'E2E_FULLSTACK_DATABASE_URL must be explicitly set to a dedicated disposable PostgreSQL database. ' +
        'Refusing to fall back to DATABASE_URL.',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(urlRaw);
  } catch {
    throw new Error('E2E_FULLSTACK_DATABASE_URL is not a valid PostgreSQL connection URL.');
  }

  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    throw new Error(
      `E2E_FULLSTACK_DATABASE_URL must use postgres/postgresql protocol (got "${parsed.protocol}").`,
    );
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_LOCAL_HOSTS.has(host)) {
    throw new Error(
      `Refusing to run db:prepare-e2e against non-local host "${parsed.hostname}". ` +
        'Point E2E_FULLSTACK_DATABASE_URL to a dedicated local/CI test database.',
    );
  }

  const dbName = parsed.pathname.replace(/^\/+/, '');
  if (!dbName || !DEDICATED_E2E_DB_NAME_RE.test(dbName)) {
    throw new Error(
      `Refusing to run db:prepare-e2e against database "${dbName}". ` +
        'Database name must explicitly indicate an isolated test/E2E database (e.g. career_e2e, career_nav_e2e, career_ci).',
    );
  }

  return urlRaw;
}

const e2eDatabaseUrl = resolveDedicatedE2eDatabaseUrl();
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: e2eDatabaseUrl,
    },
  },
});

async function main() {
  const dbName = new URL(e2eDatabaseUrl).pathname.replace(/^\/+/, '');
  console.log(
    `[prepare-e2e] Preparing deterministic state in dedicated E2E database "${dbName}"...`,
  );

  const [parentUser, studentUser, student2User, adminUser] = await Promise.all([
    prisma.user.findFirst({ where: { email: 'parent@guap-demo.ru', deletedAt: null } }),
    prisma.user.findFirst({ where: { email: 'student@guap-demo.ru', deletedAt: null } }),
    prisma.user.findFirst({ where: { email: 'student2@guap-demo.ru', deletedAt: null } }),
    prisma.user.findFirst({ where: { email: 'admin@guap-demo.ru', deletedAt: null } }),
  ]);

  if (!parentUser || !studentUser || !student2User || !adminUser) {
    throw new Error(
      'Demo users not found in E2E database. Run migrations and `npm run db:seed` against E2E_FULLSTACK_DATABASE_URL first.',
    );
  }

  const now = new Date();
  const oneYearLater = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const e2ePendingOrgId = deterministicUuid('org:e2e-pending-nevsky-it');
  const seededPrivacyDocId = deterministicUuid('legal:PRIVACY_POLICY:1.0.0');
  const seededMinorConsentDocId = deterministicUuid('legal:MINOR_DATA_CONSENT:1.0.0');
  const e2ePrivacyConsentId = deterministicUuid('e2e:consent:parent-privacy');

  await prisma.$transaction(async (tx) => {
    // 0. Restore baseline demo student profiles by explicit userId.
    await tx.studentProfile.update({
      where: { userId: studentUser.id },
      data: {
        gradeOrCourse: '9 класс',
        city: 'Санкт-Петербург',
        gpaOrExamScore: new Prisma.Decimal('4.68'),
        enrollmentStatus: 'NOT_APPLIED',
        onboardingCompleted: true,
      },
    });

    await tx.studentProfile.update({
      where: { userId: student2User.id },
      data: {
        gradeOrCourse: '9 класс',
        city: 'Санкт-Петербург',
        gpaOrExamScore: new Prisma.Decimal('4.82'),
        enrollmentStatus: 'NOT_APPLIED',
        onboardingCompleted: true,
      },
    });

    // 1. Reset parent-child link for student2User + GUAP26 invite code by explicit composite/unique keys.
    await tx.parentChildLink.deleteMany({
      where: {
        parentId: parentUser.id,
        studentId: student2User.id,
      },
    });

    await tx.parentProfile.upsert({
      where: { userId: parentUser.id },
      update: { activeChildId: studentUser.id },
      create: {
        userId: parentUser.id,
        activeChildId: studentUser.id,
      },
    });

    await tx.parentChildLink.upsert({
      where: {
        parentId_studentId: {
          parentId: parentUser.id,
          studentId: studentUser.id,
        },
      },
      update: {
        status: 'ACTIVE',
        revokedAt: null,
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      },
      create: {
        id: deterministicUuid('parent-link:demo'),
        parentId: parentUser.id,
        studentId: studentUser.id,
        status: 'ACTIVE',
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      },
    });

    await tx.parentAccessCode.upsert({
      where: { code: 'GUAP26' },
      update: {
        studentId: student2User.id,
        expiresAt: oneYearLater,
        usedAt: null,
        usedByParentId: null,
        revokedAt: null,
        visibilityScope: {
          canViewDiagnostics: true,
          canViewTrials: true,
          canViewRoadmap: true,
        },
      },
      create: {
        id: deterministicUuid('parent-access-code:GUAP26'),
        code: 'GUAP26',
        studentId: student2User.id,
        expiresAt: oneYearLater,
        visibilityScope: {
          canViewDiagnostics: true,
          canViewTrials: true,
          canViewRoadmap: true,
        },
      },
    });

    // 2. Clean up ONLY the exact E2E legal version (`PRIVACY_POLICY` + `9.1.0-e2e`) and restore ONLY the seeded PRIVACY_POLICY doc ID.
    const e2eLegalDoc = await tx.legalDocument.findUnique({
      where: {
        type_version: {
          type: 'PRIVACY_POLICY',
          version: E2E_LEGAL_VERSION,
        },
      },
      select: { id: true },
    });

    if (e2eLegalDoc) {
      await tx.consent.deleteMany({ where: { documentId: e2eLegalDoc.id } });
      await tx.legalDocument.delete({ where: { id: e2eLegalDoc.id } });
      await tx.legalDocument.updateMany({
        where: { id: seededPrivacyDocId },
        data: { isCurrent: true },
      });
    }

    // Clean up ONLY the exact diagnostic question created by admin-fullstack.spec.ts.
    const e2eQuestions = await tx.diagnosticQuestion.findMany({
      where: { prompt: E2E_DIAGNOSTIC_QUESTION_PROMPT },
      select: { id: true },
    });
    if (e2eQuestions.length > 0) {
      await tx.diagnosticQuestion.deleteMany({
        where: { id: { in: e2eQuestions.map((question) => question.id) } },
      });
    }

    // 3. Reset ONLY the two exact E2E parent consent tuples (PRIVACY_POLICY -> SIGNED, MINOR_DATA_CONSENT -> PENDING).
    const seededPrivacyDoc = await tx.legalDocument.findUnique({
      where: { id: seededPrivacyDocId },
      select: { id: true, version: true },
    });

    if (seededPrivacyDoc) {
      await tx.consent.upsert({
        where: {
          documentId_subjectUserId_signerUserId: {
            documentId: seededPrivacyDoc.id,
            subjectUserId: studentUser.id,
            signerUserId: parentUser.id,
          },
        },
        update: {
          status: 'SIGNED',
          signedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
          withdrawnAt: null,
          withdrawalReason: null,
        },
        create: {
          id: e2ePrivacyConsentId,
          documentId: seededPrivacyDoc.id,
          documentType: 'PRIVACY_POLICY',
          documentVersion: seededPrivacyDoc.version,
          subjectUserId: studentUser.id,
          signerUserId: parentUser.id,
          status: 'SIGNED',
          signedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        },
      });
    }

    await tx.consent.deleteMany({
      where: {
        documentId: seededMinorConsentDocId,
        subjectUserId: studentUser.id,
        signerUserId: parentUser.id,
      },
    });

    // 4. Upsert ONLY 2 deterministic E2E unread notifications for parent@guap-demo.ru.
    const parentNotifications = [
      {
        id: deterministicUuid('e2e:notif:parent-1'),
        category: 'LEARNING' as const,
        title: 'Обновление маршрута поступления в ГУАП',
        body: 'Алексей Соколов продвинулся по этапу подготовки к поступлению в Колледж ГУАП.',
      },
      {
        id: deterministicUuid('e2e:notif:parent-2'),
        category: 'PARENT_CONSENT' as const,
        title: 'Ожидает подтверждения согласие родителя',
        body: 'Проверьте раздел «Согласия», чтобы подтвердить участие ребёнка в профпробах.',
      },
    ];

    for (const item of parentNotifications) {
      await tx.notification.upsert({
        where: { id: item.id },
        update: {
          title: item.title,
          body: item.body,
          status: 'UNREAD',
          readAt: null,
        },
        create: {
          id: item.id,
          userId: parentUser.id,
          category: item.category,
          title: item.title,
          body: item.body,
          status: 'UNREAD',
          deepLink: '/parent/consents',
        },
      });
    }

    // 5. Upsert ONLY the dedicated E2E PENDING organization by deterministic ID.
    await tx.organization.upsert({
      where: { id: e2ePendingOrgId },
      update: {
        shortName: 'ИТ-Колледж Невского района (E2E)',
        fullName: 'СПб ГБПОУ «Колледж информационных технологий Невского района» (E2E)',
        inn: '7811456789',
        ogrn: '1157847012345',
        city: 'Санкт-Петербург',
        verificationStatus: 'PENDING',
        verifiedAt: null,
        rejectionReason: null,
        deletedAt: null,
      },
      create: {
        id: e2ePendingOrgId,
        shortName: 'ИТ-Колледж Невского района (E2E)',
        fullName: 'СПб ГБПОУ «Колледж информационных технологий Невского района» (E2E)',
        inn: '7811456789',
        ogrn: '1157847012345',
        city: 'Санкт-Петербург',
        verificationStatus: 'PENDING',
      },
    });

    // 6. Reset lockout state ONLY on demo parent & admin accounts by explicit IDs.
    await tx.user.updateMany({
      where: { id: { in: [parentUser.id, adminUser.id] } },
      data: {
        status: 'ACTIVE',
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    // 7. Upsert ONLY 3 deterministic E2E AI usage logs by explicit IDs.
    const aiLogs = [
      {
        id: deterministicUuid('e2e:ai-log:openai-ok'),
        userId: studentUser.id,
        purpose: 'NAVI_CHAT' as const,
        provider: 'openai',
        model: 'gpt-4o-mini',
        promptTokens: 320,
        completionTokens: 210,
        totalTokens: 530,
        estimatedCostUsd: new Prisma.Decimal('0.000420'),
        latencyMs: 640,
        status: 'SUCCESS',
        createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
      },
      {
        id: deterministicUuid('e2e:ai-log:gemini-fallback'),
        userId: studentUser.id,
        purpose: 'ASSIGNMENT_GRADING' as const,
        provider: 'gemini',
        model: 'gemini-2.0-flash',
        promptTokens: 510,
        completionTokens: 280,
        totalTokens: 790,
        estimatedCostUsd: new Prisma.Decimal('0.000310'),
        latencyMs: 920,
        status: 'FALLBACK',
        createdAt: new Date(now.getTime() - 60 * 60 * 1000),
      },
      {
        id: deterministicUuid('e2e:ai-log:mock-ok'),
        userId: student2User.id,
        purpose: 'MEMORY_SUMMARY' as const,
        provider: 'mock',
        model: 'local-fallback-v1',
        promptTokens: 140,
        completionTokens: 90,
        totalTokens: 230,
        estimatedCostUsd: new Prisma.Decimal('0.000000'),
        latencyMs: 120,
        status: 'SUCCESS',
        createdAt: new Date(now.getTime() - 30 * 60 * 1000),
      },
    ];

    for (const log of aiLogs) {
      await tx.aiUsageLog.upsert({
        where: { id: log.id },
        update: {
          status: log.status,
          latencyMs: log.latencyMs,
          createdAt: log.createdAt,
        },
        create: log,
      });
    }
  });

  console.log('[prepare-e2e] Dedicated E2E database state is ready.');
}

main()
  .catch((error: unknown) => {
    console.error('[prepare-e2e] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
