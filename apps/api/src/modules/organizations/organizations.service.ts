import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type OrgSubRole, Prisma, type UserRole } from '@prisma/client';
import { generateOpaqueToken, sha256Hash } from '../../common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  CreateCuratorNoteDto,
  OrgAnalyticsPeriod,
  UpdateCuratorNoteDto,
  CreateOrgInviteDto,
  CreateStudentGroupDto,
  UpdateMemberRolesDto,
  UpdateOrganizationDto,
  UpdateStudentGroupDto,
} from './organizations.dto';

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateGroupInviteCode(length = 8): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += INVITE_ALPHABET[randomInt(0, INVITE_ALPHABET.length)] ?? 'G';
  }
  return code;
}

function analyticsRange(period: OrgAnalyticsPeriod, now: Date) {
  // Reporting follows GUAP's Moscow calendar (UTC+3).
  const offsetMs = 3 * 60 * 60 * 1000;
  const local = new Date(now.getTime() + offsetMs);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  const start =
    period === 'YEAR'
      ? Date.UTC(month < 8 ? year - 1 : year, 8, 1)
      : Date.UTC(year, period === 'QUARTER' ? month - (month % 3) : month, 1);
  return { gte: new Date(start - offsetMs), lte: now };
}

function percent(part: number, total: number) {
  return total ? Math.round((1000 * part) / total) / 10 : 0;
}

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  // ===========================================================================
  // ORG_ADMIN: ORGANIZATION PROFILE, MEMBERS, INVITES & ANALYTICS
  // ===========================================================================

  async getOrganization(orgId: string) {
    const org = await this.prisma.organization.findFirst({
      where: { id: orgId, deletedAt: null },
      include: {
        _count: {
          select: {
            members: { where: { status: 'ACTIVE' } },
            courses: { where: { deletedAt: null } },
            specialties: { where: { deletedAt: null } },
            studentGroups: { where: { deletedAt: null } },
          },
        },
      },
    });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    return org;
  }

  async updateOrganization(
    orgId: string,
    actorUserId: string,
    actorRole: UserRole,
    dto: UpdateOrganizationDto,
  ) {
    const existing = await this.prisma.organization.findFirst({
      where: { id: orgId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Organization not found');
    }

    const updated = await this.prisma.organization.update({
      where: { id: orgId },
      data: {
        ...(dto.shortName !== undefined ? { shortName: dto.shortName } : {}),
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(dto.city !== undefined ? { city: dto.city } : {}),
        ...(dto.ogrn !== undefined ? { ogrn: dto.ogrn } : {}),
        ...(dto.authorityFileId !== undefined ? { authorityFileId: dto.authorityFileId } : {}),
      },
    });

    await this.auditService.log({
      actorUserId,
      actorRole,
      organizationId: orgId,
      action: 'ORGANIZATION_SETTINGS_UPDATED',
      entityType: 'Organization',
      entityId: orgId,
      metadata: {
        shortName: updated.shortName,
        city: updated.city,
      },
    });

    return updated;
  }

  async listMembers(orgId: string) {
    const now = new Date();
    const [members, pendingInvites] = await Promise.all([
      this.prisma.orgMember.findMany({
        where: { organizationId: orgId },
        orderBy: { invitedAt: 'asc' },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              fullName: true,
              phone: true,
              avatarFileId: true,
              status: true,
              lastLoginAt: true,
            },
          },
        },
      }),
      this.prisma.orgInvite.findMany({
        where: {
          organizationId: orgId,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const activeEmails = new Set(
      members
        .filter((member) => member.status === 'ACTIVE' && member.user?.email)
        .map((member) => member.user.email.trim().toLowerCase()),
    );

    const mappedInvites = pendingInvites
      .filter((invite) => {
        const email = invite.recipientEmail?.trim().toLowerCase();
        return Boolean(email) && !activeEmails.has(email!);
      })
      .map((invite) => ({
        id: invite.id,
        organizationId: invite.organizationId,
        status: 'INVITED' as const,
        subRoles: invite.subRoles,
        activeSubRole: invite.subRoles[0] ?? null,
        invitedAt: invite.createdAt,
        joinedAt: null,
        user: {
          id: undefined,
          email: invite.recipientEmail!,
          fullName: invite.recipientName ?? invite.recipientEmail!,
          phone: null,
          avatarFileId: null,
          status: 'ACTIVE' as const,
          lastLoginAt: null,
        },
      }));

    return [...members, ...mappedInvites];
  }

  async createInvite(
    orgId: string,
    actorUserId: string,
    actorRole: UserRole,
    dto: CreateOrgInviteDto & { email?: string; fullName?: string },
  ) {
    const rawToken = generateOpaqueToken(32);
    const tokenHash = sha256Hash(rawToken);
    const expiresAt = new Date(Date.now() + dto.expiresInHours * 60 * 60 * 1000);
    const uniqueSubRoles = Array.from(new Set(dto.subRoles));
    const normalizedEmail = dto.email?.trim().toLowerCase();
    const normalizedName = dto.fullName?.trim();

    if (normalizedEmail) {
      const activeMembers = await this.prisma.orgMember.findMany({
        where: { organizationId: orgId, status: 'ACTIVE' },
        include: {
          user: {
            select: { email: true },
          },
        },
      });
      if (
        activeMembers.some((member) => member.user?.email?.trim().toLowerCase() === normalizedEmail)
      ) {
        throw new ConflictException(
          'Active member with this email already exists in the organization',
        );
      }

      await this.prisma.orgInvite.updateMany({
        where: {
          organizationId: orgId,
          recipientEmail: normalizedEmail,
          acceptedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
    }

    const invite = await this.prisma.orgInvite.create({
      data: {
        organizationId: orgId,
        createdByUserId: actorUserId,
        tokenHash,
        recipientEmail: normalizedEmail,
        recipientName: normalizedName,
        subRoles: uniqueSubRoles,
        expiresAt,
      },
    });

    await this.auditService.log({
      actorUserId,
      actorRole,
      organizationId: orgId,
      action: 'ORG_INVITE_CREATED',
      entityType: 'OrgInvite',
      entityId: invite.id,
      metadata: {
        subRoles: uniqueSubRoles,
        expiresAt: expiresAt.toISOString(),
      },
    });

    return {
      id: invite.id,
      organizationId: invite.organizationId,
      inviteToken: rawToken,
      subRoles: invite.subRoles,
      expiresAt: invite.expiresAt,
      createdAt: invite.createdAt,
    };
  }

  async approveMember(orgId: string, memberId: string, actorUserId: string, actorRole: UserRole) {
    const member = await this.prisma.orgMember.findFirst({
      where: { id: memberId, organizationId: orgId },
    });

    if (!member) {
      throw new NotFoundException('Organization member not found');
    }

    const updated = await this.prisma.orgMember.update({
      where: { id: member.id },
      data: {
        status: 'ACTIVE',
        activeSubRole: member.activeSubRole ?? member.subRoles[0] ?? null,
      },
      include: {
        user: {
          select: { id: true, email: true, fullName: true },
        },
      },
    });

    await this.auditService.log({
      actorUserId,
      actorRole,
      organizationId: orgId,
      action: 'ORG_MEMBER_APPROVED',
      entityType: 'OrgMember',
      entityId: updated.id,
      metadata: {
        targetUserId: updated.userId,
        subRoles: updated.subRoles,
      },
    });

    return updated;
  }

  async updateMemberRoles(
    orgId: string,
    memberId: string,
    actorUserId: string,
    actorRole: UserRole,
    dto: UpdateMemberRolesDto,
  ) {
    const uniqueSubRoles = Array.from(new Set(dto.subRoles));

    const outcome = await this.prisma.$transaction(
      async (tx) => {
        const member = await tx.orgMember.findFirst({
          where: { id: memberId, organizationId: orgId },
        });

        if (!member) {
          const invite = await tx.orgInvite.findFirst({
            where: {
              id: memberId,
              organizationId: orgId,
              acceptedAt: null,
              revokedAt: null,
            },
          });
          if (!invite || !invite.recipientEmail || invite.expiresAt <= new Date()) {
            throw new NotFoundException('Organization member not found');
          }
          const updatedInvite = await tx.orgInvite.update({
            where: { id: invite.id },
            data: { subRoles: uniqueSubRoles },
          });
          return {
            kind: 'invite' as const,
            previousSubRoles: invite.subRoles,
            updated: {
              id: updatedInvite.id,
              organizationId: updatedInvite.organizationId,
              status: 'INVITED' as const,
              invitedAt: updatedInvite.createdAt,
              subRoles: updatedInvite.subRoles,
              activeSubRole: updatedInvite.subRoles[0] ?? null,
              user: {
                id: undefined,
                email: updatedInvite.recipientEmail!,
                fullName: updatedInvite.recipientName ?? updatedInvite.recipientEmail!,
              },
            },
          };
        }

        if (
          member.status === 'ACTIVE' &&
          member.subRoles.includes('ORG_ADMIN') &&
          !uniqueSubRoles.includes('ORG_ADMIN')
        ) {
          const activeAdminsCount = await tx.orgMember.count({
            where: {
              organizationId: orgId,
              status: 'ACTIVE',
              subRoles: { has: 'ORG_ADMIN' },
            },
          });
          if (activeAdminsCount <= 1) {
            throw new BadRequestException(
              'Cannot remove ORG_ADMIN role from the last active organization administrator',
            );
          }
        }

        const activeSubRole =
          dto.activeSubRole && uniqueSubRoles.includes(dto.activeSubRole)
            ? dto.activeSubRole
            : member.activeSubRole && uniqueSubRoles.includes(member.activeSubRole)
              ? member.activeSubRole
              : (uniqueSubRoles[0] ?? null);

        const updated = await tx.orgMember.update({
          where: { id: member.id },
          data: {
            subRoles: uniqueSubRoles,
            activeSubRole,
          },
          include: {
            user: {
              select: { id: true, email: true, fullName: true },
            },
          },
        });
        return { kind: 'member' as const, member, updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (outcome.kind === 'invite') {
      await this.auditService.log({
        actorUserId,
        actorRole,
        organizationId: orgId,
        action: 'ORG_INVITE_ROLES_UPDATED',
        entityType: 'OrgInvite',
        entityId: outcome.updated.id,
        metadata: {
          previousSubRoles: outcome.previousSubRoles,
          newSubRoles: outcome.updated.subRoles,
        },
      });
      return outcome.updated;
    }

    await this.auditService.log({
      actorUserId,
      actorRole,
      organizationId: orgId,
      action: 'ORG_MEMBER_ROLES_UPDATED',
      entityType: 'OrgMember',
      entityId: outcome.updated.id,
      metadata: {
        targetUserId: outcome.updated.userId,
        previousSubRoles: outcome.member.subRoles,
        newSubRoles: outcome.updated.subRoles,
      },
    });

    return outcome.updated;
  }

  async removeMember(orgId: string, memberId: string, actorUserId: string, actorRole: UserRole) {
    const outcome = await this.prisma.$transaction(
      async (tx) => {
        const member = await tx.orgMember.findFirst({
          where: { id: memberId, organizationId: orgId },
        });

        if (!member) {
          const invite = await tx.orgInvite.findFirst({
            where: {
              id: memberId,
              organizationId: orgId,
              acceptedAt: null,
              revokedAt: null,
            },
          });
          if (!invite) {
            throw new NotFoundException('Organization member not found');
          }
          await tx.orgInvite.update({
            where: { id: invite.id },
            data: { revokedAt: new Date() },
          });
          return { kind: 'invite' as const, id: invite.id };
        }

        if (member.status === 'ACTIVE' && member.subRoles.includes('ORG_ADMIN')) {
          const activeAdminsCount = await tx.orgMember.count({
            where: {
              organizationId: orgId,
              status: 'ACTIVE',
              subRoles: { has: 'ORG_ADMIN' },
            },
          });
          if (activeAdminsCount <= 1) {
            throw new BadRequestException(
              'Cannot deactivate the last active organization administrator',
            );
          }
        }

        const account = await tx.user.findUniqueOrThrow({
          where: { id: member.userId },
          select: { email: true },
        });
        await tx.orgInvite.updateMany({
          where: {
            organizationId: orgId,
            recipientEmail: account.email.toLowerCase(),
            acceptedAt: null,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });

        const updated = await tx.orgMember.update({
          where: { id: member.id },
          data: { status: 'DEACTIVATED' },
        });
        return { kind: 'member' as const, updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (outcome.kind === 'invite') {
      await this.auditService.log({
        actorUserId,
        actorRole,
        organizationId: orgId,
        action: 'ORG_INVITE_REVOKED',
        entityType: 'OrgInvite',
        entityId: outcome.id,
        severity: 'WARNING',
      });
      return {
        id: outcome.id,
        status: 'DEACTIVATED' as const,
      };
    }

    await this.auditService.log({
      actorUserId,
      actorRole,
      organizationId: orgId,
      action: 'ORG_MEMBER_DEACTIVATED',
      entityType: 'OrgMember',
      entityId: outcome.updated.id,
      severity: 'WARNING',
      metadata: {
        targetUserId: outcome.updated.userId,
      },
    });

    return {
      id: outcome.updated.id,
      status: outcome.updated.status,
    };
  }

  async setActiveSubRole(orgId: string, userId: string, activeSubRole: OrgSubRole) {
    const member = await this.prisma.orgMember.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId: orgId,
        },
      },
    });

    if (!member || member.status !== 'ACTIVE') {
      throw new ForbiddenException('Active organization membership is required');
    }

    if (!member.subRoles.includes(activeSubRole)) {
      throw new ForbiddenException('Sub-role is not assigned to this member');
    }

    const updated = await this.prisma.orgMember.update({
      where: { id: member.id },
      data: { activeSubRole },
    });

    return {
      organizationId: orgId,
      activeSubRole: updated.activeSubRole,
      subRoles: updated.subRoles,
    };
  }

  async getDashboard(orgId: string) {
    const organization = await this.prisma.organization.findFirst({
      where: { id: orgId, deletedAt: null },
      select: { fullName: true, verificationStatus: true },
    });
    if (!organization) throw new NotFoundException('Organization not found');

    const trial = { organizationId: orgId, isProTrial: true, deletedAt: null };
    const [activeStudents, pendingReviews, publishedTrials, admissionApplications] =
      await Promise.all([
        this.prisma.studentProfile.count({
          where: {
            educationStage: { in: ['SCHOOL_9', 'SCHOOL_10_11'] },
            user: { status: 'ACTIVE', deletedAt: null },
            courseEnrollments: {
              some: { status: 'IN_PROGRESS', course: { ...trial, status: 'PUBLISHED' } },
            },
          },
        }),
        this.prisma.assignmentSubmission.count({
          where: {
            organizationId: orgId,
            assignment: { course: { organizationId: orgId, deletedAt: null } },
            status: { in: ['MANUAL_PENDING', 'APPEALED', 'SUBMITTED'] },
          },
        }),
        this.prisma.course.count({ where: { ...trial, status: 'PUBLISHED' } }),
        this.prisma.enrollmentRequest.count({
          where: { organizationId: orgId, status: { in: ['PENDING', 'IN_REVIEW', 'RECOMMENDED'] } },
        }),
      ]);

    return { organization, activeStudents, pendingReviews, publishedTrials, admissionApplications };
  }

  async getSchoolAnalytics(orgId: string, period: OrgAnalyticsPeriod) {
    const range = analyticsRange(period, new Date());
    const school: Prisma.StudentProfileWhereInput = {
      educationStage: { in: ['SCHOOL_9', 'SCHOOL_10_11'] },
    };
    const trial: Prisma.CourseWhereInput = {
      organizationId: orgId,
      isProTrial: true,
      deletedAt: null,
    };
    const completion: Prisma.CourseEnrollmentWhereInput = {
      status: 'COMPLETED',
      completedAt: range,
    };
    const participation: Prisma.CourseEnrollmentWhereInput = {
      OR: [{ startedAt: range, status: { in: ['IN_PROGRESS', 'COMPLETED'] } }, completion],
    };
    const cohort: Prisma.StudentProfileWhereInput = {
      ...school,
      OR: [
        {
          groupMemberships: {
            some: { joinedAt: range, group: { organizationId: orgId, deletedAt: null } },
          },
        },
        { courseEnrollments: { some: { ...participation, course: trial } } },
      ],
    };
    const specialty: Prisma.SpecialtyWhereInput = {
      organizationId: orgId,
      level: 'SPO',
      isActive: true,
      deletedAt: null,
    };
    const goalQuery = this.prisma.careerRoadmap.groupBy({
      by: ['currentGoalSpecialtyId'],
      orderBy: { currentGoalSpecialtyId: 'asc' },
      where: { student: cohort, currentGoalSpecialty: specialty },
      _count: { _all: true } as const,
    });
    const participationQuery = this.prisma.courseEnrollment.groupBy({
      by: ['courseId'],
      orderBy: { courseId: 'asc' },
      where: { ...participation, course: trial, student: school },
      _count: { _all: true } as const,
    });
    const completionQuery = this.prisma.courseEnrollment.groupBy({
      by: ['courseId'],
      orderBy: { courseId: 'asc' },
      where: { ...completion, course: trial, student: school },
      _count: { _all: true } as const,
    });
    const scoreQuery = this.prisma.assignmentSubmission.groupBy({
      by: ['assignmentId'],
      orderBy: { assignmentId: 'asc' },
      where: {
        organizationId: orgId,
        student: school,
        submittedAt: range,
        assignment: { deletedAt: null, course: trial },
        totalScore: { not: null },
        status: { in: ['ACCEPTED', 'REVISION_REQUIRED', 'AI_SCORED'] },
      },
      _sum: { totalScore: true } as const,
      _count: { totalScore: true } as const,
    });
    const [
      totalStudents,
      completedStudents,
      applicants,
      goals,
      specialties,
      courses,
      participationCounts,
      completionCounts,
      grades,
    ] = await this.prisma.$transaction(
      [
        this.prisma.studentProfile.count({ where: cohort }),
        this.prisma.studentProfile.count({
          where: { ...school, courseEnrollments: { some: { ...completion, course: trial } } },
        }),
        this.prisma.studentProfile.count({
          where: {
            ...cohort,
            enrollmentRequests: {
              some: { organizationId: orgId, submittedAt: range, specialty: { level: 'SPO' } },
            },
          },
        }),
        goalQuery,
        this.prisma.specialty.findMany({
          where: specialty,
          orderBy: { code: 'asc' },
          select: { id: true, code: true, title: true },
        }),
        this.prisma.course.findMany({
          where: {
            ...trial,
            OR: [
              { status: 'PUBLISHED' },
              { enrollments: { some: { ...participation, student: school } } },
            ],
          },
          orderBy: { title: 'asc' },
          select: {
            id: true,
            title: true,
            deliveryFormat: true,
            assignments: {
              where: { deletedAt: null },
              select: { id: true, maxScore: true },
            },
          },
        }),
        participationQuery,
        completionQuery,
        scoreQuery,
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );

    const interest = new Map(goals.map((goal) => [goal.currentGoalSpecialtyId, goal._count._all]));
    const participants = new Map(participationCounts.map((row) => [row.courseId, row._count._all]));
    const completions = new Map(completionCounts.map((row) => [row.courseId, row._count._all]));
    const scores = new Map(grades.map((row) => [row.assignmentId, row]));

    return {
      range: { from: range.gte, to: range.lte },
      kpi: {
        totalStudents,
        completedStudents,
        selectedSpecialty: goals.reduce((sum, goal) => sum + goal._count._all, 0),
        conversionPercent: percent(applicants, totalStudents),
      },
      specialties: specialties.map((item) => ({ ...item, count: interest.get(item.id) ?? 0 })),
      trials: courses.map(({ assignments, ...course }) => {
        let scoreFraction = 0;
        let gradedCount = 0;
        for (const assignment of assignments) {
          const grade = scores.get(assignment.id);
          const max = Number(assignment.maxScore);
          if (!grade || max <= 0) continue;
          scoreFraction += Number(grade._sum.totalScore) / max;
          gradedCount += grade._count.totalScore;
        }
        const count = participants.get(course.id) ?? 0;
        return {
          ...course,
          participants: count,
          completionPercent: percent(completions.get(course.id) ?? 0, count),
          averageScorePercent: gradedCount ? percent(scoreFraction, gradedCount) : null,
        };
      }),
    };
  }

  async getAnalyticsOverview(orgId: string) {
    const [
      activeMembers,
      publishedCourses,
      draftCourses,
      totalEnrollments,
      completedEnrollments,
      pendingManualReviews,
      acceptedSubmissions,
      certificatesIssued,
      activeGroups,
      studentsInGroups,
      pendingAdmissions,
      confirmedAdmissions,
    ] = await Promise.all([
      this.prisma.orgMember.count({ where: { organizationId: orgId, status: 'ACTIVE' } }),
      this.prisma.course.count({
        where: { organizationId: orgId, status: 'PUBLISHED', deletedAt: null },
      }),
      this.prisma.course.count({
        where: { organizationId: orgId, status: 'DRAFT', deletedAt: null },
      }),
      this.prisma.courseEnrollment.count({
        where: { course: { organizationId: orgId, deletedAt: null } },
      }),
      this.prisma.courseEnrollment.count({
        where: { status: 'COMPLETED', course: { organizationId: orgId, deletedAt: null } },
      }),
      this.prisma.assignmentSubmission.count({
        where: {
          organizationId: orgId,
          status: { in: ['MANUAL_PENDING', 'APPEALED', 'SUBMITTED'] },
        },
      }),
      this.prisma.assignmentSubmission.count({
        where: { organizationId: orgId, status: 'ACCEPTED' },
      }),
      this.prisma.certificate.count({ where: { organizationId: orgId } }),
      this.prisma.studentGroup.count({ where: { organizationId: orgId, deletedAt: null } }),
      this.prisma.groupMembership.count({
        where: { group: { organizationId: orgId, deletedAt: null } },
      }),
      this.prisma.enrollmentRequest.count({
        where: { organizationId: orgId, status: { in: ['PENDING', 'IN_REVIEW', 'RECOMMENDED'] } },
      }),
      this.prisma.enrollmentRequest.count({
        where: { organizationId: orgId, status: 'CONFIRMED' },
      }),
    ]);

    return {
      organizationId: orgId,
      staff: {
        activeMembers,
      },
      learning: {
        publishedCourses,
        draftCourses,
        totalEnrollments,
        completedEnrollments,
        pendingManualReviews,
        acceptedSubmissions,
        certificatesIssued,
      },
      curator: {
        activeGroups,
        studentsInGroups,
      },
      admissions: {
        pendingAdmissions,
        confirmedAdmissions,
      },
    };
  }

  // ===========================================================================
  // CURATOR ENDPOINTS: STUDENT GROUPS, INVITE CODES, PROGRESS & NOTES
  // ===========================================================================

  async listGroups(orgId: string) {
    const groups = await this.prisma.studentGroup.findMany({
      where: { organizationId: orgId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            memberships: {
              where: { student: { educationStage: { in: ['SCHOOL_9', 'SCHOOL_10_11'] } } },
            },
            curatorNotes: true,
          },
        },
        memberships: {
          where: { student: { educationStage: { in: ['SCHOOL_9', 'SCHOOL_10_11'] } } },
          select: {
            student: {
              select: {
                careerRoadmap: {
                  select: { completionPercent: true },
                },
              },
            },
          },
        },
      },
    });

    return groups.map((g) => {
      const averageProgress = g.memberships.length
        ? Math.round(
            g.memberships.reduce(
              (sum, m) => sum + (m.student?.careerRoadmap?.completionPercent ?? 0),
              0,
            ) / g.memberships.length,
          )
        : 0;
      return {
        id: g.id,
        organizationId: g.organizationId,
        curatorUserId: g.curatorUserId,
        name: g.name,
        inviteCode: g.inviteCode,
        studentsCount: g._count.memberships,
        averageProgress,
        notesCount: g._count.curatorNotes,
        createdAt: g.createdAt,
        updatedAt: g.updatedAt,
      };
    });
  }

  async getGroupById(orgId: string, groupId: string) {
    const group = await this.prisma.studentGroup.findFirst({
      where: { id: groupId, organizationId: orgId, deletedAt: null },
      include: {
        _count: {
          select: { memberships: true, curatorNotes: true },
        },
      },
    });

    if (!group) {
      throw new NotFoundException('Student group not found in this organization');
    }

    return group;
  }

  async createGroup(orgId: string, actorUserId: string, dto: CreateStudentGroupDto) {
    const inviteCode = await this.generateUniqueGroupInviteCode();
    return this.prisma.studentGroup.create({
      data: {
        organizationId: orgId,
        curatorUserId: dto.curatorUserId ?? actorUserId,
        name: dto.name,
        inviteCode,
      },
    });
  }

  async updateGroup(orgId: string, groupId: string, dto: UpdateStudentGroupDto) {
    const existing = await this.prisma.studentGroup.findFirst({
      where: { id: groupId, organizationId: orgId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Student group not found in this organization');
    }

    return this.prisma.studentGroup.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.curatorUserId !== undefined ? { curatorUserId: dto.curatorUserId } : {}),
      },
    });
  }

  async deleteGroup(orgId: string, groupId: string) {
    const existing = await this.prisma.studentGroup.findFirst({
      where: { id: groupId, organizationId: orgId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Student group not found in this organization');
    }

    await this.prisma.studentGroup.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    return { id: existing.id, deleted: true };
  }

  async regenerateGroupInviteCode(orgId: string, groupId: string, actorUserId: string) {
    const existing = await this.prisma.studentGroup.findFirst({
      where: { id: groupId, organizationId: orgId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Student group not found in this organization');
    }

    const inviteCode = await this.generateUniqueGroupInviteCode();

    const updated = await this.prisma.studentGroup.update({
      where: { id: existing.id },
      data: { inviteCode },
    });

    await this.auditService.log({
      actorUserId,
      organizationId: orgId,
      action: 'GROUP_INVITE_CODE_REGENERATED',
      entityType: 'StudentGroup',
      entityId: updated.id,
      metadata: { groupName: updated.name },
    });

    return {
      id: updated.id,
      name: updated.name,
      inviteCode: updated.inviteCode,
      updatedAt: updated.updatedAt,
    };
  }

  async listGroupStudents(orgId: string, groupId: string, authorUserId: string) {
    const group = await this.prisma.studentGroup.findFirst({
      where: { id: groupId, organizationId: orgId, deletedAt: null },
      select: { id: true, name: true },
    });

    if (!group) {
      throw new NotFoundException('Student group not found in this organization');
    }

    const memberships = await this.prisma.groupMembership.findMany({
      where: {
        groupId: group.id,
        student: { educationStage: { in: ['SCHOOL_9', 'SCHOOL_10_11'] } },
      },
      orderBy: { joinedAt: 'asc' },
      include: {
        student: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                avatarFileId: true,
                sessions: {
                  orderBy: { lastActiveAt: 'desc' },
                  take: 1,
                  select: { lastActiveAt: true },
                },
              },
            },
            streak: true,
            careerRoadmap: {
              select: {
                completionPercent: true,
                currentGoalTitle: true,
                currentGoalSpecialty: {
                  select: {
                    id: true,
                    organizationId: true,
                    level: true,
                    title: true,
                    deletedAt: true,
                  },
                },
              },
            },
            courseEnrollments: {
              where: {
                course: { organizationId: orgId, isProTrial: true, deletedAt: null },
                status: { in: ['IN_PROGRESS', 'COMPLETED'] },
              },
              orderBy: { updatedAt: 'desc' },
              select: {
                status: true,
                updatedAt: true,
                course: { select: { id: true, title: true } },
              },
            },
            curatorNotes: {
              where: { organizationId: orgId, groupId, authorUserId },
              orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
              take: 1,
              select: { id: true, content: true },
            },
            _count: {
              select: {
                courseEnrollments: true,
                certificates: true,
                enrollmentRequests: {
                  where: { organizationId: orgId },
                },
              },
            },
          },
        },
      },
    });

    const diagnostics = memberships.length
      ? await this.prisma.diagnosticResult.findMany({
          where: { studentId: { in: memberships.map(({ studentId }) => studentId) } },
          distinct: ['studentId'],
          orderBy: [{ calculatedAt: 'desc' }, { id: 'asc' }],
          select: { studentId: true, recommendedSpecialtyIds: true },
        })
      : [];
    const recommendations = new Map(
      diagnostics.map(({ studentId, recommendedSpecialtyIds }) => [
        studentId,
        Array.isArray(recommendedSpecialtyIds)
          ? recommendedSpecialtyIds.filter(
              (id): id is string =>
                typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id),
            )
          : [],
      ]),
    );
    const specialtyIds = [...new Set([...recommendations.values()].flat())];
    const available = specialtyIds.length
      ? await this.prisma.specialty.findMany({
          where: {
            id: { in: specialtyIds },
            organizationId: orgId,
            level: 'SPO',
            isActive: true,
            deletedAt: null,
          },
          select: { id: true, title: true },
        })
      : [];
    const byId = new Map(available.map((specialty) => [specialty.id, specialty]));

    return {
      group,
      students: memberships.map((m) => {
        const specialty = m.student.careerRoadmap?.currentGoalSpecialty;
        const goalSpecialty =
          specialty?.organizationId === orgId && specialty.level === 'SPO' && !specialty.deletedAt
            ? { id: specialty.id, title: specialty.title }
            : null;
        const interests = new Map<string, { id: string; title: string }>();
        if (goalSpecialty) {
          interests.set(goalSpecialty.id, goalSpecialty);
        }
        for (const id of recommendations.get(m.studentId) ?? []) {
          const recommendation = byId.get(id);
          if (recommendation) interests.set(id, recommendation);
        }
        const activity = [
          m.student.user.sessions[0]?.lastActiveAt,
          m.student.courseEnrollments[0]?.updatedAt,
        ].filter((value): value is Date => value != null);
        return {
          membershipId: m.id,
          joinedAt: m.joinedAt,
          studentId: m.studentId,
          fullName: m.student.user.fullName,
          email: m.student.user.email,
          avatarFileId: m.student.user.avatarFileId,
          educationStage: m.student.educationStage,
          gradeOrCourse: m.student.gradeOrCourse,
          enrollmentStatus: m.student.enrollmentStatus,
          xp: m.student.xp,
          level: m.student.level,
          streakDays: m.student.streak?.currentStreakDays ?? 0,
          roadmapCompletionPercent: m.student.careerRoadmap?.completionPercent ?? 0,
          hasCompletedDiagnostics: recommendations.has(m.studentId),
          hasApplied: (m.student._count?.enrollmentRequests ?? 0) > 0,
          goalSpecialty,
          currentGoalTitle: m.student.careerRoadmap?.currentGoalTitle ?? null,
          coursesEnrolledCount: m.student._count.courseEnrollments,
          certificatesCount: m.student._count.certificates,
          trials: m.student.courseEnrollments.map(({ status, course }) => ({ ...course, status })),
          specialties: [...interests.values()],
          lastActivityAt: activity.sort((a, b) => b.getTime() - a.getTime())[0] ?? null,
          curatorNote: m.student.curatorNotes[0] ?? null,
        };
      }),
    };
  }

  async getOrgStudentProgress(orgId: string, studentId: string) {
    const memberships = await this.prisma.groupMembership.findMany({
      where: {
        studentId,
        group: { organizationId: orgId, deletedAt: null },
      },
      include: {
        group: { select: { id: true, name: true } },
      },
    });

    if (memberships.length === 0) {
      throw new ForbiddenException('Student does not belong to any group in this organization');
    }

    const [student, latestDiagnostic, orgCourseEnrollments, notes] = await Promise.all([
      this.prisma.studentProfile.findUnique({
        where: { userId: studentId },
        include: {
          user: {
            select: { id: true, fullName: true, email: true },
          },
          streak: true,
          careerRoadmap: {
            include: {
              steps: { orderBy: { orderIndex: 'asc' } },
            },
          },
        },
      }),
      this.prisma.diagnosticResult.findFirst({
        where: { studentId },
        orderBy: { calculatedAt: 'desc' },
        select: {
          id: true,
          summary: true,
          dominantTracks: true,
          calculatedAt: true,
        },
      }),
      this.prisma.courseEnrollment.findMany({
        where: {
          studentId,
          course: { organizationId: orgId, deletedAt: null },
        },
        include: {
          course: { select: { id: true, title: true, isProTrial: true } },
          certificate: true,
        },
      }),
      this.prisma.curatorNote.findMany({
        where: { organizationId: orgId, studentId },
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, fullName: true } },
          group: { select: { id: true, name: true } },
        },
      }),
    ]);

    if (!student) {
      throw new NotFoundException('Student profile not found');
    }

    return {
      student: {
        id: student.userId,
        fullName: student.user.fullName,
        email: student.user.email,
        educationStage: student.educationStage,
        gradeOrCourse: student.gradeOrCourse,
        enrollmentStatus: student.enrollmentStatus,
        xp: student.xp,
        level: student.level,
        streakDays: student.streak?.currentStreakDays ?? 0,
      },
      groups: memberships.map((m) => m.group),
      roadmap: student.careerRoadmap,
      latestDiagnostic,
      orgCourseEnrollments,
      curatorNotes: notes,
    };
  }

  async updateStudentCuratorNote(
    orgId: string,
    studentId: string,
    authorUserId: string,
    dto: UpdateCuratorNoteDto,
  ) {
    const result = await this.prisma.curatorNote.updateMany({
      where: {
        id: dto.noteId,
        studentId,
        organizationId: orgId,
        groupId: dto.groupId,
        authorUserId,
        group: { deletedAt: null, memberships: { some: { studentId } } },
      },
      data: { content: dto.content },
    });
    if (!result.count) throw new NotFoundException('Curator note not found');
    return { id: dto.noteId, content: dto.content };
  }

  async addStudentCuratorNote(
    orgId: string,
    studentId: string,
    authorUserId: string,
    dto: CreateCuratorNoteDto,
  ) {
    const memberships = await this.prisma.groupMembership.findMany({
      where: {
        studentId,
        group: {
          organizationId: orgId,
          deletedAt: null,
          ...(dto.groupId ? { id: dto.groupId } : {}),
        },
      },
      select: { groupId: true },
    });

    if (memberships.length === 0) {
      throw new ForbiddenException(
        dto.groupId
          ? 'Student is not a member of the specified organization group'
          : 'Student does not belong to any group in this organization',
      );
    }

    const targetGroupId = dto.groupId ?? memberships[0]!.groupId;

    return this.prisma.curatorNote.create({
      data: {
        organizationId: orgId,
        groupId: targetGroupId,
        studentId,
        authorUserId,
        content: dto.content,
      },
      include: {
        author: { select: { id: true, fullName: true } },
        group: { select: { id: true, name: true } },
      },
    });
  }

  async previewInvite(token: string) {
    const trimmed = token.trim();
    if (!trimmed) {
      throw new BadRequestException('Invite token is required');
    }

    const tokenHash = sha256Hash(trimmed);
    const now = new Date();

    const invite = await this.prisma.orgInvite.findUnique({
      where: { tokenHash },
      include: {
        organization: {
          select: {
            id: true,
            shortName: true,
            fullName: true,
            verificationStatus: true,
            deletedAt: true,
          },
        },
      },
    });

    if (
      !invite ||
      invite.revokedAt !== null ||
      invite.acceptedAt !== null ||
      invite.expiresAt <= now
    ) {
      throw new BadRequestException('Invalid, used, or expired organization invite');
    }

    if (
      !invite.organization ||
      invite.organization.deletedAt !== null ||
      invite.organization.verificationStatus !== 'APPROVED'
    ) {
      throw new ForbiddenException('Organization is not eligible for invites');
    }

    return {
      organizationName: invite.organization.fullName,
      shortName: invite.organization.shortName,
      recipientEmail: invite.recipientEmail,
      recipientName: invite.recipientName,
      subRoles: invite.subRoles,
      expiresAt: invite.expiresAt,
    };
  }

  async acceptInvite(userId: string, token: string, correlationId?: string | null) {
    const trimmed = token.trim();
    if (!trimmed) {
      throw new BadRequestException('Invite token is required');
    }

    const tokenHash = sha256Hash(trimmed);
    const now = new Date();

    const invite = await this.prisma.orgInvite.findUnique({
      where: { tokenHash },
      include: {
        organization: {
          select: {
            id: true,
            shortName: true,
            fullName: true,
            verificationStatus: true,
            deletedAt: true,
          },
        },
      },
    });

    if (
      !invite ||
      invite.revokedAt !== null ||
      invite.acceptedAt !== null ||
      invite.expiresAt <= now
    ) {
      throw new BadRequestException('Invalid, used, or expired organization invite');
    }

    if (
      !invite.organization ||
      invite.organization.deletedAt !== null ||
      invite.organization.verificationStatus !== 'APPROVED'
    ) {
      throw new ForbiddenException('Organization is not eligible for invites');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { id: true, role: true, email: true },
      });
      if (
        invite.recipientEmail &&
        user.email.trim().toLowerCase() !== invite.recipientEmail.trim().toLowerCase()
      ) {
        throw new ForbiddenException('Invitation belongs to a different email address');
      }
      const accepted = await tx.orgInvite.updateMany({
        where: { id: invite.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
        data: { acceptedAt: now, acceptedByUserId: userId },
      });
      if (accepted.count !== 1)
        throw new BadRequestException('Organization invite is no longer available');

      const existingMembership = await tx.orgMember.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId: invite.organizationId,
          },
        },
      });

      const isActiveExisting = existingMembership?.status === 'ACTIVE';
      const nextSubRoles = isActiveExisting
        ? Array.from(new Set([...existingMembership.subRoles, ...invite.subRoles]))
        : Array.from(new Set(invite.subRoles));
      const nextActiveSubRole =
        isActiveExisting &&
        existingMembership.activeSubRole &&
        nextSubRoles.includes(existingMembership.activeSubRole)
          ? existingMembership.activeSubRole
          : (nextSubRoles[0] ?? 'ORG_ADMIN');

      const membership = await tx.orgMember.upsert({
        where: {
          userId_organizationId: {
            userId,
            organizationId: invite.organizationId,
          },
        },
        update: {
          subRoles: nextSubRoles,
          activeSubRole: nextActiveSubRole,
          status: 'ACTIVE',
        },
        create: {
          userId,
          organizationId: invite.organizationId,
          subRoles: nextSubRoles,
          activeSubRole: nextActiveSubRole,
          status: 'ACTIVE',
        },
      });

      if (user.role !== 'PLATFORM_ADMIN' && user.role !== 'ORG_MEMBER') {
        await tx.user.update({
          where: { id: userId },
          data: { role: 'ORG_MEMBER' },
        });
      }

      return membership;
    });

    await this.auditService.log({
      actorUserId: userId,
      actorRole: 'ORG_MEMBER',
      organizationId: invite.organizationId,
      action: 'ORG_INVITE_ACCEPTED',
      entityType: 'OrgInvite',
      entityId: invite.id,
      correlationId: correlationId ?? null,
      metadata: {
        membershipId: result.id,
        subRoles: result.subRoles,
      },
    });

    return {
      accepted: true,
      organizationId: invite.organizationId,
      organization: invite.organization,
      membershipId: result.id,
      subRoles: result.subRoles,
      activeSubRole: result.activeSubRole,
    };
  }

  private async generateUniqueGroupInviteCode(): Promise<string> {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = generateGroupInviteCode(8);
      const existing = await this.prisma.studentGroup.findFirst({
        where: { inviteCode: candidate, deletedAt: null },
        select: { id: true },
      });
      if (!existing) {
        return candidate;
      }
    }
    throw new ConflictException('Failed to generate unique group invite code');
  }
}
