import type { PrismaService } from '../../../database/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import type { GamificationService } from '../../gamification/gamification.service';
import { LearningService } from '../learning.service';

describe('LearningService — Student Trials & Enrollments (1.4)', () => {
  const createService = (prismaOverrides: Record<string, unknown>) =>
    new LearningService(
      prismaOverrides as unknown as PrismaService,
      { log: jest.fn() } as unknown as AuditService,
      { awardXpInTransaction: jest.fn() } as unknown as GamificationService,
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
});
