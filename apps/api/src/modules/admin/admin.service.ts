import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { OrgVerificationStatus, Prisma, UserRole, UserStatus } from '@prisma/client';
import { buildPaginationMeta, parsePagination } from '../../common';
import { getEnvConfig } from '../../config/env.config';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  ApproveOrganizationDto,
  CreateDiagnosticQuestionDto,
  CreateLegalDocumentDto,
  ImportDiagnosticQuestionsDto,
  ListAdminAiRequestsQueryDto,
  ListAdminConsentsQueryDto,
  ListAdminOrganizationsQueryDto,
  ListAdminUsersQueryDto,
  ListAuditLogsQueryDto,
  ListDiagnosticQuestionsQueryDto,
  RejectOrganizationDto,
  UpdateAdminUserStatusDto,
  UpdateDiagnosticQuestionDto,
  UpdateFeatureFlagDto,
  UpdateLegalDocumentDto,
  VerifyOrganizationDto,
} from './admin.dto';

export interface AdminActorContext {
  adminUserId: string;
  ipAddress?: string;
  correlationId?: string;
}

export interface AdminDashboardResponse {
  generatedAt: string;
  users: {
    total: number;
    active: number;
    blocked: number;
    byRole: {
      STUDENT: number;
      PARENT: number;
      ORG_MEMBER: number;
      PLATFORM_ADMIN: number;
    };
    activeStudents: number;
  };
  organizations: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  };
  ai: {
    totalRequests: number;
    requestsLast7Days: number;
    avgLatencyMs: number;
    fallbackRatePercent: number;
    errorCount: number;
  };
  content: {
    diagnosticQuestionsCount: number;
    activeLegalDocumentsCount: number;
  };
  audit: {
    totalLast24h: number;
    criticalLast24h: number;
  };
  sessionTtlMinutes: number;
}

export interface AdminOrganizationListItem {
  id: string;
  shortName: string;
  fullName: string;
  inn: string;
  ogrn: string | null;
  city: string;
  verificationStatus: OrgVerificationStatus;
  verifiedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  contactEmail: string | null;
  contactPhone: string | null;
  contactName: string | null;
  membersCount: number;
  specialtiesCount: number;
  coursesCount: number;
  programsCount: number;
}

export interface AdminOrganizationCounts {
  all: number;
  pending: number;
  approved: number;
  rejected: number;
}

export interface AdminOrganizationsListResponse {
  items: AdminOrganizationListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: AdminOrganizationCounts;
}

export interface AdminOrganizationVerificationResponse extends AdminOrganizationListItem {
  counts: AdminOrganizationCounts;
}

export interface AdminUserItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  isBlocked: boolean;
  organizationName: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminUsersCountsByRole {
  ALL: number;
  STUDENT: number;
  PARENT: number;
  ORG_MEMBER: number;
  PLATFORM_ADMIN: number;
}

export interface AdminUsersCountsByStatus {
  ALL: number;
  ACTIVE: number;
  BLOCKED: number;
}

export interface AdminUsersListResponse {
  items: AdminUserItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  countsByRole: AdminUsersCountsByRole;
  countsByStatus: AdminUsersCountsByStatus;
}

export interface AdminUpdateUserStatusResponse extends AdminUserItem {
  countsByStatus: AdminUsersCountsByStatus;
}

const ADMIN_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  lastLoginAt: true,
  createdAt: true,
  orgMemberships: {
    where: {
      status: 'ACTIVE' as const,
      organization: { deletedAt: null },
    },
    orderBy: { invitedAt: 'asc' as const },
    take: 1,
    select: {
      organization: {
        select: {
          shortName: true,
        },
      },
    },
  },
} satisfies Prisma.UserSelect;

type AdminUserRecord = Prisma.UserGetPayload<{
  select: typeof ADMIN_USER_SELECT;
}>;

const ADMIN_ORGANIZATION_INCLUDE = {
  verifications: {
    orderBy: { submittedAt: 'desc' as const },
    take: 1,
    select: {
      id: true,
      submittedByUserId: true,
      submittedAt: true,
    },
  },
  members: {
    where: {
      status: 'ACTIVE' as const,
      user: { deletedAt: null },
    },
    orderBy: { invitedAt: 'asc' as const },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          phone: true,
          fullName: true,
        },
      },
    },
  },
  _count: {
    select: {
      members: { where: { status: 'ACTIVE' as const, user: { deletedAt: null } } },
      courses: { where: { deletedAt: null } },
      specialties: { where: { deletedAt: null, isActive: true } },
    },
  },
} satisfies Prisma.OrganizationInclude;

type AdminOrganizationWithRelations = Prisma.OrganizationGetPayload<{
  include: typeof ADMIN_ORGANIZATION_INCLUDE;
}>;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getDashboard(): Promise<AdminDashboardResponse> {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      activeUsers,
      blockedUsers,
      usersByRoleRows,
      activeStudents,
      totalOrganizations,
      pendingOrganizations,
      approvedOrganizations,
      rejectedOrganizations,
      totalAiRequests,
      aiRequestsLast7Days,
      aiAggregates,
      aiFallbackRequests,
      aiErrorCount,
      diagnosticQuestionsCount,
      activeLegalDocumentsCount,
      auditTotalLast24h,
      auditCriticalLast24h,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.user.count({
        where: { deletedAt: null, status: { in: ['SUSPENDED', 'LOCKED'] } },
      }),
      this.prisma.user.groupBy({
        by: ['role'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, role: 'STUDENT', status: 'ACTIVE' },
      }),
      this.prisma.organization.count({ where: { deletedAt: null } }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'PENDING' },
      }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'APPROVED' },
      }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'REJECTED' },
      }),
      this.prisma.aiUsageLog.count(),
      this.prisma.aiUsageLog.count({
        where: { createdAt: { gte: last7Days } },
      }),
      this.prisma.aiUsageLog.aggregate({
        _avg: { latencyMs: true },
      }),
      this.prisma.aiUsageLog.count({
        where: {
          OR: [{ provider: { in: ['mock', 'fallback'] } }, { status: 'FALLBACK' }],
        },
      }),
      this.prisma.aiUsageLog.count({
        where: {
          status: { notIn: ['SUCCESS', 'OK', 'FALLBACK'] },
        },
      }),
      this.prisma.diagnosticQuestion.count(),
      this.prisma.legalDocument.count({ where: { isCurrent: true } }),
      this.prisma.auditLog.count({
        where: { createdAt: { gte: last24h } },
      }),
      this.prisma.auditLog.count({
        where: { createdAt: { gte: last24h }, severity: 'CRITICAL' },
      }),
    ]);

    const byRole: AdminDashboardResponse['users']['byRole'] = {
      STUDENT: 0,
      PARENT: 0,
      ORG_MEMBER: 0,
      PLATFORM_ADMIN: 0,
    };
    for (const row of usersByRoleRows) {
      byRole[row.role] = row._count._all;
    }

    const fallbackRatePercent =
      totalAiRequests > 0 ? Math.round((aiFallbackRequests / totalAiRequests) * 1000) / 10 : 0;

    return {
      generatedAt: now.toISOString(),
      users: {
        total: totalUsers,
        active: activeUsers,
        blocked: blockedUsers,
        byRole,
        activeStudents,
      },
      organizations: {
        total: totalOrganizations,
        pending: pendingOrganizations,
        approved: approvedOrganizations,
        rejected: rejectedOrganizations,
      },
      ai: {
        totalRequests: totalAiRequests,
        requestsLast7Days: aiRequestsLast7Days,
        avgLatencyMs: Math.round(aiAggregates._avg.latencyMs ?? 0),
        fallbackRatePercent,
        errorCount: aiErrorCount,
      },
      content: {
        diagnosticQuestionsCount,
        activeLegalDocumentsCount,
      },
      audit: {
        totalLast24h: auditTotalLast24h,
        criticalLast24h: auditCriticalLast24h,
      },
      sessionTtlMinutes: getEnvConfig().ADMIN_SESSION_TTL_MINUTES,
    };
  }

  private async getOrganizationStatusCounts(): Promise<AdminOrganizationCounts> {
    const [all, pending, approved, rejected] = await Promise.all([
      this.prisma.organization.count({ where: { deletedAt: null } }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'PENDING' },
      }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'APPROVED' },
      }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'REJECTED' },
      }),
    ]);

    return { all, pending, approved, rejected };
  }

  private async buildAdminOrganizationItems(
    orgs: AdminOrganizationWithRelations[],
  ): Promise<AdminOrganizationListItem[]> {
    const fallbackSubmitterIds = new Set<string>();
    for (const org of orgs) {
      const hasOrgAdmin = org.members.some((m) => m.subRoles.includes('ORG_ADMIN'));
      const latestSubmitterId = org.verifications[0]?.submittedByUserId;
      if (!hasOrgAdmin && latestSubmitterId) {
        fallbackSubmitterIds.add(latestSubmitterId);
      }
    }

    const submitterUsersById = new Map<
      string,
      { email: string; phone: string | null; fullName: string }
    >();
    if (fallbackSubmitterIds.size > 0) {
      const submitters = await this.prisma.user.findMany({
        where: {
          id: { in: [...fallbackSubmitterIds] },
          deletedAt: null,
        },
        select: {
          id: true,
          email: true,
          phone: true,
          fullName: true,
        },
      });
      for (const user of submitters) {
        submitterUsersById.set(user.id, {
          email: user.email,
          phone: user.phone,
          fullName: user.fullName,
        });
      }
    }

    return orgs.map((org) => {
      const primaryAdmin = org.members.find((m) => m.subRoles.includes('ORG_ADMIN'));
      const latestSubmitterId = org.verifications[0]?.submittedByUserId;
      const latestSubmitter = latestSubmitterId
        ? submitterUsersById.get(latestSubmitterId)
        : undefined;
      const fallbackMember = org.members[0]?.user;
      const contact = primaryAdmin?.user ?? latestSubmitter ?? fallbackMember ?? null;

      const membersCount = org._count.members;
      const specialtiesCount = org._count.specialties;
      const coursesCount = org._count.courses;

      return {
        id: org.id,
        shortName: org.shortName,
        fullName: org.fullName,
        inn: org.inn,
        ogrn: org.ogrn,
        city: org.city,
        verificationStatus: org.verificationStatus,
        verifiedAt: org.verifiedAt ? org.verifiedAt.toISOString() : null,
        rejectionReason: org.rejectionReason ?? null,
        createdAt: org.createdAt.toISOString(),
        updatedAt: org.updatedAt.toISOString(),
        contactEmail: contact?.email ?? null,
        contactPhone: contact?.phone ?? null,
        contactName: contact?.fullName ?? null,
        membersCount,
        specialtiesCount,
        coursesCount,
        programsCount: specialtiesCount + coursesCount,
      };
    });
  }

  async listOrganizations(
    query: ListAdminOrganizationsQueryDto,
  ): Promise<AdminOrganizationsListResponse> {
    const {
      page,
      limit: pageSize,
      skip,
      take,
    } = parsePagination({
      page: query.page,
      limit: query.pageSize ?? query.limit,
    });
    const where: Prisma.OrganizationWhereInput = {
      deletedAt: null,
      ...(query.status ? { verificationStatus: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { shortName: { contains: query.search, mode: 'insensitive' } },
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { inn: { contains: query.search, mode: 'insensitive' } },
              { city: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [orgs, total, counts] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: ADMIN_ORGANIZATION_INCLUDE,
      }),
      this.prisma.organization.count({ where }),
      this.getOrganizationStatusCounts(),
    ]);

    const items = await this.buildAdminOrganizationItems(orgs);
    const { totalPages } = buildPaginationMeta(total, page, pageSize);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages,
      counts,
    };
  }

  private mapAdminUserItem(user: AdminUserRecord): AdminUserItem {
    const organizationName =
      user.role === 'ORG_MEMBER' ? (user.orgMemberships[0]?.organization?.shortName ?? null) : null;

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone ?? null,
      role: user.role,
      status: user.status,
      isBlocked: user.status !== 'ACTIVE',
      organizationName,
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private async getUserCountsByRole(): Promise<AdminUsersCountsByRole> {
    const rows = await this.prisma.user.groupBy({
      by: ['role'],
      where: { deletedAt: null },
      _count: { _all: true },
    });

    const counts: AdminUsersCountsByRole = {
      ALL: 0,
      STUDENT: 0,
      PARENT: 0,
      ORG_MEMBER: 0,
      PLATFORM_ADMIN: 0,
    };

    for (const row of rows) {
      counts[row.role] = row._count._all;
      counts.ALL += row._count._all;
    }

    return counts;
  }

  private async getUserCountsByStatus(): Promise<AdminUsersCountsByStatus> {
    const [all, active, blocked] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.user.count({
        where: { deletedAt: null, status: { in: ['SUSPENDED', 'LOCKED'] } },
      }),
    ]);

    return {
      ALL: all,
      ACTIVE: active,
      BLOCKED: blocked,
    };
  }

  async listUsers(query: ListAdminUsersQueryDto): Promise<AdminUsersListResponse> {
    const {
      page,
      limit: pageSize,
      skip,
      take,
    } = parsePagination({
      page: query.page,
      limit: query.pageSize ?? query.limit,
    });

    const normalizedRole: UserRole | undefined =
      query.role === 'ORGANIZATION' ? 'ORG_MEMBER' : query.role;

    const statusFilter: Prisma.EnumUserStatusFilter | UserStatus | undefined =
      query.status === 'BLOCKED' ? { in: ['SUSPENDED', 'LOCKED'] } : query.status;

    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(normalizedRole ? { role: normalizedRole } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [users, total, countsByRole, countsByStatus] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take,
        select: ADMIN_USER_SELECT,
      }),
      this.prisma.user.count({ where }),
      this.getUserCountsByRole(),
      this.getUserCountsByStatus(),
    ]);

    const { totalPages } = buildPaginationMeta(total, page, pageSize);

    return {
      items: users.map((user) => this.mapAdminUserItem(user)),
      total,
      page,
      pageSize,
      totalPages,
      countsByRole,
      countsByStatus,
    };
  }

  async updateUserStatus(
    userId: string,
    dto: UpdateAdminUserStatusDto,
    ctx: AdminActorContext,
  ): Promise<AdminUpdateUserStatusResponse> {
    if (userId === ctx.adminUserId) {
      throw new BadRequestException(
        'Нельзя изменить статус собственной учётной записи администратора',
      );
    }

    const existing = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, status: true, role: true, email: true },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const targetStatus: UserStatus = dto.status === 'BLOCKED' ? 'SUSPENDED' : dto.status;
    const normalizedReason = dto.reason?.trim() ? dto.reason.trim() : null;
    const now = new Date();
    const auditAction = targetStatus === 'ACTIVE' ? 'USER_ACTIVATED' : 'USER_SUSPENDED';

    const { updatedUser } = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          status: targetStatus,
          ...(targetStatus === 'ACTIVE'
            ? {
                lockedUntil: null,
                failedLoginAttempts: 0,
              }
            : {}),
        },
        select: ADMIN_USER_SELECT,
      });

      let revokedCount = 0;
      if (targetStatus !== 'ACTIVE') {
        const revoked = await tx.session.updateMany({
          where: { userId, revokedAt: null },
          data: {
            revokedAt: now,
            revokeReason: 'ADMIN_SUSPENDED',
          },
        });
        revokedCount = revoked.count;
      }

      await this.auditService.log(
        {
          actorUserId: ctx.adminUserId,
          actorRole: 'PLATFORM_ADMIN',
          action: auditAction,
          entityType: 'User',
          entityId: userId,
          severity: targetStatus === 'ACTIVE' ? 'INFO' : 'WARNING',
          ipAddress: ctx.ipAddress,
          correlationId: ctx.correlationId,
          metadata: {
            previousStatus: existing.status,
            newStatus: targetStatus,
            reason: normalizedReason,
            revokedSessionsCount: revokedCount,
          },
        },
        tx,
      );

      return { updatedUser: user, revokedSessionsCount: revokedCount };
    });

    const countsByStatus = await this.getUserCountsByStatus();

    return {
      ...this.mapAdminUserItem(updatedUser),
      countsByStatus,
    };
  }

  async listConsents(query: ListAdminConsentsQueryDto) {
    const { page, limit, skip, take } = parsePagination(query);
    const where: Prisma.ConsentWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.documentType ? { documentType: query.documentType } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.consent.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip,
        take,
        include: {
          document: {
            select: { id: true, type: true, version: true, title: true },
          },
          subjectUser: {
            select: { id: true, email: true, fullName: true, role: true },
          },
          signerUser: {
            select: { id: true, email: true, fullName: true, role: true },
          },
        },
      }),
      this.prisma.consent.count({ where }),
    ]);

    return {
      data: items,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async listAiRequests(query: ListAdminAiRequestsQueryDto) {
    const { page, limit, skip, take } = parsePagination(query);
    const where: Prisma.AiUsageLogWhereInput = {
      ...(query.provider ? { provider: query.provider } : {}),
    };

    const [items, total, safetyEvents, aggregates] = await Promise.all([
      this.prisma.aiUsageLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          user: {
            select: { id: true, email: true, fullName: true, role: true },
          },
        },
      }),
      this.prisma.aiUsageLog.count({ where }),
      this.prisma.aiSafetyEvent.findMany({
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.aiUsageLog.aggregate({
        where,
        _sum: {
          promptTokens: true,
          completionTokens: true,
          totalTokens: true,
        },
        _avg: {
          latencyMs: true,
        },
      }),
    ]);

    return {
      data: {
        requests: items.map((item) => ({
          ...item,
          estimatedCostUsd: Number(item.estimatedCostUsd),
        })),
        safetyEvents,
        summary: {
          totalRequests: total,
          totalTokens: aggregates._sum.totalTokens ?? 0,
          promptTokens: aggregates._sum.promptTokens ?? 0,
          completionTokens: aggregates._sum.completionTokens ?? 0,
          avgLatencyMs: Math.round(aggregates._avg.latencyMs ?? 0),
          safetyEventsCount: safetyEvents.length,
        },
      },
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async listFeatureFlags() {
    return this.prisma.featureFlag.findMany({
      orderBy: { key: 'asc' },
    });
  }

  async updateFeatureFlag(key: string, dto: UpdateFeatureFlagDto, ctx: AdminActorContext) {
    const existing = await this.prisma.featureFlag.findUnique({
      where: { key },
    });

    if (!existing) {
      throw new NotFoundException(`Feature flag '${key}' not found`);
    }

    const updated = await this.prisma.featureFlag.update({
      where: { key },
      data: {
        ...(dto.isEnabled !== undefined ? { isEnabled: dto.isEnabled } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.rolloutJson !== undefined
          ? {
              rolloutJson:
                dto.rolloutJson === null ? undefined : (dto.rolloutJson as Prisma.InputJsonValue),
            }
          : {}),
        updatedByAdminId: ctx.adminUserId,
      },
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_FEATURE_FLAG_UPDATE',
      entityType: 'FeatureFlag',
      entityId: updated.id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: {
        key: updated.key,
        isEnabled: updated.isEnabled,
      },
    });

    return updated;
  }

  async listPendingOrganizations() {
    return this.prisma.organization.findMany({
      where: {
        verificationStatus: 'PENDING',
        deletedAt: null,
      },
      orderBy: { createdAt: 'asc' },
      include: {
        verifications: {
          orderBy: { submittedAt: 'desc' },
          take: 1,
        },
        _count: {
          select: { members: true },
        },
      },
    });
  }

  async approveOrganization(
    organizationId: string,
    dto: ApproveOrganizationDto,
    ctx: AdminActorContext,
  ): Promise<AdminOrganizationVerificationResponse> {
    return this.verifyOrganization(
      organizationId,
      {
        decision: 'APPROVED',
        comment: dto.comment,
      },
      ctx,
    );
  }

  async rejectOrganization(
    organizationId: string,
    dto: RejectOrganizationDto,
    ctx: AdminActorContext,
  ): Promise<AdminOrganizationVerificationResponse> {
    return this.verifyOrganization(
      organizationId,
      {
        decision: 'REJECTED',
        comment: dto.reason,
      },
      ctx,
    );
  }

  async verifyOrganization(
    organizationId: string,
    dto: VerifyOrganizationDto,
    ctx: AdminActorContext,
  ): Promise<AdminOrganizationVerificationResponse> {
    const existing = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
      select: { id: true, shortName: true, verificationStatus: true },
    });

    if (!existing) {
      throw new NotFoundException('Organization not found');
    }

    const now = new Date();
    const rawComment = dto.comment ?? dto.reason;
    const normalizedComment = rawComment?.trim() ? rawComment.trim() : null;

    if (dto.decision === 'REJECTED' && (!normalizedComment || normalizedComment.length < 3)) {
      throw new BadRequestException('Rejection reason must be at least 3 characters');
    }

    const auditAction =
      dto.decision === 'APPROVED'
        ? 'ORGANIZATION_APPROVED'
        : dto.decision === 'REJECTED'
          ? 'ORGANIZATION_REJECTED'
          : 'ORGANIZATION_SUSPENDED';

    const updatedOrg = await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: organizationId },
        data: {
          verificationStatus: dto.decision,
          verifiedAt: dto.decision === 'APPROVED' ? now : null,
          rejectionReason: dto.decision === 'REJECTED' ? normalizedComment : null,
        },
      });

      const latestVerification = await tx.orgVerification.findFirst({
        where: { organizationId },
        orderBy: { submittedAt: 'desc' },
        select: { id: true },
      });

      if (latestVerification) {
        await tx.orgVerification.update({
          where: { id: latestVerification.id },
          data: {
            status: dto.decision,
            decidedByAdminId: ctx.adminUserId,
            comment: normalizedComment,
            decidedAt: now,
          },
        });
      }

      await this.auditService.log(
        {
          actorUserId: ctx.adminUserId,
          actorRole: 'PLATFORM_ADMIN',
          organizationId,
          action: auditAction,
          entityType: 'Organization',
          entityId: organizationId,
          severity: dto.decision === 'SUSPENDED' ? 'WARNING' : 'INFO',
          ipAddress: ctx.ipAddress,
          correlationId: ctx.correlationId,
          metadata: {
            previousStatus: existing.verificationStatus,
            decision: dto.decision,
            reason: dto.decision === 'REJECTED' ? normalizedComment : null,
            comment: normalizedComment,
          },
        },
        tx,
      );

      return tx.organization.findFirst({
        where: { id: organizationId, deletedAt: null },
        include: ADMIN_ORGANIZATION_INCLUDE,
      });
    });

    if (!updatedOrg) {
      throw new NotFoundException('Organization not found');
    }

    const [[item], counts] = await Promise.all([
      this.buildAdminOrganizationItems([updatedOrg]),
      this.getOrganizationStatusCounts(),
    ]);

    if (!item) {
      throw new NotFoundException('Organization not found');
    }

    return {
      ...item,
      counts,
    };
  }

  async listDiagnosticQuestions(query: ListDiagnosticQuestionsQueryDto) {
    const { page, limit, skip, take } = parsePagination(query);
    const where: Prisma.DiagnosticQuestionWhereInput = {
      ...(query.diagnosticId ? { diagnosticId: query.diagnosticId } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.isPublished !== undefined ? { isPublished: query.isPublished === 'true' } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.diagnosticQuestion.findMany({
        where,
        orderBy: [{ diagnosticId: 'asc' }, { orderIndex: 'asc' }],
        skip,
        take,
        include: {
          options: {
            orderBy: { orderIndex: 'asc' },
            include: { weights: true },
          },
        },
      }),
      this.prisma.diagnosticQuestion.count({ where }),
    ]);

    return {
      data: items,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async createDiagnosticQuestion(dto: CreateDiagnosticQuestionDto, ctx: AdminActorContext) {
    const created = await this.prisma.diagnosticQuestion.create({
      data: {
        diagnosticId: dto.diagnosticId,
        orderIndex: dto.orderIndex,
        category: dto.category,
        type: dto.type,
        prompt: dto.prompt,
        caseContext: dto.caseContext ?? null,
        scaleMin: dto.scaleMin ?? null,
        scaleMax: dto.scaleMax ?? null,
        scaleMinLabel: dto.scaleMinLabel ?? null,
        scaleMaxLabel: dto.scaleMaxLabel ?? null,
        primarySkillId: dto.primarySkillId ?? null,
        isPublished: dto.isPublished,
        ...(dto.options && dto.options.length > 0
          ? {
              options: {
                create: dto.options.map((opt) => ({
                  orderIndex: opt.orderIndex,
                  label: opt.label,
                  description: opt.description ?? null,
                  ...(opt.weights && opt.weights.length > 0
                    ? {
                        weights: {
                          create: opt.weights.map((w) => ({
                            skillId: w.skillId,
                            weight: w.weight,
                          })),
                        },
                      }
                    : {}),
                })),
              },
            }
          : {}),
      },
      include: {
        options: {
          orderBy: { orderIndex: 'asc' },
          include: { weights: true },
        },
      },
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_DIAGNOSTIC_QUESTION_CREATE',
      entityType: 'DiagnosticQuestion',
      entityId: created.id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
    });

    return created;
  }

  async updateDiagnosticQuestion(
    id: string,
    dto: UpdateDiagnosticQuestionDto,
    ctx: AdminActorContext,
  ) {
    const existing = await this.prisma.diagnosticQuestion.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Diagnostic question not found');
    }

    const updated = await this.prisma.diagnosticQuestion.update({
      where: { id },
      data: {
        ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.prompt !== undefined ? { prompt: dto.prompt } : {}),
        ...(dto.caseContext !== undefined ? { caseContext: dto.caseContext } : {}),
        ...(dto.scaleMin !== undefined ? { scaleMin: dto.scaleMin } : {}),
        ...(dto.scaleMax !== undefined ? { scaleMax: dto.scaleMax } : {}),
        ...(dto.scaleMinLabel !== undefined ? { scaleMinLabel: dto.scaleMinLabel } : {}),
        ...(dto.scaleMaxLabel !== undefined ? { scaleMaxLabel: dto.scaleMaxLabel } : {}),
        ...(dto.primarySkillId !== undefined ? { primarySkillId: dto.primarySkillId } : {}),
        ...(dto.isPublished !== undefined ? { isPublished: dto.isPublished } : {}),
      },
      include: {
        options: {
          orderBy: { orderIndex: 'asc' },
          include: { weights: true },
        },
      },
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_DIAGNOSTIC_QUESTION_UPDATE',
      entityType: 'DiagnosticQuestion',
      entityId: id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
    });

    return updated;
  }

  async deleteDiagnosticQuestion(id: string, ctx: AdminActorContext) {
    const existing = await this.prisma.diagnosticQuestion.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Diagnostic question not found');
    }

    await this.prisma.diagnosticQuestion.delete({ where: { id } });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_DIAGNOSTIC_QUESTION_DELETE',
      entityType: 'DiagnosticQuestion',
      entityId: id,
      severity: 'WARNING',
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
    });

    return { deleted: true, id };
  }

  async importDiagnosticQuestions(dto: ImportDiagnosticQuestionsDto, ctx: AdminActorContext) {
    const diagnostic = await this.prisma.diagnostic.findUnique({
      where: { id: dto.diagnosticId },
      select: { id: true },
    });
    if (!diagnostic) {
      throw new NotFoundException('Diagnostic not found');
    }

    const createdIds = await this.prisma.$transaction(async (tx) => {
      const ids: string[] = [];
      for (const q of dto.questions) {
        const created = await tx.diagnosticQuestion.create({
          data: {
            diagnosticId: dto.diagnosticId,
            orderIndex: q.orderIndex,
            category: q.category,
            type: q.type,
            prompt: q.prompt,
            caseContext: q.caseContext ?? null,
            scaleMin: q.scaleMin ?? null,
            scaleMax: q.scaleMax ?? null,
            scaleMinLabel: q.scaleMinLabel ?? null,
            scaleMaxLabel: q.scaleMaxLabel ?? null,
            primarySkillId: q.primarySkillId ?? null,
            isPublished: q.isPublished,
            ...(q.options && q.options.length > 0
              ? {
                  options: {
                    create: q.options.map((opt) => ({
                      orderIndex: opt.orderIndex,
                      label: opt.label,
                      description: opt.description ?? null,
                      ...(opt.weights && opt.weights.length > 0
                        ? {
                            weights: {
                              create: opt.weights.map((w) => ({
                                skillId: w.skillId,
                                weight: w.weight,
                              })),
                            },
                          }
                        : {}),
                    })),
                  },
                }
              : {}),
          },
          select: { id: true },
        });
        ids.push(created.id);
      }
      return ids;
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_DIAGNOSTIC_QUESTIONS_IMPORT',
      entityType: 'Diagnostic',
      entityId: dto.diagnosticId,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: { importedCount: createdIds.length },
    });

    return {
      importedCount: createdIds.length,
      questionIds: createdIds,
    };
  }

  async listLegalDocuments() {
    return this.prisma.legalDocument.findMany({
      orderBy: [{ type: 'asc' }, { effectiveFrom: 'desc' }],
    });
  }

  async createLegalDocument(dto: CreateLegalDocumentDto, ctx: AdminActorContext) {
    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.isCurrent) {
        await tx.legalDocument.updateMany({
          where: { type: dto.type, isCurrent: true },
          data: { isCurrent: false },
        });
      }

      return tx.legalDocument.create({
        data: {
          type: dto.type,
          version: dto.version,
          title: dto.title,
          contentMarkdown: dto.contentMarkdown,
          effectiveFrom: dto.effectiveFrom,
          isCurrent: dto.isCurrent,
          publishedByAdminId: ctx.adminUserId,
        },
      });
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_LEGAL_DOCUMENT_CREATE',
      entityType: 'LegalDocument',
      entityId: created.id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: { type: dto.type, version: dto.version, isCurrent: dto.isCurrent },
    });

    return created;
  }

  async updateLegalDocument(id: string, dto: UpdateLegalDocumentDto, ctx: AdminActorContext) {
    const existing = await this.prisma.legalDocument.findUnique({
      where: { id },
      select: { id: true, type: true },
    });
    if (!existing) {
      throw new NotFoundException('Legal document not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isCurrent) {
        await tx.legalDocument.updateMany({
          where: { type: existing.type, isCurrent: true, id: { not: id } },
          data: { isCurrent: false },
        });
      }

      return tx.legalDocument.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.contentMarkdown !== undefined ? { contentMarkdown: dto.contentMarkdown } : {}),
          ...(dto.effectiveFrom !== undefined ? { effectiveFrom: dto.effectiveFrom } : {}),
          ...(dto.isCurrent !== undefined ? { isCurrent: dto.isCurrent } : {}),
        },
      });
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_LEGAL_DOCUMENT_UPDATE',
      entityType: 'LegalDocument',
      entityId: id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
    });

    return updated;
  }

  async deleteLegalDocument(id: string, ctx: AdminActorContext) {
    const existing = await this.prisma.legalDocument.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Legal document not found');
    }

    await this.prisma.legalDocument.delete({ where: { id } });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_LEGAL_DOCUMENT_DELETE',
      entityType: 'LegalDocument',
      entityId: id,
      severity: 'WARNING',
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
    });

    return { deleted: true, id };
  }

  async listAuditLogs(query: ListAuditLogsQueryDto) {
    const { page, limit, skip, take } = parsePagination(query);
    const createdAtFilter: Prisma.DateTimeFilter = {};
    if (query.from) {
      createdAtFilter.gte = query.from;
    }
    if (query.to) {
      createdAtFilter.lte = query.to;
    }

    const where: Prisma.AuditLogWhereInput = {
      ...(query.action ? { action: query.action } : {}),
      ...(query.severity ? { severity: query.severity } : {}),
      ...(query.actorUserId ? { actorUserId: query.actorUserId } : {}),
      ...(query.entityType ? { targetType: query.entityType } : {}),
      ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      ...(query.from || query.to ? { createdAt: createdAtFilter } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          actor: {
            select: {
              id: true,
              email: true,
              fullName: true,
              role: true,
            },
          },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      data: items,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async getSystemMetrics() {
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      usersByRole,
      pendingOrganizations,
      approvedOrganizations,
      publishedDiagnosticQuestions,
      activeSessions,
      auditEventsLast24h,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.groupBy({
        by: ['role'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.organization.count({
        where: { verificationStatus: 'PENDING', deletedAt: null },
      }),
      this.prisma.organization.count({
        where: { verificationStatus: 'APPROVED', deletedAt: null },
      }),
      this.prisma.diagnosticQuestion.count({ where: { isPublished: true } }),
      this.prisma.session.count({
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
      }),
      this.prisma.auditLog.count({
        where: { createdAt: { gte: last24h } },
      }),
    ]);

    return {
      users: {
        total: totalUsers,
        byRole: usersByRole.reduce<Record<string, number>>((acc, item) => {
          acc[item.role] = item._count._all;
          return acc;
        }, {}),
      },
      organizations: {
        pending: pendingOrganizations,
        approved: approvedOrganizations,
      },
      diagnostics: {
        publishedQuestions: publishedDiagnosticQuestions,
      },
      security: {
        activeSessions,
        auditEventsLast24h,
      },
      generatedAt: new Date().toISOString(),
    };
  }
}
