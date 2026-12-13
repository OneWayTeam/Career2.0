import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, SubmissionStatus } from '@prisma/client';
import { AuthenticatedUser, buildPaginationMeta, parsePagination } from '../../common';
import { StorageService } from '../../storage/storage.service';
import { PrismaService } from '../../database/prisma.service';
import { QueueService } from '../../queue/queue.service';
import { AuditService } from '../audit/audit.service';
import { GamificationService } from '../gamification/gamification.service';
import type {
  AppealSubmissionDto,
  CompleteLessonDto,
  CreateAssignmentDto,
  CreateCourseDto,
  CreateLessonDto,
  EvaluateSubmissionDto,
  ListOrgReviewsQueryDto,
  ListOrgSubmissionsQueryDto,
  ListTrialsQueryDto,
  SubmissionCommentDto,
  SubmitAssignmentDto,
  UpdateAssignmentDto,
  UpdateCourseDto,
  UpdateLessonDto,
  UpsertModuleDto,
} from './learning.dto';

export interface AutoTestQuestionDef {
  id: string;
  prompt: string;
  options?: string[];
  correctOption: string;
  points: number;
}

export interface AutoGradingOutcome {
  totalScore: number;
  maxScore: number;
  passingScore: number;
  passed: boolean;
  status: 'ACCEPTED' | 'REVISION_REQUIRED';
  correctCount: number;
  totalQuestions: number;
  feedbackComment: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stripCorrectAnswersFromSchema(autoTestSchema: Prisma.JsonValue): unknown {
  if (!isRecord(autoTestSchema) || !Array.isArray(autoTestSchema.questions)) {
    return null;
  }

  const rawItems: unknown[] = autoTestSchema.questions;
  return {
    questions: rawItems
      .filter((q): q is Record<string, unknown> => isRecord(q))
      .map((q) => ({
        id: q.id,
        prompt: q.prompt,
        options: Array.isArray(q.options) ? q.options : undefined,
        points: q.points,
      })),
  };
}

/**
 * Pure server-side AUTO assignment grader against DB autoTestSchema.
 */
export function gradeAutoAssignment(params: {
  autoTestSchema: Prisma.JsonValue;
  submittedAnswers: SubmitAssignmentDto['autoTestAnswers'];
  maxScore: number;
  passingScore: number;
}): AutoGradingOutcome {
  if (!isRecord(params.autoTestSchema) || !Array.isArray(params.autoTestSchema.questions)) {
    throw new BadRequestException('Assignment autoTestSchema is missing or invalid');
  }

  const rawItems: unknown[] = params.autoTestSchema.questions;
  const questions: AutoTestQuestionDef[] = rawItems
    .filter((q): q is Record<string, unknown> => isRecord(q))
    .map((q) => ({
      id: String(q.id ?? ''),
      prompt: String(q.prompt ?? ''),
      correctOption: String(q.correctOption ?? ''),
      points: Number(q.points ?? 0),
    }))
    .filter((q) => q.id.length > 0);

  if (questions.length === 0) {
    throw new BadRequestException('Assignment autoTestSchema contains zero questions');
  }

  const answerMap = new Map<string, string>();
  if (Array.isArray(params.submittedAnswers)) {
    for (const entry of params.submittedAnswers) {
      answerMap.set(entry.questionId, entry.selectedOption.trim());
    }
  } else if (isRecord(params.submittedAnswers)) {
    for (const [qId, opt] of Object.entries(params.submittedAnswers)) {
      if (typeof opt === 'string') {
        answerMap.set(qId, opt.trim());
      }
    }
  }

  let earnedPoints = 0;
  let correctCount = 0;

  for (const question of questions) {
    const given = answerMap.get(question.id);
    if (given !== undefined && given === question.correctOption.trim()) {
      earnedPoints += Math.max(0, question.points);
      correctCount += 1;
    }
  }

  const totalScore = Math.min(params.maxScore, Math.round(earnedPoints * 100) / 100);
  const passed = totalScore >= params.passingScore;
  const status = passed ? 'ACCEPTED' : 'REVISION_REQUIRED';
  const feedbackComment = passed
    ? `Автопроверка пройдена: верных ответов ${correctCount} из ${questions.length} (${totalScore} из ${params.maxScore} б.).`
    : `Не набран проходной балл (${params.passingScore} б.): верных ответов ${correctCount} из ${questions.length} (${totalScore} б.). Попробуйте ещё раз.`;

  return {
    totalScore,
    maxScore: params.maxScore,
    passingScore: params.passingScore,
    passed,
    status,
    correctCount,
    totalQuestions: questions.length,
    feedbackComment,
  };
}

const lessonFileReference =
  /^asset:\/\/lesson-file\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i;

function normalizeLessonImage(url: string): string {
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has('X-Amz-Signature')) return url;
    const match = /\/lesson_media\/[^/]+\/([0-9a-f-]{36})-/i.exec(parsed.pathname);
    if (match && lessonFileReference.test(`asset://lesson-file/${match[1]}`)) {
      return `asset://lesson-file/${match[1]}`;
    }
  } catch {
    return url;
  }
  return url;
}

@Injectable()
export class LearningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly gamificationService: GamificationService,
    private readonly storage?: StorageService,
    private readonly queue?: QueueService,
  ) {}

  // ===========================================================================
  // STUDENT / PUBLIC CATALOG & LEARNING FLOWS
  // ===========================================================================

  async listTrials(query: ListTrialsQueryDto, isTrialsDefault = true) {
    const pagination = parsePagination(query, 20, 100);
    const filterIsProTrial =
      query.isProTrial !== undefined
        ? query.isProTrial === 'true'
        : isTrialsDefault
          ? true
          : undefined;

    const where: Prisma.CourseWhereInput = {
      status: 'PUBLISHED',
      deletedAt: null,
      ...(filterIsProTrial !== undefined ? { isProTrial: filterIsProTrial } : {}),
      ...(query.level ? { level: query.level } : {}),
      ...(query.specialtyId
        ? {
            courseSpecialties: {
              some: { specialtyId: query.specialtyId },
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { shortDescription: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, courses] = await Promise.all([
      this.prisma.course.count({ where }),
      this.prisma.course.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip: pagination.skip,
        take: pagination.take,
        include: {
          organization: {
            select: { id: true, shortName: true, fullName: true, city: true },
          },
          courseSpecialties: {
            include: {
              specialty: {
                select: { id: true, code: true, title: true, level: true },
              },
            },
          },
          _count: {
            select: {
              lessons: {
                where: { deletedAt: null },
              },
              assignments: {
                where: { deletedAt: null },
              },
            },
          },
        },
      }),
    ]);

    return {
      data: courses.map((course) => ({
        id: course.id,
        organizationId: course.organizationId,
        organization: course.organization,
        title: course.title,
        shortDescription: course.shortDescription,
        level: course.level,
        durationHours: Number(course.durationHours),
        skillTags: course.skillTags,
        deliveryFormat: course.deliveryFormat,
        hasCertificate: course.hasCertificate,
        isProTrial: course.isProTrial,
        publishedAt: course.publishedAt,
        lessonsCount: course._count.lessons,
        assignmentsCount: course._count.assignments ?? 0,
        specialties: course.courseSpecialties.map((cs) => cs.specialty),
      })),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit) as unknown as Record<
        string,
        unknown
      >,
    };
  }

  async listStudentEnrollments(studentUserId: string) {
    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: {
        studentId: studentUserId,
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
    return enrollments;
  }

  async getPublishedCourseOrTrialById(courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: {
        id: courseId,
        status: 'PUBLISHED',
        deletedAt: null,
      },
      include: {
        organization: {
          select: { id: true, shortName: true, fullName: true, city: true },
        },
        courseSpecialties: {
          include: {
            specialty: {
              select: { id: true, code: true, title: true, level: true },
            },
          },
        },
        lessons: {
          where: { deletedAt: null },
          orderBy: [{ moduleOrder: 'asc' }, { orderIndex: 'asc' }],
          include: {
            assignment: {
              select: {
                id: true,
                title: true,
                evaluationMode: true,
                maxScore: true,
                passingScore: true,
                allowFileUpload: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Published course or trial not found');
    }

    return {
      id: course.id,
      organizationId: course.organizationId,
      organization: course.organization,
      title: course.title,
      shortDescription: course.shortDescription,
      level: course.level,
      durationHours: Number(course.durationHours),
      skillTags: course.skillTags,
      deliveryFormat: course.deliveryFormat,
      status: course.status,
      hasCertificate: course.hasCertificate,
      isProTrial: course.isProTrial,
      publishedAt: course.publishedAt,
      specialties: course.courseSpecialties.map((cs) => cs.specialty),
      lessons: course.lessons.map((l) => ({
        id: l.id,
        moduleOrder: l.moduleOrder,
        moduleTitle: l.moduleTitle,
        orderIndex: l.orderIndex,
        title: l.title,
        type: l.type,
        durationMinutes: l.durationMinutes,
        assignment: l.assignment
          ? {
              ...l.assignment,
              maxScore: Number(l.assignment.maxScore),
              passingScore: Number(l.assignment.passingScore),
            }
          : null,
      })),
    };
  }

  async getCourseModules(courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: {
        id: courseId,
        status: 'PUBLISHED',
        deletedAt: null,
      },
      select: {
        id: true,
        title: true,
        lessons: {
          where: { deletedAt: null },
          orderBy: [{ moduleOrder: 'asc' }, { orderIndex: 'asc' }],
          select: {
            id: true,
            moduleOrder: true,
            moduleTitle: true,
            orderIndex: true,
            title: true,
            type: true,
            durationMinutes: true,
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Published course not found');
    }

    const modulesMap = new Map<
      number,
      {
        moduleOrder: number;
        moduleTitle: string;
        lessons: Array<{
          id: string;
          orderIndex: number;
          title: string;
          type: string;
          durationMinutes: number;
        }>;
      }
    >();

    for (const lesson of course.lessons) {
      const existing = modulesMap.get(lesson.moduleOrder) ?? {
        moduleOrder: lesson.moduleOrder,
        moduleTitle: lesson.moduleTitle ?? `Модуль ${lesson.moduleOrder}`,
        lessons: [],
      };
      existing.lessons.push({
        id: lesson.id,
        orderIndex: lesson.orderIndex,
        title: lesson.title,
        type: lesson.type,
        durationMinutes: lesson.durationMinutes,
      });
      modulesMap.set(lesson.moduleOrder, existing);
    }

    return {
      courseId: course.id,
      title: course.title,
      modules: Array.from(modulesMap.values()).sort((a, b) => a.moduleOrder - b.moduleOrder),
    };
  }

  async enrollInCourseOrTrial(studentUserId: string, courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: {
        id: courseId,
        status: 'PUBLISHED',
        deletedAt: null,
      },
    });

    if (!course) {
      throw new NotFoundException('Published course or trial not found');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.studentProfile.upsert({
        where: { userId: studentUserId },
        update: {},
        create: { userId: studentUserId },
      });

      const existing = await tx.courseEnrollment.findUnique({
        where: {
          studentId_courseId: {
            studentId: studentUserId,
            courseId,
          },
        },
      });

      if (existing) {
        if (existing.status === 'NOT_STARTED') {
          return tx.courseEnrollment.update({
            where: { id: existing.id },
            data: {
              status: 'IN_PROGRESS',
              startedAt: new Date(),
            },
          });
        }
        return existing;
      }

      return tx.courseEnrollment.create({
        data: {
          studentId: studentUserId,
          courseId,
          status: 'IN_PROGRESS',
          progressPercent: 0,
        },
      });
    });
  }

  async getTrialOrCourseProgress(studentUserId: string, courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null },
      include: {
        lessons: {
          where: { deletedAt: null },
          orderBy: [{ moduleOrder: 'asc' }, { orderIndex: 'asc' }],
          select: {
            id: true,
            moduleOrder: true,
            moduleTitle: true,
            orderIndex: true,
            title: true,
            type: true,
            assignment: { select: { id: true, title: true, evaluationMode: true } },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course or trial not found');
    }

    const [enrollment, submissions] = await Promise.all([
      this.prisma.courseEnrollment.findUnique({
        where: {
          studentId_courseId: {
            studentId: studentUserId,
            courseId,
          },
        },
        include: {
          completions: true,
          certificate: true,
        },
      }),
      this.prisma.assignmentSubmission.findMany({
        where: {
          studentId: studentUserId,
          assignment: { courseId },
        },
        orderBy: { submittedAt: 'desc' },
      }),
    ]);

    const completedLessonIds = new Set((enrollment?.completions ?? []).map((c) => c.lessonId));

    return {
      courseId: course.id,
      title: course.title,
      enrolled: Boolean(enrollment),
      status: enrollment?.status ?? 'NOT_STARTED',
      progressPercent: enrollment?.progressPercent ?? 0,
      startedAt: enrollment?.startedAt ?? null,
      completedAt: enrollment?.completedAt ?? null,
      certificate: enrollment?.certificate ?? null,
      lessons: course.lessons.map((lesson) => ({
        ...lesson,
        completed: completedLessonIds.has(lesson.id),
      })),
      submissions: submissions.map((s) => ({
        ...s,
        totalScore: s.totalScore !== null ? Number(s.totalScore) : null,
      })),
    };
  }

  async getLessonForUser(user: AuthenticatedUser, lessonId: string) {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, deletedAt: null },
      include: {
        course: {
          select: { id: true, organizationId: true, status: true, deletedAt: true },
        },
        assignment: {
          where: { deletedAt: null },
          include: {
            rubrics: {
              where: { isActive: true },
              orderBy: { version: 'desc' },
              take: 1,
              include: {
                criteria: {
                  orderBy: { orderIndex: 'asc' },
                },
              },
            },
          },
        },
      },
    });

    if (!lesson || lesson.course.deletedAt !== null) {
      throw new NotFoundException('Lesson not found');
    }

    const isStaffForOrg =
      user.role === 'PLATFORM_ADMIN' ||
      (user.role === 'ORG_MEMBER' &&
        (user.memberships ?? []).some(
          (m) => m.organizationId === lesson.course.organizationId && m.status === 'ACTIVE',
        ));

    if (!isStaffForOrg && lesson.course.status !== 'PUBLISHED') {
      throw new ForbiddenException('Lesson belongs to an unpublished course');
    }

    const attachments = Array.isArray(lesson.attachmentsJson) ? lesson.attachmentsJson : [];
    const images = (lesson.imageUrls ?? []).map(normalizeLessonImage);
    const fileIds = [
      ...new Set(
        [
          ...images,
          ...attachments.flatMap((item) =>
            item &&
            typeof item === 'object' &&
            !Array.isArray(item) &&
            typeof item.fileId === 'string'
              ? [`asset://lesson-file/${item.fileId}`]
              : [],
          ),
        ].flatMap((value) => {
          const match = lessonFileReference.exec(value);
          return match ? [match[1]!] : [];
        }),
      ),
    ];
    const urls = await this.storage?.resolveLessonMedia(lesson.course.organizationId, fileIds);

    return {
      id: lesson.id,
      courseId: lesson.courseId,
      moduleOrder: lesson.moduleOrder,
      moduleTitle: lesson.moduleTitle,
      orderIndex: lesson.orderIndex,
      title: lesson.title,
      type: lesson.type,
      durationMinutes: lesson.durationMinutes,
      theoryMarkdown: lesson.theoryMarkdown,
      description: lesson.description ?? null,
      videoUrl: lesson.videoUrl,
      videoTranscript: lesson.videoTranscript,
      checklistItems: lesson.checklistItems,
      imageUrls: images.flatMap((url) => {
        const match = lessonFileReference.exec(url);
        if (!match) return [url];
        const signed = urls?.get(match[1]!);
        return signed ? [signed] : [];
      }),
      attachments: attachments.flatMap((item) => {
        if (
          !item ||
          typeof item !== 'object' ||
          Array.isArray(item) ||
          typeof item.fileId !== 'string'
        ) {
          return [item];
        }
        const signed = urls?.get(item.fileId);
        return signed ? [{ ...item, url: signed }] : [];
      }),
      assignment: lesson.assignment
        ? {
            id: lesson.assignment.id,
            title: lesson.assignment.title,
            instructions: lesson.assignment.instructions,
            evaluationMode: lesson.assignment.evaluationMode,
            maxScore: Number(lesson.assignment.maxScore),
            passingScore: Number(lesson.assignment.passingScore),
            allowFileUpload: lesson.assignment.allowFileUpload,
            autoTestSchema: isStaffForOrg
              ? lesson.assignment.autoTestSchema
              : stripCorrectAnswersFromSchema(lesson.assignment.autoTestSchema),
            rubric: lesson.assignment.rubrics[0]
              ? {
                  id: lesson.assignment.rubrics[0].id,
                  version: lesson.assignment.rubrics[0].version,
                  criteria: lesson.assignment.rubrics[0].criteria.map((c) => ({
                    id: c.id,
                    orderIndex: c.orderIndex,
                    title: c.title,
                    description: c.description,
                    maxScore: Number(c.maxScore),
                  })),
                }
              : null,
          }
        : null,
    };
  }

  async completeLesson(studentUserId: string, lessonId: string, dto: CompleteLessonDto) {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, deletedAt: null },
      include: {
        course: true,
        assignment: { where: { deletedAt: null } },
      },
    });

    if (!lesson || lesson.course.deletedAt !== null || lesson.course.status !== 'PUBLISHED') {
      throw new NotFoundException('Published lesson not found');
    }

    if (lesson.type === 'ASSIGNMENT' && lesson.assignment) {
      const acceptedSubmission = await this.prisma.assignmentSubmission.findFirst({
        where: {
          assignmentId: lesson.assignment.id,
          studentId: studentUserId,
          status: 'ACCEPTED',
        },
        select: { id: true },
      });
      if (!acceptedSubmission) {
        throw new BadRequestException(
          'Assignment lesson requires an ACCEPTED submission before marking complete',
        );
      }
    }

    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      await tx.studentProfile.upsert({
        where: { userId: studentUserId },
        update: {},
        create: { userId: studentUserId },
      });

      const enrollment = await tx.courseEnrollment.upsert({
        where: {
          studentId_courseId: {
            studentId: studentUserId,
            courseId: lesson.courseId,
          },
        },
        update: {},
        create: {
          studentId: studentUserId,
          courseId: lesson.courseId,
          status: 'IN_PROGRESS',
          progressPercent: 0,
        },
      });

      const completion = await tx.lessonCompletion.upsert({
        where: {
          enrollmentId_lessonId: {
            enrollmentId: enrollment.id,
            lessonId: lesson.id,
          },
        },
        update: {
          ...(dto.checklistState !== undefined
            ? { checklistState: dto.checklistState as Prisma.InputJsonValue }
            : {}),
        },
        create: {
          enrollmentId: enrollment.id,
          lessonId: lesson.id,
          studentId: studentUserId,
          checklistState:
            dto.checklistState !== undefined
              ? (dto.checklistState as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          completedAt: now,
        },
      });

      const xpOutcome = await this.gamificationService.awardXpInTransaction(tx, {
        studentId: studentUserId,
        amount: 40,
        sourceType: 'LESSON',
        sourceId: lesson.id,
        description: `Урок пройден: ${lesson.title}`,
        now,
      });

      const courseState = await this.recomputeCourseProgressAndCertificateInTx(tx, {
        enrollmentId: enrollment.id,
        studentId: studentUserId,
        course: lesson.course,
        now,
      });

      return {
        completion,
        enrollment: courseState.enrollment,
        certificate: courseState.certificate,
        xpAwarded: xpOutcome.awarded,
        xpAdded: xpOutcome.xpAdded + courseState.certificateXpAdded,
      };
    });
  }

  async submitAssignment(
    studentUserId: string,
    assignmentId: string,
    dto: SubmitAssignmentDto,
    headerIdempotencyKey?: string,
  ) {
    const assignment = await this.prisma.assignment.findFirst({
      where: { id: assignmentId, deletedAt: null },
      include: {
        course: true,
        rubrics: {
          where: { isActive: true },
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
    });

    if (
      !assignment ||
      assignment.course.deletedAt !== null ||
      assignment.course.status !== 'PUBLISHED'
    ) {
      throw new NotFoundException('Published assignment not found');
    }

    if (!assignment.allowFileUpload && dto.attachmentFileIds.length > 0) {
      throw new BadRequestException('File attachments are disabled for this assignment');
    }

    const effectiveIdempotencyKey = (headerIdempotencyKey ?? dto.idempotencyKey)?.trim() || null;

    if (effectiveIdempotencyKey) {
      const existingByKey = await this.prisma.assignmentSubmission.findFirst({
        where: {
          studentId: studentUserId,
          assignmentId: assignment.id,
          idempotencyKey: effectiveIdempotencyKey,
        },
        include: {
          rubricScores: true,
        },
      });
      if (existingByKey) {
        return {
          ...existingByKey,
          totalScore: existingByKey.totalScore !== null ? Number(existingByKey.totalScore) : null,
        };
      }
    }

    const maxScore = Number(assignment.maxScore);
    const passingScore = Number(assignment.passingScore);
    const now = new Date();
    const activeRubric =
      assignment.evaluationMode === 'AI_RUBRIC' ? assignment.rubrics[0] : undefined;

    let initialStatus: SubmissionStatus;
    let totalScoreDecimal: Prisma.Decimal | null = null;
    let feedbackComment: string | null = null;
    let reviewedAt: Date | null = null;

    if (assignment.evaluationMode === 'AUTO') {
      if (!dto.autoTestAnswers) {
        throw new BadRequestException('autoTestAnswers are required for AUTO assignments');
      }
      const autoResult = gradeAutoAssignment({
        autoTestSchema: assignment.autoTestSchema,
        submittedAnswers: dto.autoTestAnswers,
        maxScore,
        passingScore,
      });
      initialStatus = autoResult.status;
      totalScoreDecimal = new Prisma.Decimal(autoResult.totalScore.toFixed(2));
      feedbackComment = autoResult.feedbackComment;
      reviewedAt = now;
    } else if (assignment.evaluationMode === 'AI_RUBRIC') {
      if (!dto.textAnswer && dto.attachmentFileIds.length === 0) {
        throw new BadRequestException('textAnswer or attachmentFileIds required');
      }
      initialStatus = activeRubric && this.queue ? 'AI_PENDING' : 'MANUAL_PENDING';
    } else {
      if (!dto.textAnswer && dto.attachmentFileIds.length === 0) {
        throw new BadRequestException('textAnswer or attachmentFileIds required');
      }
      initialStatus = 'MANUAL_PENDING';
    }

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.studentProfile.upsert({
        where: { userId: studentUserId },
        update: {},
        create: { userId: studentUserId },
      });

      const enrollment = await tx.courseEnrollment.upsert({
        where: {
          studentId_courseId: {
            studentId: studentUserId,
            courseId: assignment.courseId,
          },
        },
        update: {},
        create: {
          studentId: studentUserId,
          courseId: assignment.courseId,
          status: 'IN_PROGRESS',
          progressPercent: 0,
        },
      });

      const latestAttempt = await tx.assignmentSubmission.findFirst({
        where: {
          assignmentId: assignment.id,
          studentId: studentUserId,
        },
        orderBy: { attemptNumber: 'desc' },
        select: { attemptNumber: true, status: true },
      });

      if (
        latestAttempt?.status === 'AI_PENDING' ||
        latestAttempt?.status === 'MANUAL_PENDING' ||
        latestAttempt?.status === 'SUBMITTED' ||
        latestAttempt?.status === 'APPEALED'
      ) {
        throw new ConflictException('Предыдущая попытка ещё на проверке');
      }

      const nextAttemptNumber = (latestAttempt?.attemptNumber ?? 0) + 1;

      const submission = await tx.assignmentSubmission.create({
        data: {
          assignmentId: assignment.id,
          studentId: studentUserId,
          organizationId: assignment.course.organizationId,
          attemptNumber: nextAttemptNumber,
          idempotencyKey: effectiveIdempotencyKey,
          textAnswer: dto.textAnswer ?? null,
          autoTestAnswers:
            dto.autoTestAnswers !== undefined
              ? (dto.autoTestAnswers as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          attachmentFileIds: dto.attachmentFileIds as Prisma.InputJsonValue,
          status: initialStatus,
          totalScore: totalScoreDecimal,
          feedbackComment,
          submittedAt: now,
          reviewedAt,
        },
      });

      if (initialStatus === 'AI_PENDING' && activeRubric) {
        await tx.aiGradingJob.create({
          data: {
            submissionId: submission.id,
            rubricId: activeRubric.id,
            provider: process.env.LLM_PROVIDER ?? 'mock',
            model: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
            status: 'QUEUED',
          },
        });
      }

      let certificate = null;
      if (initialStatus === 'ACCEPTED') {
        await tx.lessonCompletion.upsert({
          where: {
            enrollmentId_lessonId: {
              enrollmentId: enrollment.id,
              lessonId: assignment.lessonId,
            },
          },
          update: {},
          create: {
            enrollmentId: enrollment.id,
            lessonId: assignment.lessonId,
            studentId: studentUserId,
            completedAt: now,
          },
        });

        await this.gamificationService.awardXpInTransaction(tx, {
          studentId: studentUserId,
          amount: 80,
          sourceType: 'ASSIGNMENT',
          sourceId: assignment.id,
          description: `Задание зачтено: ${assignment.title}`,
          now,
        });

        const progressState = await this.recomputeCourseProgressAndCertificateInTx(tx, {
          enrollmentId: enrollment.id,
          studentId: studentUserId,
          course: assignment.course,
          now,
        });
        certificate = progressState.certificate;
      }

      return {
        ...submission,
        totalScore: submission.totalScore !== null ? Number(submission.totalScore) : null,
        certificate,
      };
    });

    if (created.status !== 'AI_PENDING' || !activeRubric || !this.queue) return created;

    const dispatch = await this.queue.enqueueAiGrading({
      submissionId: created.id,
      assignmentId: assignment.id,
      rubricId: activeRubric.id,
      studentId: studentUserId,
      attemptNumber: created.attemptNumber,
    });
    if (dispatch.dispatchedToRedis || dispatch.deduplicated) return created;

    const manualReviewMessage = 'Автопроверка недоступна. Работа передана преподавателю.';
    await this.prisma.$transaction(async (tx) => {
      await tx.assignmentSubmission.update({
        where: { id: created.id },
        data: { status: 'MANUAL_PENDING', feedbackComment: manualReviewMessage },
      });
      await tx.aiGradingJob.update({
        where: { submissionId: created.id },
        data: { status: 'FAILED', errorMessage: 'AI grading queue unavailable' },
      });
    });
    return {
      ...created,
      status: 'MANUAL_PENDING' as const,
      feedbackComment: manualReviewMessage,
    };
  }

  async getSubmissionForUser(user: AuthenticatedUser, submissionId: string) {
    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: {
          select: {
            id: true,
            courseId: true,
            lessonId: true,
            title: true,
            evaluationMode: true,
            maxScore: true,
            passingScore: true,
          },
        },
        rubricScores: {
          include: {
            criterion: {
              select: { id: true, title: true, maxScore: true, orderIndex: true },
            },
          },
        },
        aiGradingJob: {
          select: { id: true, status: true, completedAt: true },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    this.assertCanAccessSubmission(user, submission.studentId, submission.organizationId);

    return {
      ...submission,
      totalScore: submission.totalScore !== null ? Number(submission.totalScore) : null,
      assignment: {
        ...submission.assignment,
        maxScore: Number(submission.assignment.maxScore),
        passingScore: Number(submission.assignment.passingScore),
      },
      rubricScores: submission.rubricScores.map((rs) => ({
        ...rs,
        score: Number(rs.score),
        criterion: {
          ...rs.criterion,
          maxScore: Number(rs.criterion.maxScore),
        },
      })),
    };
  }

  async listSubmissionComments(user: AuthenticatedUser, submissionId: string) {
    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      select: { id: true, studentId: true, organizationId: true },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    this.assertCanAccessSubmission(user, submission.studentId, submission.organizationId);

    return this.prisma.submissionMessage.findMany({
      where: { submissionId },
      orderBy: { createdAt: 'asc' },
      include: {
        sender: {
          select: { id: true, fullName: true, role: true },
        },
      },
    });
  }

  async addSubmissionComment(
    user: AuthenticatedUser,
    submissionId: string,
    dto: SubmissionCommentDto,
    expectedOrgId?: string,
  ) {
    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      select: { id: true, studentId: true, organizationId: true },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    if (expectedOrgId && submission.organizationId !== expectedOrgId) {
      throw new ForbiddenException('Submission belongs to another organization');
    }

    this.assertCanAccessSubmission(user, submission.studentId, submission.organizationId);

    const senderRole =
      user.role === 'ORG_MEMBER'
        ? 'TEACHER_REVIEWER'
        : user.role === 'PLATFORM_ADMIN'
          ? 'PLATFORM_ADMIN'
          : 'STUDENT';

    return this.prisma.submissionMessage.create({
      data: {
        submissionId: submission.id,
        senderUserId: user.id,
        senderRole,
        body: dto.body,
      },
      include: {
        sender: {
          select: { id: true, fullName: true, role: true },
        },
      },
    });
  }

  async appealSubmission(studentUserId: string, submissionId: string, dto: AppealSubmissionDto) {
    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: { select: { evaluationMode: true } },
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    if (submission.studentId !== studentUserId) {
      throw new ForbiddenException('Access denied to another student submission');
    }

    if (
      submission.status !== 'AI_SCORED' &&
      submission.status !== 'REVISION_REQUIRED' &&
      submission.status !== 'ACCEPTED'
    ) {
      throw new ConflictException(
        `Submission in status '${submission.status}' cannot be appealed yet`,
      );
    }

    const updated = await this.prisma.assignmentSubmission.update({
      where: { id: submission.id },
      data: {
        status: 'MANUAL_PENDING',
        appealReason: dto.reason,
      },
    });

    await this.auditService.log({
      actorUserId: studentUserId,
      actorRole: 'STUDENT',
      organizationId: submission.organizationId,
      action: 'SUBMISSION_APPEALED_TO_MANUAL',
      entityType: 'AssignmentSubmission',
      entityId: submission.id,
      metadata: {
        previousStatus: submission.status,
        newStatus: updated.status,
      },
    });

    return {
      ...updated,
      totalScore: updated.totalScore !== null ? Number(updated.totalScore) : null,
    };
  }

  // ===========================================================================
  // METHODIST ENDPOINTS (ORG COURSES / MODULES / LESSONS / ASSIGNMENTS)
  // ===========================================================================

  async listOrgCourses(orgId: string) {
    const courses = await this.prisma.course.findMany({
      where: { organizationId: orgId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      include: {
        courseSpecialties: {
          include: {
            specialty: { select: { id: true, code: true, title: true } },
          },
        },
        _count: {
          select: {
            lessons: { where: { deletedAt: null } },
            enrollments: true,
          },
        },
      },
    });

    return courses.map((c) => ({
      ...c,
      durationHours: Number(c.durationHours),
      specialties: c.courseSpecialties.map((cs) => cs.specialty),
    }));
  }

  async getOrgCourse(orgId: string, courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, organizationId: orgId, deletedAt: null },
      include: {
        courseSpecialties: {
          include: {
            specialty: { select: { id: true, code: true, title: true } },
          },
        },
        lessons: {
          where: { deletedAt: null },
          orderBy: [{ moduleOrder: 'asc' }, { orderIndex: 'asc' }],
          include: {
            assignment: {
              where: { deletedAt: null },
              include: {
                rubrics: {
                  where: { isActive: true },
                  orderBy: { version: 'desc' },
                  take: 1,
                  include: { criteria: { orderBy: { orderIndex: 'asc' } } },
                },
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found in this organization');
    }

    return {
      ...course,
      durationHours: Number(course.durationHours),
      lessons: course.lessons.map(({ assignment, ...lesson }) => {
        const rubric = assignment?.rubrics[0];
        return {
          ...lesson,
          imageUrls: lesson.imageUrls.map(normalizeLessonImage),
          attachments: Array.isArray(lesson.attachmentsJson) ? lesson.attachmentsJson : [],
          assignment: assignment
            ? {
                ...assignment,
                maxScore: Number(assignment.maxScore),
                passingScore: Number(assignment.passingScore),
                rubric: rubric
                  ? {
                      ...rubric,
                      criteria: rubric.criteria.map((criterion) => ({
                        ...criterion,
                        maxScore: Number(criterion.maxScore),
                      })),
                    }
                  : null,
              }
            : null,
        };
      }),
    };
  }

  async createOrgCourse(orgId: string, actorUserId: string, dto: CreateCourseDto) {
    return this.prisma.$transaction(async (tx) => {
      const course = await tx.course.create({
        data: {
          organizationId: orgId,
          title: dto.title,
          shortDescription: dto.shortDescription,
          level: dto.level,
          durationHours: new Prisma.Decimal(dto.durationHours.toFixed(1)),
          skillTags: dto.skillTags as Prisma.InputJsonValue,
          hasCertificate: dto.hasCertificate,
          isProTrial: dto.isProTrial,
          deliveryFormat: dto.deliveryFormat,
          status: 'DRAFT',
          createdByUserId: actorUserId,
        },
      });

      if (dto.specialtyIds && dto.specialtyIds.length > 0) {
        const validSpecs = await tx.specialty.findMany({
          where: { id: { in: dto.specialtyIds }, deletedAt: null },
          select: { id: true },
        });
        if (validSpecs.length > 0) {
          await tx.courseSpecialty.createMany({
            data: validSpecs.map((s) => ({
              courseId: course.id,
              specialtyId: s.id,
            })),
            skipDuplicates: true,
          });
        }
      }

      return {
        ...course,
        durationHours: Number(course.durationHours),
      };
    });
  }

  async updateOrgCourse(orgId: string, courseId: string, dto: UpdateCourseDto) {
    const existing = await this.prisma.course.findFirst({
      where: { id: courseId, organizationId: orgId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Course not found in this organization');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.course.update({
        where: { id: existing.id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.shortDescription !== undefined ? { shortDescription: dto.shortDescription } : {}),
          ...(dto.level !== undefined ? { level: dto.level } : {}),
          ...(dto.durationHours !== undefined
            ? { durationHours: new Prisma.Decimal(dto.durationHours.toFixed(1)) }
            : {}),
          ...(dto.skillTags !== undefined
            ? { skillTags: dto.skillTags as Prisma.InputJsonValue }
            : {}),
          ...(dto.hasCertificate !== undefined ? { hasCertificate: dto.hasCertificate } : {}),
          ...(dto.isProTrial !== undefined ? { isProTrial: dto.isProTrial } : {}),
          ...(dto.deliveryFormat !== undefined ? { deliveryFormat: dto.deliveryFormat } : {}),
        },
      });

      if (dto.specialtyIds !== undefined) {
        await tx.courseSpecialty.deleteMany({
          where: { courseId: existing.id },
        });
        if (dto.specialtyIds.length > 0) {
          await tx.courseSpecialty.createMany({
            data: dto.specialtyIds.map((specialtyId) => ({
              courseId: existing.id,
              specialtyId,
            })),
            skipDuplicates: true,
          });
        }
      }

      return {
        ...updated,
        durationHours: Number(updated.durationHours),
      };
    });
  }

  async deleteOrgCourse(orgId: string, courseId: string) {
    const existing = await this.prisma.course.findFirst({
      where: { id: courseId, organizationId: orgId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Course not found in this organization');
    }

    await this.prisma.course.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });

    return { id: existing.id, deleted: true };
  }

  async publishOrgCourse(orgId: string, courseId: string, actorUserId: string) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, organizationId: orgId, deletedAt: null },
      include: {
        _count: {
          select: {
            lessons: { where: { deletedAt: null } },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found in this organization');
    }

    if (course._count.lessons === 0) {
      throw new BadRequestException('Cannot publish a course with zero active lessons');
    }

    const now = new Date();
    const published = await this.prisma.course.update({
      where: { id: course.id },
      data: {
        status: 'PUBLISHED',
        publishedAt: course.publishedAt ?? now,
      },
    });

    await this.auditService.log({
      actorUserId,
      organizationId: orgId,
      action: 'COURSE_PUBLISHED',
      entityType: 'Course',
      entityId: published.id,
      metadata: { title: published.title, isProTrial: published.isProTrial },
    });

    return {
      ...published,
      durationHours: Number(published.durationHours),
    };
  }

  async unpublishOrgCourse(orgId: string, courseId: string, actorUserId: string) {
    const where = { id: courseId, organizationId: orgId, deletedAt: null };
    const select = { id: true, status: true, updatedAt: true } as const;
    const [changed] = await this.prisma.course.updateManyAndReturn({
      where: { ...where, status: 'PUBLISHED' },
      data: { status: 'DRAFT', publishedAt: null },
      select,
    });
    if (changed) {
      await this.auditService.log({
        actorUserId,
        organizationId: orgId,
        action: 'COURSE_UNPUBLISHED',
        entityType: 'Course',
        entityId: courseId,
      });
      return changed;
    }

    const course = await this.prisma.course.findFirst({ where, select });
    if (!course) throw new NotFoundException('Course not found in this organization');
    if (course.status !== 'DRAFT') {
      throw new ConflictException('Only a published course can be unpublished');
    }
    return course;
  }

  async listOrgCourseModules(orgId: string, courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, organizationId: orgId, deletedAt: null },
      select: {
        id: true,
        title: true,
        lessons: {
          where: { deletedAt: null },
          orderBy: [{ moduleOrder: 'asc' }, { orderIndex: 'asc' }],
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found in this organization');
    }

    const modulesMap = new Map<
      number,
      { moduleOrder: number; moduleTitle: string; lessonsCount: number }
    >();
    for (const lesson of course.lessons) {
      const m = modulesMap.get(lesson.moduleOrder) ?? {
        moduleOrder: lesson.moduleOrder,
        moduleTitle: lesson.moduleTitle ?? `Модуль ${lesson.moduleOrder}`,
        lessonsCount: 0,
      };
      m.lessonsCount += 1;
      modulesMap.set(lesson.moduleOrder, m);
    }

    return Array.from(modulesMap.values()).sort((a, b) => a.moduleOrder - b.moduleOrder);
  }

  async upsertOrgCourseModule(orgId: string, courseId: string, dto: UpsertModuleDto) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, organizationId: orgId, deletedAt: null },
      select: { id: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found in this organization');
    }

    const updated = await this.prisma.lesson.updateMany({
      where: {
        courseId: course.id,
        moduleOrder: dto.moduleOrder,
        deletedAt: null,
      },
      data: {
        moduleTitle: dto.moduleTitle,
      },
    });

    return {
      courseId: course.id,
      moduleOrder: dto.moduleOrder,
      moduleTitle: dto.moduleTitle,
      updatedLessonsCount: updated.count,
    };
  }

  async deleteOrgCourseModule(orgId: string, courseId: string, moduleOrder: number) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, organizationId: orgId, deletedAt: null },
      select: { id: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found in this organization');
    }

    const result = await this.prisma.lesson.updateMany({
      where: {
        courseId: course.id,
        moduleOrder,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
      },
    });

    return {
      courseId: course.id,
      moduleOrder,
      deletedLessonsCount: result.count,
    };
  }

  async createOrgLesson(orgId: string, courseId: string, dto: CreateLessonDto) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, organizationId: orgId, deletedAt: null },
      select: { id: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found in this organization');
    }

    const existingOrderConflict = await this.prisma.lesson.findFirst({
      where: {
        courseId: course.id,
        orderIndex: dto.orderIndex,
        deletedAt: null,
      },
      select: { id: true },
    });

    let safeOrderIndex = dto.orderIndex;
    if (existingOrderConflict) {
      const highest = await this.prisma.lesson.aggregate({
        where: {
          courseId: course.id,
          deletedAt: null,
        },
        _max: { orderIndex: true },
      });
      safeOrderIndex = Math.max(dto.orderIndex, (highest._max.orderIndex ?? 0) + 1);
    }

    const created = await this.prisma.lesson.create({
      data: {
        courseId: course.id,
        moduleOrder: dto.moduleOrder,
        moduleTitle: dto.moduleTitle ?? null,
        orderIndex: safeOrderIndex,
        title: dto.title,
        type: dto.type,
        durationMinutes: dto.durationMinutes,
        description: dto.description ?? null,
        theoryMarkdown: dto.theoryMarkdown ?? null,
        videoUrl: dto.videoUrl ?? null,
        videoTranscript: dto.videoTranscript ?? null,
        checklistItems:
          dto.checklistItems !== undefined && dto.checklistItems !== null
            ? (dto.checklistItems as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        imageUrls: dto.imageUrls ?? [],
        attachmentsJson:
          dto.attachments !== undefined && dto.attachments !== null
            ? (dto.attachments as Prisma.InputJsonValue)
            : Prisma.JsonNull,
      },
    });

    return {
      ...created,
      attachments: Array.isArray(created.attachmentsJson) ? created.attachmentsJson : [],
    };
  }

  async updateOrgLesson(orgId: string, lessonId: string, dto: UpdateLessonDto) {
    const lesson = await this.prisma.lesson.findFirst({
      where: {
        id: lessonId,
        deletedAt: null,
        course: { organizationId: orgId, deletedAt: null },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found in this organization');
    }

    const updateData = {
      ...(dto.moduleOrder !== undefined ? { moduleOrder: dto.moduleOrder } : {}),
      ...(dto.moduleTitle !== undefined ? { moduleTitle: dto.moduleTitle } : {}),
      ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.type !== undefined ? { type: dto.type } : {}),
      ...(dto.durationMinutes !== undefined ? { durationMinutes: dto.durationMinutes } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.theoryMarkdown !== undefined ? { theoryMarkdown: dto.theoryMarkdown } : {}),
      ...(dto.videoUrl !== undefined ? { videoUrl: dto.videoUrl } : {}),
      ...(dto.videoTranscript !== undefined ? { videoTranscript: dto.videoTranscript } : {}),
      ...(dto.checklistItems !== undefined
        ? {
            checklistItems:
              dto.checklistItems === null
                ? Prisma.JsonNull
                : (dto.checklistItems as Prisma.InputJsonValue),
          }
        : {}),
      ...(dto.imageUrls !== undefined ? { imageUrls: dto.imageUrls } : {}),
      ...(dto.attachments !== undefined
        ? {
            attachmentsJson:
              dto.attachments === null
                ? Prisma.JsonNull
                : (dto.attachments as Prisma.InputJsonValue),
          }
        : {}),
    };

    const updated =
      dto.orderIndex !== undefined && dto.orderIndex !== lesson.orderIndex
        ? await this.prisma.$transaction(async (tx) => {
            const occupant = await tx.lesson.findFirst({
              where: {
                courseId: lesson.courseId,
                orderIndex: dto.orderIndex,
                deletedAt: null,
                id: { not: lesson.id },
              },
              select: { id: true },
            });

            if (occupant) {
              const highest = await tx.lesson.aggregate({
                where: { courseId: lesson.courseId, deletedAt: null },
                _max: { orderIndex: true },
              });
              const tempOrder = (highest._max.orderIndex ?? 0) + 1;
              await tx.lesson.update({
                where: { id: occupant.id },
                data: { orderIndex: tempOrder },
              });
              const moved = await tx.lesson.update({
                where: { id: lesson.id },
                data: updateData,
              });
              await tx.lesson.update({
                where: { id: occupant.id },
                data: { orderIndex: lesson.orderIndex },
              });
              return moved;
            }

            return tx.lesson.update({
              where: { id: lesson.id },
              data: updateData,
            });
          })
        : await this.prisma.lesson.update({
            where: { id: lesson.id },
            data: updateData,
          });

    return {
      ...updated,
      attachments: Array.isArray(updated.attachmentsJson) ? updated.attachmentsJson : [],
    };
  }

  async deleteOrgLesson(orgId: string, lessonId: string) {
    const lesson = await this.prisma.lesson.findFirst({
      where: {
        id: lessonId,
        deletedAt: null,
        course: { organizationId: orgId, deletedAt: null },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found in this organization');
    }

    await this.prisma.lesson.update({
      where: { id: lesson.id },
      data: { deletedAt: new Date() },
    });

    return { id: lesson.id, deleted: true };
  }

  async createOrgAssignment(orgId: string, courseId: string, dto: CreateAssignmentDto) {
    if (dto.passingScore > dto.maxScore) {
      throw new BadRequestException('passingScore cannot exceed maxScore');
    }

    const lesson = await this.prisma.lesson.findFirst({
      where: {
        id: dto.lessonId,
        courseId,
        deletedAt: null,
        course: { organizationId: orgId, deletedAt: null },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found in this organization course');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.assignment.findUnique({ where: { lessonId: lesson.id } });
      if (existing && !existing.deletedAt) {
        throw new ConflictException('Lesson already has an assignment');
      }

      const data = {
        deletedAt: null,
        title: dto.title,
        instructions: dto.instructions,
        evaluationMode: dto.evaluationMode,
        maxScore: new Prisma.Decimal(dto.maxScore.toFixed(2)),
        passingScore: new Prisma.Decimal(dto.passingScore.toFixed(2)),
        allowFileUpload: dto.allowFileUpload,
        autoTestSchema:
          dto.autoTestSchema !== undefined && dto.autoTestSchema !== null
            ? (dto.autoTestSchema as Prisma.InputJsonValue)
            : Prisma.JsonNull,
      };
      const assignment = existing
        ? await tx.assignment.update({ where: { id: existing.id, deletedAt: { not: null } }, data })
        : await tx.assignment.create({ data: { ...data, courseId, lessonId: lesson.id } });

      const previousVersion = existing
        ? await tx.rubric.aggregate({
            where: { assignmentId: assignment.id },
            _max: { version: true },
          })
        : null;
      if (existing) {
        await tx.rubric.updateMany({
          where: { assignmentId: assignment.id, isActive: true },
          data: { isActive: false },
        });
      }

      let createdRubric = null;
      if (dto.rubric) {
        createdRubric = await tx.rubric.create({
          data: {
            assignmentId: assignment.id,
            version: (previousVersion?._max.version ?? 0) + 1,
            aiSystemPrompt: dto.rubric.aiSystemPrompt ?? null,
            isActive: true,
            criteria: {
              create: dto.rubric.criteria.map((c) => ({
                orderIndex: c.orderIndex,
                title: c.title,
                description: c.description,
                maxScore: new Prisma.Decimal(c.maxScore.toFixed(2)),
              })),
            },
          },
          include: { criteria: true },
        });
      }

      return {
        ...assignment,
        maxScore: Number(assignment.maxScore),
        passingScore: Number(assignment.passingScore),
        rubric: createdRubric
          ? {
              ...createdRubric,
              criteria: createdRubric.criteria.map((criterion) => ({
                ...criterion,
                maxScore: Number(criterion.maxScore),
              })),
            }
          : null,
      };
    });
  }

  async updateOrgAssignment(orgId: string, assignmentId: string, dto: UpdateAssignmentDto) {
    const existing = await this.prisma.assignment.findFirst({
      where: {
        id: assignmentId,
        deletedAt: null,
        course: { organizationId: orgId, deletedAt: null },
      },
      include: {
        rubrics: {
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Assignment not found in this organization');
    }

    const nextMax = dto.maxScore ?? Number(existing.maxScore);
    const nextPass = dto.passingScore ?? Number(existing.passingScore);
    if (nextPass > nextMax) {
      throw new BadRequestException('passingScore cannot exceed maxScore');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.assignment.update({
        where: { id: existing.id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.instructions !== undefined ? { instructions: dto.instructions } : {}),
          ...(dto.evaluationMode !== undefined ? { evaluationMode: dto.evaluationMode } : {}),
          ...(dto.maxScore !== undefined
            ? { maxScore: new Prisma.Decimal(dto.maxScore.toFixed(2)) }
            : {}),
          ...(dto.passingScore !== undefined
            ? { passingScore: new Prisma.Decimal(dto.passingScore.toFixed(2)) }
            : {}),
          ...(dto.allowFileUpload !== undefined ? { allowFileUpload: dto.allowFileUpload } : {}),
          ...(dto.autoTestSchema !== undefined
            ? {
                autoTestSchema:
                  dto.autoTestSchema === null
                    ? Prisma.JsonNull
                    : (dto.autoTestSchema as Prisma.InputJsonValue),
              }
            : {}),
        },
      });

      if (dto.rubric) {
        await tx.rubric.updateMany({
          where: { assignmentId: existing.id, isActive: true },
          data: { isActive: false },
        });

        const nextVersion = (existing.rubrics[0]?.version ?? 0) + 1;
        await tx.rubric.create({
          data: {
            assignmentId: existing.id,
            version: nextVersion,
            aiSystemPrompt: dto.rubric.aiSystemPrompt ?? null,
            isActive: true,
            criteria: {
              create: dto.rubric.criteria.map((c) => ({
                orderIndex: c.orderIndex,
                title: c.title,
                description: c.description,
                maxScore: new Prisma.Decimal(c.maxScore.toFixed(2)),
              })),
            },
          },
        });
      }

      return {
        ...updated,
        maxScore: Number(updated.maxScore),
        passingScore: Number(updated.passingScore),
      };
    });
  }

  async deleteOrgAssignment(orgId: string, assignmentId: string) {
    const existing = await this.prisma.assignment.findFirst({
      where: {
        id: assignmentId,
        deletedAt: null,
        course: { organizationId: orgId, deletedAt: null },
      },
    });

    if (!existing) {
      throw new NotFoundException('Assignment not found in this organization');
    }

    await this.prisma.assignment.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    return { id: existing.id, deleted: true };
  }

  // ===========================================================================
  // TEACHER REVIEWER ENDPOINTS (SUBMISSION QUEUE, EVALUATION, CERTIFICATES)
  // ===========================================================================

  async listOrgSubmissions(orgId: string, query: ListOrgSubmissionsQueryDto) {
    const pagination = parsePagination(query, 20, 100);
    const where: Prisma.AssignmentSubmissionWhereInput = {
      organizationId: orgId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.assignmentId ? { assignmentId: query.assignmentId } : {}),
      ...(query.courseId ? { assignment: { courseId: query.courseId } } : {}),
    };

    const [total, submissions] = await Promise.all([
      this.prisma.assignmentSubmission.count({ where }),
      this.prisma.assignmentSubmission.findMany({
        where,
        orderBy: { submittedAt: 'asc' },
        skip: pagination.skip,
        take: pagination.take,
        include: {
          student: {
            include: {
              user: { select: { id: true, fullName: true, email: true } },
            },
          },
          assignment: {
            select: {
              id: true,
              courseId: true,
              title: true,
              evaluationMode: true,
              maxScore: true,
              passingScore: true,
            },
          },
        },
      }),
    ]);

    return {
      data: submissions.map((s) => ({
        ...s,
        totalScore: s.totalScore !== null ? Number(s.totalScore) : null,
        assignment: {
          ...s.assignment,
          maxScore: Number(s.assignment.maxScore),
          passingScore: Number(s.assignment.passingScore),
        },
      })),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit) as unknown as Record<
        string,
        unknown
      >,
    };
  }

  private getServerLocalDayRange(): { start: Date; end: Date } {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start, end };
  }

  private resolvePreliminaryAiScore(submission: {
    status: string;
    totalScore: Prisma.Decimal | null;
    reviewerUserId: string | null;
    reviewedAt: Date | null;
    rubricScores: Array<{ scoredByType: string; score: Prisma.Decimal }>;
    aiGradingJob: { completedAt: Date | null } | null;
  }): number | null {
    if (
      (submission.status === 'AI_SCORED' || submission.status === 'APPEALED') &&
      submission.totalScore !== null
    ) {
      return Number(submission.totalScore);
    }

    const aiRubricScores = submission.rubricScores.filter(
      (item) => item.scoredByType.toUpperCase() === 'AI',
    );
    if (aiRubricScores.length > 0) {
      const total = aiRubricScores.reduce((sum, item) => sum + Number(item.score), 0);
      return Number(total.toFixed(2));
    }

    if (
      submission.status === 'MANUAL_PENDING' &&
      submission.totalScore !== null &&
      submission.reviewedAt === null &&
      submission.reviewerUserId === null &&
      submission.aiGradingJob?.completedAt != null
    ) {
      return Number(submission.totalScore);
    }

    return null;
  }

  async listOrgReviews(orgId: string, query: ListOrgReviewsQueryDto) {
    const pagination = parsePagination(query, 20, 100);
    const group = query.group ?? 'all';
    const search = query.search?.trim() || undefined;
    const { start: todayStart, end: todayEnd } = this.getServerLocalDayRange();

    const activeTrial = { organizationId: orgId, isProTrial: true, deletedAt: null };
    const scope = {
      organizationId: orgId,
      assignment: { deletedAt: null, course: activeTrial },
    };
    const appeal: Prisma.AssignmentSubmissionWhereInput = {
      OR: [{ status: 'APPEALED' }, { status: 'MANUAL_PENDING', appealReason: { not: null } }],
    };
    const manual: Prisma.AssignmentSubmissionWhereInput = {
      status: { in: ['SUBMITTED', 'MANUAL_PENDING'] },
      NOT: appeal,
    };
    const filters: Record<typeof group, Prisma.AssignmentSubmissionWhereInput> = {
      all: { status: { not: 'DRAFT' } },
      reviewing: manual,
      appeals: appeal,
      ai: { status: { in: ['AI_PENDING', 'AI_SCORED'] } },
      accepted: { status: 'ACCEPTED' },
      revision: { status: 'REVISION_REQUIRED' },
    };
    const where: Prisma.AssignmentSubmissionWhereInput = {
      ...scope,
      AND: [
        filters[group],
        ...(query.courseId ? [{ assignment: { courseId: query.courseId } }] : []),
        ...(search
          ? [
              {
                student: {
                  user: {
                    OR: [
                      { fullName: { contains: search, mode: 'insensitive' as const } },
                      { email: { contains: search, mode: 'insensitive' as const } },
                    ],
                  },
                },
              },
            ]
          : []),
      ],
    };

    const { total, submissions, manualPending, appeals, checkedToday, courses } =
      await this.prisma.$transaction(
        async (tx) => {
          const priority = { AND: [where, appeal] };
          const fetchPage = (
            filter: Prisma.AssignmentSubmissionWhereInput,
            skip: number,
            take: number,
          ) =>
            tx.assignmentSubmission.findMany({
              where: filter,
              skip,
              take,
              orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
              select: {
                id: true,
                status: true,
                submittedAt: true,
                reviewedAt: true,
                totalScore: true,
                reviewerUserId: true,
                appealReason: true,
                student: { select: { user: { select: { fullName: true, email: true } } } },
                assignment: {
                  select: {
                    id: true,
                    courseId: true,
                    title: true,
                    course: { select: { id: true, title: true } },
                  },
                },
                rubricScores: { select: { scoredByType: true, score: true } },
                aiGradingJob: { select: { completedAt: true } },
              },
            });
          const [total, priorityCount, manualPending, appeals, checkedToday, courses] =
            await Promise.all([
              tx.assignmentSubmission.count({ where }),
              tx.assignmentSubmission.count({ where: priority }),
              tx.assignmentSubmission.count({ where: { ...scope, AND: [manual] } }),
              tx.assignmentSubmission.count({ where: { ...scope, AND: [appeal] } }),
              tx.assignmentSubmission.count({
                where: {
                  ...scope,
                  status: { in: ['ACCEPTED', 'REVISION_REQUIRED'] },
                  reviewedAt: { gte: todayStart, lt: todayEnd },
                },
              }),
              tx.course.findMany({
                where: {
                  ...activeTrial,
                  assignments: {
                    some: {
                      deletedAt: null,
                      submissions: {
                        some: { organizationId: orgId, status: { not: 'DRAFT' } },
                      },
                    },
                  },
                },
                select: { id: true, title: true },
                orderBy: { title: 'asc' },
              }),
            ]);
          const priorityTake = Math.min(
            pagination.take,
            Math.max(0, priorityCount - pagination.skip),
          );
          const otherTake = pagination.take - priorityTake;
          const [first, rest] = await Promise.all([
            priorityTake ? fetchPage(priority, pagination.skip, priorityTake) : [],
            otherTake
              ? fetchPage(
                  { AND: [where, { NOT: appeal }] },
                  Math.max(0, pagination.skip - priorityCount),
                  otherTake,
                )
              : [],
          ]);
          return {
            total,
            submissions: [...first, ...rest],
            manualPending,
            appeals,
            checkedToday,
            courses,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      );

    return {
      data: {
        items: submissions.map(({ rubricScores, aiGradingJob, ...submission }) => ({
          ...submission,
          isAppeal:
            submission.status === 'APPEALED' ||
            (submission.status === 'MANUAL_PENDING' && submission.appealReason !== null),
          totalScore: submission.totalScore !== null ? Number(submission.totalScore) : null,
          preliminaryAiScore: this.resolvePreliminaryAiScore({
            status: submission.status,
            totalScore: submission.totalScore,
            reviewerUserId: submission.reviewerUserId,
            reviewedAt: submission.reviewedAt,
            rubricScores,
            aiGradingJob,
          }),
        })),
        stats: {
          manualPending,
          appeals,
          checkedToday,
        },
        courses,
        total,
      },
      meta: buildPaginationMeta(total, pagination.page, pagination.limit) as unknown as Record<
        string,
        unknown
      >,
    };
  }

  async getOrgSubmissionById(orgId: string, submissionId: string) {
    const submission = await this.prisma.assignmentSubmission.findFirst({
      where: {
        id: submissionId,
        organizationId: orgId,
      },
      include: {
        student: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        assignment: {
          include: {
            rubrics: {
              where: { isActive: true },
              orderBy: { version: 'desc' },
              take: 1,
              include: {
                criteria: { orderBy: { orderIndex: 'asc' } },
              },
            },
          },
        },
        rubricScores: true,
        messages: {
          orderBy: { createdAt: 'asc' },
          include: {
            sender: { select: { id: true, fullName: true, role: true } },
          },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found in this organization');
    }

    const attachmentIds = Array.isArray(submission.attachmentFileIds)
      ? submission.attachmentFileIds.filter(
          (id): id is string =>
            typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id),
        )
      : [];
    const files = attachmentIds.length
      ? await this.prisma.fileAsset.findMany({
          where: {
            id: { in: attachmentIds },
            ownerUserId: submission.studentId,
            storageKey: { startsWith: 'assignment_attachment/' },
            status: 'UPLOADED',
            deletedAt: null,
          },
          select: { id: true, originalFilename: true, mimeType: true, sizeBytes: true },
        })
      : [];

    return {
      ...submission,
      attachments: files.map((file) => ({ ...file, sizeBytes: Number(file.sizeBytes) })),
      totalScore: submission.totalScore !== null ? Number(submission.totalScore) : null,
    };
  }

  async evaluateOrgSubmission(
    orgId: string,
    submissionId: string,
    reviewerUserId: string,
    dto: EvaluateSubmissionDto,
  ) {
    const submission = await this.prisma.assignmentSubmission.findFirst({
      where: {
        id: submissionId,
        organizationId: orgId,
      },
      include: {
        assignment: {
          include: {
            course: true,
            rubrics: {
              where: { isActive: true },
              orderBy: { version: 'desc' },
              take: 1,
              include: {
                criteria: true,
              },
            },
          },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found in this organization');
    }

    if (
      !(['SUBMITTED', 'MANUAL_PENDING', 'AI_SCORED', 'APPEALED'] as SubmissionStatus[]).includes(
        submission.status,
      )
    ) {
      throw new ConflictException('Submission is not awaiting review');
    }

    const assignmentMaxScore = Number(submission.assignment.maxScore);
    const activeRubric = submission.assignment.rubrics[0] ?? null;
    const criterionById = new Map(
      (activeRubric?.criteria ?? []).map((c) => [c.id, Number(c.maxScore)]),
    );

    let computedTotalScore = dto.totalScore ?? 0;

    if (dto.rubricScores && dto.rubricScores.length > 0) {
      let rubricSum = 0;
      for (const item of dto.rubricScores) {
        const criterionMax = criterionById.get(item.criterionId);
        if (criterionMax === undefined) {
          throw new BadRequestException(
            `Criterion ${item.criterionId} does not belong to active rubric`,
          );
        }
        if (item.score < 0 || item.score > criterionMax) {
          throw new BadRequestException(
            `Score ${item.score} exceeds rubric bounds [0, ${criterionMax}] for criterion ${item.criterionId}`,
          );
        }
        rubricSum += item.score;
      }
      if (dto.totalScore === undefined) {
        computedTotalScore = Math.round(rubricSum * 100) / 100;
      }
    }

    if (computedTotalScore < 0 || computedTotalScore > assignmentMaxScore) {
      throw new BadRequestException(
        `totalScore ${computedTotalScore} is out of assignment bounds [0, ${assignmentMaxScore}]`,
      );
    }

    const now = new Date();

    const evaluated = await this.prisma.$transaction(async (tx) => {
      const changed = await tx.assignmentSubmission.updateMany({
        where: { id: submission.id, status: submission.status },
        data: {
          status: dto.decision,
          totalScore: new Prisma.Decimal(computedTotalScore.toFixed(2)),
          feedbackComment: dto.feedbackComment,
          reviewerUserId,
          reviewedAt: now,
        },
      });

      if (!changed.count) throw new ConflictException('Submission status has changed');

      if (dto.rubricScores && dto.rubricScores.length > 0) {
        for (const item of dto.rubricScores) {
          await tx.submissionRubricScore.upsert({
            where: {
              submissionId_criterionId_scoredByType: {
                submissionId: submission.id,
                criterionId: item.criterionId,
                scoredByType: 'HUMAN',
              },
            },
            update: {
              score: new Prisma.Decimal(item.score.toFixed(2)),
              comment: item.comment,
            },
            create: {
              submissionId: submission.id,
              criterionId: item.criterionId,
              scoredByType: 'HUMAN',
              score: new Prisma.Decimal(item.score.toFixed(2)),
              comment: item.comment,
            },
          });
        }
      }

      const updatedSub = await tx.assignmentSubmission.findUniqueOrThrow({
        where: { id: submission.id },
        include: { rubricScores: true },
      });

      let certificate = null;

      if (dto.decision === 'ACCEPTED') {
        const enrollment = await tx.courseEnrollment.upsert({
          where: {
            studentId_courseId: {
              studentId: submission.studentId,
              courseId: submission.assignment.courseId,
            },
          },
          update: {},
          create: {
            studentId: submission.studentId,
            courseId: submission.assignment.courseId,
            status: 'IN_PROGRESS',
            progressPercent: 0,
          },
        });

        await tx.lessonCompletion.upsert({
          where: {
            enrollmentId_lessonId: {
              enrollmentId: enrollment.id,
              lessonId: submission.assignment.lessonId,
            },
          },
          update: {},
          create: {
            enrollmentId: enrollment.id,
            lessonId: submission.assignment.lessonId,
            studentId: submission.studentId,
            completedAt: now,
          },
        });

        await this.gamificationService.awardXpInTransaction(tx, {
          studentId: submission.studentId,
          amount: 100,
          sourceType: 'ASSIGNMENT',
          sourceId: submission.assignmentId,
          description: `Практическая работа принята: ${submission.assignment.title}`,
          now,
        });

        const progressState = await this.recomputeCourseProgressAndCertificateInTx(tx, {
          enrollmentId: enrollment.id,
          studentId: submission.studentId,
          course: submission.assignment.course,
          now,
        });
        certificate = progressState.certificate;
      }

      return {
        submission: {
          ...updatedSub,
          totalScore: updatedSub.totalScore !== null ? Number(updatedSub.totalScore) : null,
        },
        certificate,
      };
    });

    await this.auditService.log({
      actorUserId: reviewerUserId,
      organizationId: orgId,
      action: 'SUBMISSION_EVALUATED',
      entityType: 'AssignmentSubmission',
      entityId: submission.id,
      metadata: {
        decision: dto.decision,
        totalScore: computedTotalScore,
        certificateIssued: Boolean(evaluated.certificate),
      },
    });

    return evaluated;
  }

  private assertCanAccessSubmission(
    user: AuthenticatedUser,
    studentId: string,
    organizationId: string,
  ): void {
    if (user.role === 'PLATFORM_ADMIN') {
      return;
    }

    if (user.role === 'STUDENT' && user.id === studentId) {
      return;
    }

    if (user.role === 'ORG_MEMBER') {
      const hasOrgAccess = (user.memberships ?? []).some(
        (m) =>
          m.organizationId === organizationId &&
          m.status === 'ACTIVE' &&
          (m.subRole === 'TEACHER_REVIEWER' ||
            m.subRole === 'ORG_ADMIN' ||
            m.subRole === 'METHODIST'),
      );
      if (hasOrgAccess) {
        return;
      }
    }

    throw new ForbiddenException('Access denied to this submission');
  }

  private async recomputeCourseProgressAndCertificateInTx(
    tx: Prisma.TransactionClient,
    params: {
      enrollmentId: string;
      studentId: string;
      course: {
        id: string;
        organizationId: string;
        title: string;
        hasCertificate: boolean;
      };
      now: Date;
    },
  ) {
    const [activeLessons, completions, acceptedSubmissions] = await Promise.all([
      tx.lesson.findMany({
        where: { courseId: params.course.id, deletedAt: null },
        select: {
          id: true,
          assignment: {
            where: { deletedAt: null },
            select: { id: true },
          },
        },
      }),
      tx.lessonCompletion.findMany({
        where: { enrollmentId: params.enrollmentId },
        select: { lessonId: true },
      }),
      tx.assignmentSubmission.findMany({
        where: {
          studentId: params.studentId,
          status: 'ACCEPTED',
          assignment: { courseId: params.course.id, deletedAt: null },
        },
        select: { assignmentId: true },
      }),
    ]);

    const completedLessonIds = new Set(completions.map((c) => c.lessonId));
    const acceptedAssignmentIds = new Set(acceptedSubmissions.map((s) => s.assignmentId));

    let satisfiedLessons = 0;
    for (const lesson of activeLessons) {
      const lessonDone = completedLessonIds.has(lesson.id);
      const assignmentDone = lesson.assignment
        ? acceptedAssignmentIds.has(lesson.assignment.id)
        : true;
      if (lessonDone && assignmentDone) {
        satisfiedLessons += 1;
      }
    }

    const totalLessons = activeLessons.length;
    const progressPercent =
      totalLessons > 0 ? Math.min(100, Math.round((satisfiedLessons / totalLessons) * 100)) : 0;
    const isCompleted = totalLessons > 0 && satisfiedLessons === totalLessons;

    const updatedEnrollment = await tx.courseEnrollment.update({
      where: { id: params.enrollmentId },
      data: {
        progressPercent,
        status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
        ...(isCompleted ? { completedAt: params.now } : {}),
      },
    });

    let certificate = null;
    let certificateXpAdded = 0;

    if (isCompleted && params.course.hasCertificate) {
      const existingCert = await tx.certificate.findUnique({
        where: { enrollmentId: params.enrollmentId },
      });

      if (existingCert) {
        certificate = existingCert;
      } else {
        const suffix = randomBytes(4).toString('hex').toUpperCase();
        const certNumber = `GUAP-${params.now.getUTCFullYear()}-${suffix}`;
        certificate = await tx.certificate.create({
          data: {
            enrollmentId: params.enrollmentId,
            studentId: params.studentId,
            courseId: params.course.id,
            organizationId: params.course.organizationId,
            certificateNumber: certNumber,
            issuedAt: params.now,
          },
        });

        const certXp = await this.gamificationService.awardXpInTransaction(tx, {
          studentId: params.studentId,
          amount: 150,
          sourceType: 'CERTIFICATE',
          sourceId: certificate.id,
          description: `Сертификат выдан: ${params.course.title}`,
          triggerEvents: ['certificate_issued'],
          now: params.now,
        });
        certificateXpAdded = certXp.xpAdded;
      }
    }

    return {
      enrollment: updatedEnrollment,
      certificate,
      certificateXpAdded,
    };
  }
}
