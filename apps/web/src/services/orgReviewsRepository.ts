import { z } from 'zod';
import { apiClient } from './apiClient';

export const reviewQueueGroups = [
  'all',
  'reviewing',
  'appeals',
  'ai',
  'accepted',
  'revision',
] as const;

export type ReviewQueueGroup = (typeof reviewQueueGroups)[number];

const queueItemSchema = z.object({
  id: z.string().uuid(),
  status: z.string(),
  submittedAt: z.string().datetime({ offset: true }).nullable(),
  reviewedAt: z.string().datetime({ offset: true }).nullable(),
  totalScore: z.number().nullable(),
  preliminaryAiScore: z.number().nullable(),
  student: z.object({
    user: z.object({ fullName: z.string().nullable(), email: z.string() }),
  }),
  assignment: z.object({
    id: z.string().uuid(),
    courseId: z.string().uuid(),
    title: z.string(),
    course: z.object({ id: z.string().uuid(), title: z.string() }),
  }),
});

const reviewsResponseSchema = z.object({
  items: z.array(queueItemSchema),
  courses: z.array(z.object({ id: z.string().uuid(), title: z.string() })),
  stats: z.object({
    manualPending: z.number().int().nonnegative(),
    appeals: z.number().int().nonnegative(),
    checkedToday: z.number().int().nonnegative(),
  }),
  total: z.number().int().nonnegative(),
});

export type OrgReviewQueueItem = z.infer<typeof queueItemSchema>;
export type OrgReviewsResponse = z.infer<typeof reviewsResponseSchema>;

export const orgReviewsRepository = {
  list(
    orgId: string,
    query: {
      group: ReviewQueueGroup;
      courseId?: string;
      search?: string;
      page: number;
      limit: number;
    },
    signal?: AbortSignal,
  ) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/reviews`,
      reviewsResponseSchema,
      {
        query: {
          group: query.group,
          courseId: query.courseId,
          search: query.search,
          page: query.page,
          limit: query.limit,
        },
        signal,
      },
    );
  },
};
