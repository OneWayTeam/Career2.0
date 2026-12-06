import { z } from 'zod';

export const registerOrganizationSchema = z.object({
  shortName: z.string().trim().min(2).max(120),
  fullName: z.string().trim().min(2).max(300),
  inn: z
    .string()
    .trim()
    .regex(/^\d{10}(\d{2})?$/, 'INN must be 10 or 12 digits'),
  ogrn: z
    .string()
    .trim()
    .regex(/^\d{13}(\d{2})?$/, 'OGRN must be 13 or 15 digits')
    .optional(),
  city: z.string().trim().min(2).max(120),
});

export const registerSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(5).max(32).optional(),
  role: z.enum(['STUDENT', 'PARENT', 'ORG_MEMBER']).default('STUDENT'),
  childLinkCode: z.string().trim().min(4).max(32).optional(),
  organization: registerOrganizationSchema.optional(),
  inviteToken: z.string().trim().min(16).max(256).optional(),
});

export type RegisterDto = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
  totpCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'TOTP code must be 6 digits')
    .optional(),
  deviceInfo: z.string().trim().max(255).optional(),
});

export type LoginDto = z.infer<typeof loginSchema>;

export const operatorLoginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
  totpCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'TOTP code must be 6 digits'),
  deviceInfo: z.string().trim().max(255).optional(),
});

export type OperatorLoginDto = z.infer<typeof operatorLoginSchema>;

export const refreshTokenSchema = z
  .object({
    refreshToken: z.string().min(16).max(256).optional(),
  })
  .default({});

export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>;

export const logoutSchema = z
  .object({
    refreshToken: z.string().min(16).max(256).optional(),
  })
  .default({});

export type LogoutDto = z.infer<typeof logoutSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(255),
});

export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(16).max(256),
  newPassword: z.string().min(8).max(128),
});

export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;

export const verifyEmailSchema = z.object({
  token: z.string().min(16).max(256),
});

export type VerifyEmailDto = z.infer<typeof verifyEmailSchema>;
