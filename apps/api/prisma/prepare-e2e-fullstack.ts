import { Prisma, PrismaClient } from '@prisma/client';
import { deterministicUuid } from './seed-data';

const prisma = new PrismaClient();

async function main() {
  console.log('[prepare-e2e] Preparing deterministic PostgreSQL state for full-stack web E2E...');

  const [parentUser, studentUser, student2User, adminUser] = await Promise.all([
    prisma.user.findFirst({ where: { email: 'parent@guap-demo.ru', deletedAt: null } }),
    prisma.user.findFirst({ where: { email: 'student@guap-demo.ru', deletedAt: null } }),
    prisma.user.findFirst({ where: { email: 'student2@guap-demo.ru', deletedAt: null } }),
    prisma.user.findFirst({ where: { email: 'admin@guap-demo.ru', deletedAt: null } }),
  ]);

  if (!parentUser || !studentUser || !student2User || !adminUser) {
    throw new Error('Demo users not found. Run `npm run db:seed` before `npm run db:prepare-e2e`.');
  }

  const now = new Date();
  const oneYearLater = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  const e2ePendingOrgId = deterministicUuid('org:e2e-pending-nevsky-it');

  await prisma.$transaction(async (tx) => {
    // 0. Restore baseline demo student profiles (earlier integration tests may mutate student@guap-demo.ru GPA/status).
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

    // 1. Reset parent-child links: only Алексей Соколов linked; GUAP26 ready to link Мария Соколова.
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

    // 2. Clean up E2E legal versions (9.x) & E2E diagnostic questions, restore 1.0.0 as current.
    const e2eLegalDocs = await tx.legalDocument.findMany({
      where: { version: { startsWith: '9.' } },
      select: { id: true },
    });
    if (e2eLegalDocs.length > 0) {
      const e2eDocIds = e2eLegalDocs.map((doc) => doc.id);
      await tx.consent.deleteMany({ where: { documentId: { in: e2eDocIds } } });
      await tx.legalDocument.deleteMany({ where: { id: { in: e2eDocIds } } });
    }

    await tx.legalDocument.updateMany({
      where: { version: '1.0.0' },
      data: { isCurrent: true },
    });

    await tx.diagnosticQuestion.deleteMany({
      where: { prompt: { startsWith: '[E2E] ' } },
    });

    // 3. Reset parent consents: PRIVACY_POLICY is SIGNED (to test withdraw), MINOR_DATA_CONSENT is PENDING (to test sign).
    await tx.consent.deleteMany({
      where: { signerUserId: parentUser.id },
    });

    const privacyDoc = await tx.legalDocument.findFirst({
      where: { type: 'PRIVACY_POLICY', isCurrent: true },
      orderBy: { createdAt: 'desc' },
    });

    if (privacyDoc) {
      await tx.consent.create({
        data: {
          id: deterministicUuid('e2e:consent:parent-privacy'),
          documentId: privacyDoc.id,
          documentType: 'PRIVACY_POLICY',
          documentVersion: privacyDoc.version,
          subjectUserId: studentUser.id,
          signerUserId: parentUser.id,
          status: 'SIGNED',
          signedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        },
      });
    }

    // 4. Seed 2 unread notifications for parent@guap-demo.ru so badge > 0 -> read-all -> 0 works against real DB.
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

    // 5. Ensure a deterministic PENDING organization exists for admin approval flow.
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

    // 6. Reset lockout state on demo parent & admin accounts.
    await tx.user.updateMany({
      where: { id: { in: [parentUser.id, adminUser.id] } },
      data: {
        status: 'ACTIVE',
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    // 7. Ensure deterministic AI usage logs exist for /admin/ai monitor checks.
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

  console.log('[prepare-e2e] Full-stack E2E database state is ready.');
}

main()
  .catch((error: unknown) => {
    console.error('[prepare-e2e] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
