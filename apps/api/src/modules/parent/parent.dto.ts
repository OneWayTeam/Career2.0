import { z } from 'zod';

export const linkChildSchema = z
  .object({
    code: z.string().trim().min(6).max(24),
  })
  .strict();

export type LinkChildDto = z.infer<typeof linkChildSchema>;

export const setActiveChildSchema = z
  .object({
    studentId: z.string().uuid(),
  })
  .strict();

export type SetActiveChildDto = z.infer<typeof setActiveChildSchema>;

export const signParentConsentSchema = z
  .object({
    studentId: z.string().uuid().optional(),
    subjectUserId: z.string().uuid().optional(),
    documentId: z.string().uuid().optional(),
  })
  .strict()
  .default({});

export type SignParentConsentDto = z.infer<typeof signParentConsentSchema>;

const optionalReasonField = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

export const revokeParentConsentSchema = z
  .object({
    reason: optionalReasonField,
    withdrawalReason: optionalReasonField,
  })
  .strict()
  .default({});

export type RevokeParentConsentDto = z.infer<typeof revokeParentConsentSchema>;
