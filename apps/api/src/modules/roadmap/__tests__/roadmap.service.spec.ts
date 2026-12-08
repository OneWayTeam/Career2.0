import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { GamificationService } from '../../gamification/gamification.service';
import { RoadmapService } from '../roadmap.service';

describe('RoadmapService (Subgroup 1.2 complete/reopen guards)', () => {
  function createServiceWithSteps(
    initialSteps: Array<{
      id: string;
      roadmapId: string;
      orderIndex: number;
      title: string;
      category: string;
      status: 'LOCKED' | 'ACTIVE' | 'COMPLETED';
      xpReward: number;
      completedAt: Date | null;
    }>,
    ownerId = 'student-1',
  ) {
    const stepsState = initialSteps.map((s) => ({ ...s }));
    let savedPercent = 0;

    const txMock = {
      roadmapStep: {
        findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
          const found = stepsState.find((s) => s.id === where.id);
          if (!found) return null;
          return {
            ...found,
            roadmap: {
              id: found.roadmapId,
              studentId: ownerId,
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
            data: { status?: 'LOCKED' | 'ACTIVE' | 'COMPLETED'; completedAt?: Date | null };
          }) => {
            const target = stepsState.find((s) => s.id === where.id)!;
            if (data.status !== undefined) target.status = data.status;
            if (data.completedAt !== undefined) target.completedAt = data.completedAt;
            return {
              ...target,
              roadmap: {
                id: target.roadmapId,
                studentId: ownerId,
                steps: stepsState.map((s) => ({ ...s })),
              },
            };
          },
        ),
      },
      careerRoadmap: {
        update: jest.fn(async ({ data }: { data: { completionPercent: number } }) => {
          savedPercent = data.completionPercent;
          return { id: 'rm-1', completionPercent: savedPercent };
        }),
      },
    };

    const prismaMock = {
      $transaction: jest.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
    };

    const gamificationMock = {
      awardXpInTransaction: jest.fn().mockResolvedValue({
        awarded: true,
        xpAdded: 150,
        totalXp: 250,
        level: 2,
        currentStreakDays: 2,
        longestStreakDays: 2,
        unlockedAchievements: [],
      }),
    } as unknown as GamificationService;

    return {
      service: new RoadmapService(prismaMock as never, gamificationMock),
      stepsState,
      getSavedPercent: () => savedPercent,
    };
  }

  it('rejects completing or reopening a LOCKED roadmap step', async () => {
    const { service } = createServiceWithSteps([
      {
        id: 's1',
        roadmapId: 'rm-1',
        orderIndex: 1,
        title: 'Шаг 1',
        category: 'DIAGNOSTIC',
        status: 'ACTIVE',
        xpReward: 100,
        completedAt: null,
      },
      {
        id: 's2',
        roadmapId: 'rm-1',
        orderIndex: 2,
        title: 'Шаг 2',
        category: 'TRIAL',
        status: 'LOCKED',
        xpReward: 200,
        completedAt: null,
      },
    ]);

    await expect(service.completeNode('student-1', 's2')).rejects.toThrow(BadRequestException);
    await expect(service.reopenNode('student-1', 's2')).rejects.toThrow(BadRequestException);
  });

  it('reopens a COMPLETED roadmap step back to ACTIVE and recalculates completionPercent', async () => {
    const { service, stepsState, getSavedPercent } = createServiceWithSteps([
      {
        id: 's1',
        roadmapId: 'rm-1',
        orderIndex: 1,
        title: 'Шаг 1',
        category: 'DIAGNOSTIC',
        status: 'COMPLETED',
        xpReward: 100,
        completedAt: new Date('2026-12-01T10:00:00.000Z'),
      },
      {
        id: 's2',
        roadmapId: 'rm-1',
        orderIndex: 2,
        title: 'Шаг 2',
        category: 'TRIAL',
        status: 'COMPLETED',
        xpReward: 200,
        completedAt: new Date('2026-12-02T10:00:00.000Z'),
      },
    ]);

    const result = await service.reopenNode('student-1', 's2');
    expect(result.node.status).toBe('ACTIVE');
    expect(result.node.completedAt).toBeNull();
    expect(result.completionPercent).toBe(50);
    expect(getSavedPercent()).toBe(50);
    expect(stepsState[1]?.status).toBe('ACTIVE');
  });

  it('forbids reopening another student roadmap step', async () => {
    const { service } = createServiceWithSteps(
      [
        {
          id: 's1',
          roadmapId: 'rm-1',
          orderIndex: 1,
          title: 'Шаг 1',
          category: 'DIAGNOSTIC',
          status: 'COMPLETED',
          xpReward: 100,
          completedAt: new Date('2026-12-01T10:00:00.000Z'),
        },
      ],
      'owner-student',
    );

    await expect(service.reopenNode('other-student', 's1')).rejects.toThrow(ForbiddenException);
  });
});
