import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DiagnosticQuestionCategory,
  DiagnosticQuestionType,
  Prisma,
  SkillKind,
  UserRole,
} from '@prisma/client';
import { buildPaginationMeta, parsePagination } from '../../common';
import { PrismaService } from '../../database/prisma.service';
import { GamificationService } from '../gamification/gamification.service';
import type { CreateAttemptDto, ListQuestionsQueryDto, SubmitAnswerDto } from './diagnostics.dto';

export interface DbSkillInfo {
  id: string;
  code: string;
  name: string;
  kind: SkillKind;
  category: string;
}

export interface DbOptionWeightEntry {
  skillId: string;
  weight: Prisma.Decimal | number | string;
  skill: DbSkillInfo;
}

export interface DbDiagnosticOptionWithWeights {
  id: string;
  orderIndex: number;
  label: string;
  weights: DbOptionWeightEntry[];
}

export interface DbDiagnosticQuestionForScoring {
  id: string;
  type: DiagnosticQuestionType;
  category: DiagnosticQuestionCategory;
  scaleMin: number | null;
  scaleMax: number | null;
  primarySkill: DbSkillInfo | null;
  options: DbDiagnosticOptionWithWeights[];
}

export interface DbDiagnosticAnswerRecord {
  questionId: string;
  selectedOptionIds: Prisma.JsonValue;
  scaleValue: number | null;
}

export interface DbSpecialtyForScoring {
  id: string;
  code: string;
  title: string;
  directionName: string | null;
  keySkills: Prisma.JsonValue;
}

export interface DbTrialForScoring {
  id: string;
  skillTags: Prisma.JsonValue;
  courseSpecialties: Array<{ specialtyId: string }>;
}

export interface ComputedHardSkillScore {
  skillId: string;
  code: string;
  name: string;
  category: string;
  score: number;
}

export interface ComputedSoftSkillScore {
  skillId: string;
  code: string;
  name: string;
  category: string;
  score: number;
  levelLabel: 'Высокий' | 'Уверенный' | 'Базовый';
}

export interface ComputedDirectionScore {
  direction: string;
  score: number;
  skillCount: number;
}

export interface ComputedSpecialtyScore {
  specialtyId: string;
  code: string;
  title: string;
  directionName: string | null;
  matchScore: number;
  matchingSkills: string[];
  gapSkills: string[];
}

export interface ComputedDiagnosticScoringResult {
  hardSkillScores: ComputedHardSkillScore[];
  softSkillScores: ComputedSoftSkillScore[];
  directionScores: ComputedDirectionScore[];
  specialtyScores: ComputedSpecialtyScore[];
  dominantTracks: string[];
  recommendedSpecialtyIds: string[];
  recommendedTrialIds: string[];
  summary: string;
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

function softSkillLabel(score: number): 'Высокий' | 'Уверенный' | 'Базовый' {
  if (score >= 75) {
    return 'Высокий';
  }
  if (score >= 45) {
    return 'Уверенный';
  }
  return 'Базовый';
}

function extractStringArray(json: Prisma.JsonValue): string[] {
  if (!Array.isArray(json)) {
    return [];
  }
  return json.filter((item): item is string => typeof item === 'string');
}

/**
 * Pure deterministic diagnostic scoring engine driven strictly by DB QuestionWeightMatrix rows.
 */
export function computeDiagnosticScoresFromDbMatrix(params: {
  questions: readonly DbDiagnosticQuestionForScoring[];
  answers: readonly DbDiagnosticAnswerRecord[];
  specialties: readonly DbSpecialtyForScoring[];
  trials?: readonly DbTrialForScoring[];
}): ComputedDiagnosticScoringResult {
  const questionById = new Map(params.questions.map((q) => [q.id, q]));
  const skillAccumulator = new Map<
    string,
    { skill: DbSkillInfo; earned: number; maxPossible: number }
  >();

  const recordContribution = (skill: DbSkillInfo, earned: number, maxPossible: number) => {
    if (maxPossible <= 0) {
      return;
    }
    const existing = skillAccumulator.get(skill.id);
    if (existing) {
      existing.earned += earned;
      existing.maxPossible += maxPossible;
    } else {
      skillAccumulator.set(skill.id, {
        skill,
        earned,
        maxPossible,
      });
    }
  };

  for (const answer of params.answers) {
    const question = questionById.get(answer.questionId);
    if (!question) {
      continue;
    }

    if (question.type === 'SCALE') {
      if (question.primarySkill && answer.scaleValue !== null) {
        const min = question.scaleMin ?? 1;
        const max = question.scaleMax ?? 5;
        const clampedVal = Math.min(max, Math.max(min, answer.scaleValue));
        const normalized = max > min ? ((clampedVal - min) / (max - min)) * 100 : 100;
        recordContribution(question.primarySkill, normalized, 100);
      }
      continue;
    }

    const selectedSet = new Set(extractStringArray(answer.selectedOptionIds));
    const maxWeightBySkillId = new Map<string, { skill: DbSkillInfo; maxWeight: number }>();
    const earnedWeightBySkillId = new Map<string, number>();

    for (const option of question.options) {
      const isSelected = selectedSet.has(option.id);
      for (const entry of option.weights) {
        const numericWeight = Number(entry.weight);
        if (!Number.isFinite(numericWeight)) {
          continue;
        }

        const prevMax = maxWeightBySkillId.get(entry.skillId)?.maxWeight ?? 0;
        if (question.type === 'MULTI') {
          maxWeightBySkillId.set(entry.skillId, {
            skill: entry.skill,
            maxWeight: prevMax + Math.max(0, numericWeight),
          });
        } else if (numericWeight > prevMax) {
          maxWeightBySkillId.set(entry.skillId, {
            skill: entry.skill,
            maxWeight: numericWeight,
          });
        }

        if (isSelected) {
          earnedWeightBySkillId.set(
            entry.skillId,
            (earnedWeightBySkillId.get(entry.skillId) ?? 0) + numericWeight,
          );
        }
      }
    }

    for (const [skillId, meta] of maxWeightBySkillId.entries()) {
      if (meta.maxWeight > 0) {
        const earned = Math.max(0, earnedWeightBySkillId.get(skillId) ?? 0);
        recordContribution(meta.skill, earned, meta.maxWeight);
      }
    }
  }

  const hardSkillScores: ComputedHardSkillScore[] = [];
  const softSkillScores: ComputedSoftSkillScore[] = [];
  const scoreByKey = new Map<string, number>();

  for (const { skill, earned, maxPossible } of skillAccumulator.values()) {
    const normalizedScore = maxPossible > 0 ? clampPercent((earned / maxPossible) * 100) : 0;
    scoreByKey.set(skill.code.toUpperCase(), normalizedScore);
    scoreByKey.set(skill.name.toLowerCase(), normalizedScore);

    if (skill.kind === 'HARD') {
      hardSkillScores.push({
        skillId: skill.id,
        code: skill.code,
        name: skill.name,
        category: skill.category,
        score: normalizedScore,
      });
    } else {
      softSkillScores.push({
        skillId: skill.id,
        code: skill.code,
        name: skill.name,
        category: skill.category,
        score: normalizedScore,
        levelLabel: softSkillLabel(normalizedScore),
      });
    }
  }

  hardSkillScores.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code));
  softSkillScores.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code));

  const directionGroups = new Map<string, { sum: number; count: number }>();
  for (const hardSkill of hardSkillScores) {
    const group = directionGroups.get(hardSkill.category) ?? { sum: 0, count: 0 };
    group.sum += hardSkill.score;
    group.count += 1;
    directionGroups.set(hardSkill.category, group);
  }

  const directionScores: ComputedDirectionScore[] = Array.from(directionGroups.entries())
    .map(([direction, stats]) => ({
      direction,
      score: stats.count > 0 ? clampPercent(stats.sum / stats.count) : 0,
      skillCount: stats.count,
    }))
    .sort((a, b) => b.score - a.score || a.direction.localeCompare(b.direction));

  const specialtyScores: ComputedSpecialtyScore[] = params.specialties
    .map((spec) => {
      const requiredSkills = extractStringArray(spec.keySkills);
      const matchingSkills: string[] = [];
      const gapSkills: string[] = [];
      let total = 0;

      for (const reqSkill of requiredSkills) {
        const lookupScore =
          scoreByKey.get(reqSkill.toUpperCase()) ?? scoreByKey.get(reqSkill.toLowerCase()) ?? 0;
        total += lookupScore;
        if (lookupScore >= 55) {
          matchingSkills.push(reqSkill);
        } else {
          gapSkills.push(reqSkill);
        }
      }

      const matchScore =
        requiredSkills.length > 0 ? clampPercent(total / requiredSkills.length) : 0;

      return {
        specialtyId: spec.id,
        code: spec.code,
        title: spec.title,
        directionName: spec.directionName,
        matchScore,
        matchingSkills,
        gapSkills,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore || a.code.localeCompare(b.code));

  const dominantTracks =
    directionScores.length > 0
      ? directionScores.slice(0, 3).map((d) => d.direction)
      : hardSkillScores.slice(0, 3).map((s) => s.name);

  const recommendedSpecialtyIds = specialtyScores.slice(0, 3).map((s) => s.specialtyId);
  const topSpecialtySet = new Set(recommendedSpecialtyIds);

  const rankedTrials = (params.trials ?? [])
    .map((trial) => {
      const tags = extractStringArray(trial.skillTags);
      let tagSum = 0;
      for (const tag of tags) {
        tagSum += scoreByKey.get(tag.toUpperCase()) ?? scoreByKey.get(tag.toLowerCase()) ?? 0;
      }
      const avgTagScore = tags.length > 0 ? tagSum / tags.length : 0;
      const specialtyBonus = trial.courseSpecialties.some((cs) =>
        topSpecialtySet.has(cs.specialtyId),
      )
        ? 25
        : 0;
      return {
        id: trial.id,
        rankScore: avgTagScore + specialtyBonus,
      };
    })
    .sort((a, b) => b.rankScore - a.rankScore);

  const recommendedTrialIds = rankedTrials.slice(0, 3).map((t) => t.id);

  const summary =
    dominantTracks.length > 0
      ? `Ведущие направления вашего профиля: ${dominantTracks.join(', ')}.`
      : 'Профиль компетенций рассчитан на основе ваших ответов.';

  return {
    hardSkillScores,
    softSkillScores,
    directionScores,
    specialtyScores,
    dominantTracks,
    recommendedSpecialtyIds,
    recommendedTrialIds,
    summary,
  };
}

@Injectable()
export class DiagnosticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gamificationService: GamificationService,
  ) {}

  async getActiveDiagnostic() {
    const diagnostic = await this.prisma.diagnostic.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      include: {
        questions: {
          where: { isPublished: true },
          orderBy: { orderIndex: 'asc' },
          include: {
            primarySkill: {
              select: { id: true, code: true, name: true, kind: true, category: true },
            },
            options: {
              orderBy: { orderIndex: 'asc' },
              include: {
                weights: {
                  include: {
                    skill: {
                      select: { id: true, code: true, name: true, kind: true, category: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!diagnostic) {
      throw new NotFoundException('Active diagnostic not found');
    }

    return {
      diagnostic: {
        id: diagnostic.id,
        slug: diagnostic.slug,
        title: diagnostic.title,
        description: diagnostic.description,
        methodologySummary: diagnostic.methodologySummary,
        estimatedMinutes: diagnostic.estimatedMinutes,
        version: diagnostic.version,
        questionCount: diagnostic.questions.length,
      },
      questions: diagnostic.questions.map((q) => ({
        id: q.id,
        diagnosticId: q.diagnosticId,
        orderIndex: q.orderIndex,
        category: q.category,
        type: q.type,
        prompt: q.prompt,
        caseContext: q.caseContext,
        scaleMin: q.scaleMin,
        scaleMax: q.scaleMax,
        scaleMinLabel: q.scaleMinLabel,
        scaleMaxLabel: q.scaleMaxLabel,
        primarySkill: q.primarySkill,
        options: q.options.map((opt) => ({
          id: opt.id,
          orderIndex: opt.orderIndex,
          label: opt.label,
          description: opt.description,
          weights: opt.weights.map((entry) => ({
            skillCode: entry.skill.code,
            skillName: entry.skill.name,
            weight: Number(entry.weight),
          })),
        })),
      })),
    };
  }

  async getCurrentAttempt(studentUserId: string) {
    const activeDiagnostic = await this.prisma.diagnostic.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      select: { id: true },
    });

    if (!activeDiagnostic) {
      return null;
    }

    const attempt = await this.prisma.diagnosticAttempt.findFirst({
      where: {
        studentId: studentUserId,
        diagnosticId: activeDiagnostic.id,
        status: { in: ['IN_PROGRESS', 'PAUSED'] },
      },
      orderBy: { startedAt: 'desc' },
      include: {
        answers: {
          orderBy: { answeredAt: 'asc' },
        },
      },
    });

    return attempt ?? null;
  }

  async getStudentSkillProfile(studentUserId: string) {
    const [profile, latestResult, specialties] = await Promise.all([
      this.prisma.studentSkillProfile.findUnique({
        where: { studentId: studentUserId },
      }),
      this.prisma.diagnosticResult.findFirst({
        where: { studentId: studentUserId },
        orderBy: { calculatedAt: 'desc' },
      }),
      this.prisma.specialty.findMany({
        where: { isActive: true, deletedAt: null },
        select: { id: true, code: true, title: true, keySkills: true },
      }),
    ]);

    const snapshot =
      latestResult?.scoresSnapshot && typeof latestResult.scoresSnapshot === 'object'
        ? (latestResult.scoresSnapshot as Record<string, unknown>)
        : null;

    const rawHard = Array.isArray(profile?.hardSkills)
      ? profile.hardSkills
      : Array.isArray(snapshot?.hardSkillScores)
        ? snapshot.hardSkillScores
        : [];

    const rawSoft = Array.isArray(profile?.softSkills)
      ? profile.softSkills
      : Array.isArray(snapshot?.softSkillScores)
        ? snapshot.softSkillScores
        : [];

    const rawDominant = Array.isArray(profile?.dominantTracks)
      ? profile.dominantTracks
      : Array.isArray(latestResult?.dominantTracks)
        ? latestResult.dominantTracks
        : [];

    const resolveSpecialtyTags = (skillCode: string | undefined, skillName: string) => {
      const codeNorm = (skillCode ?? '').trim().toUpperCase();
      const nameNorm = skillName.trim().toLowerCase();
      return specialties
        .filter((spec) => {
          const keys = extractStringArray(spec.keySkills);
          return keys.some((key) => {
            const kUpper = key.trim().toUpperCase();
            const kLower = key.trim().toLowerCase();
            return (codeNorm.length > 0 && kUpper === codeNorm) || kLower === nameNorm;
          });
        })
        .slice(0, 3)
        .map((spec) => ({ code: spec.code, title: spec.title }));
    };

    const normalizeHard = rawHard
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => {
        const name = typeof item.name === 'string' ? item.name : `Навык ${idx + 1}`;
        const code = typeof item.code === 'string' ? item.code : undefined;
        const score = typeof item.score === 'number' ? clampPercent(item.score) : 0;
        return {
          id:
            typeof item.skillId === 'string'
              ? item.skillId
              : typeof item.id === 'string'
                ? item.id
                : `hard-${idx + 1}`,
          code,
          name,
          category: typeof item.category === 'string' ? item.category : 'Инженерная компетенция',
          score,
          levelLabel: softSkillLabel(score),
          specialtyTags: resolveSpecialtyTags(code, name),
        };
      });

    const normalizeSoft = rawSoft
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => {
        const name = typeof item.name === 'string' ? item.name : `Гибкий навык ${idx + 1}`;
        const code = typeof item.code === 'string' ? item.code : undefined;
        const score = typeof item.score === 'number' ? clampPercent(item.score) : 0;
        const levelLabel =
          item.levelLabel === 'Высокий' ||
          item.levelLabel === 'Уверенный' ||
          item.levelLabel === 'Базовый'
            ? item.levelLabel
            : softSkillLabel(score);
        return {
          id:
            typeof item.skillId === 'string'
              ? item.skillId
              : typeof item.id === 'string'
                ? item.id
                : `soft-${idx + 1}`,
          code,
          name,
          category: typeof item.category === 'string' ? item.category : 'Гибкие навыки',
          score,
          levelLabel,
          description:
            typeof item.description === 'string'
              ? item.description
              : `Уровень проявленности компетенции «${name}» по итогам диагностики.`,
          specialtyTags: resolveSpecialtyTags(code, name),
        };
      });

    const dominantTracks = rawDominant.filter((item): item is string => typeof item === 'string');

    return {
      hasProfile: normalizeHard.length > 0 || normalizeSoft.length > 0,
      studentId: studentUserId,
      lastResultId: profile?.lastResultId ?? latestResult?.id ?? null,
      updatedAt: profile?.updatedAt ?? latestResult?.calculatedAt ?? null,
      dominantTracks,
      hardSkills: normalizeHard,
      softSkills: normalizeSoft,
    };
  }

  async listDiagnostics() {
    const diagnostics = await this.prisma.diagnostic.findMany({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      include: {
        questions: {
          where: { isPublished: true },
          select: { category: true },
        },
      },
    });

    return diagnostics.map((diag) => {
      const categoryCounts: Record<string, number> = {
        CORE: 0,
        CROSS: 0,
        SPECIALTY_DEEP: 0,
        SOFT_SKILL: 0,
      };
      for (const q of diag.questions) {
        categoryCounts[q.category] = (categoryCounts[q.category] ?? 0) + 1;
      }

      return {
        id: diag.id,
        slug: diag.slug,
        title: diag.title,
        description: diag.description,
        methodologySummary: diag.methodologySummary,
        estimatedMinutes: diag.estimatedMinutes,
        version: diag.version,
        isActive: diag.isActive,
        totalQuestions: diag.questions.length,
        categoryCounts,
      };
    });
  }

  async listQuestions(query: ListQuestionsQueryDto) {
    let diagnostic;
    if (query.diagnosticId) {
      diagnostic = await this.prisma.diagnostic.findUnique({
        where: { id: query.diagnosticId },
      });
    } else {
      diagnostic = await this.prisma.diagnostic.findFirst({
        where: {
          ...(query.slug ? { slug: query.slug } : {}),
          ...(query.version ? { version: query.version } : { isActive: true }),
        },
        orderBy: { updatedAt: 'desc' },
      });
    }

    if (!diagnostic) {
      throw new NotFoundException('Diagnostic methodology not found');
    }

    const pagination = parsePagination(query, 104, 200);
    const where: Prisma.DiagnosticQuestionWhereInput = {
      diagnosticId: diagnostic.id,
      isPublished: true,
      ...(query.category ? { category: query.category } : {}),
    };

    const [total, questions] = await Promise.all([
      this.prisma.diagnosticQuestion.count({ where }),
      this.prisma.diagnosticQuestion.findMany({
        where,
        orderBy: { orderIndex: 'asc' },
        skip: pagination.skip,
        take: pagination.take,
        select: {
          id: true,
          diagnosticId: true,
          orderIndex: true,
          category: true,
          type: true,
          prompt: true,
          caseContext: true,
          scaleMin: true,
          scaleMax: true,
          scaleMinLabel: true,
          scaleMaxLabel: true,
          options: {
            orderBy: { orderIndex: 'asc' },
            select: {
              id: true,
              orderIndex: true,
              label: true,
              description: true,
            },
          },
        },
      }),
    ]);

    return {
      data: {
        diagnostic: {
          id: diagnostic.id,
          slug: diagnostic.slug,
          title: diagnostic.title,
          version: diagnostic.version,
        },
        questions,
      },
      meta: buildPaginationMeta(total, pagination.page, pagination.limit) as unknown as Record<
        string,
        unknown
      >,
    };
  }

  async createAttempt(studentUserId: string, dto: CreateAttemptDto) {
    await this.prisma.studentProfile.upsert({
      where: { userId: studentUserId },
      update: {},
      create: { userId: studentUserId },
    });

    const diagnostic = dto.diagnosticId
      ? await this.prisma.diagnostic.findUnique({ where: { id: dto.diagnosticId } })
      : await this.prisma.diagnostic.findFirst({
          where: { isActive: true },
          orderBy: { updatedAt: 'desc' },
        });

    if (!diagnostic || !diagnostic.isActive) {
      throw new NotFoundException('Active diagnostic not found');
    }

    if (dto.resumeExisting) {
      const existingInProgress = await this.prisma.diagnosticAttempt.findFirst({
        where: {
          studentId: studentUserId,
          diagnosticId: diagnostic.id,
          status: { in: ['IN_PROGRESS', 'PAUSED'] },
        },
        orderBy: { startedAt: 'desc' },
        include: {
          answers: true,
        },
      });

      if (existingInProgress) {
        return existingInProgress;
      }
    }

    return this.prisma.diagnosticAttempt.create({
      data: {
        diagnosticId: diagnostic.id,
        studentId: studentUserId,
        status: 'IN_PROGRESS',
        currentQuestionIndex: 0,
      },
      include: {
        answers: true,
      },
    });
  }

  async getAttemptById(userId: string, role: UserRole, attemptId: string) {
    const attempt = await this.prisma.diagnosticAttempt.findUnique({
      where: { id: attemptId },
      include: {
        diagnostic: {
          select: { id: true, slug: true, title: true, version: true, estimatedMinutes: true },
        },
        answers: {
          orderBy: { answeredAt: 'asc' },
        },
        result: true,
      },
    });

    if (!attempt) {
      throw new NotFoundException('Diagnostic attempt not found');
    }

    if (role !== 'PLATFORM_ADMIN' && attempt.studentId !== userId) {
      throw new ForbiddenException('Access denied to another student diagnostic attempt');
    }

    return attempt;
  }

  async submitAnswer(studentUserId: string, attemptId: string, dto: SubmitAnswerDto) {
    const attempt = await this.prisma.diagnosticAttempt.findUnique({
      where: { id: attemptId },
    });

    if (!attempt) {
      throw new NotFoundException('Diagnostic attempt not found');
    }

    if (attempt.studentId !== studentUserId) {
      throw new ForbiddenException('Access denied to another student diagnostic attempt');
    }

    if (attempt.status === 'COMPLETED' || attempt.status === 'PROCESSING') {
      throw new ConflictException('Cannot modify answers of a completed diagnostic attempt');
    }

    const question = await this.prisma.diagnosticQuestion.findUnique({
      where: { id: dto.questionId },
      include: {
        options: {
          select: { id: true },
        },
      },
    });

    if (!question || question.diagnosticId !== attempt.diagnosticId || !question.isPublished) {
      throw new BadRequestException('Question does not belong to this diagnostic');
    }

    let selectedOptionIdsJson: Prisma.InputJsonValue | typeof Prisma.JsonNull = Prisma.JsonNull;
    let scaleValueToSave: number | null = null;

    if (question.type === 'SCALE') {
      if (dto.scaleValue === undefined) {
        throw new BadRequestException('scaleValue is required for SCALE questions');
      }
      const min = question.scaleMin ?? 1;
      const max = question.scaleMax ?? 5;
      if (dto.scaleValue < min || dto.scaleValue > max) {
        throw new BadRequestException(`scaleValue must be between ${min} and ${max}`);
      }
      scaleValueToSave = dto.scaleValue;
    } else {
      const providedIds = dto.selectedOptionIds ?? [];
      if (providedIds.length === 0) {
        throw new BadRequestException('selectedOptionIds is required');
      }
      if (question.type !== 'MULTI' && providedIds.length > 1) {
        throw new BadRequestException('Only one option may be selected for this question type');
      }
      const validOptionIds = new Set(question.options.map((o) => o.id));
      for (const optionId of providedIds) {
        if (!validOptionIds.has(optionId)) {
          throw new BadRequestException(`Option ${optionId} does not belong to question`);
        }
      }
      selectedOptionIdsJson = Array.from(new Set(providedIds));
    }

    const now = new Date();

    const [answer] = await this.prisma.$transaction([
      this.prisma.diagnosticAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId,
            questionId: dto.questionId,
          },
        },
        update: {
          selectedOptionIds: selectedOptionIdsJson,
          scaleValue: scaleValueToSave,
          answeredAt: now,
        },
        create: {
          attemptId,
          questionId: dto.questionId,
          selectedOptionIds: selectedOptionIdsJson,
          scaleValue: scaleValueToSave,
          answeredAt: now,
        },
      }),
      this.prisma.diagnosticAttempt.update({
        where: { id: attemptId },
        data: {
          status: 'IN_PROGRESS',
          pausedAt: null,
          currentQuestionIndex: Math.max(attempt.currentQuestionIndex, question.orderIndex),
        },
      }),
    ]);

    return answer;
  }

  async completeAttempt(studentUserId: string, attemptId: string) {
    const attempt = await this.prisma.diagnosticAttempt.findUnique({
      where: { id: attemptId },
      include: {
        result: true,
        answers: true,
      },
    });

    if (!attempt) {
      throw new NotFoundException('Diagnostic attempt not found');
    }

    if (attempt.studentId !== studentUserId) {
      throw new ForbiddenException('Access denied to another student diagnostic attempt');
    }

    if (attempt.status === 'COMPLETED' && attempt.result) {
      return attempt.result;
    }

    if (attempt.answers.length === 0) {
      throw new BadRequestException('Cannot complete diagnostic attempt with zero answers');
    }

    const [questions, specialties, trials] = await Promise.all([
      this.prisma.diagnosticQuestion.findMany({
        where: {
          diagnosticId: attempt.diagnosticId,
          isPublished: true,
        },
        include: {
          primarySkill: true,
          options: {
            include: {
              weights: {
                include: {
                  skill: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.specialty.findMany({
        where: { isActive: true, deletedAt: null },
        select: {
          id: true,
          code: true,
          title: true,
          directionName: true,
          keySkills: true,
        },
      }),
      this.prisma.course.findMany({
        where: { isProTrial: true, status: 'PUBLISHED', deletedAt: null },
        select: {
          id: true,
          skillTags: true,
          courseSpecialties: {
            select: { specialtyId: true },
          },
        },
      }),
    ]);

    const computed = computeDiagnosticScoresFromDbMatrix({
      questions,
      answers: attempt.answers,
      specialties,
      trials,
    });

    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const existingResult = await tx.diagnosticResult.findUnique({
        where: { attemptId },
      });
      if (existingResult) {
        return existingResult;
      }

      const scoresSnapshot = {
        directionScores: computed.directionScores,
        specialtyScores: computed.specialtyScores,
        softSkillScores: computed.softSkillScores,
        hardSkillScores: computed.hardSkillScores,
      };

      const savedResult = await tx.diagnosticResult.create({
        data: {
          attemptId,
          studentId: studentUserId,
          summary: computed.summary,
          scoresSnapshot: scoresSnapshot as unknown as Prisma.InputJsonValue,
          dominantTracks: computed.dominantTracks as unknown as Prisma.InputJsonValue,
          recommendedSpecialtyIds:
            computed.recommendedSpecialtyIds as unknown as Prisma.InputJsonValue,
          recommendedTrialIds: computed.recommendedTrialIds as unknown as Prisma.InputJsonValue,
          calculatedAt: now,
        },
      });

      await tx.studentSkillProfile.upsert({
        where: { studentId: studentUserId },
        update: {
          hardSkills: computed.hardSkillScores as unknown as Prisma.InputJsonValue,
          softSkills: computed.softSkillScores as unknown as Prisma.InputJsonValue,
          dominantTracks: computed.dominantTracks as unknown as Prisma.InputJsonValue,
          lastResultId: savedResult.id,
        },
        create: {
          studentId: studentUserId,
          hardSkills: computed.hardSkillScores as unknown as Prisma.InputJsonValue,
          softSkills: computed.softSkillScores as unknown as Prisma.InputJsonValue,
          dominantTracks: computed.dominantTracks as unknown as Prisma.InputJsonValue,
          lastResultId: savedResult.id,
        },
      });

      await tx.diagnosticAttempt.update({
        where: { id: attemptId },
        data: {
          status: 'COMPLETED',
          completedAt: now,
          pausedAt: null,
        },
      });

      await this.gamificationService.awardXpInTransaction(tx, {
        studentId: studentUserId,
        amount: 250,
        sourceType: 'DIAGNOSTIC',
        sourceId: attemptId,
        description: 'Завершение профориентационной диагностики',
        triggerEvents: ['diagnostic_completed'],
        now,
      });

      return savedResult;
    });
  }

  async getLatestResult(studentUserId: string) {
    const result = await this.prisma.diagnosticResult.findFirst({
      where: { studentId: studentUserId },
      orderBy: { calculatedAt: 'desc' },
    });

    if (!result) {
      throw new NotFoundException('No completed diagnostic result found');
    }

    return result;
  }

  async getResultById(userId: string, role: UserRole, resultId: string) {
    const result = await this.prisma.diagnosticResult.findUnique({
      where: { id: resultId },
    });

    if (!result) {
      throw new NotFoundException('Diagnostic result not found');
    }

    if (role !== 'PLATFORM_ADMIN' && result.studentId !== userId) {
      throw new ForbiddenException('Access denied to another student diagnostic result');
    }

    return result;
  }
}
