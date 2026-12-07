import { z } from 'zod';
import { apiClient } from './apiClient';

export const editableApplicationStatuses = [
  'PENDING',
  'IN_REVIEW',
  'RECOMMENDED',
  'REJECTED',
] as const;
const status = z.enum([...editableApplicationStatuses, 'CONFIRMED']);
const application = z.object({
  id: z.string().uuid(),
  status,
  fullName: z.string().nullable(),
  gpa: z.number(),
  certificateGpa: z.number().nullable(),
  fundingType: z.enum(['BUDGET', 'PAID']),
  reviewerComment: z.string().nullable(),
  completedTrials: z.array(z.object({ id: z.string(), title: z.string() })),
  specialty: z.object({ id: z.string(), code: z.string(), title: z.string() }),
});

export type OrgApplication = z.infer<typeof application>;
export type EditableApplicationStatus = (typeof editableApplicationStatuses)[number];

const path = (orgId: string) => `/org/${encodeURIComponent(orgId)}/applications`;

export const orgApplicationsRepository = {
  list: (
    orgId: string,
    query: {
      status?: OrgApplication['status'];
      specialtyId?: string;
      search?: string;
      page: number;
    },
    signal: AbortSignal,
  ) =>
    apiClient.request(
      path(orgId),
      z.object({ items: z.array(application), total: z.number().int().nonnegative() }),
      { query, signal },
    ),
  update: (
    orgId: string,
    id: string,
    body: {
      expectedStatus: EditableApplicationStatus;
      status: EditableApplicationStatus;
      comment: string;
    },
  ) =>
    apiClient.request(
      `${path(orgId)}/${encodeURIComponent(id)}`,
      application.pick({
        id: true,
        status: true,
        reviewerComment: true,
      }),
      { method: 'PATCH', body },
    ),
};
