import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AdmissionBaseGrade, FundingType, Prisma, StudyForm, UserRole } from '@prisma/client';
import { buildPaginationMeta, parsePagination } from '../../common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { GamificationService } from '../gamification/gamification.service';
import type {
  AdmissionChanceQueryDto,
  ConfirmEnrollmentDto,
  ListApplicationsDto,
  UpdateApplicationDto,
  ListOrgAdmissionsQueryDto,
  SubmitEnrollmentDto,
} from './admission.dto';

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
  gpa: number;
  honorsCertificate?: boolean;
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
  honorsBonusApplied: number;
  honorsCertificate: boolean;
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
const HONORS_GPA_BONUS = 0.05;
const ACTIVE_ENROLLMENT_STATUSES: Array<'PENDING' | 'IN_REVIEW' | 'RECOMMENDED'> = [
  'PENDING',
  'IN_REVIEW',
  'RECOMMENDED',
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Pure server-side College SPO admission chance calculator using Certificate GPA (3.00–5.00)
 * for 9th and 11th grade tracks across BUDGET and PAID funding options.
 */
export function computeServerAdmissionChance(
  input: ServerAdmissionChanceInput,
  nowIso: string = new Date().toISOString(),
): ServerAdmissionChanceResult {
  const baseGpa = round2(clamp(input.gpa, 3, 5));
  const honorsCertificate = Boolean(input.honorsCertificate);
  const honorsBonusApplied = honorsCertificate ? HONORS_GPA_BONUS : 0;
  const studentScore = round2(Math.min(5, baseGpa + honorsBonusApplied));
  const delta = round2(studentScore - input.cutoffScore);

  const gradeLabel = input.baseGrade === 'GRADE_9' ? 'после 9 класса' : 'после 11 класса';
  const fundingLabel = input.fundingType === 'BUDGET' ? 'бюджет' : 'платное обучение';

  let band: AdmissionChanceBand;
  let probabilityPercent: number;
  let recommendations: string[];

  if (delta >= 0.15) {
    band = 'HIGH';
    probabilityPercent = clamp(Math.round(80 + Math.min(18, delta * 40)), 80, 98);
    recommendations = [
      `Средний балл аттестата (${studentScore.toFixed(2)}) выше ориентира ${input.year} года (${input.cutoffScore.toFixed(2)}) на +${delta.toFixed(2)}.`,
      `Специальность СПО «${input.specialtyTitle}» (${input.specialtyCode}, ${gradeLabel}, ${fundingLabel}) подходит как приоритетная.`,
      'Пройдите профильную профпробу Колледжа ГУАП для укрепления портфолио абитуриента.',
    ];
  } else if (delta >= -0.15) {
    band = 'BORDERLINE';
    probabilityPercent = clamp(Math.round(52 + delta * 140), 30, 75);
    recommendations = [
      `Пограничная зона конкурса аттестатов (${gradeLabel}): отклонение ${delta >= 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)} от проходного балла (${input.cutoffScore.toFixed(2)}).`,
      'Улучшите итоговые оценки в аттестате по профильным предметам и проверьте статус аттестата с отличием.',
      input.fundingType === 'BUDGET'
        ? 'Рассмотрите также платную основу или смежные специальности СПО ГУАП для подстраховки.'
        : 'Подайте оригинал аттестата и документы в первую волну приёмной кампании.',
    ];
  } else {
    band = 'BELOW';
    probabilityPercent = clamp(Math.round(25 + delta * 40), 5, 29);
    recommendations = [
      `Текущий средний балл аттестата (${studentScore.toFixed(2)}) ниже ориентира (${input.cutoffScore.toFixed(2)}) на ${Math.abs(delta).toFixed(2)}.`,
      input.fundingType === 'BUDGET'
        ? 'Рекомендуется проверить шансы на платную основу обучения по этой специальности или выбрать смежные программы СПО.'
        : 'Сфокусируйтесь на повышении среднего балла аттестата за оставшиеся четверти/семестры.',
    ];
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
    honorsBonusApplied,
    honorsCertificate,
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

    const effectiveBaseGrade: AdmissionBaseGrade = query.baseGrade ?? 'GRADE_9';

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
      ) ??
      specialty.passingScores[0];

    if (!matchingScoreRecord) {
      throw new NotFoundException(
        `No passing score data found for ${specialty.code} (${effectiveBaseGrade}, ${query.fundingType})`,
      );
    }

    let fallbackGpa: number | undefined;
    if (query.gpa === undefined && actor?.role === 'STUDENT') {
      const profile = await this.prisma.studentProfile.findUnique({
        where: { userId: actor.id },
        select: { gpaOrExamScore: true },
      });
      if (profile) {
        const stored = Number(profile.gpaOrExamScore);
        if (stored >= 3 && stored <= 5) {
          fallbackGpa = stored;
        }
      }
    }

    const resolvedGpa = query.gpa ?? fallbackGpa;
    if (resolvedGpa === undefined) {
      throw new BadRequestException('gpa query parameter (3.00–5.00) is required');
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
      gpa: resolvedGpa,
      honorsCertificate: query.honorsCertificate,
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

  async submitEnrollmentRequest(
    studentId: string,
    dto: SubmitEnrollmentDto,
    meta?: { ipAddress?: string | null; correlationId?: string | null },
  ) {
    const specialty = await this.prisma.specialty.findFirst({
      where: {
        id: dto.specialtyId,
        isActive: true,
        deletedAt: null,
        ...(dto.organizationId ? { organizationId: dto.organizationId } : {}),
      },
    });

    if (!specialty) {
      throw new NotFoundException('Specialty not found');
    }

    const rawGpa = dto.certificateGpa ?? dto.gpa ?? dto.examScore ?? 3;
    const effectiveGpa = round2(
      Math.min(5, clamp(rawGpa, 3, 5) + (dto.honorsCertificate ? HONORS_GPA_BONUS : 0)),
    );

    const created = await this.runSerializableTransaction(async (tx) => {
      const profile = await tx.studentProfile.upsert({
        where: { userId: studentId },
        update: {},
        create: { userId: studentId },
      });

      if (profile.enrollmentStatus === 'ENROLLED') {
        throw new ConflictException('Student is already enrolled');
      }

      const existingPending = await tx.enrollmentRequest.findFirst({
        where: {
          studentId,
          status: { in: ACTIVE_ENROLLMENT_STATUSES },
        },
      });

      if (existingPending) {
        throw new ConflictException('An active pending enrollment request already exists');
      }

      const effectiveBaseGrade: AdmissionBaseGrade =
        dto.baseGrade ?? (profile.educationStage === 'SCHOOL_9' ? 'GRADE_9' : 'GRADE_11');

      const request = await tx.enrollmentRequest.create({
        data: {
          studentId,
          organizationId: specialty.organizationId,
          specialtyId: specialty.id,
          baseGrade: effectiveBaseGrade,
          fundingType: dto.fundingType,
          examScore: new Prisma.Decimal(effectiveGpa.toFixed(2)),
          certificateGpa: new Prisma.Decimal(rawGpa.toFixed(2)),
          documentFileId: dto.documentFileId ?? null,
          status: 'PENDING',
          reviewerComment: dto.comment ?? null,
        },
      });

      await tx.studentProfile.update({
        where: { userId: studentId },
        data: {
          enrollmentStatus: 'PENDING',
          gpaOrExamScore: new Prisma.Decimal(effectiveGpa.toFixed(2)),
        },
      });

      return request;
    });

    await this.auditService.log({
      actorUserId: studentId,
      actorRole: 'STUDENT',
      organizationId: specialty.organizationId,
      action: 'ADMISSION_ENROLLMENT_SUBMITTED',
      entityType: 'EnrollmentRequest',
      entityId: created.id,
      ipAddress: meta?.ipAddress ?? null,
      correlationId: meta?.correlationId ?? null,
      metadata: {
        specialtyId: specialty.id,
        gpa: effectiveGpa,
        fundingType: created.fundingType,
        baseGrade: created.baseGrade,
      },
    });

    return {
      ...created,
      examScore: Number(created.examScore),
      gpa: Number(created.examScore),
    };
  }

  async getStudentEnrollmentStatus(studentId: string) {
    const profile = await this.prisma.studentProfile.findUnique({
      where: { userId: studentId },
      select: { enrollmentStatus: true, gpaOrExamScore: true },
    });
    const findLatest = (status?: Prisma.EnrollmentRequestWhereInput['status']) =>
      this.prisma.enrollmentRequest.findFirst({
        where: { studentId, status },
        orderBy: { submittedAt: 'desc' },
        include: {
          specialty: { select: { id: true, code: true, title: true, level: true } },
          organization: { select: { id: true, shortName: true, fullName: true, city: true } },
        },
      });

    const preferredStatus =
      profile?.enrollmentStatus === 'PENDING'
        ? { in: ACTIVE_ENROLLMENT_STATUSES }
        : profile?.enrollmentStatus === 'ENROLLED'
          ? ('CONFIRMED' as const)
          : undefined;
    const preferredRequest = await findLatest(preferredStatus);
    const selectedRequest = preferredRequest ?? (preferredStatus ? await findLatest() : null);
    if (!selectedRequest) {
      return {
        enrollmentStatus: profile?.enrollmentStatus ?? 'NOT_APPLIED',
        gpa: profile ? Number(profile.gpaOrExamScore) : null,
        request: null,
      };
    }

    return {
      ...selectedRequest,
      examScore: Number(selectedRequest.examScore),
      gpa: Number(selectedRequest.examScore),
      enrollmentStatus: profile?.enrollmentStatus ?? 'PENDING',
    };
  }

  async listOrgAdmissions(orgId: string, query: ListOrgAdmissionsQueryDto) {
    const pagination = parsePagination(query, 20, 100);
    const where: Prisma.EnrollmentRequestWhereInput = {
      organizationId: orgId,
      ...(query.status === 'PENDING'
        ? { status: { in: ACTIVE_ENROLLMENT_STATUSES } }
        : query.status
          ? { status: query.status }
          : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.enrollmentRequest.count({ where }),
      this.prisma.enrollmentRequest.findMany({
        where,
        orderBy: { submittedAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
        include: {
          specialty: {
            select: { id: true, code: true, title: true, level: true },
          },
          student: {
            select: {
              userId: true,
              educationStage: true,
              gpaOrExamScore: true,
              enrollmentStatus: true,
              user: {
                select: { id: true, email: true, fullName: true, phone: true },
              },
            },
          },
        },
      }),
    ]);

    return {
      data: items.map((item) => ({
        ...item,
        status:
          item.status === 'IN_REVIEW' || item.status === 'RECOMMENDED' ? 'PENDING' : item.status,
        examScore: Number(item.examScore),
        gpa: Number(item.examScore),
        student: item.student
          ? {
              ...item.student,
              gpaOrExamScore: Number(item.student.gpaOrExamScore),
            }
          : undefined,
      })),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit) as unknown as Record<
        string,
        unknown
      >,
    };
  }

  async listApplications(orgId: string, query: ListApplicationsDto) {
    const { skip, take } = parsePagination(query, 20, 20);
    const where: Prisma.EnrollmentRequestWhereInput = {
      organizationId: orgId,
      specialty: { level: 'SPO' },
      status: query.status,
      specialtyId: query.specialtyId,
      ...(query.search
        ? { student: { user: { fullName: { contains: query.search, mode: 'insensitive' } } } }
        : {}),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.enrollmentRequest.count({ where }),
      this.prisma.enrollmentRequest.findMany({
        where,
        skip,
        take,
        orderBy: [{ submittedAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          status: true,
          fundingType: true,
          examScore: true,
          certificateGpa: true,
          reviewerComment: true,
          specialty: { select: { id: true, code: true, title: true } },
          student: {
            select: {
              user: { select: { fullName: true } },
              courseEnrollments: {
                where: {
                  status: 'COMPLETED',
                  course: { organizationId: orgId, isProTrial: true, deletedAt: null },
                },
                orderBy: { updatedAt: 'desc' },
                select: { course: { select: { id: true, title: true } } },
              },
            },
          },
        },
      }),
    ]);
    return {
      total,
      items: items.map(({ student, examScore, certificateGpa, ...application }) => ({
        ...application,
        fullName: student.user.fullName,
        gpa: Number(examScore),
        certificateGpa: certificateGpa === null ? null : Number(certificateGpa),
        completedTrials: student.courseEnrollments.map(({ course }) => course),
      })),
    };
  }

  async updateApplication(
    orgId: string,
    id: string,
    reviewerUserId: string,
    actorRole: UserRole,
    dto: UpdateApplicationDto,
    meta?: { ipAddress?: string | null; correlationId?: string | null },
  ) {
    const labels = {
      PENDING: 'Новая',
      IN_REVIEW: 'На рассмотрении',
      RECOMMENDED: 'Рекомендована',
      REJECTED: 'Отклонена',
    } as const;

    const now = new Date();
    return this.runSerializableTransaction(async (tx) => {
      const where = { id, organizationId: orgId, specialty: { level: 'SPO' as const } };
      const application = await tx.enrollmentRequest.findFirst({
        where,
        select: {
          studentId: true,
          specialtyId: true,
          student: { select: { enrollmentStatus: true } },
          status: true,
          specialty: { select: { title: true } },
        },
      });
      if (!application) throw new NotFoundException('Application not found in this organization');
      if (dto.status === dto.expectedStatus) throw new BadRequestException('Select a new status');
      if (application.status !== dto.expectedStatus) {
        throw new ConflictException('Application status has changed');
      }

      if (application.student.enrollmentStatus === 'ENROLLED') {
        throw new ConflictException('Student is already enrolled');
      }

      const isTargetActive = dto.status !== 'REJECTED';

      if (application.status === 'REJECTED' && isTargetActive) {
        const hasOtherActive = await this.hasOtherActiveEnrollmentRequest(
          tx,
          application.studentId,
          id,
        );
        if (hasOtherActive) {
          throw new ConflictException('Student already has another active enrollment request');
        }
      }

      const result = await tx.enrollmentRequest.updateMany({
        where: { ...where, status: dto.expectedStatus },
        data: {
          status: dto.status,
          reviewerUserId,
          reviewerComment: dto.comment,
          decidedAt: dto.status === 'RECOMMENDED' || dto.status === 'REJECTED' ? now : null,
        },
      });
      if (!result.count) throw new ConflictException('Application status has changed');

      const nextProfileStatus = isTargetActive
        ? 'PENDING'
        : (await this.hasOtherActiveEnrollmentRequest(tx, application.studentId, id))
          ? 'PENDING'
          : 'REJECTED';

      await tx.studentProfile.update({
        where: { userId: application.studentId },
        data: { enrollmentStatus: nextProfileStatus },
      });

      await tx.notification.create({
        data: {
          userId: application.studentId,
          category: 'ADMISSION',
          title: 'Статус заявки изменён',
          body: `${application.specialty.title}. ${labels[dto.status]}. ${dto.comment}`,
          metadata: { applicationId: id, status: dto.status },
        },
      });
      await this.auditService.log(
        {
          actorUserId: reviewerUserId,
          actorRole,
          organizationId: orgId,
          action: 'ADMISSION_APPLICATION_STATUS_UPDATED',
          entityType: 'EnrollmentRequest',
          entityId: id,
          ipAddress: meta?.ipAddress ?? null,
          correlationId: meta?.correlationId ?? null,
          metadata: {
            specialtyId: application.specialtyId,
            previousStatus: application.status,
            nextStatus: dto.status,
          },
        },
        tx,
      );
      return { id, status: dto.status, reviewerComment: dto.comment };
    });
  }

  async confirmEnrollment(
    orgId: string,
    actorUserId: string,
    actorRole: UserRole,
    dto: ConfirmEnrollmentDto,
    meta?: { ipAddress?: string | null; correlationId?: string | null },
  ) {
    const now = new Date();
    const isRejected = dto.decision === 'REJECTED';

    const result = await this.runSerializableTransaction(async (tx) => {
      let existingReq = dto.enrollmentRequestId
        ? await tx.enrollmentRequest.findFirst({
            where: {
              id: dto.enrollmentRequestId,
              organizationId: orgId,
              ...(dto.studentId ? { studentId: dto.studentId } : {}),
            },
          })
        : null;

      if (dto.enrollmentRequestId && !existingReq) {
        throw new NotFoundException('Enrollment request not found in this organization');
      }

      const targetStudentId = dto.studentId ?? existingReq?.studentId;
      const targetSpecialtyId = dto.specialtyId ?? existingReq?.specialtyId;

      if (!targetStudentId || !targetSpecialtyId) {
        throw new BadRequestException('studentId and specialtyId are required');
      }

      const [specialty, studentProfile] = await Promise.all([
        tx.specialty.findFirst({
          where: {
            id: targetSpecialtyId,
            organizationId: orgId,
            deletedAt: null,
          },
        }),
        tx.studentProfile.findUnique({
          where: { userId: targetStudentId },
        }),
      ]);

      if (!specialty) {
        throw new NotFoundException('Specialty not found in this organization');
      }

      if (!studentProfile) {
        throw new NotFoundException('Student profile not found');
      }
      if (isRejected && studentProfile.enrollmentStatus === 'ENROLLED') {
        throw new ConflictException('Student is already enrolled');
      }

      const effectiveBaseGrade: AdmissionBaseGrade =
        dto.baseGrade ??
        existingReq?.baseGrade ??
        (studentProfile.educationStage === 'SCHOOL_9' ? 'GRADE_9' : 'GRADE_11');
      const rawScore = dto.gpa ?? dto.examScore;
      const effectiveExamScore =
        rawScore !== undefined
          ? new Prisma.Decimal(rawScore.toFixed(2))
          : (existingReq?.examScore ?? studentProfile.gpaOrExamScore);

      if (!existingReq) {
        existingReq = await tx.enrollmentRequest.findFirst({
          where: {
            studentId: targetStudentId,
            organizationId: orgId,
            specialtyId: specialty.id,
            status: { in: ACTIVE_ENROLLMENT_STATUSES },
          },
          orderBy: { submittedAt: 'desc' },
        });
      }

      const targetStatus = isRejected ? 'REJECTED' : 'CONFIRMED';
      const defaultComment = isRejected
        ? 'Заявка отклонена приёмной комиссией'
        : 'Статус зачисления подтверждён приёмной комиссией';

      const confirmation = existingReq
        ? await tx.enrollmentRequest.update({
            where: { id: existingReq.id },
            data: {
              specialtyId: specialty.id,
              baseGrade: effectiveBaseGrade,
              fundingType: dto.fundingType,
              examScore: effectiveExamScore,
              ...(dto.documentFileId !== undefined ? { documentFileId: dto.documentFileId } : {}),
              status: targetStatus,
              reviewerUserId: actorUserId,
              reviewerComment: dto.comment ?? defaultComment,
              decidedAt: now,
            },
          })
        : await tx.enrollmentRequest.create({
            data: {
              studentId: targetStudentId,
              organizationId: orgId,
              specialtyId: specialty.id,
              baseGrade: effectiveBaseGrade,
              fundingType: dto.fundingType,
              examScore: effectiveExamScore,
              documentFileId: dto.documentFileId ?? null,
              status: targetStatus,
              reviewerUserId: actorUserId,
              reviewerComment: dto.comment ?? defaultComment,
              submittedAt: now,
              decidedAt: now,
            },
          });

      const hasOtherActive = isRejected
        ? await this.hasOtherActiveEnrollmentRequest(tx, targetStudentId, confirmation.id)
        : false;

      const updatedProfile = await tx.studentProfile.update({
        where: { userId: targetStudentId },
        data: isRejected
          ? {
              enrollmentStatus: hasOtherActive ? 'PENDING' : 'REJECTED',
            }
          : {
              enrollmentStatus: 'ENROLLED',
              enrolledOrganizationId: orgId,
              enrolledSpecialtyId: specialty.id,
            },
      });

      const gamification = isRejected
        ? { totalXp: updatedProfile.xp, level: updatedProfile.level }
        : await this.gamificationService.awardXpInTransaction(tx, {
            studentId: targetStudentId,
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
          gpa: Number(confirmation.examScore),
        },
        studentProfile: {
          userId: updatedProfile.userId,
          enrollmentStatus: updatedProfile.enrollmentStatus,
          enrolledOrganizationId: updatedProfile.enrolledOrganizationId,
          enrolledSpecialtyId: updatedProfile.enrolledSpecialtyId,
          xp: gamification.totalXp,
          level: gamification.level,
        },
      };
    });

    await this.auditService.log({
      actorUserId,
      actorRole,
      organizationId: orgId,
      action: isRejected ? 'ADMISSION_ENROLLMENT_REJECTED' : 'ADMISSION_ENROLLMENT_CONFIRMED',
      entityType: 'EnrollmentRequest',
      entityId: result.confirmation.id,
      ipAddress: meta?.ipAddress ?? null,
      correlationId: meta?.correlationId ?? null,
      metadata: {
        studentId: result.studentProfile.userId,
        specialtyId: result.confirmation.specialtyId,
        enrollmentStatus: result.studentProfile.enrollmentStatus,
        fundingType: result.confirmation.fundingType,
        baseGrade: result.confirmation.baseGrade,
      },
    });

    return result;
  }

  private async runSerializableTransaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Concurrent enrollment update conflict, please retry');
      }
      throw error;
    }
  }

  private async hasOtherActiveEnrollmentRequest(
    tx: Prisma.TransactionClient,
    studentId: string,
    excludeId: string,
  ): Promise<boolean> {
    const otherActive = await tx.enrollmentRequest.findFirst({
      where: {
        studentId,
        id: { not: excludeId },
        status: { in: ACTIVE_ENROLLMENT_STATUSES },
      },
      select: { id: true },
    });

    return Boolean(otherActive);
  }
}
