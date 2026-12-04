import { z } from 'zod';

export const listQuestionsQuerySchema = z.object({
  diagnosticId: z.string().uuid().optional(),
  slug: z.string().trim().min(1).max(80).optional(),
  version: z.string().trim().min(1).max(32).optional(),
  category: z.enum(['CORE', 'CROSS', 'SPECIALTY_DEEP', 'SOFT_SKILL']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export type ListQuestionsQueryDto = z.infer<typeof listQuestionsQuerySchema>;

export const createAttemptSchema = z
  .object({
    diagnosticId: z.string().uuid().optional(),
    resumeExisting: z.boolean().default(true),
  })
  .strict()
  .default({ resumeExisting: true });

export type CreateAttemptDto = z.infer<typeof createAttemptSchema>;

export const submitAnswerSchema = z
  .object({
    questionId: z.string().uuid(),
    selectedOptionIds: z.array(z.string().uuid()).max(20).optional(),
    scaleValue: z.number().int().min(0).max(100).optional(),
  })
  .strict();

export type SubmitAnswerDto = z.infer<typeof submitAnswerSchema>;
