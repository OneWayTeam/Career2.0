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
    passingScore: z.number().min(3).max(5),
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

export const updateSpecialtyQuotaSchema = z
  .object({
    specialtyId: z.string().uuid().optional(),
    year: z.number().int().min(2020).max(2035).default(2026),
    baseGrade: z
      .union([z.enum(['GRADE_9', 'GRADE_11']), z.literal(9), z.literal(11)])
      .transform((value) => (value === 9 ? 'GRADE_9' : value === 11 ? 'GRADE_11' : value))
      .default('GRADE_9'),
    fundingType: z.enum(['BUDGET', 'PAID']).default('BUDGET'),
    studyForm: z.enum(['FULL_TIME', 'PART_TIME', 'EXTRAMURAL']).default('FULL_TIME'),
    placesCount: z.number().int().min(0).max(5000).optional(),
    passingScore: z.number().min(3).max(5).optional(),
    tuitionPerYearRub: z.number().int().min(0).max(5_000_000).nullable().optional(),
    cutoffBudgetGpa: z.number().min(3).max(5).optional(),
    cutoffPaidGpa: z.number().min(3).max(5).optional(),
    budgetSeats: z.number().int().min(0).max(5000).optional(),
    paidSeats: z.number().int().min(0).max(5000).optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.placesCount !== undefined ||
      data.budgetSeats !== undefined ||
      data.paidSeats !== undefined ||
      data.cutoffBudgetGpa !== undefined ||
      data.cutoffPaidGpa !== undefined,
    {
      message:
        'Provide placesCount or at least one of budgetSeats, paidSeats, cutoffBudgetGpa, cutoffPaidGpa',
    },
  );

export type UpdateSpecialtyQuotaDto = z.infer<typeof updateSpecialtyQuotaSchema>;
