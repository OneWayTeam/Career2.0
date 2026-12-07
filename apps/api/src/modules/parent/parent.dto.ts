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
  })
  .strict()
  .default({});

export type SignParentConsentDto = z.infer<typeof signParentConsentSchema>;

export const revokeParentConsentSchema = z
  .object({
    reason: z.string().trim().min(3).max(500).optional(),
  })
  .strict()
  .default({});

export type RevokeParentConsentDto = z.infer<typeof revokeParentConsentSchema>;
