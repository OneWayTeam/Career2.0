import type { PrismaClient } from '@prisma/client';
import { deterministicUuid } from '../seed-data';
import { type ShowcaseSeedContext, seedRichDemoShowcase } from '../seed-showcase';

interface StoredSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  attemptNumber: number;
  textAnswer: string;
  status: string;
  submittedAt: Date;
  reviewedAt: Date | null;
}

interface StoredEnrollment {
  id: string;
  studentId: string;
  courseId: string;
  status: string;
  progressPercent: number;
  startedAt: Date;
  completedAt: Date | null;
}

interface StoredEnrollmentRequest {
  id: string;
  studentId: string;
  status: string;
  submittedAt: Date;
  decidedAt: Date | null;
}

interface StoredAiJob {
  id: string;
  submissionId: string;
  startedAt: Date;
  completedAt: Date | null;
}

interface StoredRubricScore {
  id: string;
  submissionId: string;
  criterionId: string;
  scoredByType: string;
}

interface StoredMessage {
  id: string;
  submissionId: string;
  body: string;
  createdAt: Date;
}

interface StoredCertificate {
  id: string;
  enrollmentId: string;
  issuedAt: Date;
}

function createFakeSeedPrisma() {
  const submissions = new Map<string, StoredSubmission>();
  const enrollments = new Map<string, StoredEnrollment>();
  const enrollmentRequests = new Map<string, StoredEnrollmentRequest>();
  const aiJobs = new Map<string, StoredAiJob>();
  const rubricScores = new Map<string, StoredRubricScore>();
  const messages = new Map<string, StoredMessage>();
  const certificates = new Map<string, StoredCertificate>();
  const roadmapSteps = new Map<string, { id: string; roadmapId: string; orderIndex: number }>();
  const groupMemberships = new Map<
    string,
    { id: string; groupId: string; studentId: string; joinedAt: Date }
  >();

  const noopUpsert = jest.fn(async () => ({}));

  const findSubByComposite = (assignmentId: string, studentId: string, attemptNumber: number) =>
    [...submissions.values()].find(
      (s) =>
        s.assignmentId === assignmentId &&
        s.studentId === studentId &&
        s.attemptNumber === attemptNumber,
    ) ?? null;

  const findEnrByComposite = (studentId: string, courseId: string) =>
    [...enrollments.values()].find((e) => e.studentId === studentId && e.courseId === courseId) ??
    null;

  const prisma = {
    user: { upsert: noopUpsert },
    studentProfile: { upsert: noopUpsert },
    studentStreak: { upsert: noopUpsert },
    careerRoadmap: { upsert: noopUpsert },
    roadmapStep: {
      findUnique: jest.fn(
        async ({
          where,
        }: {
          where: { roadmapId_orderIndex: { roadmapId: string; orderIndex: number } };
        }) =>
          [...roadmapSteps.values()].find(
            (s) =>
              s.roadmapId === where.roadmapId_orderIndex.roadmapId &&
              s.orderIndex === where.roadmapId_orderIndex.orderIndex,
          ) ?? null,
      ),
      create: jest.fn(
        async ({ data }: { data: { id: string; roadmapId: string; orderIndex: number } }) => {
          roadmapSteps.set(data.id, data);
          return data;
        },
      ),
      update: jest.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const cur = roadmapSteps.get(where.id);
          return { ...cur, ...data };
        },
      ),
    },
    diagnosticAttempt: { upsert: noopUpsert },
    diagnosticResult: { upsert: noopUpsert },
    studentSkillProfile: { upsert: noopUpsert },
    courseEnrollment: {
      findUnique: jest.fn(
        async ({
          where,
        }: {
          where: { studentId_courseId: { studentId: string; courseId: string } };
        }) =>
          findEnrByComposite(where.studentId_courseId.studentId, where.studentId_courseId.courseId),
      ),
      create: jest.fn(async ({ data }: { data: StoredEnrollment }) => {
        enrollments.set(data.id, { ...data });
        return data;
      }),
      update: jest.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<StoredEnrollment> }) => {
          const cur = enrollments.get(where.id);
          if (!cur) throw new Error(`Enrollment ${where.id} not found`);
          const next = { ...cur, ...data };
          enrollments.set(where.id, next);
          return next;
        },
      ),
    },
    certificate: {
      findUnique: jest.fn(
        async ({ where }: { where: { enrollmentId: string } }) =>
          [...certificates.values()].find((c) => c.enrollmentId === where.enrollmentId) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: StoredCertificate }) => {
        certificates.set(data.id, { ...data });
        return data;
      }),
      update: jest.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<StoredCertificate> }) => {
          const cur = certificates.get(where.id);
          if (!cur) throw new Error(`Certificate ${where.id} not found`);
          const next = { ...cur, ...data };
          certificates.set(where.id, next);
          return next;
        },
      ),
    },
    enrollmentRequest: {
      findUnique: jest.fn(
        async ({ where }: { where: { id: string } }) => enrollmentRequests.get(where.id) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: StoredEnrollmentRequest }) => {
        enrollmentRequests.set(data.id, { ...data });
        return data;
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<StoredEnrollmentRequest>;
        }) => {
          const cur = enrollmentRequests.get(where.id);
          if (!cur) throw new Error(`EnrollmentRequest ${where.id} not found`);
          const next = { ...cur, ...data };
          enrollmentRequests.set(where.id, next);
          return next;
        },
      ),
    },
    studentGroup: { upsert: noopUpsert },
    groupMembership: {
      findUnique: jest.fn(
        async ({
          where,
        }: {
          where: { groupId_studentId: { groupId: string; studentId: string } };
        }) =>
          [...groupMemberships.values()].find(
            (m) =>
              m.groupId === where.groupId_studentId.groupId &&
              m.studentId === where.groupId_studentId.studentId,
          ) ?? null,
      ),
      create: jest.fn(
        async ({
          data,
        }: {
          data: { id: string; groupId: string; studentId: string; joinedAt: Date };
        }) => {
          groupMemberships.set(data.id, { ...data });
          return data;
        },
      ),
      update: jest.fn(
        async ({ where, data }: { where: { id: string }; data: { joinedAt?: Date } }) => {
          const cur = groupMemberships.get(where.id);
          if (!cur) throw new Error(`Membership ${where.id} not found`);
          const next = { ...cur, ...data };
          groupMemberships.set(where.id, next);
          return next;
        },
      ),
    },
    curatorNote: { upsert: noopUpsert },
    assignmentSubmission: {
      findUnique: jest.fn(
        async ({
          where,
        }: {
          where: {
            assignmentId_studentId_attemptNumber: {
              assignmentId: string;
              studentId: string;
              attemptNumber: number;
            };
          };
        }) =>
          findSubByComposite(
            where.assignmentId_studentId_attemptNumber.assignmentId,
            where.assignmentId_studentId_attemptNumber.studentId,
            where.assignmentId_studentId_attemptNumber.attemptNumber,
          ),
      ),
      create: jest.fn(async ({ data }: { data: StoredSubmission }) => {
        submissions.set(data.id, { ...data });
        return data;
      }),
      update: jest.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<StoredSubmission> }) => {
          const cur = submissions.get(where.id);
          if (!cur) throw new Error(`Submission ${where.id} not found`);
          const next = { ...cur, ...data };
          submissions.set(where.id, next);
          return next;
        },
      ),
    },
    aiGradingJob: {
      findUnique: jest.fn(
        async ({ where }: { where: { submissionId: string } }) =>
          [...aiJobs.values()].find((j) => j.submissionId === where.submissionId) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: StoredAiJob }) => {
        aiJobs.set(data.id, { ...data });
        return data;
      }),
      update: jest.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<StoredAiJob> }) => {
          const cur = aiJobs.get(where.id);
          if (!cur) throw new Error(`AiJob ${where.id} not found`);
          const next = { ...cur, ...data };
          aiJobs.set(where.id, next);
          return next;
        },
      ),
    },
    submissionRubricScore: {
      findUnique: jest.fn(
        async ({
          where,
        }: {
          where: {
            submissionId_criterionId_scoredByType: {
              submissionId: string;
              criterionId: string;
              scoredByType: string;
            };
          };
        }) =>
          [...rubricScores.values()].find(
            (r) =>
              r.submissionId === where.submissionId_criterionId_scoredByType.submissionId &&
              r.criterionId === where.submissionId_criterionId_scoredByType.criterionId &&
              r.scoredByType === where.submissionId_criterionId_scoredByType.scoredByType,
          ) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: StoredRubricScore }) => {
        rubricScores.set(data.id, { ...data });
        return data;
      }),
    },
    submissionMessage: {
      upsert: jest.fn(
        async ({
          where,
          update,
          create,
        }: {
          where: { id: string };
          update: Partial<StoredMessage>;
          create: StoredMessage;
        }) => {
          const cur = messages.get(where.id);
          if (cur) {
            const next = { ...cur, ...update };
            messages.set(where.id, next);
            return next;
          }
          messages.set(create.id, { ...create });
          return create;
        },
      ),
    },
  } as unknown as PrismaClient;

  return {
    prisma,
    stores: {
      submissions,
      enrollments,
      enrollmentRequests,
      aiJobs,
      rubricScores,
      messages,
      certificates,
      groupMemberships,
    },
  };
}

function buildContext(prisma: PrismaClient, now: Date): ShowcaseSeedContext {
  return {
    prisma,
    defaultPassword: 'DemoPassword123!',
    guapOrgId: deterministicUuid('org:guap'),
    diagnosticId: deterministicUuid('diag:main'),
    primaryGroupId: deterministicUuid('group:primary'),
    studentUserId: deterministicUuid('user:student1'),
    student2UserId: deterministicUuid('user:student2'),
    curatorUserId: deterministicUuid('user:curator'),
    reviewerUserId: deterministicUuid('user:reviewer'),
    admissionsUserId: deterministicUuid('user:admissions'),
    orgAdminUserId: deterministicUuid('user:orgadmin'),
    specialtyIdByCode: {
      '09.02.07': deterministicUuid('spec:09.02.07'),
      '09.02.01': deterministicUuid('spec:09.02.01'),
      '10.02.05': deterministicUuid('spec:10.02.05'),
      '11.02.16': deterministicUuid('spec:11.02.16'),
      '25.02.08': deterministicUuid('spec:25.02.08'),
      '15.02.16': deterministicUuid('spec:15.02.16'),
    },
    trialCourseId: deterministicUuid('course:telemetry'),
    offlineTrialCourseId: deterministicUuid('course:cyber'),
    aiAssignmentId: deterministicUuid('assign:telemetry'),
    aiRubricId: deterministicUuid('rubric:telemetry'),
    aiCriteriaIds: [
      deterministicUuid('crit:ai:1'),
      deterministicUuid('crit:ai:2'),
      deterministicUuid('crit:ai:3'),
    ],
    offlineManualAssignmentId: deterministicUuid('assign:cyber'),
    offlineCriteriaIds: [
      deterministicUuid('crit:off:1'),
      deterministicUuid('crit:off:2'),
      deterministicUuid('crit:off:3'),
    ],
    now,
  };
}

describe('seedRichDemoShowcase (4.2.1 review regression)', () => {
  it('never attaches showcase AI jobs, rubric scores, or messages to an existing user-created submission', async () => {
    const { prisma, stores } = createFakeSeedPrisma();
    const octoberNow = new Date('2026-10-20T12:00:00.000Z');
    const ctx = buildContext(prisma, octoberNow);

    // Pre-existing user submission for student2 on telemetry assignment (same composite key as showcase 'sub:telemetry:student2:1')
    const userSubId = '99999999-9999-4999-8999-999999999991';
    const userSubmittedAt = new Date('2026-09-15T10:00:00.000Z');
    stores.submissions.set(userSubId, {
      id: userSubId,
      assignmentId: ctx.aiAssignmentId,
      studentId: ctx.student2UserId,
      attemptNumber: 1,
      textAnswer: 'Реальная пользовательская попытка из демо-аккаунта',
      status: 'SUBMITTED',
      submittedAt: userSubmittedAt,
      reviewedAt: null,
    });

    // Run seed twice to confirm idempotency alongside user-owned submission
    await seedRichDemoShowcase(ctx);
    await seedRichDemoShowcase(ctx);

    const userSub = stores.submissions.get(userSubId);
    expect(userSub).toBeDefined();
    expect(userSub?.textAnswer).toBe('Реальная пользовательская попытка из демо-аккаунта');
    expect(userSub?.status).toBe('SUBMITTED');
    expect(userSub?.submittedAt).toEqual(userSubmittedAt);

    // Zero showcase child records attached to the user's submission
    expect([...stores.aiJobs.values()].filter((j) => j.submissionId === userSubId)).toHaveLength(0);
    expect(
      [...stores.rubricScores.values()].filter((r) => r.submissionId === userSubId),
    ).toHaveLength(0);
    expect([...stores.messages.values()].filter((m) => m.submissionId === userSubId)).toHaveLength(
      0,
    );

    // Showcase-owned submissions still received their AI jobs, rubric scores, and messages
    const petrovaSubId = deterministicUuid('sub:telemetry:petrova:1');
    expect(stores.submissions.get(petrovaSubId)).toBeDefined();
    expect([...stores.aiJobs.values()].filter((j) => j.submissionId === petrovaSubId)).toHaveLength(
      1,
    );
    expect(
      [...stores.rubricScores.values()].filter((r) => r.submissionId === petrovaSubId),
    ).toHaveLength(3);
    expect(
      [...stores.messages.values()].filter((m) => m.submissionId === petrovaSubId),
    ).toHaveLength(1);
  });

  it('refreshes showcase timestamps into the new Moscow month on re-seed without touching user-owned records', async () => {
    const { prisma, stores } = createFakeSeedPrisma();
    const octoberNow = new Date('2026-10-20T12:00:00.000Z');
    const novemberNow = new Date('2026-11-15T12:00:00.000Z');
    const novMonthStartUtc = new Date('2026-10-31T21:00:00.000Z'); // 2026-11-01 00:00 MSK

    const ctxOct = buildContext(prisma, octoberNow);

    // Seed user-owned records in September that must NEVER be shifted on month-change re-seed
    const septDate = new Date('2026-09-10T09:00:00.000Z');
    const userReqId = '88888888-8888-4888-8888-888888888881';
    const userEnrId = '88888888-8888-4888-8888-888888888882';
    const userSubId = '88888888-8888-4888-8888-888888888883';

    stores.enrollmentRequests.set(userReqId, {
      id: userReqId,
      studentId: ctxOct.studentUserId,
      status: 'PENDING',
      submittedAt: septDate,
      decidedAt: null,
    });
    stores.enrollments.set(userEnrId, {
      id: userEnrId,
      studentId: deterministicUuid('user:student-petrova'),
      courseId: ctxOct.trialCourseId,
      status: 'IN_PROGRESS',
      progressPercent: 40,
      startedAt: septDate,
      completedAt: null,
    });
    stores.submissions.set(userSubId, {
      id: userSubId,
      assignmentId: ctxOct.offlineManualAssignmentId,
      studentId: ctxOct.studentUserId,
      attemptNumber: 1,
      textAnswer: 'Пользовательская работа за сентябрь',
      status: 'SUBMITTED',
      submittedAt: septDate,
      reviewedAt: null,
    });

    // Run 1: October
    await seedRichDemoShowcase(ctxOct);

    const lebedevSubId = deterministicUuid('sub:telemetry:lebedev:1');
    const lebedevReqId = deterministicUuid('enrollment-req:showcase:user:student-lebedev');
    const lebedevEnrId = deterministicUuid(
      `enrollment:${deterministicUuid('user:student-lebedev')}:${ctxOct.trialCourseId}`,
    );

    expect(stores.submissions.get(lebedevSubId)!.submittedAt.getTime()).toBeLessThan(
      novMonthStartUtc.getTime(),
    );
    expect(stores.enrollmentRequests.get(lebedevReqId)!.submittedAt.getTime()).toBeLessThan(
      novMonthStartUtc.getTime(),
    );
    expect(stores.enrollments.get(lebedevEnrId)!.startedAt.getTime()).toBeLessThan(
      novMonthStartUtc.getTime(),
    );

    // Run 2: November (month changed!)
    await seedRichDemoShowcase(buildContext(prisma, novemberNow));

    // All showcase-owned records shifted into November (current Moscow month)
    expect(stores.submissions.get(lebedevSubId)!.submittedAt.getTime()).toBeGreaterThanOrEqual(
      novMonthStartUtc.getTime(),
    );
    expect(
      stores.enrollmentRequests.get(lebedevReqId)!.submittedAt.getTime(),
    ).toBeGreaterThanOrEqual(novMonthStartUtc.getTime());
    expect(stores.enrollments.get(lebedevEnrId)!.startedAt.getTime()).toBeGreaterThanOrEqual(
      novMonthStartUtc.getTime(),
    );

    // User-owned records remained untouched in September
    expect(stores.enrollmentRequests.get(userReqId)!.submittedAt).toEqual(septDate);
    expect(stores.enrollments.get(userEnrId)!.startedAt).toEqual(septDate);
    expect(stores.submissions.get(userSubId)!.submittedAt).toEqual(septDate);
  });

  it('preserves completedAt when a student finishes an initially IN_PROGRESS showcase trial before re-seed', async () => {
    const { prisma, stores } = createFakeSeedPrisma();
    const octoberNow = new Date('2026-10-20T12:00:00.000Z');
    const novemberNow = new Date('2026-11-15T12:00:00.000Z');
    const ctxOct = buildContext(prisma, octoberNow);

    // Initial seed: Morozov has both telemetry (50%) and offline (75%) trials IN_PROGRESS
    await seedRichDemoShowcase(ctxOct);

    const morozovId = deterministicUuid('user:student-morozov');
    const telemetryEnrId = deterministicUuid(`enrollment:${morozovId}:${ctxOct.trialCourseId}`);
    const offlineEnrId = deterministicUuid(
      `enrollment:${morozovId}:${ctxOct.offlineTrialCourseId}`,
    );
    const morozovReqId = deterministicUuid('enrollment-req:showcase:user:student-morozov');

    const initialTelemetry = stores.enrollments.get(telemetryEnrId)!;
    const initialOffline = stores.enrollments.get(offlineEnrId)!;
    expect(initialTelemetry.status).toBe('IN_PROGRESS');
    expect(initialTelemetry.completedAt).toBeNull();
    expect(initialOffline.status).toBe('IN_PROGRESS');
    expect(initialOffline.completedAt).toBeNull();

    // User finishes both trials and admissions decides the request
    const userCompletedTelemetryAt = new Date('2026-10-22T15:30:00.000Z');
    const userCompletedOfflineAt = new Date('2026-10-23T18:45:00.000Z');
    const userDecidedAt = new Date('2026-10-24T11:00:00.000Z');

    stores.enrollments.set(telemetryEnrId, {
      ...initialTelemetry,
      status: 'COMPLETED',
      progressPercent: 100,
      completedAt: userCompletedTelemetryAt,
    });
    stores.enrollments.set(offlineEnrId, {
      ...initialOffline,
      status: 'COMPLETED',
      progressPercent: 100,
      completedAt: userCompletedOfflineAt,
    });
    const initialReq = stores.enrollmentRequests.get(morozovReqId)!;
    stores.enrollmentRequests.set(morozovReqId, {
      ...initialReq,
      status: 'RECOMMENDED',
      decidedAt: userDecidedAt,
    });

    // Re-seed in the next month — user-modified showcase records must keep their timestamps & state
    await seedRichDemoShowcase(buildContext(prisma, novemberNow));

    const afterTelemetry = stores.enrollments.get(telemetryEnrId)!;
    expect(afterTelemetry.status).toBe('COMPLETED');
    expect(afterTelemetry.progressPercent).toBe(100);
    expect(afterTelemetry.completedAt).toEqual(userCompletedTelemetryAt);
    expect(afterTelemetry.startedAt).toEqual(initialTelemetry.startedAt);

    const afterOffline = stores.enrollments.get(offlineEnrId)!;
    expect(afterOffline.status).toBe('COMPLETED');
    expect(afterOffline.progressPercent).toBe(100);
    expect(afterOffline.completedAt).toEqual(userCompletedOfflineAt);
    expect(afterOffline.startedAt).toEqual(initialOffline.startedAt);

    const afterReq = stores.enrollmentRequests.get(morozovReqId)!;
    expect(afterReq.status).toBe('RECOMMENDED');
    expect(afterReq.decidedAt).toEqual(userDecidedAt);
    expect(afterReq.submittedAt).toEqual(initialReq.submittedAt);
  });
});
