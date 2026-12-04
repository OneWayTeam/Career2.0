import { z } from 'zod';

export const admissionChanceQuerySchema = z.object({
  baseGrade: z.enum(['GRADE_9', 'GRADE_11']).optional(),
  fundingType: z.enum(['BUDGET', 'PAID']).default('BUDGET'),
  studyForm: z.enum(['FULL_TIME', 'PART_TIME', 'EXTRAMURAL']).default('FULL_TIME'),
  gpa: z.coerce.number().min(0).max(5).optional(),
  egeScore: z.coerce.number().min(0).max(300).optional(),
  egeScores: z.string().trim().max(120).optional(),
  extraPoints: z.coerce.number().min(0).max(10).default(0),
  year: z.coerce.number().int().min(2020).max(2035).optional(),
});

export type AdmissionChanceQueryDto = z.infer<typeof admissionChanceQuerySchema>;

export const confirmEnrollmentSchema = z
  .object({
    enrollmentRequestId: z.string().uuid().optional(),
    studentId: z.string().uuid(),
    specialtyId: z.string().uuid(),
    baseGrade: z.enum(['GRADE_9', 'GRADE_11']).optional(),
    fundingType: z.enum(['BUDGET', 'PAID']).default('BUDGET'),
    examScore: z.number().min(0).max(310).optional(),
    documentFileId: z.string().uuid().nullable().optional(),
    comment: z.string().trim().max(1000).optional(),
  })
  .strict();

export type ConfirmEnrollmentDto = z.infer<typeof confirmEnrollmentSchema>;
