import { z } from 'zod';

export const admissionChanceQuerySchema = z.object({
  baseGrade: z
    .union([z.enum(['GRADE_9', 'GRADE_11']), z.enum(['9', '11'])])
    .transform((value) => (value === '9' ? 'GRADE_9' : value === '11' ? 'GRADE_11' : value))
    .optional(),
  fundingType: z.enum(['BUDGET', 'PAID']).default('BUDGET'),
  studyForm: z.enum(['FULL_TIME', 'PART_TIME', 'EXTRAMURAL']).default('FULL_TIME'),
  gpa: z.coerce.number().min(3).max(5).optional(),
  honorsCertificate: z
    .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
    .transform((value) => value === true || value === 'true' || value === '1')
    .optional()
    .default(false),
  year: z.coerce.number().int().min(2020).max(2035).optional(),
});

export type AdmissionChanceQueryDto = z.infer<typeof admissionChanceQuerySchema>;

export const submitEnrollmentSchema = z
  .object({
    organizationId: z.string().uuid().optional(),
    specialtyId: z.string().uuid(),
    baseGrade: z
      .union([z.enum(['GRADE_9', 'GRADE_11']), z.literal(9), z.literal(11)])
      .transform((value) => (value === 9 ? 'GRADE_9' : value === 11 ? 'GRADE_11' : value))
      .optional(),
    fundingType: z.enum(['BUDGET', 'PAID']).default('BUDGET'),
    gpa: z.number().min(3).max(5).optional(),
    certificateGpa: z.number().min(3).max(5).optional(),
    examScore: z.number().min(3).max(5).optional(),
    honorsCertificate: z.boolean().optional().default(false),
    documentFileId: z.string().uuid().nullable().optional(),
    documentUrl: z.string().trim().max(2048).optional(),
    comment: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.gpa !== undefined || data.certificateGpa !== undefined || data.examScore !== undefined,
    {
      message: 'One of gpa, certificateGpa or examScore (3.00–5.00) is required',
    },
  );

export type SubmitEnrollmentDto = z.infer<typeof submitEnrollmentSchema>;

export const listOrgAdmissionsQuerySchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'REJECTED']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListOrgAdmissionsQueryDto = z.infer<typeof listOrgAdmissionsQuerySchema>;

export const confirmEnrollmentSchema = z
  .object({
    enrollmentRequestId: z.string().uuid().optional(),
    studentId: z.string().uuid().optional(),
    specialtyId: z.string().uuid().optional(),
    decision: z.enum(['CONFIRMED', 'REJECTED']).optional(),
    baseGrade: z.enum(['GRADE_9', 'GRADE_11']).optional(),
    fundingType: z.enum(['BUDGET', 'PAID']).default('BUDGET'),
    gpa: z.number().min(2).max(5).optional(),
    examScore: z.number().min(2).max(5).optional(),
    documentFileId: z.string().uuid().nullable().optional(),
    comment: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((data) => Boolean(data.enrollmentRequestId || (data.studentId && data.specialtyId)), {
    message: 'Either enrollmentRequestId or (studentId and specialtyId) is required',
  });

export type ConfirmEnrollmentDto = z.infer<typeof confirmEnrollmentSchema>;

const applicationStatusSchema = z.enum([
  'PENDING',
  'IN_REVIEW',
  'RECOMMENDED',
  'REJECTED',
  'CONFIRMED',
]);

export const listApplicationsSchema = z.object({
  status: applicationStatusSchema.optional(),
  specialtyId: z.string().uuid().optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).optional(),
});

export const updateApplicationSchema = z
  .object({
    expectedStatus: applicationStatusSchema.exclude(['CONFIRMED']),
    status: applicationStatusSchema.exclude(['CONFIRMED']),
    comment: z.string().trim().min(1).max(1000),
  })
  .strict();

export type ListApplicationsDto = z.infer<typeof listApplicationsSchema>;
export type UpdateApplicationDto = z.infer<typeof updateApplicationSchema>;
