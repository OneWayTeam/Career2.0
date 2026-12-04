import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AdmissionBaseGrade, FundingType, Prisma, StudyForm, UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { GamificationService } from '../gamification/gamification.service';
import type { AdmissionChanceQueryDto, ConfirmEnrollmentDto } from './admission.dto';

export type AdmissionChanceBand = 'HIGH' | 'BORDERLINE' | 'BELOW';

export interface ServerAdmissionChanceInput {
  specialtyId: string;
  specialtyCode: string;
  specialtyTitle: string;
  baseGrade: AdmissionBaseGrade;
  fundingType: FundingType;
  studyForm: StudyForm;
  year: number;
  cutoffScore: number;
  placesCount: number;
  tuitionPerYearRub: number | null;
  gpa?: number;
  egeScores?: number[];
  egeTotal?: number;
  extraPoints?: number;
}

export interface ServerAdmissionChanceResult {
  specialtyId: string;
  specialtyCode: string;
  specialtyTitle: string;
  baseGrade: AdmissionBaseGrade;
  fundingType: FundingType;
  studyForm: StudyForm;
  referenceYear: number;
  studentScore: number;
  extraPointsApplied: number;
  cutoffScore: number;
  delta: number;
  band: AdmissionChanceBand;
  probabilityPercent: number;
  placesCount: number;
  tuitionPerYearRub: number | null;
  recommendations: string[];
  calculatedAt: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Pure server-side admission chance calculator supporting both 9th grade SPO GPA (0..5)
 * and 11th grade VO EGE + extra points (0..310) across BUDGET and PAID tracks.
 */
export function computeServerAdmissionChance(
  input: ServerAdmissionChanceInput,
  nowIso: string = new Date().toISOString(),
): ServerAdmissionChanceResult {
  let studentScore: number;
  let extraPointsApplied: number;
  let delta: number;
  let band: AdmissionChanceBand;
  let probabilityPercent: number;
  let recommendations: string[];

  if (input.baseGrade === 'GRADE_9') {
    const baseGpa = clamp(input.gpa ?? 0, 0, 5);
    extraPointsApplied = round2(clamp(input.extraPoints ?? 0, 0, 0.5));
    studentScore = round2(Math.min(5, baseGpa + extraPointsApplied));
    delta = round2(studentScore - input.cutoffScore);

    if (delta >= 0.15) {
      band = 'HIGH';
      probabilityPercent = clamp(Math.round(80 + Math.min(18, delta * 40)), 80, 98);
      recommendations = [
        `Средний балл аттестата (${studentScore.toFixed(2)}) выше ориентира ${input.year} года (${input.cutoffScore.toFixed(2)}) на ${delta.toFixed(2)}.`,
        `Направление СПО «${input.specialtyTitle}» (${input.specialtyCode}, ${input.fundingType === 'BUDGET' ? 'бюджет' : 'платное'}) подходит как приоритетное.`,
        'Пройдите профильную профпробу ГУАП для укрепления портфолио абитуриента.',
      ];
    } else if (delta >= -0.15) {
      band = 'BORDERLINE';
      probabilityPercent = clamp(Math.round(52 + delta * 140), 30, 75);
      recommendations = [
        `Пограничная зона конкурса аттестатов: отклонение ${delta >= 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)} от проходного балла (${input.cutoffScore.toFixed(2)}).`,
        'Улучшите итоговые оценки по профильным предметам и уточните учёт индивидуальных достижений.',
        input.fundingType === 'BUDGET'
          ? 'Рассмотрите также платную основу или смежные специальности СПО ГУАП для подстраховки.'
          : 'Подайте документы в первую волну приёмной кампании.',
      ];
    } else {
      band = 'BELOW';
      probabilityPercent = clamp(Math.round(25 + delta * 40), 5, 29);
      recommendations = [
        `Текущий средний балл (${studentScore.toFixed(2)}) ниже ориентира (${input.cutoffScore.toFixed(2)}) на ${Math.abs(delta).toFixed(2)}.`,
        input.fundingType === 'BUDGET'
          ? 'Рекомендуется проверить шансы на платное обучение по этой специальности или выбрать смежные программы СПО.'
          : 'Сфокусируйтесь на повышении среднего балла аттестата за оставшиеся четверти.',
      ];
    }
  } else {
    const rawEge =
      input.egeScores && input.egeScores.length > 0
        ? input.egeScores.reduce((sum, s) => sum + clamp(Math.round(s), 0, 100), 0)
        : clamp(Math.round(input.egeTotal ?? 0), 0, 300);

    extraPointsApplied = clamp(Math.round(input.extraPoints ?? 0), 0, 10);
    studentScore = rawEge + extraPointsApplied;
    delta = round2(studentScore - input.cutoffScore);

    if (delta >= 10) {
      band = 'HIGH';
      probabilityPercent = clamp(Math.round(80 + Math.min(18, (delta - 10) * 0.8)), 80, 98);
      recommendations = [
        `Суммарный балл ЕГЭ + ИД (${studentScore}) превышает проходной ориентир ${input.year} года (${input.cutoffScore}) на ${delta} б.`,
        `Направление «${input.specialtyTitle}» (${input.specialtyCode}, ${input.fundingType === 'BUDGET' ? 'бюджет' : 'платное'}) рекомендуется как основной приоритет.`,
        'Пройдите профпробу ГУАП, чтобы получить сертификат и познакомиться с кафедрой заранее.',
      ];
    } else if (delta >= -10) {
      band = 'BORDERLINE';
      probabilityPercent = clamp(Math.round(55 + delta * 2), 32, 76);
      recommendations = [
        `Пограничная зона: ${delta >= 0 ? `запас +${delta} б.` : `дефицит ${Math.abs(delta)} б.`} относительно проходного балла (${input.cutoffScore}).`,
        'Проверьте возможность добрать до 10 баллов за индивидуальные достижения (аттестат с отличием, ГТО, волонтёрство, олимпиады ГУАП).',
        input.fundingType === 'BUDGET'
          ? 'Включите в заявление 2–3 смежных направления ГУАП и проверьте проходной балл на платную основу.'
          : 'Следите за конкурсными списками и подавайте согласие на зачисление вовремя.',
      ];
    } else {
      band = 'BELOW';
      probabilityPercent = clamp(Math.round(28 + (delta + 10) * 0.6), 5, 29);
      recommendations = [
        `Текущая сумма баллов (${studentScore}) ниже ориентира (${input.cutoffScore}) на ${Math.abs(delta)} б.`,
        input.fundingType === 'BUDGET'
          ? 'Проверьте шансы на платное обучение или рассмотрите направления с более низким проходным баллом / колледж СПО ГУАП.'
          : 'Составьте план усиленной подготовки по профильным предметам ЕГЭ вместе с ИИ-навигатором «Нави».',
      ];
    }
  }

  return {
    specialtyId: input.specialtyId,
    specialtyCode: input.specialtyCode,
    specialtyTitle: input.specialtyTitle,
    baseGrade: input.baseGrade,
    fundingType: input.fundingType,
    studyForm: input.studyForm,
    referenceYear: input.year,
    studentScore,
    extraPointsApplied,
    cutoffScore: input.cutoffScore,
    delta,
    band,
    probabilityPercent,
    placesCount: input.placesCount,
    tuitionPerYearRub: input.tuitionPerYearRub,
    recommendations,
    calculatedAt: nowIso,
  };
}

@Injectable()
export class AdmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly gamificationService: GamificationService,
  ) {}

  async calculateAdmissionChance(
    codeOrId: string,
    query: AdmissionChanceQueryDto,
    actor?: { id: string; role: UserRole } | null,
    meta?: { ipAddress?: string | null; correlationId?: string | null },
  ) {
    const trimmed = codeOrId.trim();
    const isUuid = UUID_REGEX.test(trimmed);

    const specialty = await this.prisma.specialty.findFirst({
      where: {
        isActive: true,
        deletedAt: null,
        ...(isUuid ? { OR: [{ id: trimmed }, { code: trimmed }] } : { code: trimmed }),
      },
      include: {
        passingScores: {
          orderBy: { year: 'desc' },
        },
      },
    });

    if (!specialty) {
      throw new NotFoundException(`Specialty '${trimmed}' not found`);
    }

    const effectiveBaseGrade: AdmissionBaseGrade =
      query.baseGrade ?? (specialty.level === 'SPO' ? 'GRADE_9' : 'GRADE_11');

    const matchingScoreRecord =
      specialty.passingScores.find(
        (ps) =>
          ps.baseGrade === effectiveBaseGrade &&
          ps.fundingType === query.fundingType &&
          ps.studyForm === query.studyForm &&
          (query.year === undefined || ps.year === query.year),
      ) ??
      specialty.passingScores.find(
        (ps) => ps.baseGrade === effectiveBaseGrade && ps.fundingType === query.fundingType,
      );

    if (!matchingScoreRecord) {
      throw new NotFoundException(
        `No passing score data found for ${specialty.code} (${effectiveBaseGrade}, ${query.fundingType})`,
      );
    }

    let parsedEgeScores: number[] | undefined;
    if (query.egeScores) {
      parsedEgeScores = query.egeScores
        .split(',')
        .map((part) => Number(part.trim()))
        .filter((n) => Number.isFinite(n) && n >= 0);
    }

    let fallbackStudentScore: number | undefined;
    if (effectiveBaseGrade === 'GRADE_9' && query.gpa === undefined && actor?.role === 'STUDENT') {
      const profile = await this.prisma.studentProfile.findUnique({
        where: { userId: actor.id },
        select: { gpaOrExamScore: true },
      });
      if (profile) {
        fallbackStudentScore = Number(profile.gpaOrExamScore);
      }
    } else if (
      effectiveBaseGrade === 'GRADE_11' &&
      query.egeScore === undefined &&
      !parsedEgeScores &&
      actor?.role === 'STUDENT'
    ) {
      const profile = await this.prisma.studentProfile.findUnique({
        where: { userId: actor.id },
        select: { gpaOrExamScore: true },
      });
      if (profile) {
        fallbackStudentScore = Number(profile.gpaOrExamScore);
      }
    }

    if (
      effectiveBaseGrade === 'GRADE_9' &&
      query.gpa === undefined &&
      fallbackStudentScore === undefined
    ) {
      throw new BadRequestException('gpa query parameter (0.00–5.00) is required for GRADE_9');
    }

    if (
      effectiveBaseGrade === 'GRADE_11' &&
      query.egeScore === undefined &&
      (!parsedEgeScores || parsedEgeScores.length === 0) &&
      fallbackStudentScore === undefined
    ) {
      throw new BadRequestException(
        'egeScore or egeScores query parameter is required for GRADE_11',
      );
    }

    const snapshot = computeServerAdmissionChance({
      specialtyId: specialty.id,
      specialtyCode: specialty.code,
      specialtyTitle: specialty.title,
      baseGrade: effectiveBaseGrade,
      fundingType: query.fundingType,
      studyForm: matchingScoreRecord.studyForm,
      year: matchingScoreRecord.year,
      cutoffScore: Number(matchingScoreRecord.passingScore),
      placesCount: matchingScoreRecord.placesCount,
      tuitionPerYearRub: matchingScoreRecord.tuitionPerYearRub,
      gpa: effectiveBaseGrade === 'GRADE_9' ? (query.gpa ?? fallbackStudentScore) : undefined,
      egeScores: parsedEgeScores,
      egeTotal:
        effectiveBaseGrade === 'GRADE_11' ? (query.egeScore ?? fallbackStudentScore) : undefined,
      extraPoints: query.extraPoints,
    });

    if (actor?.role === 'STUDENT') {
      await this.prisma.studentProfile.upsert({
        where: { userId: actor.id },
        update: {},
        create: { userId: actor.id },
      });

      await this.prisma.aiUserMemory.upsert({
        where: {
          studentId_memoryKey: {
            studentId: actor.id,
            memoryKey: `admission_snapshot:${specialty.code}:${effectiveBaseGrade}:${query.fundingType}`,
          },
        },
        update: {
          memoryValue: JSON.stringify(snapshot),
        },
        create: {
          studentId: actor.id,
          memoryKey: `admission_snapshot:${specialty.code}:${effectiveBaseGrade}:${query.fundingType}`,
          memoryValue: JSON.stringify(snapshot),
        },
      });
    }

    await this.auditService.log({
      actorUserId: actor?.id ?? null,
      actorRole: actor?.role ?? null,
      organizationId: specialty.organizationId,
      action: 'ADMISSION_CHANCE_SNAPSHOT',
      entityType: 'Specialty',
      entityId: specialty.id,
      ipAddress: meta?.ipAddress ?? null,
      correlationId: meta?.correlationId ?? null,
      metadata: snapshot as unknown as Record<string, unknown>,
    });

    return snapshot;
  }

  async confirmEnrollment(
    orgId: string,
    actorUserId: string,
    actorRole: UserRole,
    dto: ConfirmEnrollmentDto,
    meta?: { ipAddress?: string | null; correlationId?: string | null },
  ) {
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const [specialty, studentProfile] = await Promise.all([
        tx.specialty.findFirst({
          where: {
            id: dto.specialtyId,
            organizationId: orgId,
            deletedAt: null,
          },
        }),
        tx.studentProfile.findUnique({
          where: { userId: dto.studentId },
        }),
      ]);

      if (!specialty) {
        throw new NotFoundException('Specialty not found in this organization');
      }

      if (!studentProfile) {
        throw new NotFoundException('Student profile not found');
      }

      const effectiveBaseGrade: AdmissionBaseGrade =
        dto.baseGrade ?? (specialty.level === 'SPO' ? 'GRADE_9' : 'GRADE_11');
      const effectiveExamScore =
        dto.examScore !== undefined
          ? new Prisma.Decimal(dto.examScore.toFixed(2))
          : studentProfile.gpaOrExamScore;

      let confirmation;
      if (dto.enrollmentRequestId) {
        const existingReq = await tx.enrollmentRequest.findFirst({
          where: {
            id: dto.enrollmentRequestId,
            organizationId: orgId,
            studentId: dto.studentId,
          },
        });
        if (!existingReq) {
          throw new NotFoundException('Enrollment request not found in this organization');
        }

        confirmation = await tx.enrollmentRequest.update({
          where: { id: existingReq.id },
          data: {
            specialtyId: specialty.id,
            baseGrade: effectiveBaseGrade,
            fundingType: dto.fundingType,
            examScore: effectiveExamScore,
            ...(dto.documentFileId !== undefined ? { documentFileId: dto.documentFileId } : {}),
            status: 'CONFIRMED',
            reviewerUserId: actorUserId,
            reviewerComment: dto.comment ?? 'Статус зачисления подтверждён приёмной комиссией',
            decidedAt: now,
          },
        });
      } else {
        const pendingRequest = await tx.enrollmentRequest.findFirst({
          where: {
            studentId: dto.studentId,
            organizationId: orgId,
            specialtyId: specialty.id,
            status: 'PENDING',
          },
          orderBy: { submittedAt: 'desc' },
        });

        if (pendingRequest) {
          confirmation = await tx.enrollmentRequest.update({
            where: { id: pendingRequest.id },
            data: {
              baseGrade: effectiveBaseGrade,
              fundingType: dto.fundingType,
              examScore: effectiveExamScore,
              ...(dto.documentFileId !== undefined ? { documentFileId: dto.documentFileId } : {}),
              status: 'CONFIRMED',
              reviewerUserId: actorUserId,
              reviewerComment: dto.comment ?? 'Статус зачисления подтверждён приёмной комиссией',
              decidedAt: now,
            },
          });
        } else {
          confirmation = await tx.enrollmentRequest.create({
            data: {
              studentId: dto.studentId,
              organizationId: orgId,
              specialtyId: specialty.id,
              baseGrade: effectiveBaseGrade,
              fundingType: dto.fundingType,
              examScore: effectiveExamScore,
              documentFileId: dto.documentFileId ?? null,
              status: 'CONFIRMED',
              reviewerUserId: actorUserId,
              reviewerComment: dto.comment ?? 'Статус зачисления подтверждён приёмной комиссией',
              submittedAt: now,
              decidedAt: now,
            },
          });
        }
      }

      const updatedProfile = await tx.studentProfile.update({
        where: { userId: dto.studentId },
        data: {
          enrollmentStatus: 'ENROLLED',
          enrolledOrganizationId: orgId,
          enrolledSpecialtyId: specialty.id,
        },
      });

      const gamification = await this.gamificationService.awardXpInTransaction(tx, {
        studentId: dto.studentId,
        amount: 350,
        sourceType: 'ROADMAP_STEP',
        sourceId: `enrollment-confirmed:${orgId}:${specialty.id}`,
        description: `Подтверждение зачисления на специальность ${specialty.code}`,
        triggerEvents: ['enrollment_confirmed'],
        now,
      });

      return {
        confirmation: {
          ...confirmation,
          examScore: Number(confirmation.examScore),
        },
        studentProfile: {
          userId: updatedProfile.userId,
          enrollmentStatus: updatedProfile.enrollmentStatus,
          enrolledOrganizationId: updatedProfile.enrolledOrganizationId,
          enrolledSpecialtyId: updatedProfile.enrolledSpecialtyId,
          xp: gamification.totalXp,
          level: gamification.level,
        },
        vacanciesUnlocked: updatedProfile.enrollmentStatus === 'ENROLLED',
      };
    });

    await this.auditService.log({
      actorUserId,
      actorRole,
      organizationId: orgId,
      action: 'ADMISSION_ENROLLMENT_CONFIRMED',
      entityType: 'EnrollmentRequest',
      entityId: result.confirmation.id,
      ipAddress: meta?.ipAddress ?? null,
      correlationId: meta?.correlationId ?? null,
      metadata: {
        studentId: dto.studentId,
        specialtyId: dto.specialtyId,
        enrollmentStatus: 'ENROLLED',
        fundingType: result.confirmation.fundingType,
        baseGrade: result.confirmation.baseGrade,
      },
    });

    return result;
  }
}
