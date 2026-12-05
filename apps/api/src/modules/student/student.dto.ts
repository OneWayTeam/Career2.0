import { z } from 'zod';

export const updateStudentProfileSchema = z
  .object({
    birthDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'birthDate must be YYYY-MM-DD')
      .nullable()
      .optional(),
    educationStage: z
      .enum(['SCHOOL_9', 'SCHOOL_10_11', 'COLLEGE', 'UNIVERSITY', 'GRADUATE'])
      .optional(),
    gradeOrCourse: z.string().trim().min(1).max(64).nullable().optional(),
    city: z.string().trim().min(1).max(120).nullable().optional(),
    region: z.string().trim().min(1).max(120).nullable().optional(),
    gpaOrExamScore: z.number().min(2).max(5).optional(),
    interests: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    onboardingCompleted: z.boolean().optional(),
  })
  .strict();

export type UpdateStudentProfileDto = z.infer<typeof updateStudentProfileSchema>;

export const createParentInviteSchema = z
  .object({
    canViewDiagnostics: z.boolean().default(true),
    canViewTrials: z.boolean().default(true),
    canViewRoadmap: z.boolean().default(true),
  })
  .strict()
  .default({
    canViewDiagnostics: true,
    canViewTrials: true,
    canViewRoadmap: true,
  });

export type CreateParentInviteDto = z.infer<typeof createParentInviteSchema>;

export const joinStudentGroupSchema = z
  .object({
    inviteCode: z.string().trim().min(4).max(16),
  })
  .strict();

export type JoinStudentGroupDto = z.infer<typeof joinStudentGroupSchema>;

export const signStudentConsentSchema = z
  .object({
    documentId: z.string().uuid(),
  })
  .strict();

export type SignStudentConsentDto = z.infer<typeof signStudentConsentSchema>;
