import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { buildPaginationMeta, parsePagination } from '../../common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  CreateDiagnosticQuestionDto,
  CreateLegalDocumentDto,
  ImportDiagnosticQuestionsDto,
  ListAuditLogsQueryDto,
  ListDiagnosticQuestionsQueryDto,
  UpdateDiagnosticQuestionDto,
  UpdateLegalDocumentDto,
  VerifyOrganizationDto,
} from './admin.dto';

export interface AdminActorContext {
  adminUserId: string;
  ipAddress?: string;
  correlationId?: string;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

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

  async verifyOrganization(
    organizationId: string,
    dto: VerifyOrganizationDto,
    ctx: AdminActorContext,
  ) {
    const existing = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
      select: { id: true, shortName: true, verificationStatus: true },
    });

    if (!existing) {
      throw new NotFoundException('Organization not found');
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.update({
        where: { id: organizationId },
        data: {
          verificationStatus: dto.decision,
          verifiedAt: dto.decision === 'APPROVED' ? now : null,
          rejectionReason: dto.decision === 'REJECTED' ? (dto.comment ?? null) : null,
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
            comment: dto.comment ?? null,
            decidedAt: now,
          },
        });
      }

      return org;
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      organizationId,
      action: 'ADMIN_ORGANIZATION_VERIFY',
      entityType: 'Organization',
      entityId: organizationId,
      severity: dto.decision === 'SUSPENDED' ? 'WARNING' : 'INFO',
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: {
        previousStatus: existing.verificationStatus,
        decision: dto.decision,
        comment: dto.comment ?? null,
      },
    });

    return updated;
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
