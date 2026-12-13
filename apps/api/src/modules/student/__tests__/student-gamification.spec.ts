import type { AuditService } from '../../audit/audit.service';
import { GamificationService } from '../../gamification/gamification.service';
import { StudentService } from '../student.service';

describe('StudentService & GamificationService (Subgroup 1.1 API review fixes)', () => {
  it('getOwnProfile returns active non-revoked, non-expired activeAccessCode or null', async () => {
    const activeInvite = {
      id: 'inv-1',
      code: 'ABCD1234',
      expiresAt: new Date('2026-12-31T00:00:00.000Z'),
      createdAt: new Date('2026-12-07T00:00:00.000Z'),
    };
    const prismaMock = {
      user: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'student-1',
          email: 'student@guap.test',
          fullName: 'Иван Петров',
          phone: null,
          avatarFileId: null,
          role: 'STUDENT',
          emailVerifiedAt: null,
          createdAt: new Date('2026-12-01T00:00:00.000Z'),
        }),
      },
      studentProfile: {
        upsert: jest.fn().mockResolvedValue({
          userId: 'student-1',
          gpaOrExamScore: '4.65',
          xp: 120,
          level: 1,
          interests: [],
          onboardingCompleted: true,
        }),
      },
      parentAccessCode: {
        findFirst: jest.fn().mockResolvedValueOnce(activeInvite).mockResolvedValueOnce(null),
      },
    };

    const service = new StudentService(
      prismaMock as never,
      { log: jest.fn() } as unknown as AuditService,
      {} as unknown as GamificationService,
    );

    const withCode = await service.getOwnProfile('student-1');
    expect(withCode.activeAccessCode).toEqual({
      id: 'inv-1',
      code: 'ABCD1234',
      formattedCode: 'NAVI-ABCD-1234',
      expiresAt: activeInvite.expiresAt,
      createdAt: activeInvite.createdAt,
    });
    expect(prismaMock.parentAccessCode.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          studentId: 'student-1',
          usedAt: null,
          revokedAt: null,
          expiresAt: { gt: expect.any(Date) },
        }),
        orderBy: { createdAt: 'desc' },
      }),
    );

    const withoutCode = await service.getOwnProfile('student-1');
    expect(withoutCode.activeAccessCode).toBeNull();
  });

  it('createParentInvite revokes previous unused codes atomically before issuing a new code', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 2 });
    const findUnique = jest.fn().mockResolvedValue(null);
    const create = jest
      .fn()
      .mockImplementation(async ({ data }: { data: { code: string; expiresAt: Date } }) => ({
        id: 'inv-new',
        code: data.code,
        expiresAt: data.expiresAt,
        createdAt: new Date('2026-12-07T12:00:00.000Z'),
      }));

    const txMock = {
      parentAccessCode: { updateMany, findUnique, create },
    };
    const prismaMock = {
      studentProfile: { upsert: jest.fn().mockResolvedValue({ userId: 'student-1' }) },
      $transaction: jest.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
    };
    const auditLog = jest.fn().mockResolvedValue(undefined);

    const service = new StudentService(
      prismaMock as never,
      { log: auditLog } as unknown as AuditService,
      {} as unknown as GamificationService,
    );

    const result = await service.createParentInvite('student-1', {
      canViewDiagnostics: true,
      canViewTrials: true,
      canViewRoadmap: true,
    });

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        studentId: 'student-1',
        usedAt: null,
        revokedAt: null,
      },
      data: {
        revokedAt: expect.any(Date),
      },
    });
    expect(create).toHaveBeenCalledTimes(1);
    expect(result.code).toHaveLength(8);
    expect(result.formattedCode).toBe(`NAVI-${result.code.slice(0, 4)}-${result.code.slice(4)}`);
  });

  it('getStudentGamification returns both unlocked and in-progress achievements from active catalog', async () => {
    const earnedAt = new Date('2026-12-02T10:00:00.000Z');
    const prismaMock = {
      studentProfile: {
        findUnique: jest.fn().mockResolvedValue({ xp: 350, level: 2 }),
      },
      studentStreak: {
        findUnique: jest.fn().mockResolvedValue({
          currentStreakDays: 3,
          longestStreakDays: 5,
          lastActivityDate: new Date('2026-12-07T00:00:00.000Z'),
        }),
      },
      achievement: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'a1',
            code: 'ONBOARDING_DONE',
            type: 'ROADMAP_BADGE',
            title: 'Старт траектории',
            subtitle: 'Заполните профиль',
            xpBonus: 100,
            criteriaJson: { event: 'onboarding_completed' },
            isActive: true,
          },
          {
            id: 'a2',
            code: 'STREAK_7',
            type: 'DIAGNOSTIC_MILESTONE',
            title: 'Ритм 7 дней',
            subtitle: 'Заходите 7 дней подряд',
            xpBonus: 150,
            criteriaJson: { event: 'streak_days', min: 7 },
            isActive: true,
          },
          {
            id: 'a3',
            code: 'DIAG_DONE',
            type: 'DIAGNOSTIC_MILESTONE',
            title: 'Диагностика пройдена',
            subtitle: 'Завершите диагностику',
            xpBonus: 200,
            criteriaJson: { event: 'diagnostic_completed' },
            isActive: true,
          },
        ]),
      },
      studentAchievement: {
        findMany: jest.fn().mockResolvedValue([
          {
            achievementId: 'a1',
            progressPercent: 100,
            earnedAt,
            achievement: {
              id: 'a1',
              code: 'ONBOARDING_DONE',
              type: 'ROADMAP_BADGE',
              title: 'Старт траектории',
              subtitle: 'Заполните профиль',
              xpBonus: 100,
            },
          },
        ]),
      },
      xpTransaction: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const service = new GamificationService(prismaMock as never);
    const result = await service.getStudentGamification('student-1');

    expect(result.achievements).toHaveLength(3);
    expect(result.achievements[0]).toMatchObject({
      id: 'a1',
      progressPercent: 100,
      earnedAt,
    });
    expect(result.achievements[1]).toMatchObject({
      id: 'a2',
      progressPercent: 43,
      earnedAt: null,
    });
    expect(result.achievements[2]).toMatchObject({
      id: 'a3',
      progressPercent: 0,
      earnedAt: null,
    });
  });
});
