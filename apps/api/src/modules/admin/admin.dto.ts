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

export const diagnosticOptionWeightSchema = z.object({
  skillId: z.string().uuid(),
  weight: z.number().min(-100).max(100),
});

export const diagnosticOptionInputSchema = z.object({
  orderIndex: z.number().int().min(0),
  label: z.string().trim().min(1).max(500),
  description: z.string().trim().max(1000).optional(),
  weights: z.array(diagnosticOptionWeightSchema).optional(),
});

export const createDiagnosticQuestionSchema = z.object({
  diagnosticId: z.string().uuid(),
  orderIndex: z.number().int().min(0),
  category: z.enum(['CORE', 'CROSS', 'SPECIALTY_DEEP', 'SOFT_SKILL']).default('CORE'),
  type: z.enum(['SINGLE', 'MULTI', 'SCALE', 'CASE', 'SCENARIO']),
  prompt: z.string().trim().min(3).max(4000),
  caseContext: z.string().trim().max(4000).nullable().optional(),
  scaleMin: z.number().int().nullable().optional(),
  scaleMax: z.number().int().nullable().optional(),
  scaleMinLabel: z.string().trim().max(120).nullable().optional(),
  scaleMaxLabel: z.string().trim().max(120).nullable().optional(),
  primarySkillId: z.string().uuid().nullable().optional(),
  isPublished: z.boolean().default(true),
  options: z.array(diagnosticOptionInputSchema).optional(),
});

export type CreateDiagnosticQuestionDto = z.infer<typeof createDiagnosticQuestionSchema>;

export const updateDiagnosticQuestionSchema = z.object({
  orderIndex: z.number().int().min(0).optional(),
  category: z.enum(['CORE', 'CROSS', 'SPECIALTY_DEEP', 'SOFT_SKILL']).optional(),
  type: z.enum(['SINGLE', 'MULTI', 'SCALE', 'CASE', 'SCENARIO']).optional(),
  prompt: z.string().trim().min(3).max(4000).optional(),
  caseContext: z.string().trim().max(4000).nullable().optional(),
  scaleMin: z.number().int().nullable().optional(),
  scaleMax: z.number().int().nullable().optional(),
  scaleMinLabel: z.string().trim().max(120).nullable().optional(),
  scaleMaxLabel: z.string().trim().max(120).nullable().optional(),
  primarySkillId: z.string().uuid().nullable().optional(),
  isPublished: z.boolean().optional(),
});

export type UpdateDiagnosticQuestionDto = z.infer<typeof updateDiagnosticQuestionSchema>;

export const importDiagnosticQuestionsSchema = z.object({
  diagnosticId: z.string().uuid(),
  questions: z
    .array(createDiagnosticQuestionSchema.omit({ diagnosticId: true }))
    .min(1)
    .max(500),
});

export type ImportDiagnosticQuestionsDto = z.infer<typeof importDiagnosticQuestionsSchema>;

export const listDiagnosticQuestionsQuerySchema = z.object({
  diagnosticId: z.string().uuid().optional(),
  category: z.enum(['CORE', 'CROSS', 'SPECIALTY_DEEP', 'SOFT_SKILL']).optional(),
  isPublished: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListDiagnosticQuestionsQueryDto = z.infer<typeof listDiagnosticQuestionsQuerySchema>;

export const createLegalDocumentSchema = z.object({
  type: z.enum(['PRIVACY_POLICY', 'TERMS_OF_USE', 'MINOR_DATA_CONSENT', 'AI_PROCESSING_NOTICE']),
  version: z.string().trim().min(1).max(32),
  title: z.string().trim().min(2).max(255),
  contentMarkdown: z.string().trim().min(10),
  effectiveFrom: z.coerce.date(),
  isCurrent: z.boolean().default(false),
});

export type CreateLegalDocumentDto = z.infer<typeof createLegalDocumentSchema>;

export const updateLegalDocumentSchema = z.object({
  title: z.string().trim().min(2).max(255).optional(),
  contentMarkdown: z.string().trim().min(10).optional(),
  effectiveFrom: z.coerce.date().optional(),
  isCurrent: z.boolean().optional(),
});

export type UpdateLegalDocumentDto = z.infer<typeof updateLegalDocumentSchema>;

export const listAuditLogsQuerySchema = z.object({
  action: z.string().trim().max(96).optional(),
  severity: z.enum(['INFO', 'WARNING', 'CRITICAL']).optional(),
  actorUserId: z.string().uuid().optional(),
  entityType: z.string().trim().max(64).optional(),
  organizationId: z.string().uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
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

export const updateFeatureFlagSchema = z
  .object({
    isEnabled: z.boolean().optional(),
    description: z.string().trim().min(1).max(1000).optional(),
    rolloutJson: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .strict();

export type UpdateFeatureFlagDto = z.infer<typeof updateFeatureFlagSchema>;
