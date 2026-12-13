import type { PrismaService } from '../../../database/prisma.service';
import type { QueueService } from '../../../queue/queue.service';
import type { AuditService } from '../../audit/audit.service';
import type { GamificationService } from '../../gamification/gamification.service';
import { LearningService } from '../learning.service';

describe('LearningService — Student Trials & Enrollments (1.4)', () => {
  const createService = (prismaOverrides: Record<string, unknown>, queue?: QueueService) =>
    new LearningService(
      prismaOverrides as unknown as PrismaService,
      { log: jest.fn() } as unknown as AuditService,
      { awardXpInTransaction: jest.fn() } as unknown as GamificationService,
      undefined,
      queue,
    );

  it.each([true, false])(
    'dispatches AI grading after commit (Redis dispatch: %s)',
    async (dispatchedToRedis) => {
      let committed = false;
      const tx = {
        studentProfile: { upsert: jest.fn() },
        courseEnrollment: { upsert: jest.fn() },
        assignmentSubmission: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockImplementation(({ data }) => ({ id: 'submission', ...data })),
          update: jest.fn(),
        },
        aiGradingJob: { create: jest.fn(), update: jest.fn() },
      };
      const enqueueAiGrading = jest.fn().mockImplementation(() => {
        expect(committed).toBe(true);
        return { dispatchedToRedis, deduplicated: false };
      });
      const service = createService(
        {
          assignment: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'assignment',
              courseId: 'trial',
              course: { deletedAt: null, status: 'PUBLISHED', organizationId: 'org' },
              evaluationMode: 'AI_RUBRIC',
              maxScore: 100,
              passingScore: 60,
              rubrics: [{ id: 'rubric' }],
            }),
          },
          $transaction: async (run: (client: typeof tx) => Promise<unknown>) => {
            const result = await run(tx);
            committed = true;
            return result;
          },
        },
        { enqueueAiGrading } as unknown as QueueService,
      );

      const result = await service.submitAssignment('student', 'assignment', {
        attachmentFileIds: [],
        textAnswer: 'Written answer',
      });

      expect(enqueueAiGrading).toHaveBeenCalledWith({
        submissionId: 'submission',
        assignmentId: 'assignment',
        rubricId: 'rubric',
        studentId: 'student',
        attemptNumber: 1,
      });
      expect(result.status).toBe(dispatchedToRedis ? 'AI_PENDING' : 'MANUAL_PENDING');
      expect(tx.assignmentSubmission.update).toHaveBeenCalledTimes(dispatchedToRedis ? 0 : 1);
    },
  );

  it('returns deliveryFormat and assignmentsCount from listTrials', async () => {
    const service = createService({
      course: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'tr-1',
            organizationId: 'org-1',
            organization: {
              id: 'org-1',
              shortName: 'ГУАП',
              fullName: 'Колледж ГУАП',
              city: 'Санкт-Петербург',
            },
            title: 'Очная профпроба',
            shortDescription: 'Описание',
            level: 'SCHOOL_9',
            durationHours: 5,
            skillTags: ['EMBEDDED'],
            deliveryFormat: 'OFFLINE',
            hasCertificate: true,
            isProTrial: true,
            publishedAt: new Date('2026-12-01T10:00:00.000Z'),
            _count: { lessons: 4, assignments: 1 },
            courseSpecialties: [
              {
                specialty: {
                  id: 'sp-1',
                  code: '15.02.10',
                  title: 'Мехатроника и робототехника',
                  level: 'SPO',
                },
              },
            ],
          },
        ]),
      },
    });

    const result = await service.listTrials({});
    expect(result.data[0]?.deliveryFormat).toBe('OFFLINE');
    expect(result.data[0]?.assignmentsCount).toBe(1);
    expect(result.data[0]?.lessonsCount).toBe(4);
  });

  it('returns deliveryFormat from getPublishedCourseOrTrialById', async () => {
    const service = createService({
      course: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'tr-1',
          organizationId: 'org-1',
          organization: {
            id: 'org-1',
            shortName: 'ГУАП',
            fullName: 'Колледж ГУАП',
            city: 'Санкт-Петербург',
          },
          title: 'Очная профпроба',
          shortDescription: 'Описание',
          level: 'SCHOOL_9',
          durationHours: 5,
          skillTags: ['EMBEDDED'],
          deliveryFormat: 'OFFLINE',
          status: 'PUBLISHED',
          hasCertificate: true,
          isProTrial: true,
          publishedAt: new Date('2026-12-01T10:00:00.000Z'),
          courseSpecialties: [],
          lessons: [],
        }),
      },
    });

    const detail = await service.getPublishedCourseOrTrialById('tr-1');
    expect(detail.deliveryFormat).toBe('OFFLINE');
  });

  it('lists student enrollments with progress and status', async () => {
    const mockRows = [
      {
        courseId: 'tr-1',
        status: 'IN_PROGRESS',
        progressPercent: 50,
        startedAt: new Date('2026-12-05T10:00:00.000Z'),
        completedAt: null,
      },
    ];
    const findMany = jest.fn().mockResolvedValue(mockRows);
    const service = createService({
      courseEnrollment: {
        findMany,
      },
    });

    const enrollments = await service.listStudentEnrollments('stu-1');
    expect(enrollments).toEqual(mockRows);
    expect(findMany).toHaveBeenCalledWith({
      where: {
        studentId: 'stu-1',
        course: { isProTrial: true, status: 'PUBLISHED', deletedAt: null },
      },
      orderBy: { startedAt: 'desc' },
      select: {
        courseId: true,
        status: true,
        progressPercent: true,
        startedAt: true,
        completedAt: true,
      },
    });
  });

  it('transitions an existing NOT_STARTED enrollment to IN_PROGRESS on enroll', async () => {
    const update = jest.fn().mockResolvedValue({
      id: 'enr-1',
      studentId: 'stu-1',
      courseId: 'tr-offline',
      status: 'IN_PROGRESS',
      progressPercent: 0,
    });
    const tx = {
      studentProfile: { upsert: jest.fn() },
      courseEnrollment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'enr-1',
          studentId: 'stu-1',
          courseId: 'tr-offline',
          status: 'NOT_STARTED',
          progressPercent: 0,
        }),
        update,
        create: jest.fn(),
      },
    };
    const service = createService({
      course: { findFirst: jest.fn().mockResolvedValue({ id: 'tr-offline' }) },
      $transaction: async (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    });

    const result = await service.enrollInCourseOrTrial('stu-1', 'tr-offline');
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'enr-1' },
        data: expect.objectContaining({ status: 'IN_PROGRESS' }),
      }),
    );
    expect(result.status).toBe('IN_PROGRESS');
  });
});
