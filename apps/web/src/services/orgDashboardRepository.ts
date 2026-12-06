import { z } from 'zod';
import { apiClient } from './apiClient';

const count = z.number().int().nonnegative();
export const collegeName = 'Колледж (ФПТИ) СПО ГУАП';

const dashboard = z.object({
  organization: z.object({ fullName: z.string(), verificationStatus: z.literal('APPROVED') }),
  activeStudents: count,
  pendingReviews: count,
  publishedTrials: count,
  admissionApplications: count,
});

export const orgDashboardRepository = {
  get(orgId: string, signal: AbortSignal) {
    return apiClient.request(`/org/${encodeURIComponent(orgId)}/dashboard`, dashboard, { signal });
  },
};

export const demoDashboard: z.infer<typeof dashboard> = {
  organization: { fullName: collegeName, verificationStatus: 'APPROVED' },
  activeStudents: 37,
  pendingReviews: 8,
  publishedTrials: 5,
  admissionApplications: 12,
};
