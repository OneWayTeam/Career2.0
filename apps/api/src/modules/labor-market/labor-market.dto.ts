import { z } from 'zod';

export const careerOutlookQuerySchema = z.object({
  specialtyCode: z.string().trim().max(24).optional(),
  region: z.string().trim().min(2).max(120).default('Санкт-Петербург'),
});

export type CareerOutlookQueryDto = z.infer<typeof careerOutlookQuerySchema>;

export const triggerMarketSyncSchema = z.object({
  region: z.string().trim().min(2).max(120).default('Санкт-Петербург'),
  specialtyCode: z.string().trim().max(24).optional(),
  searchText: z.string().trim().min(2).max(160).optional(),
});

export type TriggerMarketSyncDto = z.infer<typeof triggerMarketSyncSchema>;
