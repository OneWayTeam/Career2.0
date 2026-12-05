import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../../database/prisma.service';
import type { AuditLogInput, AuditService } from '../../audit/audit.service';
import { AdmissionService, computeServerAdmissionChance } from '../../admission/admission.service';
import { GamificationService } from '../../gamification/gamification.service';
import { gradeAutoAssignment, LearningService } from '../../learning/learning.service';
import { ParentService } from '../../parent/parent.service';
import { RoadmapService } from '../../roadmap/roadmap.service';
import { computeDiagnosticScoresFromDbMatrix, DiagnosticsService } from '../diagnostics.service';

describe('Core Business Backend Modules', () => {
  // ===========================================================================
  // 1. Diagnostic DB Weight-Matrix Scoring
  // ===========================================================================
  describe('Diagnostic DB weight-matrix scoring', () => {
    const skillProg = {
      id: '11111111-1111-4111-8111-111111111101',
      code: 'PROG',
      name: 'Программирование и разработка ПО',
      kind: 'HARD' as const,
      category: 'ИТ и разработка',
    };
    const skillCyber = {
      id: '11111111-1111-4111-8111-111111111102',
      code: 'CYBERSEC',
      name: 'Информационная безопасность',
      kind: 'HARD' as const,
      category: 'Кибербезопасность',
    };
    const skillTeamwork = {
      id: '11111111-1111-4111-8111-111111111103',
      code: 'TEAMWORK',
      name: 'Командное взаимодействие',
      kind: 'SOFT' as const,
      category: 'Гибкие навыки',
    };

    it('computes direction, specialty, hard-skill, and soft-skill scores strictly from DB weight matrix', () => {
      const questions = [
        {
          id: '22222222-2222-4222-8222-222222222201',
          type: 'SINGLE' as const,
          category: 'CORE' as const,
          scaleMin: null,
          scaleMax: null,
          primarySkill: skillProg,
          options: [
            {
              id: '33333333-3333-4333-8333-333333333301',
              orderIndex: 1,
              label: 'Писать серверный код и проектировать API',
              weights: [
                { skillId: skillProg.id, weight: new Prisma.Decimal('10.00'), skill: skillProg },
                { skillId: skillCyber.id, weight: new Prisma.Decimal('2.00'), skill: skillCyber },
              ],
            },
            {
              id: '33333333-3333-4333-8333-333333333302',
              orderIndex: 2,
              label: 'Расследовать сетевые инциденты',
              weights: [
                { skillId: skillCyber.id, weight: new Prisma.Decimal('10.00'), skill: skillCyber },
                { skillId: skillProg.id, weight: new Prisma.Decimal('2.00'), skill: skillProg },
              ],
            },
          ],
        },
        {
          id: '22222222-2222-4222-8222-222222222202',
          type: 'MULTI' as const,
          category: 'CROSS' as const,
          scaleMin: null,
          scaleMax: null,
          primarySkill: skillProg,
          options: [
            {
              id: '33333333-3333-4333-8333-333333333303',
              orderIndex: 1,
              label: 'Разработка микросервисов',
              weights: [
                { skillId: skillProg.id, weight: new Prisma.Decimal('6.00'), skill: skillProg },
              ],
            },
            {
              id: '33333333-3333-4333-8333-333333333304',
              orderIndex: 2,
              label: 'Командное код-ревью',
              weights: [
                { skillId: skillProg.id, weight: new Prisma.Decimal('4.00'), skill: skillProg },
                {
                  skillId: skillTeamwork.id,
                  weight: new Prisma.Decimal('8.00'),
                  skill: skillTeamwork,
                },
              ],
            },
          ],
        },
        {
          id: '22222222-2222-4222-8222-222222222203',
          type: 'SCALE' as const,
          category: 'SOFT_SKILL' as const,
          scaleMin: 1,
          scaleMax: 5,
          primarySkill: skillTeamwork,
          options: [],
        },
      ];

      const answers = [
        {
          questionId: '22222222-2222-4222-8222-222222222201',
          selectedOptionIds: ['33333333-3333-4333-8333-333333333301'],
          scaleValue: null,
        },
        {
          questionId: '22222222-2222-4222-8222-222222222202',
          selectedOptionIds: [
            '33333333-3333-4333-8333-333333333303',
            '33333333-3333-4333-8333-333333333304',
          ],
          scaleValue: null,
        },
        {
          questionId: '22222222-2222-4222-8222-222222222203',
          selectedOptionIds: null,
          scaleValue: 5,
        },
      ];

      const specialties = [
        {
          id: '44444444-4444-4444-8444-444444444401',
          code: '09.03.04',
          title: 'Программная инженерия',
          directionName: 'Информатика и вычислительная техника',
          keySkills: ['PROG', 'TEAMWORK'],
        },
        {
          id: '44444444-4444-4444-8444-444444444402',
          code: '10.05.03',
          title: 'Информационная безопасность автоматизированных систем',
          directionName: 'Информационная безопасность',
          keySkills: ['CYBERSEC', 'PROG'],
        },
      ];

      const result = computeDiagnosticScoresFromDbMatrix({
        questions,
        answers,
        specialties,
      });

      const progScore = result.hardSkillScores.find((s) => s.code === 'PROG');
      const cyberScore = result.hardSkillScores.find((s) => s.code === 'CYBERSEC');
      const teamScore = result.softSkillScores.find((s) => s.code === 'TEAMWORK');

      expect(progScore?.score).toBe(100);
      expect(cyberScore?.score).toBe(20);
      expect(teamScore?.score).toBe(100);
      expect(teamScore?.levelLabel).toBe('Высокий');

      expect(result.directionScores[0]?.direction).toBe('ИТ и разработка');
      expect(result.directionScores[0]?.score).toBe(100);

      expect(result.specialtyScores[0]?.code).toBe('09.03.04');
      expect(result.specialtyScores[0]?.matchScore).toBe(100);
      expect(result.specialtyScores[1]?.code).toBe('10.05.03');
      expect(result.specialtyScores[1]?.matchScore).toBe(60);
      expect(result.recommendedSpecialtyIds[0]).toBe('44444444-4444-4444-8444-444444444401');
    });

    it('blocks IDOR access when another student requests someone else diagnostic attempt', async () => {
      const mockPrisma = {
        diagnosticAttempt: {
          findUnique: jest.fn().mockResolvedValue({
            id: '55555555-5555-4555-8555-555555555501',
            studentId: 'student-owner-id',
            status: 'IN_PROGRESS',
            diagnostic: {
              id: 'd1',
              slug: 'guap',
              title: 'ГУАП',
              version: '2.2.0',
              estimatedMinutes: 35,
            },
            answers: [],
            result: null,
          }),
        },
      } as unknown as PrismaService;

      const gamification = new GamificationService(mockPrisma);
      const service = new DiagnosticsService(mockPrisma, gamification);

      await expect(
        service.getAttemptById(
          'intruder-student-id',
          'STUDENT',
          '55555555-5555-4555-8555-555555555501',
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ===========================================================================
  // 2. Server-Side College Admission Chance Calculation (Certificate GPA 3.00-5.00)
  // ===========================================================================
  describe('Server-side admission chance calculation', () => {
    it('evaluates 9th grade SPO GPA differently for BUDGET vs PAID passing scores', () => {
      const budgetResult = computeServerAdmissionChance({
        specialtyId: 'spec-spo-090207',
        specialtyCode: '09.02.07',
        specialtyTitle: 'Информационные системы и программирование (СПО)',
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        year: 2026,
        cutoffScore: 4.65,
        placesCount: 50,
        tuitionPerYearRub: null,
        gpa: 4.25,
        honorsCertificate: true,
      });

      const paidResult = computeServerAdmissionChance({
        specialtyId: 'spec-spo-090207',
        specialtyCode: '09.02.07',
        specialtyTitle: 'Информационные системы и программирование (СПО)',
        baseGrade: 'GRADE_9',
        fundingType: 'PAID',
        studyForm: 'FULL_TIME',
        year: 2026,
        cutoffScore: 3.9,
        placesCount: 70,
        tuitionPerYearRub: 182000,
        gpa: 4.25,
        honorsCertificate: true,
      });

      expect(budgetResult.honorsBonusApplied).toBe(0.05);
      expect(budgetResult.studentScore).toBe(4.3);
      expect(budgetResult.delta).toBe(-0.35);
      expect(budgetResult.band).toBe('BELOW');

      expect(paidResult.studentScore).toBe(4.3);
      expect(paidResult.delta).toBe(0.4);
      expect(paidResult.band).toBe('HIGH');
      expect(paidResult.tuitionPerYearRub).toBe(182000);
    });

    it('evaluates 11th grade SPO Certificate GPA + honorsCertificate (capped at 5.00) for BUDGET vs PAID', () => {
      const budgetBorderline = computeServerAdmissionChance({
        specialtyId: 'spec-spo-090207-11',
        specialtyCode: '09.02.07',
        specialtyTitle: 'Информационные системы и программирование',
        baseGrade: 'GRADE_11',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        year: 2026,
        cutoffScore: 4.55,
        placesCount: 40,
        tuitionPerYearRub: null,
        gpa: 4.45,
        honorsCertificate: true, // +0.05 -> 4.50
      });

      const paidHigh = computeServerAdmissionChance({
        specialtyId: 'spec-spo-090207-11',
        specialtyCode: '09.02.07',
        specialtyTitle: 'Информационные системы и программирование',
        baseGrade: 'GRADE_11',
        fundingType: 'PAID',
        studyForm: 'FULL_TIME',
        year: 2026,
        cutoffScore: 3.85,
        placesCount: 60,
        tuitionPerYearRub: 182000,
        gpa: 4.98,
        honorsCertificate: true, // capped at 5.00
      });

      expect(budgetBorderline.honorsBonusApplied).toBe(0.05);
      expect(budgetBorderline.studentScore).toBe(4.5);
      expect(budgetBorderline.delta).toBe(-0.05);
      expect(budgetBorderline.band).toBe('BORDERLINE');

      expect(paidHigh.studentScore).toBe(5.0);
      expect(paidHigh.delta).toBe(1.15);
      expect(paidHigh.band).toBe('HIGH');
    });
  });

  // ===========================================================================
  // 3. Roadmap Node Completion XP Idempotency (Never Double-Awards XP)
  // ===========================================================================
  describe('Roadmap node completion XP idempotency', () => {
    it('awards XP, updates streak, and unlocks achievements once, and does NOT double-award on repeated calls', async () => {
      const studentId = '66666666-6666-4666-8666-666666666601';
      const roadmapId = '77777777-7777-4777-8777-777777777701';
      const step1Id = '88888888-8888-4888-8888-888888888801';
      const step2Id = '88888888-8888-4888-8888-888888888802';

      let profileState = { userId: studentId, xp: 100, level: 1 };
      let streakState: {
        studentId: string;
        currentStreakDays: number;
        longestStreakDays: number;
        lastActivityDate: Date | null;
      } | null = null;

      const xpLedger = new Map<string, { id: string; amount: number }>();
      const earnedAchievementIds = new Set<string>();

      const stepsState = [
        {
          id: step1Id,
          roadmapId,
          unitOrder: 1,
          unitTitle: 'Этап 1',
          orderIndex: 1,
          title: 'Пройти диагностику ГУАП',
          description: 'Описание шага 1',
          category: 'DIAGNOSTIC' as const,
          status: 'ACTIVE' as const,
          targetRoute: '/diagnostics',
          xpReward: 250,
          completedAt: null as Date | null,
        },
        {
          id: step2Id,
          roadmapId,
          unitOrder: 2,
          unitTitle: 'Этап 2',
          orderIndex: 2,
          title: 'Сравнить специальности',
          description: 'Описание шага 2',
          category: 'SPECIALTY' as const,
          status: 'LOCKED' as const,
          targetRoute: '/specialties',
          xpReward: 120,
          completedAt: null as Date | null,
        },
      ];

      const txMock = {
        roadmapStep: {
          findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
            const found = stepsState.find((s) => s.id === where.id);
            if (!found) return null;
            return {
              ...found,
              roadmap: {
                id: roadmapId,
                studentId,
                steps: stepsState.map((s) => ({ ...s })),
              },
            };
          }),
          update: jest.fn(
            async ({
              where,
              data,
            }: {
              where: { id: string };
              data: { status?: 'COMPLETED' | 'ACTIVE'; completedAt?: Date };
            }) => {
              const target = stepsState.find((s) => s.id === where.id)!;
              if (data.status) target.status = data.status as 'ACTIVE';
              if (data.completedAt) target.completedAt = data.completedAt;
              return {
                ...target,
                roadmap: {
                  id: roadmapId,
                  studentId,
                  steps: stepsState.map((s) => ({ ...s })),
                },
              };
            },
          ),
        },
        careerRoadmap: {
          update: jest.fn(async ({ data }: { data: { completionPercent: number } }) => ({
            id: roadmapId,
            completionPercent: data.completionPercent,
          })),
        },
        xpTransaction: {
          findUnique: jest.fn(
            async ({
              where,
            }: {
              where: {
                studentId_sourceType_sourceId: {
                  studentId: string;
                  sourceType: string;
                  sourceId: string;
                };
              };
            }) => {
              const k = `${where.studentId_sourceType_sourceId.studentId}:${where.studentId_sourceType_sourceId.sourceType}:${where.studentId_sourceType_sourceId.sourceId}`;
              return xpLedger.get(k) ?? null;
            },
          ),
          create: jest.fn(
            async ({
              data,
            }: {
              data: { studentId: string; sourceType: string; sourceId: string; amount: number };
            }) => {
              const k = `${data.studentId}:${data.sourceType}:${data.sourceId}`;
              const created = { id: `tx-${xpLedger.size + 1}`, amount: data.amount };
              xpLedger.set(k, created);
              return created;
            },
          ),
        },
        studentProfile: {
          findUnique: jest.fn(async () => ({ ...profileState })),
          update: jest.fn(async ({ data }: { data: { xp: number; level: number } }) => {
            profileState = { ...profileState, xp: data.xp, level: data.level };
            return { ...profileState };
          }),
        },
        studentStreak: {
          findUnique: jest.fn(async () => streakState),
          create: jest.fn(
            async ({
              data,
            }: {
              data: {
                studentId: string;
                currentStreakDays: number;
                longestStreakDays: number;
                lastActivityDate: Date;
              };
            }) => {
              streakState = { ...data };
              return streakState;
            },
          ),
          update: jest.fn(
            async ({
              data,
            }: {
              data: {
                currentStreakDays: number;
                longestStreakDays: number;
                lastActivityDate: Date;
              };
            }) => {
              streakState = { studentId, ...data };
              return streakState;
            },
          ),
        },
        achievement: {
          findMany: jest.fn(async () => [
            {
              id: 'ach-step-1',
              code: 'ROADMAP_PIONEER',
              type: 'ROADMAP_BADGE',
              title: 'Первый шаг маршрута',
              subtitle: 'Завершён узел карты развития',
              xpBonus: 50,
              criteriaJson: { event: 'roadmap_step_completed' },
              isActive: true,
            },
          ]),
        },
        studentAchievement: {
          findMany: jest.fn(async () =>
            Array.from(earnedAchievementIds).map((achievementId) => ({ achievementId })),
          ),
          create: jest.fn(async ({ data }: { data: { achievementId: string } }) => {
            earnedAchievementIds.add(data.achievementId);
            return data;
          }),
        },
      };

      const mockPrisma = {
        $transaction: jest.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
      } as unknown as PrismaService;

      const gamificationService = new GamificationService(mockPrisma);
      const roadmapService = new RoadmapService(mockPrisma, gamificationService);

      const firstCall = await roadmapService.completeNode(studentId, step1Id);

      expect(firstCall.xpAwarded).toBe(true);
      expect(firstCall.xpAdded).toBe(300); // 250 step reward + 50 achievement bonus
      expect(firstCall.totalXp).toBe(400); // 100 initial + 300
      expect(firstCall.level).toBe(2);
      expect(firstCall.unlockedNextNodeId).toBe(step2Id);
      expect(firstCall.unlockedAchievements).toHaveLength(1);

      // Second call on the exact same node MUST be idempotent and award 0 XP
      const secondCall = await roadmapService.completeNode(studentId, step1Id);

      expect(secondCall.xpAwarded).toBe(false);
      expect(secondCall.xpAdded).toBe(0);
      expect(secondCall.totalXp).toBe(400);
      expect(profileState.xp).toBe(400);
    });
  });

  // ===========================================================================
  // 4. AUTO Assignment Grading, Rubric Validation, Enrollment Confirmation & Parent Code
  // ===========================================================================
  describe('AUTO assignment grading, enrollment confirmation, and parent single-use invite', () => {
    it('grades AUTO assignments on the server accurately and enforces passingScore', () => {
      const autoTestSchema = {
        questions: [
          { id: 'q1', prompt: 'Binary search?', correctOption: 'O(log n)', points: 10 },
          { id: 'q2', prompt: 'Hash map avg lookup?', correctOption: 'O(1)', points: 10 },
          { id: 'q3', prompt: 'Merge sort worst case?', correctOption: 'O(n log n)', points: 10 },
        ],
      };

      const accepted = gradeAutoAssignment({
        autoTestSchema,
        submittedAnswers: { q1: 'O(log n)', q2: 'O(1)', q3: 'O(n^2)' },
        maxScore: 30,
        passingScore: 20,
      });

      expect(accepted.totalScore).toBe(20);
      expect(accepted.correctCount).toBe(2);
      expect(accepted.passed).toBe(true);
      expect(accepted.status).toBe('ACCEPTED');

      const revisionRequired = gradeAutoAssignment({
        autoTestSchema,
        submittedAnswers: { q1: 'O(log n)', q2: 'O(n)', q3: 'O(n^2)' },
        maxScore: 30,
        passingScore: 20,
      });

      expect(revisionRequired.totalScore).toBe(10);
      expect(revisionRequired.passed).toBe(false);
      expect(revisionRequired.status).toBe('REVISION_REQUIRED');
    });

    it('rejects TEACHER_REVIEWER rubric evaluation when criterion score exceeds maxScore', async () => {
      const mockPrisma = {
        assignmentSubmission: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'sub-1',
            organizationId: 'org-guap',
            studentId: 'student-1',
            assignmentId: 'assign-1',
            assignment: {
              id: 'assign-1',
              courseId: 'course-1',
              lessonId: 'lesson-1',
              title: 'STRIDE',
              maxScore: new Prisma.Decimal('100.00'),
              passingScore: new Prisma.Decimal('70.00'),
              course: {
                id: 'course-1',
                organizationId: 'org-guap',
                title: 'ИБ',
                hasCertificate: true,
              },
              rubrics: [
                {
                  id: 'rub-1',
                  criteria: [
                    {
                      id: '99999999-9999-4999-8999-999999999901',
                      maxScore: new Prisma.Decimal('40.00'),
                    },
                  ],
                },
              ],
            },
          }),
        },
      } as unknown as PrismaService;

      const mockAudit = { log: jest.fn() } as unknown as AuditService;
      const gamification = new GamificationService(mockPrisma);
      const learningService = new LearningService(mockPrisma, mockAudit, gamification);

      await expect(
        learningService.evaluateOrgSubmission('org-guap', 'sub-1', 'reviewer-1', {
          decision: 'ACCEPTED',
          feedbackComment: 'Проверено',
          rubricScores: [
            {
              criterionId: '99999999-9999-4999-8999-999999999901',
              score: 55, // exceeds maxScore 40
              comment: 'Over max',
            },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('confirms enrollment atomically, setting StudentProfile.enrollmentStatus = ENROLLED and logging audit', async () => {
      const orgId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
      const studentId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
      const specialtyId = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
      const reviewerId = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';

      const auditEntries: AuditLogInput[] = [];
      let updatedEnrollmentStatus = 'NOT_APPLIED';

      const txMock = {
        specialty: {
          findFirst: jest.fn().mockResolvedValue({
            id: specialtyId,
            organizationId: orgId,
            code: '09.03.04',
            title: 'Программная инженерия',
            level: 'VO_BACHELOR',
            deletedAt: null,
          }),
        },
        studentProfile: {
          findUnique: jest.fn().mockResolvedValue({
            userId: studentId,
            enrollmentStatus: 'PENDING',
            gpaOrExamScore: new Prisma.Decimal('268.00'),
            xp: 400,
            level: 2,
          }),
          update: jest
            .fn()
            .mockImplementation(
              async ({
                data,
              }: {
                data: { enrollmentStatus?: string; xp?: number; level?: number };
              }) => {
                if (data.enrollmentStatus) {
                  updatedEnrollmentStatus = data.enrollmentStatus;
                }
                return {
                  userId: studentId,
                  enrollmentStatus: updatedEnrollmentStatus,
                  enrolledOrganizationId: orgId,
                  enrolledSpecialtyId: specialtyId,
                  xp: data.xp ?? 400,
                  level: data.level ?? 2,
                };
              },
            ),
        },
        enrollmentRequest: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({
            id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1',
            studentId,
            organizationId: orgId,
            specialtyId,
            baseGrade: 'GRADE_11',
            fundingType: 'BUDGET',
            examScore: new Prisma.Decimal('268.00'),
            status: 'CONFIRMED',
            reviewerUserId: reviewerId,
          }),
        },
        xpTransaction: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: 'xp-enroll-1', amount: 350 }),
        },
        studentStreak: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ currentStreakDays: 1, longestStreakDays: 1 }),
        },
        achievement: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'ach-enrolled',
              code: 'GUAP_ENROLLED',
              type: 'ROADMAP_BADGE',
              title: 'Студент ГУАП',
              subtitle: 'Статус ENROLLED подтверждён',
              xpBonus: 300,
              criteriaJson: { event: 'enrollment_confirmed' },
              isActive: true,
            },
          ]),
        },
        studentAchievement: {
          findMany: jest.fn().mockResolvedValue([]),
          create: jest.fn().mockResolvedValue({}),
        },
      };

      const mockPrisma = {
        $transaction: jest.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
      } as unknown as PrismaService;

      const mockAudit = {
        log: jest.fn(async (input: AuditLogInput) => {
          auditEntries.push(input);
        }),
      } as unknown as AuditService;

      const gamification = new GamificationService(mockPrisma);
      const admissionService = new AdmissionService(mockPrisma, mockAudit, gamification);

      const confirmationResult = await admissionService.confirmEnrollment(
        orgId,
        reviewerId,
        'ORG_MEMBER',
        {
          studentId,
          specialtyId,
          fundingType: 'BUDGET',
          gpa: 4.72,
          comment: 'Приказ о зачислении проверен',
        },
      );

      expect(confirmationResult.confirmation.status).toBe('CONFIRMED');
      expect(confirmationResult.studentProfile.enrollmentStatus).toBe('ENROLLED');
      expect(confirmationResult.vacanciesUnlocked).toBe(true);
      expect(updatedEnrollmentStatus).toBe('ENROLLED');
      expect(auditEntries).toHaveLength(1);
      expect(auditEntries[0]?.action).toBe('ADMISSION_ENROLLMENT_CONFIRMED');
    });

    it('enforces single-use ParentAccessCode redemption inside atomic transaction', async () => {
      let codeUsedAt: Date | null = null;

      const txMock = {
        parentAccessCode: {
          findUnique: jest.fn(async () => ({
            id: 'code-1',
            code: 'GUAP2678',
            studentId: 'student-1',
            visibilityScope: {
              canViewDiagnostics: true,
              canViewTrials: true,
              canViewRoadmap: true,
            },
            expiresAt: new Date(Date.now() + 3_600_000),
            usedAt: codeUsedAt,
            revokedAt: null,
          })),
          updateMany: jest.fn(async () => {
            if (codeUsedAt !== null) {
              return { count: 0 };
            }
            codeUsedAt = new Date();
            return { count: 1 };
          }),
        },
        parentProfile: {
          upsert: jest.fn().mockResolvedValue({ userId: 'parent-1' }),
        },
        parentChildLink: {
          upsert: jest.fn().mockResolvedValue({
            id: 'link-1',
            parentId: 'parent-1',
            studentId: 'student-1',
            status: 'ACTIVE',
            linkedAt: new Date(),
            canViewDiagnostics: true,
            canViewTrials: true,
            canViewRoadmap: true,
            student: {
              userId: 'student-1',
              educationStage: 'SCHOOL_10_11',
              gradeOrCourse: '11 класс',
              city: 'Санкт-Петербург',
              isMinor: true,
              enrollmentStatus: 'NOT_APPLIED',
              xp: 100,
              level: 1,
              user: {
                id: 'student-1',
                fullName: 'Алексей Смирнов',
                email: 'student@guap.ru',
                avatarFileId: null,
              },
            },
          }),
        },
      };

      const mockPrisma = {
        $transaction: jest.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
      } as unknown as PrismaService;
      const mockAudit = { log: jest.fn() } as unknown as AuditService;

      const parentService = new ParentService(mockPrisma, mockAudit);

      const firstLink = await parentService.linkChild('parent-1', { code: 'NAVI-GUAP-2678' });
      expect(firstLink.status).toBe('ACTIVE');

      await expect(parentService.linkChild('parent-2', { code: 'GUAP2678' })).rejects.toThrow(
        ConflictException,
      );
    });
  });
});
