import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RoadmapStepCategory, RoadmapStepStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { GamificationService } from '../gamification/gamification.service';

interface DefaultRoadmapStepSeed {
  unitOrder: number;
  unitTitle: string;
  orderIndex: number;
  title: string;
  description: string;
  category: RoadmapStepCategory;
  status: RoadmapStepStatus;
  targetRoute: string;
  xpReward: number;
}

const DEFAULT_ROADMAP_STEPS: readonly DefaultRoadmapStepSeed[] = [
  {
    unitOrder: 1,
    unitTitle: 'Этап 1. Самопознание',
    orderIndex: 1,
    title: 'Завершить профиль и онбординг',
    description: 'Заполнить класс, интересы и целевые баллы.',
    category: 'DIAGNOSTIC',
    status: 'ACTIVE',
    targetRoute: '/student/profile',
    xpReward: 100,
  },
  {
    unitOrder: 1,
    unitTitle: 'Этап 1. Самопознание',
    orderIndex: 2,
    title: 'Пройти диагностику ГУАП (104 вопроса)',
    description: 'Получить карту hard и soft компетенций.',
    category: 'DIAGNOSTIC',
    status: 'LOCKED',
    targetRoute: '/diagnostics',
    xpReward: 250,
  },
  {
    unitOrder: 2,
    unitTitle: 'Этап 2. Практика и выбор',
    orderIndex: 3,
    title: 'Сравнить специальности и баллы 9/11 кл.',
    description: 'Рассчитать шансы на бюджет и платное обучение.',
    category: 'SPECIALTY',
    status: 'LOCKED',
    targetRoute: '/career/specialties',
    xpReward: 120,
  },
  {
    unitOrder: 2,
    unitTitle: 'Этап 2. Практика и выбор',
    orderIndex: 4,
    title: 'Пройти первую онлайн-профпробу ГУАП',
    description: 'Выполнить практическое задание Колледжа ГУАП и получить разбор.',
    category: 'TRIAL',
    status: 'LOCKED',
    targetRoute: '/trials',
    xpReward: 300,
  },
  {
    unitOrder: 3,
    unitTitle: 'Этап 3. Поступление в Колледж ГУАП',
    orderIndex: 5,
    title: 'Рассчитать шансы по среднему баллу аттестата',
    description: 'Оценить запас по баллу аттестата на бюджет и контракт в калькуляторе СПО.',
    category: 'ADMISSION',
    status: 'LOCKED',
    targetRoute: '/career/admission',
    xpReward: 200,
  },
  {
    unitOrder: 3,
    unitTitle: 'Этап 3. Поступление в Колледж ГУАП',
    orderIndex: 6,
    title: 'Подать документы в Колледж ГУАП',
    description: 'Подготовить оригинал аттестата и подать заявление в приёмную комиссию СПО.',
    category: 'ADMISSION',
    status: 'LOCKED',
    targetRoute: '/career/admission',
    xpReward: 350,
  },
];

@Injectable()
export class RoadmapService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gamificationService: GamificationService,
  ) {}

  async getOrCreateStudentRoadmap(studentUserId: string) {
    const existing = await this.prisma.careerRoadmap.findUnique({
      where: { studentId: studentUserId },
      include: {
        currentGoalSpecialty: {
          select: { id: true, code: true, title: true, level: true },
        },
        steps: {
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    if (existing) {
      return this.formatRoadmapResponse(existing);
    }

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.studentProfile.upsert({
        where: { userId: studentUserId },
        update: {},
        create: { userId: studentUserId },
      });

      const roadmap = await tx.careerRoadmap.create({
        data: {
          studentId: studentUserId,
          currentGoalTitle: 'Индивидуальная траектория поступления в ГУАП',
          completionPercent: 0,
          steps: {
            create: DEFAULT_ROADMAP_STEPS.map((s) => ({ ...s })),
          },
        },
        include: {
          currentGoalSpecialty: {
            select: { id: true, code: true, title: true, level: true },
          },
          steps: {
            orderBy: { orderIndex: 'asc' },
          },
        },
      });

      return roadmap;
    });

    return this.formatRoadmapResponse(created);
  }

  async getNodeById(studentUserId: string, nodeId: string) {
    const step = await this.prisma.roadmapStep.findUnique({
      where: { id: nodeId },
      include: {
        roadmap: {
          select: { id: true, studentId: true, currentGoalTitle: true, completionPercent: true },
        },
      },
    });

    if (!step) {
      throw new NotFoundException('Roadmap node not found');
    }

    if (step.roadmap.studentId !== studentUserId) {
      throw new ForbiddenException('Access denied to another student roadmap node');
    }

    return step;
  }

  async getRoadmapProgress(studentUserId: string) {
    const [roadmap, gamification] = await Promise.all([
      this.getOrCreateStudentRoadmap(studentUserId),
      this.gamificationService.getStudentGamification(studentUserId),
    ]);

    const completedNodes = roadmap.nodes.filter((n) => n.status === 'COMPLETED').length;
    const totalNodes = roadmap.nodes.length;
    const nextActiveNode =
      roadmap.nodes.find((n) => n.status === 'ACTIVE') ??
      roadmap.nodes.find((n) => n.status !== 'COMPLETED') ??
      null;

    return {
      roadmapId: roadmap.id,
      currentGoalTitle: roadmap.currentGoalTitle,
      completionPercent: roadmap.completionPercent,
      completedNodes,
      totalNodes,
      nextActiveNode,
      gamification: {
        xp: gamification.xp,
        level: gamification.level,
        nextLevelXp: gamification.nextLevelXp,
        streak: gamification.streak,
        achievements: gamification.achievements,
      },
    };
  }

  async completeNode(studentUserId: string, nodeId: string) {
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const step = await tx.roadmapStep.findUnique({
        where: { id: nodeId },
        include: {
          roadmap: {
            include: {
              steps: {
                orderBy: { orderIndex: 'asc' },
              },
            },
          },
        },
      });

      if (!step) {
        throw new NotFoundException('Roadmap node not found');
      }

      if (step.roadmap.studentId !== studentUserId) {
        throw new ForbiddenException('Access denied to another student roadmap node');
      }

      if (step.status === 'LOCKED') {
        throw new BadRequestException('Cannot complete a locked roadmap node');
      }

      let updatedStep = step;
      if (step.status !== 'COMPLETED') {
        updatedStep = await tx.roadmapStep.update({
          where: { id: step.id },
          data: {
            status: 'COMPLETED',
            completedAt: now,
          },
          include: {
            roadmap: {
              include: {
                steps: {
                  orderBy: { orderIndex: 'asc' },
                },
              },
            },
          },
        });
      }

      const allSteps = step.roadmap.steps.map((s) =>
        s.id === step.id ? { ...s, status: 'COMPLETED' as const, completedAt: now } : s,
      );

      const hasActive = allSteps.some((s) => s.status === 'ACTIVE');
      let unlockedNextNodeId: string | null = null;
      if (!hasActive) {
        const nextLocked = allSteps.find((s) => s.status === 'LOCKED');
        if (nextLocked) {
          await tx.roadmapStep.update({
            where: { id: nextLocked.id },
            data: { status: 'ACTIVE' },
          });
          unlockedNextNodeId = nextLocked.id;
        }
      }

      const completedCount = allSteps.filter((s) => s.status === 'COMPLETED').length;
      const completionPercent =
        allSteps.length > 0 ? Math.round((completedCount / allSteps.length) * 100) : 0;

      await tx.careerRoadmap.update({
        where: { id: step.roadmapId },
        data: { completionPercent },
      });

      const gamification = await this.gamificationService.awardXpInTransaction(tx, {
        studentId: studentUserId,
        amount: step.xpReward,
        sourceType: 'ROADMAP_STEP',
        sourceId: step.id,
        description: `Завершение шага траектории: ${step.title}`,
        triggerEvents: [
          'roadmap_step_completed',
          ...(completionPercent === 100 ? ['roadmap_completed'] : []),
        ],
        now,
      });

      return {
        node: {
          id: updatedStep.id,
          roadmapId: updatedStep.roadmapId,
          orderIndex: updatedStep.orderIndex,
          title: updatedStep.title,
          category: updatedStep.category,
          status: 'COMPLETED' as const,
          xpReward: updatedStep.xpReward,
          completedAt: updatedStep.completedAt ?? now,
        },
        unlockedNextNodeId,
        completionPercent,
        xpAwarded: gamification.awarded,
        xpAdded: gamification.xpAdded,
        totalXp: gamification.totalXp,
        level: gamification.level,
        streak: {
          currentStreakDays: gamification.currentStreakDays,
          longestStreakDays: gamification.longestStreakDays,
        },
        unlockedAchievements: gamification.unlockedAchievements,
      };
    });
  }

  async reopenNode(studentUserId: string, nodeId: string) {
    return this.prisma.$transaction(async (tx) => {
      const step = await tx.roadmapStep.findUnique({
        where: { id: nodeId },
        include: {
          roadmap: {
            include: {
              steps: {
                orderBy: { orderIndex: 'asc' },
              },
            },
          },
        },
      });

      if (!step) {
        throw new NotFoundException('Roadmap node not found');
      }

      if (step.roadmap.studentId !== studentUserId) {
        throw new ForbiddenException('Access denied to another student roadmap node');
      }

      if (step.status === 'LOCKED') {
        throw new BadRequestException('Cannot reopen a locked roadmap node');
      }

      let updatedStep = step;
      if (step.status === 'COMPLETED') {
        updatedStep = await tx.roadmapStep.update({
          where: { id: step.id },
          data: {
            status: 'ACTIVE',
            completedAt: null,
          },
          include: {
            roadmap: {
              include: {
                steps: {
                  orderBy: { orderIndex: 'asc' },
                },
              },
            },
          },
        });
      }

      const allSteps = step.roadmap.steps.map((s) =>
        s.id === step.id ? { ...s, status: 'ACTIVE' as const, completedAt: null } : s,
      );
      const completedCount = allSteps.filter((s) => s.status === 'COMPLETED').length;
      const completionPercent =
        allSteps.length > 0 ? Math.round((completedCount / allSteps.length) * 100) : 0;

      await tx.careerRoadmap.update({
        where: { id: step.roadmapId },
        data: { completionPercent },
      });

      return {
        node: {
          id: updatedStep.id,
          roadmapId: updatedStep.roadmapId,
          orderIndex: updatedStep.orderIndex,
          title: updatedStep.title,
          category: updatedStep.category,
          status: 'ACTIVE' as const,
          xpReward: updatedStep.xpReward,
          completedAt: null,
        },
        completionPercent,
      };
    });
  }

  private formatRoadmapResponse(roadmap: {
    id: string;
    studentId: string;
    currentGoalTitle: string;
    currentGoalSpecialtyId: string | null;
    currentGoalSpecialty: { id: string; code: string; title: string; level: string } | null;
    completionPercent: number;
    updatedAt: Date;
    steps: Array<{
      id: string;
      roadmapId: string;
      unitOrder: number;
      unitTitle: string | null;
      orderIndex: number;
      title: string;
      description: string;
      category: RoadmapStepCategory;
      status: RoadmapStepStatus;
      targetRoute: string;
      xpReward: number;
      completedAt: Date | null;
    }>;
  }) {
    const unitsMap = new Map<
      number,
      {
        unitOrder: number;
        unitTitle: string;
        nodes: typeof roadmap.steps;
      }
    >();

    for (const step of roadmap.steps) {
      const unitOrder = step.unitOrder;
      const existingUnit = unitsMap.get(unitOrder) ?? {
        unitOrder,
        unitTitle: step.unitTitle ?? `Этап ${unitOrder}`,
        nodes: [],
      };
      existingUnit.nodes.push(step);
      unitsMap.set(unitOrder, existingUnit);
    }

    return {
      id: roadmap.id,
      studentId: roadmap.studentId,
      currentGoalTitle: roadmap.currentGoalTitle,
      currentGoalSpecialtyId: roadmap.currentGoalSpecialtyId,
      currentGoalSpecialty: roadmap.currentGoalSpecialty,
      completionPercent: roadmap.completionPercent,
      updatedAt: roadmap.updatedAt,
      units: Array.from(unitsMap.values()).sort((a, b) => a.unitOrder - b.unitOrder),
      nodes: roadmap.steps,
    };
  }
}
