import 'dotenv/config';
import { createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function deterministicUuid(key: string): string {
  const hex = createHash('sha256').update(`career-nav-v2:${key}`).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `a${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

async function main() {
  const parentUserId = deterministicUuid('user:parent');
  const studentUserId = deterministicUuid('user:student');
  const student2UserId = deterministicUuid('user:student-2');

  console.log('[reset-parent-demo] Resetting demo parent link state and GUAP26 invite code...');

  await prisma.$transaction(async (tx) => {
    await tx.parentChildLink.deleteMany({
      where: {
        parentId: parentUserId,
        studentId: student2UserId,
      },
    });

    await tx.parentProfile.upsert({
      where: { userId: parentUserId },
      update: { activeChildId: studentUserId },
      create: {
        userId: parentUserId,
        activeChildId: studentUserId,
      },
    });

    await tx.parentChildLink.upsert({
      where: {
        parentId_studentId: {
          parentId: parentUserId,
          studentId: studentUserId,
        },
      },
      update: {
        status: 'ACTIVE',
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      },
      create: {
        id: deterministicUuid('parent-link:demo'),
        parentId: parentUserId,
        studentId: studentUserId,
        status: 'ACTIVE',
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      },
    });

    await tx.parentAccessCode.upsert({
      where: { code: 'GUAP26' },
      update: {
        studentId: student2UserId,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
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
        studentId: student2UserId,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        visibilityScope: {
          canViewDiagnostics: true,
          canViewTrials: true,
          canViewRoadmap: true,
        },
      },
    });
  });

  console.log('[reset-parent-demo] Done.');
}

main()
  .catch((error: unknown) => {
    console.error('[reset-parent-demo] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
