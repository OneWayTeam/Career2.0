import { z } from 'zod';

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['UNREAD', 'READ', 'ACTION_REQUIRED']).optional(),
  category: z.enum(['LEARNING', 'ADMISSION', 'PARENT_CONSENT', 'SYSTEM']).optional(),
});

export type ListNotificationsQueryDto = z.infer<typeof listNotificationsQuerySchema>;

export const updateNotificationPreferencesSchema = z.object({
  learning: z.boolean().optional(),
  admission: z.boolean().optional(),
  parentConsent: z.boolean().optional(),
  system: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
});

export type UpdateNotificationPreferencesDto = z.infer<typeof updateNotificationPreferencesSchema>;

export const registerPushSubscriptionSchema = z.object({
  token: z.string().trim().min(8).max(512),
  platform: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.enum(['IOS', 'ANDROID', 'WEB'])),
});

export type RegisterPushSubscriptionDto = z.infer<typeof registerPushSubscriptionSchema>;

export const connectTelegramSchema = z.object({
  chatId: z
    .string()
    .trim()
    .regex(/^-?\d{4,20}$/, 'chatId must be a numeric Telegram chat identifier'),
  username: z.string().trim().max(64).optional(),
});

export type ConnectTelegramDto = z.infer<typeof connectTelegramSchema>;
