import { Injectable } from '@nestjs/common';
import { Prisma, XpSourceType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export interface AwardXpParams {
  studentId: string;
  amount: number;
  sourceType: XpSourceType;
  sourceId: string;
  description?: string;
  triggerEvents?: string[];
  now?: Date;
}

export interface UnlockedAchievementSummary {
  id: string;
  code: string;
  title: string;
  xpBonus: number;
}

export interface AwardXpResult {
  awarded: boolean;
  xpAdded: number;
  totalXp: number;
  level: number;
  currentStreakDays: number;
  longestStreakDays: number;
  unlockedAchievements: UnlockedAchievementSummary[];
}

const XP_PER_LEVEL = 250;

export function calculateLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(Math.max(0, xp) / XP_PER_LEVEL) + 1);
}

function toUtcDayNumber(date: Date): number {
  return Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86_400_000,
  );
}

function toUtcDateOnly(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

@Injectable()
export class GamificationService {
  constructor(private readonly prisma: PrismaService) {}

  async getStudentGamification(studentId: string) {
    const [profile, streak, activeCatalog, studentAchievements, recentTransactions] =
      await Promise.all([
        this.prisma.studentProfile.findUnique({
          where: { userId: studentId },
          select: { xp: true, level: true },
        }),
        this.prisma.studentStreak.findUnique({
          where: { studentId },
        }),
        this.prisma.achievement.findMany({
          where: { isActive: true },
          orderBy: { title: 'asc' },
        }),
        this.prisma.studentAchievement.findMany({
          where: { studentId },
          include: { achievement: true },
          orderBy: { earnedAt: 'desc' },
        }),
        this.prisma.xpTransaction.findMany({
          where: { studentId },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
      ]);

    const xp = profile?.xp ?? 0;
    const level = profile?.level ?? calculateLevelFromXp(xp);
    const currentStreakDays = streak?.currentStreakDays ?? 0;

    const earnedByAchievementId = new Map(
      studentAchievements.map((item) => [item.achievementId, item]),
    );
    const seenIds = new Set<string>();

    const mergedAchievements = activeCatalog.map((catalogItem) => {
      seenIds.add(catalogItem.id);
      const earned = earnedByAchievementId.get(catalogItem.id);
      if (earned) {
        return {
          id: catalogItem.id,
          code: catalogItem.code,
          type: catalogItem.type,
          title: catalogItem.title,
          subtitle: catalogItem.subtitle,
          xpBonus: catalogItem.xpBonus,
          progressPercent: earned.progressPercent,
          earnedAt: earned.earnedAt,
        };
      }

      const criteria = isRecord(catalogItem.criteriaJson) ? catalogItem.criteriaJson : {};
      const eventName = typeof criteria.event === 'string' ? criteria.event : null;
      let progressPercent = 0;
      if (eventName === 'streak_days') {
        const minDays = typeof criteria.min === 'number' && criteria.min > 0 ? criteria.min : 7;
        progressPercent = Math.max(
          0,
          Math.min(99, Math.round((currentStreakDays / minDays) * 100)),
        );
      }

      return {
        id: catalogItem.id,
        code: catalogItem.code,
        type: catalogItem.type,
        title: catalogItem.title,
        subtitle: catalogItem.subtitle,
        xpBonus: catalogItem.xpBonus,
        progressPercent,
        earnedAt: null,
      };
    });

    for (const earned of studentAchievements) {
      if (seenIds.has(earned.achievement.id)) continue;
      mergedAchievements.push({
        id: earned.achievement.id,
        code: earned.achievement.code,
        type: earned.achievement.type,
        title: earned.achievement.title,
        subtitle: earned.achievement.subtitle,
        xpBonus: earned.achievement.xpBonus,
        progressPercent: earned.progressPercent,
        earnedAt: earned.earnedAt,
      });
    }

    mergedAchievements.sort((a, b) => {
      const aUnlocked = a.progressPercent >= 100 ? 1 : 0;
      const bUnlocked = b.progressPercent >= 100 ? 1 : 0;
      if (aUnlocked !== bUnlocked) return bUnlocked - aUnlocked;
      if (aUnlocked && bUnlocked) {
        const aTime = a.earnedAt ? a.earnedAt.getTime() : 0;
        const bTime = b.earnedAt ? b.earnedAt.getTime() : 0;
        if (aTime !== bTime) return bTime - aTime;
      }
      if (a.progressPercent !== b.progressPercent) return b.progressPercent - a.progressPercent;
      return a.title.localeCompare(b.title, 'ru');
    });

    return {
      xp,
      level,
      nextLevelXp: level * XP_PER_LEVEL,
      xpToNextLevel: Math.max(0, level * XP_PER_LEVEL - xp),
      streak: {
        currentStreakDays,
        longestStreakDays: streak?.longestStreakDays ?? 0,
        lastActivityDate: streak?.lastActivityDate ?? null,
      },
      achievements: mergedAchievements,
      recentTransactions,
    };
  }

  async awardXpInTransaction(
    tx: Prisma.TransactionClient,
    params: AwardXpParams,
  ): Promise<AwardXpResult> {
    const now = params.now ?? new Date();
    const sanitizedAmount = Math.max(0, Math.floor(params.amount));

    const existingTx = await tx.xpTransaction.findUnique({
      where: {
        studentId_sourceType_sourceId: {
          studentId: params.studentId,
          sourceType: params.sourceType,
          sourceId: params.sourceId,
        },
      },
    });

    if (existingTx) {
      const [currentProfile, currentStreak] = await Promise.all([
        tx.studentProfile.findUnique({
          where: { userId: params.studentId },
          select: { xp: true, level: true },
        }),
        tx.studentStreak.findUnique({
          where: { studentId: params.studentId },
        }),
      ]);

      const totalXp = currentProfile?.xp ?? 0;
      return {
        awarded: false,
        xpAdded: 0,
        totalXp,
        level: currentProfile?.level ?? calculateLevelFromXp(totalXp),
        currentStreakDays: currentStreak?.currentStreakDays ?? 0,
        longestStreakDays: currentStreak?.longestStreakDays ?? 0,
        unlockedAchievements: [],
      };
    }

    let totalXpAdded = 0;

    if (sanitizedAmount > 0) {
      await tx.xpTransaction.create({
        data: {
          studentId: params.studentId,
          amount: sanitizedAmount,
          sourceType: params.sourceType,
          sourceId: params.sourceId,
          description: params.description ?? null,
        },
      });
      totalXpAdded += sanitizedAmount;
    }

    const updatedStreak = await this.updateStreakInTransaction(tx, params.studentId, now);

    const unlockedAchievements = await this.evaluateAchievementsInTransaction(tx, {
      studentId: params.studentId,
      currentStreakDays: updatedStreak.currentStreakDays,
      triggerEvents: params.triggerEvents ?? [],
      fallbackSourceType: params.sourceType,
      now,
    });

    for (const unlocked of unlockedAchievements) {
      totalXpAdded += unlocked.xpBonus;
    }

    const profileBefore = await tx.studentProfile.findUnique({
      where: { userId: params.studentId },
      select: { xp: true, level: true },
    });

    const newTotalXp = (profileBefore?.xp ?? 0) + totalXpAdded;
    const newLevel = calculateLevelFromXp(newTotalXp);

    const updatedProfile = await tx.studentProfile.update({
      where: { userId: params.studentId },
      data: {
        xp: newTotalXp,
        level: newLevel,
      },
      select: { xp: true, level: true },
    });

    return {
      awarded: true,
      xpAdded: totalXpAdded,
      totalXp: updatedProfile.xp,
      level: updatedProfile.level,
      currentStreakDays: updatedStreak.currentStreakDays,
      longestStreakDays: updatedStreak.longestStreakDays,
      unlockedAchievements,
    };
  }

  async awardXp(params: AwardXpParams): Promise<AwardXpResult> {
    return this.prisma.$transaction((tx) => this.awardXpInTransaction(tx, params));
  }

  private async updateStreakInTransaction(
    tx: Prisma.TransactionClient,
    studentId: string,
    now: Date,
  ): Promise<{ currentStreakDays: number; longestStreakDays: number }> {
    const existingStreak = await tx.studentStreak.findUnique({
      where: { studentId },
    });

    const todayDate = toUtcDateOnly(now);
    const todayDayNum = toUtcDayNumber(now);

    if (!existingStreak) {
      const created = await tx.studentStreak.create({
        data: {
          studentId,
          currentStreakDays: 1,
          longestStreakDays: 1,
          lastActivityDate: todayDate,
        },
      });
      return {
        currentStreakDays: created.currentStreakDays,
        longestStreakDays: created.longestStreakDays,
      };
    }

    const lastDayNum = existingStreak.lastActivityDate
      ? toUtcDayNumber(existingStreak.lastActivityDate)
      : null;

    if (lastDayNum === todayDayNum) {
      return {
        currentStreakDays: existingStreak.currentStreakDays,
        longestStreakDays: existingStreak.longestStreakDays,
      };
    }

    const nextCurrent =
      lastDayNum !== null && todayDayNum - lastDayNum === 1
        ? existingStreak.currentStreakDays + 1
        : 1;
    const nextLongest = Math.max(existingStreak.longestStreakDays, nextCurrent);

    const updated = await tx.studentStreak.update({
      where: { studentId },
      data: {
        currentStreakDays: nextCurrent,
        longestStreakDays: nextLongest,
        lastActivityDate: todayDate,
      },
    });

    return {
      currentStreakDays: updated.currentStreakDays,
      longestStreakDays: updated.longestStreakDays,
    };
  }

  private async evaluateAchievementsInTransaction(
    tx: Prisma.TransactionClient,
    context: {
      studentId: string;
      currentStreakDays: number;
      triggerEvents: string[];
      fallbackSourceType: XpSourceType;
      now: Date;
    },
  ): Promise<UnlockedAchievementSummary[]> {
    const [activeAchievements, existingEarned] = await Promise.all([
      tx.achievement.findMany({
        where: { isActive: true },
      }),
      tx.studentAchievement.findMany({
        where: { studentId: context.studentId },
        select: { achievementId: true },
      }),
    ]);

    const earnedIds = new Set(existingEarned.map((item) => item.achievementId));
    const eventSet = new Set(context.triggerEvents);
    const unlocked: UnlockedAchievementSummary[] = [];

    let certificateCount: number | null = null;

    for (const achievement of activeAchievements) {
      if (earnedIds.has(achievement.id)) {
        continue;
      }

      const criteria = isRecord(achievement.criteriaJson) ? achievement.criteriaJson : {};
      const eventName = typeof criteria.event === 'string' ? criteria.event : null;
      let qualifies = false;

      if (eventName === 'streak_days') {
        const minDays = typeof criteria.min === 'number' ? criteria.min : 7;
        qualifies = context.currentStreakDays >= minDays;
      } else if (eventName === 'certificate_issued') {
        if (eventSet.has('certificate_issued')) {
          if (certificateCount === null) {
            certificateCount = await tx.certificate.count({
              where: { studentId: context.studentId },
            });
          }
          const requiredCount = typeof criteria.count === 'number' ? criteria.count : 1;
          qualifies = certificateCount >= requiredCount;
        }
      } else if (eventName && eventSet.has(eventName)) {
        qualifies = true;
      }

      if (!qualifies) {
        continue;
      }

      await tx.studentAchievement.create({
        data: {
          studentId: context.studentId,
          achievementId: achievement.id,
          progressPercent: 100,
          earnedAt: context.now,
        },
      });

      let bonusAwarded = 0;
      if (achievement.xpBonus > 0) {
        const bonusSourceId = `achievement:${achievement.code}`;
        const bonusSourceType: XpSourceType =
          eventName === 'streak_days'
            ? 'STREAK_BONUS'
            : eventName === 'certificate_issued'
              ? 'CERTIFICATE'
              : context.fallbackSourceType;

        const existingBonus = await tx.xpTransaction.findUnique({
          where: {
            studentId_sourceType_sourceId: {
              studentId: context.studentId,
              sourceType: bonusSourceType,
              sourceId: bonusSourceId,
            },
          },
        });

        if (!existingBonus) {
          await tx.xpTransaction.create({
            data: {
              studentId: context.studentId,
              amount: achievement.xpBonus,
              sourceType: bonusSourceType,
              sourceId: bonusSourceId,
              description: `Достижение: ${achievement.title}`,
            },
          });
          bonusAwarded = achievement.xpBonus;
        }
      }

      unlocked.push({
        id: achievement.id,
        code: achievement.code,
        title: achievement.title,
        xpBonus: bonusAwarded,
      });
    }

    return unlocked;
  }
}
