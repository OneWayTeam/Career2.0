import { z } from 'zod';

export const listSpecialtiesQuerySchema = z.object({
  level: z.enum(['SPO', 'VO_BACHELOR', 'VO_SPECIALIST']).optional(),
  direction: z.string().trim().min(1).max(255).optional(),
  organizationId: z.string().uuid().optional(),
  search: z.string().trim().min(1).max(120).optional(),
  baseGrade: z.enum(['GRADE_9', 'GRADE_11']).optional(),
  fundingType: z.enum(['BUDGET', 'PAID']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListSpecialtiesQueryDto = z.infer<typeof listSpecialtiesQuerySchema>;

export const passingScoreItemSchema = z
  .object({
    year: z.number().int().min(2020).max(2035),
    baseGrade: z.enum(['GRADE_9', 'GRADE_11']),
    fundingType: z.enum(['BUDGET', 'PAID']),
    studyForm: z.enum(['FULL_TIME', 'PART_TIME', 'EXTRAMURAL']).default('FULL_TIME'),
    passingScore: z.number().min(0).max(400),
    placesCount: z.number().int().min(0).max(5000).default(0),
    tuitionPerYearRub: z.number().int().min(0).max(5_000_000).nullable().optional(),
  })
  .strict();

export const updatePassingScoresSchema = z
  .object({
    passingScores: z.array(passingScoreItemSchema).min(1).max(30),
  })
  .strict();

export type UpdatePassingScoresDto = z.infer<typeof updatePassingScoresSchema>;
