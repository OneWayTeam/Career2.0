import { z } from 'zod';

/**
 * Explicit allowlist for PATCH /me.
 * Prevents mass assignment of privileged fields such as role, status, or emailVerifiedAt.
 */
export const updateMeSchema = z
  .object({
    fullName: z.string().trim().min(2).max(160).optional(),
    phone: z.string().trim().min(5).max(32).nullable().optional(),
    avatarFileId: z.string().uuid().nullable().optional(),
  })
  .strict();

export type UpdateMeDto = z.infer<typeof updateMeSchema>;
