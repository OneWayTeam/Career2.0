import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { UserRole } from '@prisma/client';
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
  if (!Number.isFinite(num)) {
    return null;
  }
  if (num >= 2 && num <= 5) {
    return Number(num.toFixed(2));
  }
  if (num > 5) {
    return Math.min(5, Math.max(3, Number((3 + ((num - 150) / 150) * 2).toFixed(2))));
  }
  return null;
}

function inferEnrollmentFormat(
  title: string,
  shortDescription: string | null | undefined,
): 'ONLINE' | 'OFFLINE' {
  const combined = `${title} ${shortDescription ?? ''}`;
  if (/очн|лаборатор|кампус|стенд/i.test(combined)) {
    return 'OFFLINE';
  }
  return 'ONLINE';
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
          select: { id: true, code: true, title: true, instituteName: true, level: true },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found');
    }

    const [roadmap, enrollments, proTrialCourses, certificates, latestDiagnostic, skillProfile] =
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
                    isProTrial: true,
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
          ? this.prisma.course.findMany({
              where: {
                isProTrial: true,
                status: 'PUBLISHED',
                deletedAt: null,
              },
              orderBy: { publishedAt: 'desc' },
              select: {
                id: true,
                title: true,
                shortDescription: true,
                isProTrial: true,
                durationHours: true,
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
      ]);

    const topRecommendedSpecialtyId =
      latestDiagnostic && Array.isArray(latestDiagnostic.recommendedSpecialtyIds)
        ? latestDiagnostic.recommendedSpecialtyIds.find(
            (id): id is string => typeof id === 'string' && id.trim().length > 0,
          )
        : undefined;

    let goalSpecialtySource: {
      id: string;
      code: string;
      title: string;
      instituteName: string;
      level: string;
    } | null = student.enrolledSpecialty ?? null;

    if (!goalSpecialtySource && topRecommendedSpecialtyId) {
      goalSpecialtySource = await this.prisma.specialty.findFirst({
        where: { id: topRecommendedSpecialtyId, deletedAt: null },
        select: {
          id: true,
          code: true,
          title: true,
          instituteName: true,
          level: true,
        },
      });
    }

    if (!goalSpecialtySource && roadmap?.currentGoalSpecialty) {
      goalSpecialtySource = roadmap.currentGoalSpecialty;
    }

    if (!goalSpecialtySource && roadmap?.currentGoalSpecialtyId) {
      goalSpecialtySource = await this.prisma.specialty.findFirst({
        where: { id: roadmap.currentGoalSpecialtyId, deletedAt: null },
        select: {
          id: true,
          code: true,
          title: true,
          instituteName: true,
          level: true,
        },
      });
    }

    if (!goalSpecialtySource) {
      goalSpecialtySource =
        (await this.prisma.specialty.findFirst({
          where: { level: 'SPO', isActive: true, deletedAt: null },
          select: {
            id: true,
            code: true,
            title: true,
            instituteName: true,
            level: true,
          },
        })) ??
        (await this.prisma.specialty.findFirst({
          where: { isActive: true, deletedAt: null },
          select: {
            id: true,
            code: true,
            title: true,
            instituteName: true,
            level: true,
          },
        }));
    }

    const latestPassingScore = goalSpecialtySource
      ? await this.prisma.specialtyPassingScore.findFirst({
          where: { specialtyId: goalSpecialtySource.id },
          orderBy: { year: 'desc' },
        })
      : null;

    const resolvedPassingGpa = normalizeStudentGpa(latestPassingScore?.passingScore) ?? 4.55;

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

    if (enrollments) {
      for (const e of enrollments) {
        if (seenCourseIds.has(e.courseId)) continue;
        seenCourseIds.add(e.courseId);
        trials.push({
          id: e.id,
          courseId: e.courseId,
          title: e.course.title,
          shortDescription: e.course.shortDescription ?? '',
          organizationName: e.course.organization?.shortName ?? 'Колледж ГУАП',
          format: inferEnrollmentFormat(e.course.title, e.course.shortDescription),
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

    if (proTrialCourses) {
      for (const course of proTrialCourses) {
        if (seenCourseIds.has(course.id)) continue;
        seenCourseIds.add(course.id);
        trials.push({
          id: course.id,
          courseId: course.id,
          title: course.title,
          shortDescription: course.shortDescription ?? '',
          organizationName: course.organization?.shortName ?? 'Колледж ГУАП',
          format: inferEnrollmentFormat(course.title, course.shortDescription),
          status: 'NOT_STARTED',
          progressPercent: 0,
          durationHours:
            course.durationHours !== null && course.durationHours !== undefined
              ? Number(course.durationHours)
              : null,
          lessonsCount: course._count?.lessons ?? 0,
          skillTags: extractStringTags(course.skillTags),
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
              level: student.enrolledSpecialty.level,
              passingScore: resolvedPassingGpa,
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
            passingGpa: resolvedPassingGpa,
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
      learning: enrollments
        ? {
            enrollments: enrollments.map((e) => ({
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
              format: inferEnrollmentFormat(e.course.title, e.course.shortDescription),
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

    const [latestResult, skillProfile] = await Promise.all([
      this.prisma.diagnosticResult.findFirst({
        where: { studentId },
        orderBy: { calculatedAt: 'desc' },
      }),
      this.prisma.studentSkillProfile.findUnique({
        where: { studentId },
      }),
    ]);

    if (!latestResult) {
      throw new NotFoundException('No completed diagnostic report found for student');
    }

    const recommendedIds = Array.isArray(latestResult.recommendedSpecialtyIds)
      ? latestResult.recommendedSpecialtyIds.filter((v): v is string => typeof v === 'string')
      : [];

    const recommendedSpecialties =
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
            },
          })
        : [];

    return {
      result: latestResult,
      skillProfile,
      recommendedSpecialties,
    };
  }

  async listConsents(parentUserId: string) {
    const activeLinks = await this.prisma.parentChildLink.findMany({
      where: { parentId: parentUserId, status: 'ACTIVE' },
      select: { studentId: true },
    });

    const linkedStudentIds = activeLinks.map((l) => l.studentId);
    const subjectIds = [parentUserId, ...linkedStudentIds];

    const [consents, activeDocuments] = await Promise.all([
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
              effectiveFrom: true,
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
          effectiveFrom: true,
        },
      }),
    ]);

    return {
      consents,
      activeDocuments,
      linkedStudentIds,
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

    const existingConsent = await this.prisma.consent.findUnique({
      where: { id: consentOrDocumentId },
    });

    let signedConsent;

    if (existingConsent) {
      await this.assertCanManageSubjectConsent(parentUserId, existingConsent.subjectUserId);

      signedConsent = await this.prisma.consent.update({
        where: { id: existingConsent.id },
        data: {
          signerUserId: parentUserId,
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
        where: { id: consentOrDocumentId },
      });

      if (!legalDoc) {
        throw new NotFoundException('Consent or legal document not found');
      }

      let subjectUserId = dto.studentId ?? parentUserId;
      if (!dto.studentId && legalDoc.type === 'MINOR_DATA_CONSENT') {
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

    return signedConsent;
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
      await this.assertCanManageSubjectConsent(parentUserId, existingConsent.subjectUserId);
    }

    const now = new Date();
    const ipHash = meta.ipAddress ? sha256Hash(meta.ipAddress) : existingConsent.ipHash;
    const userAgent = meta.userAgent ? meta.userAgent.slice(0, 512) : existingConsent.userAgent;

    const revoked = await this.prisma.consent.update({
      where: { id: consentId },
      data: {
        status: 'WITHDRAWN',
        withdrawnAt: now,
        withdrawalReason: dto.reason ?? 'Отозвано родителем / законным представителем',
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

    return revoked;
  }

  private async assertCanManageSubjectConsent(
    parentUserId: string,
    subjectUserId: string,
  ): Promise<void> {
    if (subjectUserId === parentUserId) {
      return;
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

    if (!link || link.status !== 'ACTIVE') {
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
