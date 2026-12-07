import { z } from 'zod';
import { apiClient } from './apiClient';

export type AnalyticsPeriod = 'MONTH' | 'QUARTER' | 'YEAR';

const count = z.number().int().nonnegative();
const analytics = z.object({
  range: z.object({
    from: z.string().datetime({ offset: true }),
    to: z.string().datetime({ offset: true }),
  }),
  kpi: z.object({
    totalStudents: count,
    completedStudents: count,
    selectedSpecialty: count,
    conversionPercent: z.number().min(0).max(100),
  }),
  specialties: z.array(z.object({ id: z.string(), code: z.string(), title: z.string(), count })),
  trials: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      deliveryFormat: z.enum(['ONLINE', 'OFFLINE']),
      participants: count,
      completionPercent: z.number().min(0).max(100),
      averageScorePercent: z.number().nullable(),
    }),
  ),
});

export const orgAnalyticsRepository = {
  get: (orgId: string, period: AnalyticsPeriod, signal: AbortSignal) =>
    apiClient.request(`/org/${encodeURIComponent(orgId)}/analytics`, analytics, {
      query: { period },
      signal,
    }),
};
