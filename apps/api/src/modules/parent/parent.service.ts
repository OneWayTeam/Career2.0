import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AdmissionBaseGrade,
  CourseDeliveryFormat,
  FundingType,
  LegalDocType,
  SpecialtyLevel,
  StudyForm,
  UserRole,
} from '@prisma/client';
import { sha256Hash } from '../../common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { LinkChildDto, RevokeParentConsentDto, SignParentConsentDto } from './parent.dto';

function normalizeParentInviteCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/^NAVI-/, '')
    .replace(/-/g, '');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeStudentGpa(raw: unknown): number | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 2 || num > 5) {
    return null;
  }
  return Number(num.toFixed(2));
}

function inferStudentBaseGrade(
  educationStage: string,
  gradeOrCourse: string | null | undefined,
): AdmissionBaseGrade {
  if (gradeOrCourse) {
    if (/\b(10|11)\b/.test(gradeOrCourse)) return 'GRADE_11';
    if (/\b9\b/.test(gradeOrCourse)) return 'GRADE_9';
  }
  if (educationStage === 'SCHOOL_9') {
    return 'GRADE_9';
  }
  return 'GRADE_11';
}

interface PassingScoreCandidate {
  year: number;
  baseGrade: AdmissionBaseGrade;
  fundingType: FundingType;
  studyForm: StudyForm;
  passingScore: unknown;
  placesCount: number;
  tuitionPerYearRub?: number | null;
}

export interface QuotaSlot {
  year: number;
  studyForm: StudyForm;
  passingGpa: number | null;
  placesCount: number;
  available: boolean;
  tuitionPerYearRub: number | null;
}

export interface PassingScoreConditions {
  year: number;
  baseGrade: AdmissionBaseGrade;
  fundingType: FundingType;
  studyForm: StudyForm;
  placesCount: number;
}

export interface ResolvedPassingScore {
  passingGpa: number;
  conditions: PassingScoreConditions;
}

const STUDY_FORM_PRIORITY: ReadonlyArray<StudyForm> = ['FULL_TIME', 'PART_TIME', 'EXTRAMURAL'];

function studyFormRank(form: StudyForm): number {
  const index = STUDY_FORM_PRIORITY.indexOf(form);
  return index === -1 ? STUDY_FORM_PRIORITY.length : index;
}

function toQuotaSlot(candidate: PassingScoreCandidate): QuotaSlot {
  const available = candidate.placesCount > 0;
  return {
    year: candidate.year,
    studyForm: candidate.studyForm,
    passingGpa: available ? normalizeStudentGpa(candidate.passingScore) : null,
    placesCount: candidate.placesCount,
    available,
    tuitionPerYearRub:
      candidate.tuitionPerYearRub !== null && candidate.tuitionPerYearRub !== undefined
        ? Number(candidate.tuitionPerYearRub)
        : null,
  };
}

function selectQuotaSlotForFunding(
  inCampaignYear: ReadonlyArray<PassingScoreCandidate>,
  fundingType: FundingType,
): QuotaSlot | null {
  const matching = inCampaignYear.filter((candidate) => candidate.fundingType === fundingType);
  if (matching.length === 0) {
    return null;
  }
  const open = matching.filter((candidate) => candidate.placesCount > 0);
  const pool = open.length > 0 ? open : matching;
  const sorted = [...pool].sort((a, b) => studyFormRank(a.studyForm) - studyFormRank(b.studyForm));
  const chosen = sorted[0];
  return chosen ? toQuotaSlot(chosen) : null;
}

function extractTopSkills(raw: unknown, limit = 5): Array<{ name: string; score: number }> {
  const results: Array<{ name: string; score: number }> = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!isRecord(item)) continue;
      const rawName =
        typeof item.name === 'string'
          ? item.name
          : typeof item.title === 'string'
            ? item.title
            : typeof item.skill === 'string'
              ? item.skill
              : typeof item.code === 'string'
                ? item.code
                : null;
      const rawScore = Number(item.score ?? item.value ?? 0);
      if (rawName && rawName.trim().length > 0 && Number.isFinite(rawScore)) {
        results.push({ name: rawName.trim(), score: Math.round(rawScore) });
      }
    }
  } else if (isRecord(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      const score = Number(value);
      if (key.trim().length > 0 && Number.isFinite(score)) {
        results.push({ name: key.trim(), score: Math.round(score) });
      }
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

function getLegalDocMetadata(docType: LegalDocType): {
  friendlyTitle: string;
  purpose: string;
  isRequired: boolean;
} {
  switch (docType) {
    case 'MINOR_DATA_CONSENT':
      return {
        friendlyTitle: 'Согласие родителя на участие и обработку данных ребёнка',
        purpose: 'Участие в профориентационных профпробах Колледжа ГУАП и сохранение прогресса.',
        isRequired: true,
      };
    case 'PRIVACY_POLICY':
      return {
        friendlyTitle: 'Политика обработки персональных данных',
        purpose: 'Хранение профиля, результатов диагностики и истории обучения на платформе.',
        isRequired: true,
      };
    case 'TERMS_OF_USE':
      return {
        friendlyTitle: 'Пользовательское соглашение платформы',
        purpose: 'Правила доступа к личному кабинету, курсам, отчётам и сервисам навигатора.',
        isRequired: true,
      };
    case 'AI_PROCESSING_NOTICE':
      return {
        friendlyTitle: 'Уведомление об использовании ИИ-ассистента «Нави»',
        purpose: 'Персональные подсказки по выбору специальности и разбор практических заданий.',
        isRequired: false,
      };
    default:
      return {
        friendlyTitle: 'Согласие на обработку данных',
        purpose: 'Оформление разрешений для работы в личном кабинете платформы.',
        isRequired: true,
      };
  }
}

function fallbackLegalTitleByType(docType: LegalDocType): string {
  return getLegalDocMetadata(docType).friendlyTitle;
}

function sanitizeLegalTitle(rawTitle: string, fallbackType?: LegalDocType): string {
  const cleaned = rawTitle
    .replace(
      /\s*\([^)]*(?:152[\s-]*фз|фз[\s-]*152|федеральн[а-яё]*\s+закон[а-яё]*|ст\.?\s*9)[^)]*\)/giu,
      '',
    )
    .replace(/(?:№\s*)?152[\s-]*фз/giu, '')
    .replace(/фз[\s-]*152/giu, '')
    .replace(/федеральн[а-яё]*\s+закон[а-яё]*/giu, '')
    .replace(/ст\.?\s*9/giu, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s,;:-]+$/g, '')
    .trim();

  if (cleaned.length > 0) {
    return cleaned;
  }
  return fallbackType ? fallbackLegalTitleByType(fallbackType) : 'Документ согласия';
}

function sanitizeLegalBody(
  rawBody: string | null | undefined,
  fallbackType?: LegalDocType,
): string {
  if (!rawBody) {
    return fallbackType
      ? getLegalDocMetadata(fallbackType).purpose
      : 'Документ согласия на обработку данных платформы.';
  }
  const cleaned = rawBody
    .replace(
      /в\s+соответствии\s+с(?:о)?\s+(?:федеральн[а-яё]*\s+закон[а-яё]*\s*)?(?:№\s*)?(?:ст\.?\s*9\s*)?(?:152[\s-]*фз|фз[\s-]*152)(?:\s+и\s+(?:152[\s-]*фз|фз[\s-]*152))?/giu,
      'в соответствии с правилами платформы',
    )
    .replace(
      /в\s+соответствии\s+с(?:о)?\s+федеральн[а-яё]*\s+закон[а-яё]*/giu,
      'в соответствии с правилами платформы',
    )
    .replace(
      /в\s+соответствии\s+с(?:о)?\s+ст\.?\s*9(?:\s*(?:152[\s-]*фз|фз[\s-]*152))?/giu,
      'для несовершеннолетних пользователей',
    )
    .replace(
      /\s*\([^)]*(?:152[\s-]*фз|фз[\s-]*152|федеральн[а-яё]*\s+закон[а-яё]*|ст\.?\s*9)[^)]*\)/giu,
      '',
    )
    .replace(/(?:№\s*)?152[\s-]*фз/giu, '')
    .replace(/фз[\s-]*152/giu, '')
    .replace(/федеральн[а-яё]*\s+закон[а-яё]*/giu, '')
    .replace(/ст\.?\s*9/giu, '')
    .replace(/\(\s*\)/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+([.,;:])/g, '$1')
    .trim();

  if (cleaned.length > 0) {
    return cleaned;
  }
  return fallbackType
    ? getLegalDocMetadata(fallbackType).purpose
    : 'Документ согласия на обработку данных платформы.';
}

function normalizeConsentApiStatus(status: string): 'PENDING' | 'SIGNED' | 'REVOKED' {
  if (status === 'SIGNED') return 'SIGNED';
  if (status === 'WITHDRAWN' || status === 'REVOKED') return 'REVOKED';
  return 'PENDING';
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SYNTHETIC_PENDING_CONSENT_PATTERN =
  /^pending:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

function selectPassingScoreForSpecialty(
  passingScores: ReadonlyArray<PassingScoreCandidate>,
  params: {
    baseGrade: AdmissionBaseGrade;
    explicitFundingType?: FundingType;
    preferredStudyForm?: StudyForm;
  },
): ResolvedPassingScore | null {
  const byGrade = passingScores.filter((ps) => ps.baseGrade === params.baseGrade);
  if (byGrade.length === 0) {
    return null;
  }

  const campaignYear = Math.max(...byGrade.map((candidate) => candidate.year));
  const inCampaignYear = byGrade.filter((candidate) => candidate.year === campaignYear);

  const available: Array<{ candidate: PassingScoreCandidate; passingGpa: number }> = [];
  for (const candidate of inCampaignYear) {
    if (candidate.placesCount <= 0) {
      continue;
    }
    const passingGpa = normalizeStudentGpa(candidate.passingScore);
    if (passingGpa === null) {
      continue;
    }
    available.push({ candidate, passingGpa });
  }

  if (available.length === 0) {
    return null;
  }

  let byFunding: Array<{ candidate: PassingScoreCandidate; passingGpa: number }>;
  if (params.explicitFundingType) {
    byFunding = available.filter(
      (entry) => entry.candidate.fundingType === params.explicitFundingType,
    );
  } else {
    const budgetMatches = available.filter((entry) => entry.candidate.fundingType === 'BUDGET');
    byFunding =
      budgetMatches.length > 0
        ? budgetMatches
        : available.filter((entry) => entry.candidate.fundingType === 'PAID');
  }

  if (byFunding.length === 0) {
    return null;
  }

  const formPriority: StudyForm[] = [
    params.preferredStudyForm ?? 'FULL_TIME',
    'FULL_TIME',
    'PART_TIME',
    'EXTRAMURAL',
  ];

  let chosen: { candidate: PassingScoreCandidate; passingGpa: number } | undefined;
  for (const form of formPriority) {
    const match = byFunding.find((entry) => entry.candidate.studyForm === form);
    if (match) {
      chosen = match;
      break;
    }
  }
  chosen ??= byFunding[0];
  if (!chosen) {
    return null;
  }

  return {
    passingGpa: chosen.passingGpa,
    conditions: {
      year: chosen.candidate.year,
      baseGrade: chosen.candidate.baseGrade,
      fundingType: chosen.candidate.fundingType,
      studyForm: chosen.candidate.studyForm,
      placesCount: chosen.candidate.placesCount,
    },
  };
}

function normalizeDeliveryFormat(
  raw: CourseDeliveryFormat | string | null | undefined,
): 'ONLINE' | 'OFFLINE' {
  return raw === 'OFFLINE' ? 'OFFLINE' : 'ONLINE';
}

function normalizeTrialStatus(status: string): 'COMPLETED' | 'IN_PROGRESS' | 'NOT_STARTED' {
  if (status === 'COMPLETED') return 'COMPLETED';
  if (status === 'IN_PROGRESS') return 'IN_PROGRESS';
  return 'NOT_STARTED';
}

function extractStringTags(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((tag): tag is string => typeof tag === 'string') : [];
}

@Injectable()
export class ParentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async linkChild(
    parentUserId: string,
    dto: LinkChildDto,
    ipAddress?: string | null,
    correlationId?: string | null,
  ) {
    const normalizedCode = normalizeParentInviteCode(dto.code);
    if (!/^[A-Z0-9]{6,16}$/.test(normalizedCode)) {
      throw new BadRequestException('Invalid parent invite code format');
    }

    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const codeRecord = await tx.parentAccessCode.findUnique({
        where: { code: normalizedCode },
      });

      if (!codeRecord) {
        throw new NotFoundException('Parent invite code not found');
      }

      if (codeRecord.revokedAt !== null) {
        throw new ConflictException('Parent invite code has been revoked');
      }

      if (codeRecord.usedAt !== null) {
        throw new ConflictException('Parent invite code has already been used');
      }

      if (codeRecord.expiresAt.getTime() <= now.getTime()) {
        throw new BadRequestException('Parent invite code has expired');
      }

      const existingLink =
        typeof tx.parentChildLink?.findUnique === 'function'
          ? await tx.parentChildLink.findUnique({
              where: {
                parentId_studentId: {
                  parentId: parentUserId,
                  studentId: codeRecord.studentId,
                },
              },
              select: { status: true },
            })
          : null;

      if (existingLink && existingLink.status === 'ACTIVE') {
        throw new ConflictException('Child profile is already linked to this parent account');
      }

      const redeemed = await tx.parentAccessCode.updateMany({
        where: {
          id: codeRecord.id,
          usedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          usedAt: now,
          usedByParentId: parentUserId,
        },
      });

      if (redeemed.count !== 1) {
        throw new ConflictException('Parent invite code is no longer valid');
      }

      const scope = isRecord(codeRecord.visibilityScope) ? codeRecord.visibilityScope : {};
      const canViewDiagnostics =
        typeof scope.canViewDiagnostics === 'boolean' ? scope.canViewDiagnostics : true;
      const canViewTrials = typeof scope.canViewTrials === 'boolean' ? scope.canViewTrials : true;
      const canViewRoadmap =
        typeof scope.canViewRoadmap === 'boolean' ? scope.canViewRoadmap : true;

      await tx.parentProfile.upsert({
        where: { userId: parentUserId },
        update: { activeChildId: codeRecord.studentId },
        create: {
          userId: parentUserId,
          activeChildId: codeRecord.studentId,
        },
      });

      const link = await tx.parentChildLink.upsert({
        where: {
          parentId_studentId: {
            parentId: parentUserId,
            studentId: codeRecord.studentId,
          },
        },
        update: {
          canViewDiagnostics,
          canViewTrials,
          canViewRoadmap,
          status: 'ACTIVE',
          linkedAt: now,
          revokedAt: null,
        },
        create: {
          parentId: parentUserId,
          studentId: codeRecord.studentId,
          canViewDiagnostics,
          canViewTrials,
          canViewRoadmap,
          status: 'ACTIVE',
          linkedAt: now,
        },
        include: {
          student: {
            include: {
              user: {
                select: { id: true, fullName: true, email: true, avatarFileId: true },
              },
            },
          },
        },
      });

      return link;
    });

    await this.auditService.log({
      actorUserId: parentUserId,
      actorRole: 'PARENT',
      action: 'PARENT_CHILD_LINKED',
      entityType: 'ParentChildLink',
      entityId: result.id,
      ipAddress,
      correlationId,
      metadata: {
        studentId: result.studentId,
        canViewDiagnostics: result.canViewDiagnostics,
        canViewTrials: result.canViewTrials,
        canViewRoadmap: result.canViewRoadmap,
      },
    });

    return {
      id: result.id,
      parentId: result.parentId,
      studentId: result.studentId,
      status: result.status,
      linkedAt: result.linkedAt,
      visibilityScope: {
        canViewDiagnostics: result.canViewDiagnostics,
        canViewTrials: result.canViewTrials,
        canViewRoadmap: result.canViewRoadmap,
      },
      student: {
        id: result.student.userId,
        fullName: result.student.user.fullName,
        email: result.student.user.email,
        avatarFileId: result.student.user.avatarFileId,
        educationStage: result.student.educationStage,
        gradeOrCourse: result.student.gradeOrCourse,
        city: result.student.city,
        isMinor: result.student.isMinor,
        gpaOrExamScore:
          result.student.gpaOrExamScore !== null && result.student.gpaOrExamScore !== undefined
            ? Number(result.student.gpaOrExamScore)
            : null,
        gpa: normalizeStudentGpa(result.student.gpaOrExamScore),
        enrollmentStatus: result.student.enrollmentStatus,
        xp: result.student.xp,
        level: result.student.level,
      },
    };
  }

  async listChildren(parentUserId: string) {
    const links = await this.prisma.parentChildLink.findMany({
      where: {
        parentId: parentUserId,
        status: 'ACTIVE',
      },
      orderBy: { linkedAt: 'desc' },
      include: {
        student: {
          include: {
            user: {
              select: { id: true, fullName: true, email: true, avatarFileId: true },
            },
          },
        },
      },
    });

    return links.map((link) => ({
      linkId: link.id,
      studentId: link.studentId,
      status: link.status,
      linkedAt: link.linkedAt,
      visibilityScope: {
        canViewDiagnostics: link.canViewDiagnostics,
        canViewTrials: link.canViewTrials,
        canViewRoadmap: link.canViewRoadmap,
      },
      student: {
        id: link.student.userId,
        fullName: link.student.user.fullName,
        email: link.student.user.email,
        avatarFileId: link.student.user.avatarFileId,
        educationStage: link.student.educationStage,
        gradeOrCourse: link.student.gradeOrCourse,
        city: link.student.city,
        isMinor: link.student.isMinor,
        gpaOrExamScore:
          link.student.gpaOrExamScore !== null && link.student.gpaOrExamScore !== undefined
            ? Number(link.student.gpaOrExamScore)
            : null,
        gpa: normalizeStudentGpa(link.student.gpaOrExamScore),
        enrollmentStatus: link.student.enrollmentStatus,
        xp: link.student.xp,
        level: link.student.level,
      },
    }));
  }

  async setActiveChild(parentUserId: string, studentId: string) {
    const link = await this.prisma.parentChildLink.findUnique({
      where: {
        parentId_studentId: {
          parentId: parentUserId,
          studentId,
        },
      },
      select: { status: true },
    });

    if (!link || link.status !== 'ACTIVE') {
      throw new ForbiddenException('Child is not linked to this parent account');
    }

    await this.prisma.parentProfile.upsert({
      where: { userId: parentUserId },
      update: { activeChildId: studentId },
      create: {
        userId: parentUserId,
        activeChildId: studentId,
      },
    });

    return { activeChildId: studentId };
  }

  private async resolvePassingScoreForStudentSpecialty(
    specialtyId: string,
    student: { educationStage: string; gradeOrCourse: string | null },
    activeRequests: ReadonlyArray<{
      specialtyId: string;
      baseGrade: AdmissionBaseGrade;
      fundingType: FundingType;
    }>,
  ): Promise<ResolvedPassingScore | null> {
    const passingScores = await this.prisma.specialtyPassingScore.findMany({
      where: { specialtyId },
    });
    const matchingRequest = activeRequests.find((req) => req.specialtyId === specialtyId);
    const baseGrade =
      matchingRequest?.baseGrade ??
      inferStudentBaseGrade(student.educationStage, student.gradeOrCourse);

    return selectPassingScoreForSpecialty(passingScores, {
      baseGrade,
      explicitFundingType: matchingRequest?.fundingType,
      preferredStudyForm: 'FULL_TIME',
    });
  }

  async getChildOverview(parentUserId: string, actorRole: UserRole, studentId: string) {
    const scope = await this.resolveVisibilityScope(parentUserId, actorRole, studentId);

    const student = await this.prisma.studentProfile.findUnique({
      where: { userId: studentId },
      include: {
        user: {
          select: { id: true, fullName: true, email: true, avatarFileId: true },
        },
        streak: true,
        enrolledSpecialty: {
          select: {
            id: true,
            code: true,
            title: true,
            instituteName: true,
            level: true,
            organization: {
              select: {
                shortName: true,
              },
            },
          },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found');
    }

    const [roadmap, enrollments, certificates, latestDiagnostic, skillProfile, enrollmentRequests] =
      await Promise.all([
        scope.canViewRoadmap
          ? this.prisma.careerRoadmap.findUnique({
              where: { studentId },
              include: {
                currentGoalSpecialty: {
                  select: {
                    id: true,
                    code: true,
                    title: true,
                    instituteName: true,
                    level: true,
                    organization: {
                      select: {
                        shortName: true,
                      },
                    },
                  },
                },
                steps: {
                  orderBy: { orderIndex: 'asc' },
                },
              },
            })
          : Promise.resolve(null),
        scope.canViewTrials
          ? this.prisma.courseEnrollment.findMany({
              where: { studentId },
              orderBy: { startedAt: 'desc' },
              include: {
                course: {
                  select: {
                    id: true,
                    title: true,
                    shortDescription: true,
                    deliveryFormat: true,
                    isProTrial: true,
                    deletedAt: true,
                    durationHours: true,
                    hasCertificate: true,
                    skillTags: true,
                    organization: {
                      select: {
                        shortName: true,
                      },
                    },
                    _count: {
                      select: {
                        lessons: { where: { deletedAt: null } },
                      },
                    },
                  },
                },
              },
            })
          : Promise.resolve(null),
        scope.canViewTrials
          ? this.prisma.certificate.findMany({
              where: { studentId },
              orderBy: { issuedAt: 'desc' },
            })
          : Promise.resolve(null),
        scope.canViewDiagnostics
          ? this.prisma.diagnosticResult.findFirst({
              where: { studentId },
              orderBy: { calculatedAt: 'desc' },
            })
          : Promise.resolve(null),
        scope.canViewDiagnostics
          ? this.prisma.studentSkillProfile.findUnique({
              where: { studentId },
            })
          : Promise.resolve(null),
        this.prisma.enrollmentRequest.findMany({
          where: { studentId },
          orderBy: { submittedAt: 'desc' },
        }),
      ]);

    const activeRequests = enrollmentRequests.filter((req) => req.status !== 'REJECTED');

    let goalSpecialtySource: {
      id: string;
      code: string;
      title: string;
      instituteName: string;
      level: SpecialtyLevel;
      organization?: { shortName: string } | null;
    } | null = student.enrolledSpecialty ?? null;

    if (!goalSpecialtySource && scope.canViewRoadmap && roadmap?.currentGoalSpecialty) {
      goalSpecialtySource = roadmap.currentGoalSpecialty;
    }

    if (!goalSpecialtySource && scope.canViewRoadmap && roadmap?.currentGoalSpecialtyId) {
      goalSpecialtySource = await this.prisma.specialty.findFirst({
        where: { id: roadmap.currentGoalSpecialtyId, deletedAt: null },
        select: {
          id: true,
          code: true,
          title: true,
          instituteName: true,
          level: true,
          organization: {
            select: {
              shortName: true,
            },
          },
        },
      });
    }

    if (!goalSpecialtySource && activeRequests[0]?.specialtyId) {
      goalSpecialtySource = await this.prisma.specialty.findFirst({
        where: { id: activeRequests[0].specialtyId, deletedAt: null },
        select: {
          id: true,
          code: true,
          title: true,
          instituteName: true,
          level: true,
          organization: {
            select: {
              shortName: true,
            },
          },
        },
      });
    }

    const enrolledPassing = student.enrolledSpecialty
      ? await this.resolvePassingScoreForStudentSpecialty(
          student.enrolledSpecialty.id,
          student,
          activeRequests,
        )
      : null;

    const goalPassing = goalSpecialtySource
      ? goalSpecialtySource.id === student.enrolledSpecialty?.id
        ? enrolledPassing
        : await this.resolvePassingScoreForStudentSpecialty(
            goalSpecialtySource.id,
            student,
            activeRequests,
          )
      : null;

    const activeEnrollments = enrollments
      ? enrollments.filter((e) => e.course && e.course.deletedAt == null)
      : null;

    const trials: Array<{
      id: string;
      courseId: string;
      title: string;
      shortDescription: string;
      organizationName: string;
      format: 'ONLINE' | 'OFFLINE';
      status: 'COMPLETED' | 'IN_PROGRESS' | 'NOT_STARTED';
      progressPercent: number;
      durationHours: number | null;
      lessonsCount: number;
      skillTags: string[];
    }> = [];
    const seenCourseIds = new Set<string>();

    if (activeEnrollments) {
      for (const e of activeEnrollments) {
        if (!e.course.isProTrial) continue;
        if (seenCourseIds.has(e.courseId)) continue;
        seenCourseIds.add(e.courseId);
        trials.push({
          id: e.id,
          courseId: e.courseId,
          title: e.course.title,
          shortDescription: e.course.shortDescription ?? '',
          organizationName: e.course.organization?.shortName ?? 'Колледж ГУАП',
          format: normalizeDeliveryFormat(e.course.deliveryFormat),
          status: normalizeTrialStatus(e.status),
          progressPercent: e.progressPercent,
          durationHours:
            e.course.durationHours !== null && e.course.durationHours !== undefined
              ? Number(e.course.durationHours)
              : null,
          lessonsCount: e.course._count?.lessons ?? 0,
          skillTags: extractStringTags(e.course.skillTags),
        });
      }
    }

    return {
      student: {
        id: student.userId,
        fullName: student.user.fullName,
        email: student.user.email,
        educationStage: student.educationStage,
        gradeOrCourse: student.gradeOrCourse,
        city: student.city,
        isMinor: student.isMinor,
        gpaOrExamScore:
          student.gpaOrExamScore !== null && student.gpaOrExamScore !== undefined
            ? Number(student.gpaOrExamScore)
            : null,
        gpa: normalizeStudentGpa(student.gpaOrExamScore),
        enrollmentStatus: student.enrollmentStatus,
        enrolledSpecialty: student.enrolledSpecialty
          ? {
              id: student.enrolledSpecialty.id,
              code: student.enrolledSpecialty.code,
              title: student.enrolledSpecialty.title,
              instituteName: student.enrolledSpecialty.instituteName,
              organizationName: student.enrolledSpecialty.organization?.shortName ?? null,
              level: student.enrolledSpecialty.level,
              passingScore: enrolledPassing?.passingGpa ?? null,
              passingConditions: enrolledPassing?.conditions ?? null,
            }
          : null,
        xp: student.xp,
        level: student.level,
        streakDays: student.streak?.currentStreakDays ?? 0,
      },
      visibilityScope: scope,
      goalSpecialty: goalSpecialtySource
        ? {
            id: goalSpecialtySource.id,
            code: goalSpecialtySource.code,
            title: goalSpecialtySource.title,
            instituteName: goalSpecialtySource.instituteName,
            organizationName: goalSpecialtySource.organization?.shortName ?? null,
            level: goalSpecialtySource.level,
            passingGpa: goalPassing?.passingGpa ?? null,
            passingConditions: goalPassing?.conditions ?? null,
          }
        : null,
      roadmap: roadmap
        ? {
            id: roadmap.id,
            currentGoalTitle: roadmap.currentGoalTitle,
            completionPercent: roadmap.completionPercent,
            steps: roadmap.steps.map((step) => ({
              ...step,
              order: step.orderIndex,
            })),
          }
        : null,
      trials,
      learning: activeEnrollments
        ? {
            enrollments: activeEnrollments.map((e) => ({
              id: e.id,
              courseId: e.courseId,
              title: e.course.title,
              shortDescription: e.course.shortDescription ?? '',
              isProTrial: e.course.isProTrial,
              durationHours:
                e.course.durationHours !== null && e.course.durationHours !== undefined
                  ? Number(e.course.durationHours)
                  : null,
              lessonsCount: e.course._count?.lessons ?? 0,
              skillTags: extractStringTags(e.course.skillTags),
              organizationName: e.course.organization?.shortName ?? 'Колледж ГУАП',
              format: normalizeDeliveryFormat(e.course.deliveryFormat),
              status: e.status,
              progressPercent: e.progressPercent,
              startedAt: e.startedAt,
              completedAt: e.completedAt,
            })),
            certificates: certificates ?? [],
          }
        : null,
      latestDiagnosticSummary: latestDiagnostic
        ? {
            id: latestDiagnostic.id,
            summary: latestDiagnostic.summary,
            dominantTracks: latestDiagnostic.dominantTracks,
            calculatedAt: latestDiagnostic.calculatedAt,
          }
        : null,
      skillProfile: skillProfile ?? null,
    };
  }

  async getChildDiagnosticReport(parentUserId: string, actorRole: UserRole, studentId: string) {
    const scope = await this.resolveVisibilityScope(parentUserId, actorRole, studentId);
    if (!scope.canViewDiagnostics) {
      throw new ForbiddenException(
        'Access to diagnostic report is disabled by child visibility settings',
      );
    }

    const [latestResult, skillProfile, studentProfile, enrollmentRequests] = await Promise.all([
      this.prisma.diagnosticResult.findFirst({
        where: { studentId },
        orderBy: { calculatedAt: 'desc' },
      }),
      this.prisma.studentSkillProfile.findUnique({
        where: { studentId },
      }),
      this.prisma.studentProfile.findUnique({
        where: { userId: studentId },
        select: { educationStage: true, gradeOrCourse: true },
      }),
      this.prisma.enrollmentRequest.findMany({
        where: { studentId },
        orderBy: { submittedAt: 'desc' },
      }),
    ]);

    if (!latestResult) {
      throw new NotFoundException('No completed diagnostic report found for student');
    }

    const recommendedIds = Array.isArray(latestResult.recommendedSpecialtyIds)
      ? latestResult.recommendedSpecialtyIds.filter((v): v is string => typeof v === 'string')
      : [];

    const rawRecommendedSpecialties =
      recommendedIds.length > 0
        ? await this.prisma.specialty.findMany({
            where: { id: { in: recommendedIds }, deletedAt: null },
            select: {
              id: true,
              code: true,
              title: true,
              directionName: true,
              level: true,
              instituteName: true,
              averageJuniorSalaryRub: true,
              organization: {
                select: {
                  shortName: true,
                },
              },
            },
          })
        : [];

    const orderMap = new Map(recommendedIds.map((id, index) => [id, index]));
    const orderedRecommendedSpecialties = [...rawRecommendedSpecialties].sort(
      (a, b) =>
        (orderMap.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (orderMap.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );

    const activeRequests = enrollmentRequests.filter((req) => req.status !== 'REJECTED');
    const studentBaseContext = studentProfile ?? {
      educationStage: 'SCHOOL_9',
      gradeOrCourse: null,
    };

    const recommendedSpecialties = await Promise.all(
      orderedRecommendedSpecialties.map(async (spec) => {
        const resolved = await this.resolvePassingScoreForStudentSpecialty(
          spec.id,
          studentBaseContext,
          activeRequests,
        );
        const { organization, ...specFields } = spec;
        return {
          ...specFields,
          organizationName: organization?.shortName ?? null,
          passingGpa: resolved?.passingGpa ?? null,
          passingConditions: resolved?.conditions ?? null,
        };
      }),
    );

    return {
      result: latestResult,
      skillProfile,
      recommendedSpecialties,
    };
  }

  async getChildReport(parentUserId: string, actorRole: UserRole, studentId: string) {
    const scope = await this.resolveVisibilityScope(parentUserId, actorRole, studentId);

    const student = await this.prisma.studentProfile.findUnique({
      where: { userId: studentId },
      include: {
        user: {
          select: { id: true, fullName: true, email: true, avatarFileId: true },
        },
        streak: true,
        enrolledSpecialty: {
          select: {
            id: true,
            code: true,
            title: true,
            instituteName: true,
            level: true,
            organization: {
              select: {
                shortName: true,
              },
            },
          },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found');
    }

    const [
      roadmap,
      enrollments,
      certificates,
      latestDiagnostic,
      skillProfile,
      enrollmentRequests,
      childConsents,
      activeLegalDocuments,
    ] = await Promise.all([
      scope.canViewRoadmap
        ? this.prisma.careerRoadmap.findUnique({
            where: { studentId },
            include: {
              currentGoalSpecialty: {
                select: {
                  id: true,
                  code: true,
                  title: true,
                  instituteName: true,
                  level: true,
                  organization: {
                    select: {
                      shortName: true,
                    },
                  },
                },
              },
              steps: {
                orderBy: { orderIndex: 'asc' },
              },
            },
          })
        : Promise.resolve(null),
      scope.canViewTrials
        ? this.prisma.courseEnrollment.findMany({
            where: { studentId },
            orderBy: { startedAt: 'desc' },
            include: {
              course: {
                select: {
                  id: true,
                  title: true,
                  deliveryFormat: true,
                  isProTrial: true,
                  deletedAt: true,
                  durationHours: true,
                  organization: {
                    select: {
                      shortName: true,
                    },
                  },
                  _count: {
                    select: {
                      lessons: { where: { deletedAt: null } },
                    },
                  },
                },
              },
            },
          })
        : Promise.resolve(null),
      scope.canViewTrials
        ? this.prisma.certificate.findMany({
            where: { studentId },
            orderBy: { issuedAt: 'desc' },
          })
        : Promise.resolve(null),
      scope.canViewDiagnostics
        ? this.prisma.diagnosticResult.findFirst({
            where: { studentId },
            orderBy: { calculatedAt: 'desc' },
          })
        : Promise.resolve(null),
      scope.canViewDiagnostics
        ? this.prisma.studentSkillProfile.findUnique({
            where: { studentId },
          })
        : Promise.resolve(null),
      this.prisma.enrollmentRequest.findMany({
        where: { studentId },
        orderBy: { submittedAt: 'desc' },
        include: {
          specialty: {
            select: {
              id: true,
              code: true,
              title: true,
              level: true,
              instituteName: true,
              organization: {
                select: {
                  shortName: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.consent.findMany({
        where:
          actorRole === 'PARENT'
            ? { subjectUserId: { in: [studentId, parentUserId] } }
            : { subjectUserId: studentId },
        include: {
          document: {
            select: {
              id: true,
              type: true,
              title: true,
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.legalDocument.findMany({
        where: { isCurrent: true },
        orderBy: { effectiveFrom: 'desc' },
        select: {
          id: true,
          type: true,
          title: true,
        },
      }),
    ]);

    const studentBaseGrade = inferStudentBaseGrade(student.educationStage, student.gradeOrCourse);
    const studentGpa = normalizeStudentGpa(student.gpaOrExamScore);
    const activeRequests = enrollmentRequests.filter((req) => req.status !== 'REJECTED');
    const latestActiveRequest = activeRequests[0] ?? null;

    let goalSpecialtySource: {
      id: string;
      code: string;
      title: string;
      instituteName: string | null;
      level: SpecialtyLevel;
      organization?: { shortName: string } | null;
    } | null = student.enrolledSpecialty ?? null;

    if (!goalSpecialtySource && scope.canViewRoadmap && roadmap?.currentGoalSpecialty) {
      goalSpecialtySource = roadmap.currentGoalSpecialty;
    }

    if (!goalSpecialtySource && scope.canViewRoadmap && roadmap?.currentGoalSpecialtyId) {
      goalSpecialtySource = await this.prisma.specialty.findFirst({
        where: { id: roadmap.currentGoalSpecialtyId, deletedAt: null },
        select: {
          id: true,
          code: true,
          title: true,
          instituteName: true,
          level: true,
          organization: {
            select: {
              shortName: true,
            },
          },
        },
      });
    }

    if (!goalSpecialtySource && latestActiveRequest?.specialtyId) {
      goalSpecialtySource = await this.prisma.specialty.findFirst({
        where: { id: latestActiveRequest.specialtyId, deletedAt: null },
        select: {
          id: true,
          code: true,
          title: true,
          instituteName: true,
          level: true,
          organization: {
            select: {
              shortName: true,
            },
          },
        },
      });
    }

    let targetSpecialty: {
      id: string;
      code: string;
      title: string;
      instituteName: string | null;
      organizationName: string | null;
      level: SpecialtyLevel;
      campaignYear: number | null;
      baseGrade: AdmissionBaseGrade;
      activePassingGpa: number | null;
      activePassingConditions: PassingScoreConditions | null;
      budget: QuotaSlot | null;
      paid: QuotaSlot | null;
      allConditions: Array<QuotaSlot & { baseGrade: AdmissionBaseGrade; fundingType: FundingType }>;
      admissionChance: {
        band: 'HIGH' | 'BORDERLINE' | 'BELOW';
        delta: number;
        readinessPercent: number;
        comparedAgainst: 'BUDGET' | 'PAID';
      } | null;
    } | null = null;

    if (goalSpecialtySource) {
      const passingScores = await this.prisma.specialtyPassingScore.findMany({
        where: { specialtyId: goalSpecialtySource.id },
      });
      const matchingRequest = activeRequests.find(
        (req) => req.specialtyId === goalSpecialtySource.id,
      );
      const targetBaseGrade = matchingRequest?.baseGrade ?? studentBaseGrade;
      const byGrade = passingScores.filter((ps) => ps.baseGrade === targetBaseGrade);
      const campaignYear = byGrade.length > 0 ? Math.max(...byGrade.map((c) => c.year)) : null;
      const inCampaignYear =
        campaignYear !== null ? byGrade.filter((c) => c.year === campaignYear) : [];

      const budgetSlot = selectQuotaSlotForFunding(inCampaignYear, 'BUDGET');
      const paidSlot = selectQuotaSlotForFunding(inCampaignYear, 'PAID');
      const activePassing = selectPassingScoreForSpecialty(passingScores, {
        baseGrade: targetBaseGrade,
        explicitFundingType: matchingRequest?.fundingType,
        preferredStudyForm: 'FULL_TIME',
      });

      const activePassingGpa = activePassing?.passingGpa ?? null;
      const activePassingConditions = activePassing?.conditions ?? null;

      let admissionChance: {
        band: 'HIGH' | 'BORDERLINE' | 'BELOW';
        delta: number;
        readinessPercent: number;
        comparedAgainst: 'BUDGET' | 'PAID';
      } | null = null;

      if (studentGpa !== null && activePassingGpa !== null && activePassingConditions !== null) {
        const delta = Number((studentGpa - activePassingGpa).toFixed(2));
        const band: 'HIGH' | 'BORDERLINE' | 'BELOW' =
          delta >= 0.05 ? 'HIGH' : delta >= -0.15 ? 'BORDERLINE' : 'BELOW';
        const readinessPercent = Math.min(
          100,
          Math.max(12, Math.round(((studentGpa - 3) / Math.max(0.2, activePassingGpa - 3)) * 100)),
        );
        admissionChance = {
          band,
          delta,
          readinessPercent,
          comparedAgainst: activePassingConditions.fundingType,
        };
      }

      const allConditions = [...passingScores]
        .sort((a, b) => {
          if (b.year !== a.year) return b.year - a.year;
          if (a.baseGrade !== b.baseGrade) return a.baseGrade === 'GRADE_9' ? -1 : 1;
          if (a.fundingType !== b.fundingType) return a.fundingType === 'BUDGET' ? -1 : 1;
          return studyFormRank(a.studyForm) - studyFormRank(b.studyForm);
        })
        .map((ps) => ({
          ...toQuotaSlot(ps),
          baseGrade: ps.baseGrade,
          fundingType: ps.fundingType,
        }));

      targetSpecialty = {
        id: goalSpecialtySource.id,
        code: goalSpecialtySource.code,
        title: goalSpecialtySource.title,
        instituteName: goalSpecialtySource.instituteName,
        organizationName: goalSpecialtySource.organization?.shortName ?? null,
        level: goalSpecialtySource.level,
        campaignYear,
        baseGrade: targetBaseGrade,
        activePassingGpa,
        activePassingConditions,
        budget: budgetSlot,
        paid: paidSlot,
        allConditions,
        admissionChance,
      };
    }

    const activeApplication = latestActiveRequest
      ? {
          id: latestActiveRequest.id,
          specialtyId: latestActiveRequest.specialtyId,
          specialtyCode: latestActiveRequest.specialty?.code ?? null,
          specialtyTitle: latestActiveRequest.specialty?.title ?? null,
          specialtyLevel: latestActiveRequest.specialty?.level ?? null,
          organizationName: latestActiveRequest.specialty?.organization?.shortName ?? null,
          matchesTargetSpecialty: Boolean(
            targetSpecialty && latestActiveRequest.specialtyId === targetSpecialty.id,
          ),
          baseGrade: latestActiveRequest.baseGrade,
          fundingType: latestActiveRequest.fundingType,
          status: latestActiveRequest.status,
          submittedAt: latestActiveRequest.submittedAt,
        }
      : null;

    const roadmapSummary =
      scope.canViewRoadmap && roadmap
        ? (() => {
            const steps = roadmap.steps.map((step) => ({
              id: step.id,
              order: step.orderIndex,
              title: step.title,
              status: step.status,
              completedAt: step.completedAt,
            }));
            const completedSteps = steps.filter((s) => s.status === 'COMPLETED').length;
            const activeStep =
              steps.find((s) => s.status === 'ACTIVE') ??
              steps.find((s) => s.status !== 'COMPLETED') ??
              null;
            return {
              id: roadmap.id,
              currentGoalTitle: roadmap.currentGoalTitle,
              completionPercent: roadmap.completionPercent,
              totalSteps: steps.length,
              completedSteps,
              activeStepTitle: activeStep?.title ?? null,
              steps,
            };
          })()
        : null;

    let trialsSummary: {
      totalCount: number;
      completedCount: number;
      inProgressCount: number;
      onlineCount: number;
      offlineCount: number;
      certificatesCount: number;
      items: Array<{
        id: string;
        courseId: string;
        title: string;
        organizationName: string;
        format: 'ONLINE' | 'OFFLINE';
        status: 'COMPLETED' | 'IN_PROGRESS' | 'NOT_STARTED';
        progressPercent: number;
        durationHours: number | null;
        lessonsCount: number;
      }>;
    } | null = null;

    if (scope.canViewTrials) {
      const trialItems: Array<{
        id: string;
        courseId: string;
        title: string;
        organizationName: string;
        format: 'ONLINE' | 'OFFLINE';
        status: 'COMPLETED' | 'IN_PROGRESS' | 'NOT_STARTED';
        progressPercent: number;
        durationHours: number | null;
        lessonsCount: number;
      }> = [];
      const seenCourseIds = new Set<string>();
      for (const enrollment of enrollments ?? []) {
        if (!enrollment.course || enrollment.course.deletedAt != null) continue;
        if (!enrollment.course.isProTrial) continue;
        if (seenCourseIds.has(enrollment.courseId)) continue;
        seenCourseIds.add(enrollment.courseId);
        trialItems.push({
          id: enrollment.id,
          courseId: enrollment.courseId,
          title: enrollment.course.title,
          organizationName: enrollment.course.organization?.shortName ?? 'Колледж ГУАП',
          format: normalizeDeliveryFormat(enrollment.course.deliveryFormat),
          status: normalizeTrialStatus(enrollment.status),
          progressPercent: enrollment.progressPercent,
          durationHours:
            enrollment.course.durationHours !== null &&
            enrollment.course.durationHours !== undefined
              ? Number(enrollment.course.durationHours)
              : null,
          lessonsCount: enrollment.course._count?.lessons ?? 0,
        });
      }
      trialsSummary = {
        totalCount: trialItems.length,
        completedCount: trialItems.filter((item) => item.status === 'COMPLETED').length,
        inProgressCount: trialItems.filter((item) => item.status === 'IN_PROGRESS').length,
        onlineCount: trialItems.filter((item) => item.format === 'ONLINE').length,
        offlineCount: trialItems.filter((item) => item.format === 'OFFLINE').length,
        certificatesCount: certificates?.length ?? 0,
        items: trialItems,
      };
    }

    let diagnosticsSummary: {
      calculatedAt: Date;
      summary: string;
      dominantTracks: string[];
      topHardSkills: Array<{ name: string; score: number }>;
      topSoftSkills: Array<{ name: string; score: number }>;
      recommendedSpecialties: Array<{
        id: string;
        code: string;
        title: string;
        instituteName: string | null;
        organizationName: string | null;
        level: SpecialtyLevel;
        passingGpa: number | null;
        passingConditions: PassingScoreConditions | null;
        budgetPlaces: number;
        paidPlaces: number;
      }>;
    } | null = null;

    if (scope.canViewDiagnostics && latestDiagnostic) {
      const recommendedIds = Array.isArray(latestDiagnostic.recommendedSpecialtyIds)
        ? latestDiagnostic.recommendedSpecialtyIds.filter((v): v is string => typeof v === 'string')
        : [];
      const rawRecommendedSpecialties =
        recommendedIds.length > 0
          ? await this.prisma.specialty.findMany({
              where: { id: { in: recommendedIds }, deletedAt: null },
              select: {
                id: true,
                code: true,
                title: true,
                instituteName: true,
                level: true,
                organization: {
                  select: {
                    shortName: true,
                  },
                },
              },
            })
          : [];
      const orderMap = new Map(recommendedIds.map((id, index) => [id, index]));
      const orderedRecommended = [...rawRecommendedSpecialties].sort(
        (a, b) =>
          (orderMap.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
          (orderMap.get(b.id) ?? Number.MAX_SAFE_INTEGER),
      );

      const recommendedSpecialties = await Promise.all(
        orderedRecommended.map(async (spec) => {
          const scores = await this.prisma.specialtyPassingScore.findMany({
            where: { specialtyId: spec.id },
          });
          const matchingReq = activeRequests.find((req) => req.specialtyId === spec.id);
          const specBaseGrade = matchingReq?.baseGrade ?? studentBaseGrade;
          const byGrade = scores.filter((ps) => ps.baseGrade === specBaseGrade);
          const specCampaignYear =
            byGrade.length > 0 ? Math.max(...byGrade.map((c) => c.year)) : null;
          const inYear =
            specCampaignYear !== null ? byGrade.filter((c) => c.year === specCampaignYear) : [];
          const budgetSlot = selectQuotaSlotForFunding(inYear, 'BUDGET');
          const paidSlot = selectQuotaSlotForFunding(inYear, 'PAID');
          const resolved = selectPassingScoreForSpecialty(scores, {
            baseGrade: specBaseGrade,
            explicitFundingType: matchingReq?.fundingType,
            preferredStudyForm: 'FULL_TIME',
          });
          return {
            id: spec.id,
            code: spec.code,
            title: spec.title,
            instituteName: spec.instituteName,
            organizationName: spec.organization?.shortName ?? null,
            level: spec.level,
            passingGpa: resolved?.passingGpa ?? null,
            passingConditions: resolved?.conditions ?? null,
            budgetPlaces: budgetSlot?.available ? budgetSlot.placesCount : 0,
            paidPlaces: paidSlot?.available ? paidSlot.placesCount : 0,
          };
        }),
      );

      const diagnosticTracks = extractStringTags(latestDiagnostic.dominantTracks);
      const fallbackTracks = extractStringTags(skillProfile?.dominantTracks);

      diagnosticsSummary = {
        calculatedAt: latestDiagnostic.calculatedAt,
        summary: latestDiagnostic.summary,
        dominantTracks: diagnosticTracks.length > 0 ? diagnosticTracks : fallbackTracks,
        topHardSkills: extractTopSkills(skillProfile?.hardSkills),
        topSoftSkills: extractTopSkills(skillProfile?.softSkills),
        recommendedSpecialties,
      };
    }

    let pendingCount = 0;
    let signedCount = 0;
    let revokedCount = 0;
    const pendingTitles: string[] = [];
    const handledConsentIds = new Set<string>();

    for (const doc of activeLegalDocuments) {
      if (doc.type === 'MINOR_DATA_CONSENT' && !student.isMinor) {
        continue;
      }

      const expectedSubjectId =
        doc.type === 'MINOR_DATA_CONSENT'
          ? studentId
          : actorRole === 'PARENT'
            ? parentUserId
            : studentId;

      const matchingConsents = childConsents.filter(
        (c) => c.documentId === doc.id && c.subjectUserId === expectedSubjectId,
      );

      for (const matched of matchingConsents) {
        handledConsentIds.add(matched.id);
      }

      const hasSigned = matchingConsents.some((c) => c.status === 'SIGNED');
      const withdrawnCountForDoc = matchingConsents.filter((c) => c.status === 'WITHDRAWN').length;

      if (withdrawnCountForDoc > 0) {
        revokedCount += withdrawnCountForDoc;
      }

      if (hasSigned) {
        signedCount += 1;
      } else {
        const ownConsent = matchingConsents.find((c) => c.signerUserId === parentUserId);
        pendingCount += 1;
        pendingTitles.push(sanitizeLegalTitle(ownConsent?.document?.title ?? doc.title, doc.type));
      }
    }

    const activeDocTypes = new Set(activeLegalDocuments.map((doc) => doc.type));
    for (const consent of childConsents) {
      if (handledConsentIds.has(consent.id)) continue;
      const expectedSubjectForType =
        consent.documentType === 'MINOR_DATA_CONSENT'
          ? studentId
          : actorRole === 'PARENT'
            ? parentUserId
            : studentId;
      if (consent.subjectUserId !== expectedSubjectForType) continue;
      // Superseded older editions should not inflate pending reminders when a newer current doc exists
      if (activeDocTypes.has(consent.documentType) && consent.status === 'PENDING') continue;
      if (consent.status === 'SIGNED') {
        signedCount += 1;
      } else if (consent.status === 'WITHDRAWN') {
        revokedCount += 1;
      } else {
        pendingCount += 1;
        pendingTitles.push(
          sanitizeLegalTitle(
            consent.document?.title ?? fallbackLegalTitleByType(consent.documentType),
            consent.documentType,
          ),
        );
      }
    }

    const consentsSummary = {
      pendingCount,
      signedCount,
      revokedCount,
      pendingTitles,
    };

    const recommendations: Array<{
      id: string;
      category: 'GPA' | 'TRIALS' | 'DIAGNOSTICS' | 'CONSENTS' | 'ROADMAP' | 'GOAL';
      priority: 'HIGH' | 'MEDIUM' | 'LOW';
      title: string;
      description: string;
      timeframe: string;
      actionRoute: string | null;
    }> = [];

    if (consentsSummary.pendingCount > 0) {
      recommendations.push({
        id: 'rec-consents-pending',
        category: 'CONSENTS',
        priority: 'HIGH',
        title: 'Оформите недостающие согласия родителя',
        description: `Ожидают подписания документы (${consentsSummary.pendingCount} шт.): ${consentsSummary.pendingTitles.join(', ')}.`,
        timeframe: 'В ближайшее время',
        actionRoute: '/parent/consents',
      });
    }

    if (!targetSpecialty) {
      recommendations.push({
        id: 'rec-goal-select',
        category: 'GOAL',
        priority: 'HIGH',
        title: 'Выберите целевую специальность',
        description:
          'Целевая специальность ещё не задана. Выбор направления поможет отслеживать проходной балл и количество мест.',
        timeframe: 'На этой неделе',
        actionRoute: '/parent/overview',
      });
    } else if (targetSpecialty.admissionChance?.band === 'BELOW') {
      const gap = Math.abs(targetSpecialty.admissionChance.delta).toFixed(2);
      recommendations.push({
        id: 'rec-gpa-below',
        category: 'GPA',
        priority: 'HIGH',
        title: 'Повысьте средний балл до проходного порога',
        description: `Текущий средний балл ниже проходного на ${gap}. Сфокусируйтесь на профильных предметах для укрепления аттестата.`,
        timeframe: 'В текущем учебном полугодии',
        actionRoute: '/parent/overview',
      });
    } else if (targetSpecialty.admissionChance?.band === 'BORDERLINE') {
      recommendations.push({
        id: 'rec-gpa-borderline',
        category: 'GPA',
        priority: 'MEDIUM',
        title: 'Создайте запас по среднему баллу',
        description:
          'Средний балл находится в пограничной зоне. Небольшое улучшение оценок повысит уверенность при поступлении.',
        timeframe: 'В ближайшие 1–2 месяца',
        actionRoute: '/parent/overview',
      });
    } else if (studentGpa === null) {
      recommendations.push({
        id: 'rec-gpa-missing',
        category: 'GPA',
        priority: 'MEDIUM',
        title: 'Уточните средний балл аттестата',
        description:
          'В профиле нет оценки по 5-балльной шкале аттестата. Обновите данные для расчёта шансов поступления.',
        timeframe: 'На этой неделе',
        actionRoute: '/parent/overview',
      });
    }

    if (scope.canViewDiagnostics && !diagnosticsSummary) {
      recommendations.push({
        id: 'rec-diagnostics-start',
        category: 'DIAGNOSTICS',
        priority: 'HIGH',
        title: 'Пройдите профориентационную диагностику',
        description:
          'Результаты диагностики помогут определить сильные стороны и подобрать подходящие специальности.',
        timeframe: 'На этой неделе',
        actionRoute: '/parent/progress?tab=diagnostics',
      });
    }

    if (scope.canViewTrials && trialsSummary) {
      if (trialsSummary.totalCount === 0) {
        recommendations.push({
          id: 'rec-trials-enroll',
          category: 'TRIALS',
          priority: 'MEDIUM',
          title: 'Запишитесь на первую профессиональную пробу',
          description:
            'Практические пробы позволяют познакомиться с будущей профессией в онлайн- или очном формате.',
          timeframe: 'В ближайшие 2 недели',
          actionRoute: '/parent/progress?tab=trials',
        });
      } else if (trialsSummary.completedCount === 0 && trialsSummary.inProgressCount > 0) {
        recommendations.push({
          id: 'rec-trials-complete',
          category: 'TRIALS',
          priority: 'LOW',
          title: 'Завершите начатую профпробу',
          description: `Сейчас в процессе ${trialsSummary.inProgressCount} профпроб. Завершение поможет закрепить практический опыт.`,
          timeframe: 'В этом месяце',
          actionRoute: '/parent/progress?tab=trials',
        });
      }
    }

    if (
      scope.canViewRoadmap &&
      roadmapSummary &&
      roadmapSummary.completionPercent < 100 &&
      roadmapSummary.activeStepTitle
    ) {
      recommendations.push({
        id: 'rec-roadmap-next',
        category: 'ROADMAP',
        priority: 'MEDIUM',
        title: 'Продвиньтесь по следующему шагу плана',
        description: `Текущий активный шаг траектории: «${roadmapSummary.activeStepTitle}».`,
        timeframe: 'В ближайшие 2 недели',
        actionRoute: '/parent/progress',
      });
    }

    return {
      generatedAt: new Date().toISOString(),
      student: {
        id: student.userId,
        fullName: student.user.fullName,
        email: student.user.email,
        educationStage: student.educationStage,
        gradeOrCourse: student.gradeOrCourse,
        city: student.city,
        baseGrade: studentBaseGrade,
        gpaOrExamScore:
          student.gpaOrExamScore !== null && student.gpaOrExamScore !== undefined
            ? Number(student.gpaOrExamScore)
            : null,
        gpa: studentGpa,
        enrollmentStatus: student.enrollmentStatus,
        xp: student.xp,
        level: student.level,
        streakDays: student.streak?.currentStreakDays ?? 0,
      },
      visibilityScope: scope,
      targetSpecialty,
      activeApplication,
      roadmapSummary,
      trialsSummary,
      diagnosticsSummary,
      consentsSummary,
      recommendations,
    };
  }

  async listConsents(parentUserId: string) {
    const [activeLinks, parentUser] = await Promise.all([
      this.prisma.parentChildLink.findMany({
        where: { parentId: parentUserId, status: 'ACTIVE' },
        include: {
          student: {
            include: {
              user: {
                select: { id: true, fullName: true, role: true },
              },
            },
          },
        },
      }),
      this.prisma.user.findUnique({
        where: { id: parentUserId },
        select: { id: true, fullName: true, role: true },
      }),
    ]);

    const linkedStudentIds = activeLinks.map((l) => l.studentId);
    const subjectIds = [parentUserId, ...linkedStudentIds];

    const [rawConsents, rawActiveDocuments] = await Promise.all([
      this.prisma.consent.findMany({
        where: {
          OR: [{ signerUserId: parentUserId }, { subjectUserId: { in: subjectIds } }],
        },
        include: {
          document: {
            select: {
              id: true,
              type: true,
              version: true,
              title: true,
              contentMarkdown: true,
              effectiveFrom: true,
              isCurrent: true,
            },
          },
          subjectUser: {
            select: { id: true, fullName: true, role: true },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.legalDocument.findMany({
        where: { isCurrent: true },
        orderBy: { effectiveFrom: 'desc' },
        select: {
          id: true,
          type: true,
          version: true,
          title: true,
          contentMarkdown: true,
          effectiveFrom: true,
        },
      }),
    ]);

    const activeDocuments = rawActiveDocuments.map((doc) => {
      const meta = getLegalDocMetadata(doc.type);
      const sanitizedTitle = sanitizeLegalTitle(doc.title, doc.type);
      const sanitizedBody = sanitizeLegalBody(doc.contentMarkdown, doc.type);
      return {
        id: doc.id,
        type: doc.type,
        version: doc.version,
        title: sanitizedTitle,
        contentMarkdown: sanitizedBody,
        effectiveFrom: doc.effectiveFrom,
        friendlyTitle: meta.friendlyTitle,
        purpose: meta.purpose,
        isRequired: meta.isRequired,
        documentBody: sanitizedBody,
      };
    });

    const activeDocById = new Map(activeDocuments.map((doc) => [doc.id, doc]));
    const linkedStudentIdSet = new Set(linkedStudentIds);

    const consents = rawConsents.map((consent) => {
      const meta = getLegalDocMetadata(consent.documentType);
      const docRecord = consent.document;
      const fallbackActiveDoc = activeDocById.get(consent.documentId);
      const sanitizedTitle = sanitizeLegalTitle(
        docRecord?.title ?? fallbackActiveDoc?.title ?? meta.friendlyTitle,
        consent.documentType,
      );
      const sanitizedBody = sanitizeLegalBody(
        docRecord?.contentMarkdown ?? fallbackActiveDoc?.documentBody,
        consent.documentType,
      );
      const normalizedStatus = normalizeConsentApiStatus(consent.status);
      const subjectName = consent.subjectUser?.fullName ?? parentUser?.fullName ?? 'Ребёнок';
      const isOwnConsent = consent.signerUserId === parentUserId;
      const isCurrentEdition = Boolean(docRecord?.isCurrent ?? fallbackActiveDoc);
      const hasActiveSubjectAccess =
        consent.subjectUserId === parentUserId || linkedStudentIdSet.has(consent.subjectUserId);
      const canSign =
        isOwnConsent &&
        hasActiveSubjectAccess &&
        isCurrentEdition &&
        (normalizedStatus === 'PENDING' || normalizedStatus === 'REVOKED');
      const canWithdraw = isOwnConsent && normalizedStatus === 'SIGNED';

      return {
        id: consent.id,
        documentId: consent.documentId,
        documentType: consent.documentType,
        documentVersion: consent.documentVersion,
        subjectUserId: consent.subjectUserId,
        signerUserId: consent.signerUserId,
        status: normalizedStatus,
        isOwnConsent,
        isCurrentEdition,
        canSign,
        canWithdraw,
        signedAt: consent.signedAt,
        revokedAt: consent.withdrawnAt ?? null,
        withdrawnAt: consent.withdrawnAt ?? null,
        withdrawalReason: consent.withdrawalReason
          ? sanitizeLegalBody(consent.withdrawalReason, consent.documentType)
          : null,
        updatedAt: consent.updatedAt,
        friendlyTitle: meta.friendlyTitle,
        purpose: meta.purpose,
        isRequired: meta.isRequired,
        documentBody: sanitizedBody,
        subjectName,
        document: docRecord
          ? {
              id: docRecord.id,
              type: docRecord.type,
              version: docRecord.version,
              title: sanitizedTitle,
              contentMarkdown: sanitizedBody,
              effectiveFrom: docRecord.effectiveFrom,
            }
          : null,
        subjectUser: consent.subjectUser ?? null,
      };
    });

    // Synthesize pending items for current active documents not yet signed/created for the right subject
    for (const doc of activeDocuments) {
      if (doc.type === 'MINOR_DATA_CONSENT') {
        for (const link of activeLinks) {
          if (link.student && link.student.isMinor === false) {
            continue;
          }
          const alreadyExists = consents.some(
            (c) =>
              c.subjectUserId === link.studentId &&
              c.documentId === doc.id &&
              (c.status === 'SIGNED' || c.signerUserId === parentUserId),
          );
          if (!alreadyExists) {
            const childUser = link.student?.user ?? null;
            const childName = childUser?.fullName ?? 'Ребёнок';
            consents.push({
              id: `pending:${doc.id}:${link.studentId}`,
              documentId: doc.id,
              documentType: doc.type,
              documentVersion: doc.version,
              subjectUserId: link.studentId,
              signerUserId: parentUserId,
              status: 'PENDING',
              isOwnConsent: true,
              isCurrentEdition: true,
              canSign: true,
              canWithdraw: false,
              signedAt: null,
              revokedAt: null,
              withdrawnAt: null,
              withdrawalReason: null,
              updatedAt: doc.effectiveFrom,
              friendlyTitle: doc.friendlyTitle,
              purpose: doc.purpose,
              isRequired: doc.isRequired,
              documentBody: doc.documentBody,
              subjectName: childName,
              document: {
                id: doc.id,
                type: doc.type,
                version: doc.version,
                title: doc.title,
                contentMarkdown: doc.contentMarkdown,
                effectiveFrom: doc.effectiveFrom,
              },
              subjectUser: childUser
                ? { id: childUser.id, fullName: childUser.fullName, role: childUser.role }
                : { id: link.studentId, fullName: childName, role: 'STUDENT' as UserRole },
            });
          }
        }
      } else {
        const alreadyExists = consents.some(
          (c) =>
            c.subjectUserId === parentUserId &&
            c.documentId === doc.id &&
            c.signerUserId === parentUserId,
        );
        if (!alreadyExists) {
          const subjectUser = parentUser ?? null;
          consents.push({
            id: `pending:${doc.id}:${parentUserId}`,
            documentId: doc.id,
            documentType: doc.type,
            documentVersion: doc.version,
            subjectUserId: parentUserId,
            signerUserId: parentUserId,
            status: 'PENDING',
            isOwnConsent: true,
            isCurrentEdition: true,
            canSign: true,
            canWithdraw: false,
            signedAt: null,
            revokedAt: null,
            withdrawnAt: null,
            withdrawalReason: null,
            updatedAt: doc.effectiveFrom,
            friendlyTitle: doc.friendlyTitle,
            purpose: doc.purpose,
            isRequired: doc.isRequired,
            documentBody: doc.documentBody,
            subjectName: subjectUser?.fullName ?? 'Родитель',
            document: {
              id: doc.id,
              type: doc.type,
              version: doc.version,
              title: doc.title,
              contentMarkdown: doc.contentMarkdown,
              effectiveFrom: doc.effectiveFrom,
            },
            subjectUser: subjectUser
              ? { id: subjectUser.id, fullName: subjectUser.fullName, role: subjectUser.role }
              : { id: parentUserId, fullName: 'Родитель', role: 'PARENT' as UserRole },
          });
        }
      }
    }

    const counts = {
      all: consents.length,
      pending: consents.filter((c) => c.status === 'PENDING').length,
      signed: consents.filter((c) => c.status === 'SIGNED').length,
      revoked: consents.filter((c) => c.status === 'REVOKED').length,
    };

    return {
      consents,
      activeDocuments,
      linkedStudentIds,
      counts,
    };
  }

  async signConsent(
    parentUserId: string,
    consentOrDocumentId: string,
    dto: SignParentConsentDto,
    meta: { ipAddress?: string | null; userAgent?: string | null; correlationId?: string | null },
  ) {
    const now = new Date();
    const ipHash = meta.ipAddress ? sha256Hash(meta.ipAddress) : null;
    const userAgent = meta.userAgent ? meta.userAgent.slice(0, 512) : null;

    const syntheticMatch = SYNTHETIC_PENDING_CONSENT_PATTERN.exec(consentOrDocumentId);
    let resolvedTargetId: string;
    let syntheticSubjectUserId: string | null = null;

    if (syntheticMatch) {
      resolvedTargetId = syntheticMatch[1]!;
      syntheticSubjectUserId = syntheticMatch[2]!;
    } else if (UUID_PATTERN.test(consentOrDocumentId)) {
      resolvedTargetId = consentOrDocumentId;
    } else {
      throw new BadRequestException('Invalid consent or legal document identifier');
    }

    const existingConsent = syntheticSubjectUserId
      ? null
      : await this.prisma.consent.findUnique({
          where: { id: resolvedTargetId },
        });

    let signedConsent;

    if (existingConsent) {
      if (existingConsent.signerUserId !== parentUserId) {
        throw new ForbiddenException('Only the original signer can update this consent record');
      }
      const existingLegalDoc = await this.prisma.legalDocument.findUnique({
        where: { id: existingConsent.documentId },
        select: { id: true, isCurrent: true },
      });
      if (!existingLegalDoc || !existingLegalDoc.isCurrent) {
        throw new ConflictException(
          'Outdated legal document edition cannot be signed; sign the current edition instead',
        );
      }
      await this.assertCanManageSubjectConsent(parentUserId, existingConsent.subjectUserId);

      signedConsent = await this.prisma.consent.update({
        where: { id: existingConsent.id },
        data: {
          status: 'SIGNED',
          signedAt: now,
          withdrawnAt: null,
          withdrawalReason: null,
          ipHash,
          userAgent,
        },
      });
    } else {
      const legalDoc = await this.prisma.legalDocument.findUnique({
        where: { id: resolvedTargetId },
      });

      if (!legalDoc) {
        throw new NotFoundException('Consent or legal document not found');
      }

      if (!legalDoc.isCurrent) {
        throw new ConflictException(
          'Outdated legal document edition cannot be signed; sign the current edition instead',
        );
      }

      const requestedSubjectId = dto.studentId ?? dto.subjectUserId;
      let subjectUserId = syntheticSubjectUserId ?? requestedSubjectId ?? parentUserId;
      if (
        !syntheticSubjectUserId &&
        !requestedSubjectId &&
        legalDoc.type === 'MINOR_DATA_CONSENT'
      ) {
        const parentProfile = await this.prisma.parentProfile.findUnique({
          where: { userId: parentUserId },
          select: { activeChildId: true },
        });
        if (parentProfile?.activeChildId) {
          subjectUserId = parentProfile.activeChildId;
        }
      }

      await this.assertCanManageSubjectConsent(parentUserId, subjectUserId);

      signedConsent = await this.prisma.consent.upsert({
        where: {
          documentId_subjectUserId_signerUserId: {
            documentId: legalDoc.id,
            subjectUserId,
            signerUserId: parentUserId,
          },
        },
        update: {
          documentVersion: legalDoc.version,
          status: 'SIGNED',
          signedAt: now,
          withdrawnAt: null,
          withdrawalReason: null,
          ipHash,
          userAgent,
        },
        create: {
          documentId: legalDoc.id,
          documentType: legalDoc.type,
          documentVersion: legalDoc.version,
          subjectUserId,
          signerUserId: parentUserId,
          status: 'SIGNED',
          signedAt: now,
          ipHash,
          userAgent,
        },
      });
    }

    await this.auditService.log({
      actorUserId: parentUserId,
      actorRole: 'PARENT',
      action: 'PARENT_CONSENT_SIGNED',
      entityType: 'Consent',
      entityId: signedConsent.id,
      ipAddress: meta.ipAddress,
      correlationId: meta.correlationId,
      metadata: {
        documentId: signedConsent.documentId,
        documentType: signedConsent.documentType,
        documentVersion: signedConsent.documentVersion,
        subjectUserId: signedConsent.subjectUserId,
      },
    });

    return this.buildEnrichedConsentResponse(signedConsent, parentUserId, true);
  }

  async revokeConsent(
    parentUserId: string,
    consentId: string,
    dto: RevokeParentConsentDto,
    meta: { ipAddress?: string | null; userAgent?: string | null; correlationId?: string | null },
  ) {
    const existingConsent = await this.prisma.consent.findUnique({
      where: { id: consentId },
    });

    if (!existingConsent) {
      throw new NotFoundException('Consent record not found');
    }

    if (existingConsent.signerUserId !== parentUserId) {
      throw new ForbiddenException('Only the original signer can withdraw this consent');
    }

    if (existingConsent.status === 'WITHDRAWN') {
      throw new ConflictException('Consent has already been withdrawn');
    }
    if (existingConsent.status !== 'SIGNED') {
      throw new ConflictException('Only signed consents can be withdrawn');
    }

    const now = new Date();
    const ipHash = meta.ipAddress ? sha256Hash(meta.ipAddress) : existingConsent.ipHash;
    const userAgent = meta.userAgent ? meta.userAgent.slice(0, 512) : existingConsent.userAgent;
    const rawReason = dto.reason ?? dto.withdrawalReason;
    const withdrawalReason = rawReason
      ? sanitizeLegalBody(rawReason, existingConsent.documentType)
      : 'Отозвано родителем / законным представителем';

    const revoked = await this.prisma.consent.update({
      where: { id: consentId },
      data: {
        status: 'WITHDRAWN',
        withdrawnAt: now,
        withdrawalReason,
        ipHash,
        userAgent,
      },
    });

    await this.auditService.log({
      actorUserId: parentUserId,
      actorRole: 'PARENT',
      action: 'PARENT_CONSENT_REVOKED',
      entityType: 'Consent',
      entityId: revoked.id,
      severity: 'WARNING',
      ipAddress: meta.ipAddress,
      correlationId: meta.correlationId,
      metadata: {
        documentId: revoked.documentId,
        documentType: revoked.documentType,
        subjectUserId: revoked.subjectUserId,
        withdrawalReason: revoked.withdrawalReason,
      },
    });

    const hasActiveSubjectAccess = await this.hasActiveSubjectConsentAccess(
      parentUserId,
      revoked.subjectUserId,
    );

    return this.buildEnrichedConsentResponse(revoked, parentUserId, hasActiveSubjectAccess);
  }

  private async buildEnrichedConsentResponse(
    consent: {
      id: string;
      documentId: string;
      documentType: LegalDocType;
      documentVersion: string;
      subjectUserId: string;
      signerUserId: string;
      status: string;
      signedAt: Date | null;
      withdrawnAt: Date | null;
      withdrawalReason: string | null;
      updatedAt: Date;
    },
    actorUserId: string,
    hasActiveSubjectAccess: boolean,
  ) {
    const [docRecord, subjectUser] = await Promise.all([
      this.prisma.legalDocument.findUnique({
        where: { id: consent.documentId },
        select: {
          id: true,
          type: true,
          version: true,
          title: true,
          contentMarkdown: true,
          effectiveFrom: true,
          isCurrent: true,
        },
      }),
      this.prisma.user.findUnique({
        where: { id: consent.subjectUserId },
        select: { id: true, fullName: true, role: true },
      }),
    ]);

    const meta = getLegalDocMetadata(consent.documentType);
    const sanitizedTitle = sanitizeLegalTitle(
      docRecord?.title ?? meta.friendlyTitle,
      consent.documentType,
    );
    const sanitizedBody = sanitizeLegalBody(docRecord?.contentMarkdown, consent.documentType);
    const normalizedStatus = normalizeConsentApiStatus(consent.status);
    const subjectName = subjectUser?.fullName ?? 'Ребёнок';
    const isOwnConsent = consent.signerUserId === actorUserId;
    const isCurrentEdition = Boolean(docRecord?.isCurrent);
    const canSign =
      isOwnConsent &&
      hasActiveSubjectAccess &&
      isCurrentEdition &&
      (normalizedStatus === 'PENDING' || normalizedStatus === 'REVOKED');
    const canWithdraw = isOwnConsent && normalizedStatus === 'SIGNED';

    return {
      id: consent.id,
      documentId: consent.documentId,
      documentType: consent.documentType,
      documentVersion: consent.documentVersion,
      subjectUserId: consent.subjectUserId,
      signerUserId: consent.signerUserId,
      status: normalizedStatus,
      isOwnConsent,
      isCurrentEdition,
      canSign,
      canWithdraw,
      signedAt: consent.signedAt,
      revokedAt: consent.withdrawnAt ?? null,
      withdrawnAt: consent.withdrawnAt ?? null,
      withdrawalReason: consent.withdrawalReason
        ? sanitizeLegalBody(consent.withdrawalReason, consent.documentType)
        : null,
      updatedAt: consent.updatedAt,
      friendlyTitle: meta.friendlyTitle,
      purpose: meta.purpose,
      isRequired: meta.isRequired,
      documentBody: sanitizedBody,
      subjectName,
      document: docRecord
        ? {
            id: docRecord.id,
            type: docRecord.type,
            version: docRecord.version,
            title: sanitizedTitle,
            contentMarkdown: sanitizedBody,
            effectiveFrom: docRecord.effectiveFrom,
          }
        : null,
      subjectUser: subjectUser ?? null,
    };
  }

  private async hasActiveSubjectConsentAccess(
    parentUserId: string,
    subjectUserId: string,
  ): Promise<boolean> {
    if (subjectUserId === parentUserId) {
      return true;
    }

    const link = await this.prisma.parentChildLink.findUnique({
      where: {
        parentId_studentId: {
          parentId: parentUserId,
          studentId: subjectUserId,
        },
      },
      select: { status: true },
    });

    return Boolean(link && link.status === 'ACTIVE');
  }

  private async assertCanManageSubjectConsent(
    parentUserId: string,
    subjectUserId: string,
  ): Promise<void> {
    const allowed = await this.hasActiveSubjectConsentAccess(parentUserId, subjectUserId);
    if (!allowed) {
      throw new ForbiddenException('Active parent-child link is required for child consent');
    }
  }

  private async resolveVisibilityScope(
    parentUserId: string,
    actorRole: UserRole,
    studentId: string,
  ): Promise<{ canViewDiagnostics: boolean; canViewTrials: boolean; canViewRoadmap: boolean }> {
    if (actorRole === 'PLATFORM_ADMIN') {
      return {
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      };
    }

    const link = await this.prisma.parentChildLink.findUnique({
      where: {
        parentId_studentId: {
          parentId: parentUserId,
          studentId,
        },
      },
      select: {
        status: true,
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      },
    });

    if (!link || link.status !== 'ACTIVE') {
      throw new ForbiddenException('No active parent-child link found');
    }

    return {
      canViewDiagnostics: link.canViewDiagnostics,
      canViewTrials: link.canViewTrials,
      canViewRoadmap: link.canViewRoadmap,
    };
  }
}
