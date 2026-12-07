import { z } from 'zod';

export const verifyOrganizationSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED']),
    comment: z.string().trim().max(1000).optional(),
    reason: z.string().trim().max(1000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === 'REJECTED') {
      const effectiveReason = (data.comment ?? data.reason ?? '').trim();
      if (effectiveReason.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['comment'],
          message: 'Rejection reason must be at least 3 characters',
        });
      }
    }
  });

export type VerifyOrganizationDto = z.infer<typeof verifyOrganizationSchema>;

export const approveOrganizationSchema = z
  .object({
    comment: z.preprocess(
      (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? undefined : v),
      z.string().trim().max(1000).optional(),
    ),
  })
  .strict()
  .optional()
  .default({});

export type ApproveOrganizationDto = z.infer<typeof approveOrganizationSchema>;

export const rejectOrganizationSchema = z
  .object({
    reason: z.string().trim().min(3).max(1000),
  })
  .strict();

export type RejectOrganizationDto = z.infer<typeof rejectOrganizationSchema>;

const emptyStringToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

const allOrEmptyStringToUndefined = (v: unknown) =>
  typeof v === 'string' && (v.trim() === '' || v.trim().toUpperCase() === 'ALL') ? undefined : v;

export const diagnosticQuestionCategorySchema = z.enum([
  'CORE',
  'CROSS',
  'SPECIALTY_DEEP',
  'SOFT_SKILL',
]);

export const diagnosticQuestionPhaseSchema = z.enum(['CORE', 'CLARIFYING']);

export const diagnosticQuestionTypeSchema = z.enum([
  'SINGLE',
  'MULTI',
  'SCALE',
  'CASE',
  'SCENARIO',
]);

export const diagnosticOptionWeightSchema = z
  .object({
    skillId: z.string().uuid().optional(),
    skillCode: z.string().trim().min(1).max(64).optional(),
    weight: z.number().finite().min(-100).max(100),
  })
  .refine((val) => Boolean(val.skillId || val.skillCode), {
    message: 'Укажите skillId или skillCode для веса компетенции',
    path: ['skillId'],
  });

export const diagnosticOptionInputSchema = z.object({
  id: z.string().uuid().optional(),
  orderIndex: z.number().int().min(0),
  label: z.string().trim().min(1).max(500),
  description: z.preprocess(
    (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? null : v),
    z.string().trim().max(1000).nullable().optional(),
  ),
  weights: z.array(diagnosticOptionWeightSchema).optional(),
});

const diagnosticQuestionFieldsSchema = z.object({
  orderIndex: z.number().int().min(0).optional(),
  order: z.number().int().min(0).optional(),
  category: diagnosticQuestionCategorySchema.optional(),
  phase: diagnosticQuestionPhaseSchema.optional(),
  type: diagnosticQuestionTypeSchema.default('SINGLE'),
  prompt: z.string().trim().min(3).max(4000),
  caseContext: z.preprocess(
    (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? null : v),
    z.string().trim().max(4000).nullable().optional(),
  ),
  scaleMin: z.number().int().nullable().optional(),
  scaleMax: z.number().int().nullable().optional(),
  scaleMinLabel: z.preprocess(
    (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? null : v),
    z.string().trim().max(120).nullable().optional(),
  ),
  scaleMaxLabel: z.preprocess(
    (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? null : v),
    z.string().trim().max(120).nullable().optional(),
  ),
  primarySkillId: z.string().uuid().nullable().optional(),
  skillCode: z.preprocess(
    (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? null : v),
    z.string().trim().min(1).max(64).nullable().optional(),
  ),
  track: z.preprocess(
    (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? null : v),
    z.string().trim().min(1).max(120).nullable().optional(),
  ),
  domain: z.preprocess(
    (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? null : v),
    z.string().trim().min(1).max(120).nullable().optional(),
  ),
  isPublished: z.boolean().optional(),
  isActive: z.boolean().optional(),
  options: z.array(diagnosticOptionInputSchema).optional(),
});

function validateDiagnosticQuestionConstraints(
  val: {
    scaleMin?: number | null;
    scaleMax?: number | null;
    options?: Array<{ orderIndex: number }>;
  },
  ctx: z.RefinementCtx,
): void {
  if (
    typeof val.scaleMin === 'number' &&
    typeof val.scaleMax === 'number' &&
    val.scaleMin >= val.scaleMax
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'scaleMin должен быть строго меньше scaleMax',
      path: ['scaleMax'],
    });
  }

  if (val.options && val.options.length > 0) {
    const seen = new Set<number>();
    for (const opt of val.options) {
      if (seen.has(opt.orderIndex)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Дублируется orderIndex=${opt.orderIndex} в вариантах ответа`,
          path: ['options'],
        });
        break;
      }
      seen.add(opt.orderIndex);
    }
  }
}

export const createDiagnosticQuestionSchema = diagnosticQuestionFieldsSchema
  .extend({
    diagnosticId: z.string().uuid().optional(),
  })
  .superRefine(validateDiagnosticQuestionConstraints);

export type CreateDiagnosticQuestionDto = z.infer<typeof createDiagnosticQuestionSchema>;

export const updateDiagnosticQuestionSchema = diagnosticQuestionFieldsSchema
  .extend({
    type: diagnosticQuestionTypeSchema.optional(),
    prompt: z.string().trim().min(3).max(4000).optional(),
  })
  .superRefine(validateDiagnosticQuestionConstraints);

export type UpdateDiagnosticQuestionDto = z.infer<typeof updateDiagnosticQuestionSchema>;

export const importDiagnosticQuestionItemSchema = diagnosticQuestionFieldsSchema
  .extend({
    id: z.string().uuid().optional(),
  })
  .superRefine(validateDiagnosticQuestionConstraints);

export type ImportDiagnosticQuestionItemDto = z.infer<typeof importDiagnosticQuestionItemSchema>;

const importDiagnosticQuestionsObjectSchema = z
  .object({
    diagnosticId: z.string().uuid().optional(),
    questions: z.array(importDiagnosticQuestionItemSchema).min(1).max(500),
  })
  .strict();

export const importDiagnosticQuestionsSchema = z.preprocess((raw) => {
  if (Array.isArray(raw)) {
    return { questions: raw };
  }
  if (typeof raw === 'object' && raw !== null) {
    const record = raw as Record<string, unknown>;
    if (!('questions' in record) && 'items' in record) {
      const { items, ...rest } = record;
      return { ...rest, questions: items };
    }
  }
  return raw;
}, importDiagnosticQuestionsObjectSchema);

export type ImportDiagnosticQuestionsDto = z.infer<typeof importDiagnosticQuestionsSchema>;

export const listDiagnosticQuestionsQuerySchema = z.object({
  diagnosticId: z.preprocess(emptyStringToUndefined, z.string().uuid().optional()),
  phase: z.preprocess(allOrEmptyStringToUndefined, diagnosticQuestionPhaseSchema.optional()),
  category: z.preprocess(allOrEmptyStringToUndefined, diagnosticQuestionCategorySchema.optional()),
  track: z.preprocess(allOrEmptyStringToUndefined, z.string().trim().min(1).max(120).optional()),
  domain: z.preprocess(allOrEmptyStringToUndefined, z.string().trim().min(1).max(120).optional()),
  search: z.preprocess(emptyStringToUndefined, z.string().trim().min(1).max(120).optional()),
  isPublished: z.preprocess(allOrEmptyStringToUndefined, z.enum(['true', 'false']).optional()),
  isActive: z.preprocess(allOrEmptyStringToUndefined, z.enum(['true', 'false']).optional()),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(500).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

export type ListDiagnosticQuestionsQueryDto = z.infer<typeof listDiagnosticQuestionsQuerySchema>;

export const legalDocTypeSchema = z.enum([
  'PRIVACY_POLICY',
  'TERMS_OF_USE',
  'MINOR_DATA_CONSENT',
  'AI_PROCESSING_NOTICE',
]);

export const createLegalDocumentSchema = z.object({
  type: legalDocTypeSchema,
  version: z.string().trim().min(1).max(32),
  title: z.string().trim().min(2).max(255),
  contentMarkdown: z.string().trim().min(10),
  effectiveFrom: z.preprocess(
    (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? undefined : v),
    z.coerce.date().optional(),
  ),
  isCurrent: z.boolean().default(true),
});

export type CreateLegalDocumentDto = z.infer<typeof createLegalDocumentSchema>;

export const updateLegalDocumentSchema = z.object({
  title: z.string().trim().min(2).max(255).optional(),
  contentMarkdown: z.string().trim().min(10).optional(),
  effectiveFrom: z.preprocess(
    (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? undefined : v),
    z.coerce.date().optional(),
  ),
  isCurrent: z.boolean().optional(),
});

export type UpdateLegalDocumentDto = z.infer<typeof updateLegalDocumentSchema>;

const normalizeUpperOptional = (v: unknown) => {
  if (typeof v !== 'string') return v;
  const trimmed = v.trim();
  return trimmed === '' ? undefined : trimmed.toUpperCase();
};

const normalizeSeverityOptional = (v: unknown) => {
  if (typeof v !== 'string') return v;
  const trimmed = v.trim().toUpperCase();
  return trimmed === '' || trimmed === 'ALL' ? undefined : trimmed;
};

export const auditLogCategorySchema = z.enum([
  'AUTH',
  'ORGANIZATIONS',
  'CONTENT',
  'DOCUMENTS',
  'ADMIN',
]);

export type AuditLogCategoryDto = z.infer<typeof auditLogCategorySchema>;

export const auditLogCategoryFilterSchema = z.enum([
  'ALL',
  'AUTH',
  'ORGANIZATIONS',
  'CONTENT',
  'DOCUMENTS',
  'ADMIN',
]);

export type AuditLogCategoryFilterDto = z.infer<typeof auditLogCategoryFilterSchema>;

export const auditLogPeriodSchema = z.enum(['ALL', '24H', '7D', '30D']);

export type AuditLogPeriodDto = z.infer<typeof auditLogPeriodSchema>;

export const listAuditLogsQuerySchema = z.object({
  category: z.preprocess(normalizeUpperOptional, auditLogCategoryFilterSchema.optional()),
  search: z.preprocess(emptyStringToUndefined, z.string().trim().min(1).max(160).optional()),
  period: z.preprocess(normalizeUpperOptional, auditLogPeriodSchema.optional()),
  action: z.preprocess(emptyStringToUndefined, z.string().trim().max(96).optional()),
  severity: z.preprocess(
    normalizeSeverityOptional,
    z.enum(['INFO', 'WARNING', 'CRITICAL']).optional(),
  ),
  actorUserId: z.preprocess(emptyStringToUndefined, z.string().uuid().optional()),
  entityType: z.preprocess(emptyStringToUndefined, z.string().trim().max(64).optional()),
  organizationId: z.preprocess(emptyStringToUndefined, z.string().uuid().optional()),
  from: z.preprocess(emptyStringToUndefined, z.coerce.date().optional()),
  to: z.preprocess(emptyStringToUndefined, z.coerce.date().optional()),
  page: z.preprocess(emptyStringToUndefined, z.coerce.number().int().min(1).optional()),
  pageSize: z.preprocess(
    emptyStringToUndefined,
    z.coerce.number().int().min(1).max(200).optional(),
  ),
  limit: z.preprocess(emptyStringToUndefined, z.coerce.number().int().min(1).max(200).optional()),
});

export type ListAuditLogsQueryDto = z.infer<typeof listAuditLogsQuerySchema>;

export const listAdminOrganizationsQuerySchema = z.object({
  status: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']).optional(),
  ),
  search: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().min(1).max(120).optional(),
  ),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListAdminOrganizationsQueryDto = z.infer<typeof listAdminOrganizationsQuerySchema>;

export const listAdminUsersQuerySchema = z.object({
  search: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().min(1).max(120).optional(),
  ),
  role: z.preprocess(
    (v) => (typeof v === 'string' && (v.trim() === '' || v.trim() === 'ALL') ? undefined : v),
    z.enum(['STUDENT', 'PARENT', 'ORG_MEMBER', 'ORGANIZATION', 'PLATFORM_ADMIN']).optional(),
  ),
  status: z.preprocess(
    (v) => (typeof v === 'string' && (v.trim() === '' || v.trim() === 'ALL') ? undefined : v),
    z.enum(['ACTIVE', 'SUSPENDED', 'BLOCKED', 'LOCKED']).optional(),
  ),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListAdminUsersQueryDto = z.infer<typeof listAdminUsersQuerySchema>;

export const updateAdminUserStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED', 'BLOCKED']),
    reason: z.preprocess(
      (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? undefined : v),
      z.string().trim().max(500).optional(),
    ),
  })
  .strict();

export type UpdateAdminUserStatusDto = z.infer<typeof updateAdminUserStatusSchema>;

export const listAdminConsentsQuerySchema = z.object({
  status: z.enum(['PENDING', 'SIGNED', 'WITHDRAWN']).optional(),
  documentType: z
    .enum(['PRIVACY_POLICY', 'TERMS_OF_USE', 'MINOR_DATA_CONSENT', 'AI_PROCESSING_NOTICE'])
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListAdminConsentsQueryDto = z.infer<typeof listAdminConsentsQuerySchema>;

export const listAdminAiRequestsQuerySchema = z.object({
  provider: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListAdminAiRequestsQueryDto = z.infer<typeof listAdminAiRequestsQuerySchema>;

export const getAdminAiMonitorQuerySchema = z.object({
  days: z.preprocess(emptyStringToUndefined, z.coerce.number().int().min(1).max(30).default(7)),
  provider: z.preprocess(allOrEmptyStringToUndefined, z.string().trim().min(1).max(40).optional()),
  status: z.preprocess(allOrEmptyStringToUndefined, z.string().trim().min(1).max(40).optional()),
  limit: z.preprocess(emptyStringToUndefined, z.coerce.number().int().min(1).max(200).default(50)),
});

export type GetAdminAiMonitorQueryDto = z.infer<typeof getAdminAiMonitorQuerySchema>;

export const updateFeatureFlagSchema = z
  .object({
    isEnabled: z.boolean().optional(),
    description: z.string().trim().min(1).max(1000).optional(),
    rolloutJson: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .strict();

export type UpdateFeatureFlagDto = z.infer<typeof updateFeatureFlagSchema>;
