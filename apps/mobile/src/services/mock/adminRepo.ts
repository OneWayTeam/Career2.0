import {
  ApiError,
  type AdminRepository,
  type PaginatedResult,
  type PaginationParams,
  type PlatformDashboardMetrics,
} from '@career-nav/api-contracts';
import type {
  AuditLogEntry,
  Consent,
  DiagnosticQuestion,
  LegalDocument,
  Organization,
  OrganizationVerificationStatus,
} from '@career-nav/shared-types';
import { getActiveAdminId, getMockDb, nextMockId, paginateItems } from './seedData';

export const mockAdminRepository: AdminRepository = {
  async getPlatformDashboard(): Promise<PlatformDashboardMetrics> {
    const db = getMockDb();
    const activeStudentsCount = db.users.filter((u) => u.role === 'STUDENT').length;
    const verifiedOrganizationsCount = db.organizations.filter(
      (o) => o.verificationStatus === 'APPROVED',
    ).length;
    const pendingOrganizationsCount = db.organizations.filter(
      (o) => o.verificationStatus === 'PENDING',
    ).length;

    const assistantMsgs = db.aiMessages.filter((m) => m.sender === 'ASSISTANT');
    const latencies = assistantMsgs
      .map((m) => m.latencyMs)
      .filter((val): val is number => typeof val === 'number');
    const avgAiLatencyMs =
      latencies.length > 0
        ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
        : 610;

    return {
      totalUsers: db.users.length,
      activeStudentsCount,
      verifiedOrganizationsCount,
      pendingOrganizationsCount,
      aiRequestsLast24h: assistantMsgs.length + 142,
      avgAiLatencyMs,
    };
  },

  async listOrganizations(
    params: PaginationParams & { status?: OrganizationVerificationStatus },
  ): Promise<PaginatedResult<Organization>> {
    const db = getMockDb();
    const filtered = db.organizations
      .filter((org) => (params.status ? org.verificationStatus === params.status : true))
      .map((org) => ({ ...org }));

    return paginateItems(
      filtered,
      params,
      (item, q) =>
        item.shortName.toLowerCase().includes(q) ||
        item.fullName.toLowerCase().includes(q) ||
        item.inn.includes(q),
    );
  },

  async decideOrganizationVerification(
    organizationId: string,
    decision: 'APPROVED' | 'REJECTED',
    reason?: string,
  ): Promise<Organization> {
    const db = getMockDb();
    const org = db.organizations.find((o) => o.id === organizationId);
    if (!org) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Организация не найдена',
        statusCode: 404,
      });
    }

    if (decision === 'REJECTED' && (!reason || reason.trim().length < 5)) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Укажите причину отклонения заявки организации',
        statusCode: 400,
      });
    }

    const nowIso = new Date().toISOString();
    org.verificationStatus = decision;
    if (decision === 'APPROVED') {
      org.verifiedAt = nowIso;
      org.rejectionReason = undefined;
    } else {
      org.rejectionReason = reason?.trim();
    }

    db.auditLogs.unshift({
      id: nextMockId('aud'),
      actorUserId: getActiveAdminId(),
      actorRole: 'PLATFORM_ADMIN',
      action:
        decision === 'APPROVED' ? 'ORGANIZATION_VERIFIED' : 'ORGANIZATION_VERIFICATION_REJECTED',
      targetType: 'ORGANIZATION',
      targetId: org.id,
      severity: decision === 'APPROVED' ? 'INFO' : 'WARNING',
      metadata: { inn: org.inn, decision },
      createdAt: nowIso,
    });

    return { ...org };
  },

  async listDiagnosticQuestions(
    params: PaginationParams,
  ): Promise<PaginatedResult<DiagnosticQuestion>> {
    const db = getMockDb();
    const sorted = [...db.diagnosticQuestions]
      .sort((a, b) => a.order - b.order)
      .map((q) => ({
        ...q,
        options: q.options?.map((o) => ({ ...o, weightMap: { ...o.weightMap } })),
      }));

    return paginateItems(
      sorted,
      params,
      (item, q) =>
        item.prompt.toLowerCase().includes(q) || item.skillDomain.toLowerCase().includes(q),
    );
  },

  async upsertDiagnosticQuestion(
    question: Partial<DiagnosticQuestion> & { prompt: string },
  ): Promise<DiagnosticQuestion> {
    const trimmedPrompt = question.prompt.trim();
    if (trimmedPrompt.length < 5) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Текст вопроса должен содержать минимум 5 символов',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const nowIso = new Date().toISOString();

    if (question.id) {
      const existing = db.diagnosticQuestions.find((q) => q.id === question.id);
      if (!existing) {
        throw new ApiError({
          code: 'NOT_FOUND',
          message: 'Вопрос диагностики не найден',
          statusCode: 404,
        });
      }
      existing.prompt = trimmedPrompt;
      if (question.type !== undefined) {
        existing.type = question.type;
      }
      if (question.skillDomain !== undefined) {
        existing.skillDomain = question.skillDomain;
      }
      if (question.isPublished !== undefined) {
        existing.isPublished = question.isPublished;
      }
      if (question.options !== undefined) {
        existing.options = question.options.map((o) => ({ ...o, weightMap: { ...o.weightMap } }));
      }
      if (question.caseContext !== undefined) {
        existing.caseContext = question.caseContext;
      }

      db.diagnostic.questionCount = db.diagnosticQuestions.filter((q) => q.isPublished).length;
      return {
        ...existing,
        options: existing.options?.map((o) => ({ ...o, weightMap: { ...o.weightMap } })),
      };
    }

    const created: DiagnosticQuestion = {
      id: nextMockId('dq'),
      diagnosticId: question.diagnosticId ?? db.diagnostic.id,
      order: question.order ?? db.diagnosticQuestions.length + 1,
      type: question.type ?? 'SINGLE',
      prompt: trimmedPrompt,
      caseContext: question.caseContext,
      options: question.options?.map((o) => ({ ...o, weightMap: { ...o.weightMap } })),
      scaleMin: question.scaleMin ?? (question.type === 'SCALE' ? 1 : undefined),
      scaleMax: question.scaleMax ?? (question.type === 'SCALE' ? 5 : undefined),
      scaleMinLabel: question.scaleMinLabel,
      scaleMaxLabel: question.scaleMaxLabel,
      skillDomain: question.skillDomain ?? 'Аналитическое мышление',
      isPublished: question.isPublished ?? true,
    };

    db.diagnosticQuestions.push(created);
    db.diagnostic.questionCount = db.diagnosticQuestions.filter((q) => q.isPublished).length;

    db.auditLogs.unshift({
      id: nextMockId('aud'),
      actorUserId: getActiveAdminId(),
      actorRole: 'PLATFORM_ADMIN',
      action: 'DIAGNOSTIC_QUESTION_UPSERTED',
      targetType: 'DIAGNOSTIC_QUESTION',
      targetId: created.id,
      severity: 'INFO',
      metadata: { skillDomain: created.skillDomain, type: created.type },
      createdAt: nowIso,
    });

    return {
      ...created,
      options: created.options?.map((o) => ({ ...o, weightMap: { ...o.weightMap } })),
    };
  },

  async listLegalDocuments(): Promise<LegalDocument[]> {
    const db = getMockDb();
    return db.legalDocuments.map((d) => ({ ...d }));
  },

  async publishLegalVersion(
    doc: Pick<LegalDocument, 'type' | 'version' | 'title' | 'contentMarkdown'>,
  ): Promise<LegalDocument> {
    if (!doc.title.trim() || !doc.version.trim()) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Укажите заголовок и версию юридического документа',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const nowIso = new Date().toISOString();
    const adminId = getActiveAdminId();

    for (const existing of db.legalDocuments) {
      if (existing.type === doc.type) {
        existing.isCurrent = false;
      }
    }

    const created: LegalDocument = {
      id: nextMockId('leg'),
      type: doc.type,
      version: doc.version.trim(),
      title: doc.title.trim(),
      contentMarkdown: doc.contentMarkdown,
      effectiveFrom: nowIso,
      isCurrent: true,
      publishedByAdminId: adminId,
    };

    db.legalDocuments.unshift(created);
    db.auditLogs.unshift({
      id: nextMockId('aud'),
      actorUserId: adminId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'LEGAL_VERSION_PUBLISHED',
      targetType: 'LEGAL_DOCUMENT',
      targetId: created.id,
      severity: 'INFO',
      metadata: { documentType: created.type, version: created.version },
      createdAt: nowIso,
    });

    return { ...created };
  },

  async listConsentRegistry(params: PaginationParams): Promise<PaginatedResult<Consent>> {
    const db = getMockDb();
    const items = db.consents.map((c) => ({ ...c }));
    return paginateItems(
      items,
      params,
      (item, q) =>
        item.documentType.toLowerCase().includes(q) || item.subjectUserId.toLowerCase().includes(q),
    );
  },

  async listAuditLogs(params: PaginationParams): Promise<PaginatedResult<AuditLogEntry>> {
    const db = getMockDb();
    const logs = db.auditLogs.map((entry) => ({
      ...entry,
      metadata: { ...entry.metadata },
    }));

    return paginateItems(
      logs,
      params,
      (item, q) =>
        item.action.toLowerCase().includes(q) || item.targetType.toLowerCase().includes(q),
    );
  },
};
