import { z } from 'zod';

const orgSubRoleEnum = z.enum([
  'ORG_ADMIN',
  'METHODIST',
  'TEACHER_REVIEWER',
  'CURATOR',
  'ADMISSIONS_CAREER',
]);

export const updateOrganizationSchema = z
  .object({
    shortName: z.string().trim().min(2).max(120).optional(),
    fullName: z.string().trim().min(3).max(300).optional(),
    city: z.string().trim().min(2).max(120).optional(),
    ogrn: z.string().trim().min(13).max(15).nullable().optional(),
    authorityFileId: z.string().uuid().nullable().optional(),
  })
  .strict();

export type UpdateOrganizationDto = z.infer<typeof updateOrganizationSchema>;

export const createOrgInviteSchema = z
  .object({
    subRoles: z.array(orgSubRoleEnum).min(1).max(5),
    expiresInHours: z.number().int().min(1).max(720).default(72),
  })
  .strict();

export type CreateOrgInviteDto = z.infer<typeof createOrgInviteSchema>;

export const addressedInviteSchema = createOrgInviteSchema.extend({
  email: z.string().trim().email().max(255).toLowerCase(),
  fullName: z.string().trim().min(2).max(160),
});
export type AddressedInviteDto = z.infer<typeof addressedInviteSchema>;

export const acceptAddressedInviteSchema = z.object({
  token: z.string().min(16).max(256),
});

export const updateMemberRolesSchema = z
  .object({
    subRoles: z.array(orgSubRoleEnum).min(1).max(5),
    activeSubRole: orgSubRoleEnum.optional(),
  })
  .strict();

export type UpdateMemberRolesDto = z.infer<typeof updateMemberRolesSchema>;

export const setActiveSubRoleSchema = z
  .object({
    activeSubRole: orgSubRoleEnum,
  })
  .strict();

export type SetActiveSubRoleDto = z.infer<typeof setActiveSubRoleSchema>;

export const createStudentGroupSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    curatorUserId: z.string().uuid().optional(),
  })
  .strict();

export type CreateStudentGroupDto = z.infer<typeof createStudentGroupSchema>;

export const updateStudentGroupSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    curatorUserId: z.string().uuid().optional(),
  })
  .strict();

export type UpdateStudentGroupDto = z.infer<typeof updateStudentGroupSchema>;

export const createCuratorNoteSchema = z
  .object({
    groupId: z.string().uuid().optional(),
    content: z.string().trim().min(2).max(4000),
  })
  .strict();

export type CreateCuratorNoteDto = z.infer<typeof createCuratorNoteSchema>;

export const orgAnalyticsQuerySchema = z.object({
  period: z.enum(['MONTH', 'QUARTER', 'YEAR']).default('MONTH'),
});
export type OrgAnalyticsPeriod = z.infer<typeof orgAnalyticsQuerySchema>['period'];
export const updateCuratorNoteSchema = createCuratorNoteSchema.extend({
  groupId: z.string().uuid(),
  noteId: z.string().uuid(),
});
export type UpdateCuratorNoteDto = z.infer<typeof updateCuratorNoteSchema>;
