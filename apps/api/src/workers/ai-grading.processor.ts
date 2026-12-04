import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../modules/notifications/notifications.service';
import { AiGradingJobPayload } from '../queue/queue.constants';

export type ExternalAiGradingHandler = (payload: AiGradingJobPayload) => Promise<{
  totalScore: number;
  feedbackComment: string;
}>;

@Injectable()
export class AiGradingProcessor {
  private readonly logger = new Logger(AiGradingProcessor.name);
  private externalGrader: ExternalAiGradingHandler | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  registerExternalGrader(handler: ExternalAiGradingHandler): void {
    this.externalGrader = handler;
  }

  async process(payload: AiGradingJobPayload): Promise<{
    submissionId: string;
    totalScore: number;
    status: 'AI_SCORED';
  }> {
    if (this.externalGrader) {
      const delegated = await this.externalGrader(payload);
      return {
        submissionId: payload.submissionId,
        totalScore: delegated.totalScore,
        status: 'AI_SCORED',
      };
    }

    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { id: payload.submissionId },
      include: {
        assignment: {
          include: {
            rubrics: {
              where: { isActive: true },
              include: { criteria: { orderBy: { orderIndex: 'asc' } } },
              take: 1,
            },
          },
        },
      },
    });

    if (!submission) {
      throw new Error(`Submission ${payload.submissionId} not found for AI grading`);
    }

    const rubric = submission.assignment.rubrics[0];
    if (!rubric) {
      throw new Error(`No active rubric found for assignment ${submission.assignmentId}`);
    }

    await this.prisma.aiGradingJob.upsert({
      where: { submissionId: submission.id },
      update: {
        status: 'PROCESSING',
        attempts: { increment: 1 },
        startedAt: new Date(),
      },
      create: {
        submissionId: submission.id,
        rubricId: rubric.id,
        provider: process.env.LLM_PROVIDER ?? 'mock',
        model: 'rubric-worker-v1',
        status: 'PROCESSING',
        attempts: 1,
        startedAt: new Date(),
      },
    });

    try {
      const answerLength = (submission.textAnswer ?? '').trim().length;
      const completenessRatio = Math.min(1, Math.max(0.55, answerLength / 350));
      let totalScore = 0;

      for (const criterion of rubric.criteria) {
        const maxCriterionScore = Number(criterion.maxScore);
        const boundedScore = Math.min(
          maxCriterionScore,
          Math.max(0, Math.round(maxCriterionScore * completenessRatio * 100) / 100),
        );
        totalScore += boundedScore;

        await this.prisma.submissionRubricScore.upsert({
          where: {
            submissionId_criterionId_scoredByType: {
              submissionId: submission.id,
              criterionId: criterion.id,
              scoredByType: 'AI',
            },
          },
          update: {
            score: new Prisma.Decimal(boundedScore.toFixed(2)),
            comment: `Автоматическая оценка по критерию «${criterion.title}»`,
          },
          create: {
            submissionId: submission.id,
            criterionId: criterion.id,
            scoredByType: 'AI',
            score: new Prisma.Decimal(boundedScore.toFixed(2)),
            comment: `Автоматическая оценка по критерию «${criterion.title}»`,
          },
        });
      }

      const maxAssignmentScore = Number(submission.assignment.maxScore);
      const safeTotal = Math.min(
        maxAssignmentScore,
        Math.max(0, Math.round(totalScore * 100) / 100),
      );

      await this.prisma.assignmentSubmission.update({
        where: { id: submission.id },
        data: {
          status: 'AI_SCORED',
          totalScore: new Prisma.Decimal(safeTotal.toFixed(2)),
          feedbackComment:
            'Практическая работа проверена по рубрике. При несогласии с оценкой доступна апелляция преподавателю.',
          reviewedAt: new Date(),
        },
      });

      await this.prisma.aiGradingJob.update({
        where: { submissionId: submission.id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          rawResponseJson: {
            totalScore: safeTotal,
            criteriaCount: rubric.criteria.length,
          } as Prisma.InputJsonValue,
        },
      });

      await this.notifications.createNotificationAndEnqueue({
        userId: submission.studentId,
        category: 'LEARNING',
        title: 'Готов результат ИИ-проверки задания',
        body: `Задание «${submission.assignment.title}» оценено на ${safeTotal} из ${maxAssignmentScore} баллов.`,
        deepLink: `/submissions/${submission.id}`,
        correlationId: payload.correlationId,
      });

      return {
        submissionId: submission.id,
        totalScore: safeTotal,
        status: 'AI_SCORED',
      };
    } catch (error) {
      const errMessage = error instanceof Error ? error.message : 'AI grading failed';
      this.logger.error(`AI grading worker error for submission ${submission.id}: ${errMessage}`);
      await this.prisma.aiGradingJob.update({
        where: { submissionId: submission.id },
        data: {
          status: 'FAILED',
          errorMessage: errMessage,
        },
      });
      throw error;
    }
  }
}
