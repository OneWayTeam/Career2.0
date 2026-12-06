import { z } from 'zod';
import { apiClient } from './apiClient';

const decimal = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() ? Number(value) : value),
  z.number().finite(),
);
const criterion = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  maxScore: decimal,
});
const detail = z.object({
  status: z.string(),
  textAnswer: z.string().nullable(),
  feedbackComment: z.string().nullable(),
  appealReason: z.string().nullable(),
  totalScore: decimal.nullable(),
  attachmentFileIds: z.array(z.string().uuid()),
  attachments: z
    .array(
      z.object({
        id: z.string().uuid(),
        originalFilename: z.string(),
        mimeType: z.string(),
        sizeBytes: z.number().int().nonnegative(),
      }),
    )
    .optional(),
  assignment: z.object({
    title: z.string(),
    instructions: z.string(),
    maxScore: decimal,
    passingScore: decimal,
    rubrics: z.array(z.object({ criteria: z.array(criterion) })),
  }),
  student: z.object({ user: z.object({ fullName: z.string().nullable(), email: z.string() }) }),
  rubricScores: z.array(
    z.object({
      criterionId: z.string(),
      scoredByType: z.string(),
      score: decimal,
      comment: z.string(),
    }),
  ),
  messages: z.array(
    z.object({
      id: z.string(),
      body: z.string(),
      createdAt: z.string().datetime({ offset: true }),
      sender: z.object({ fullName: z.string().nullable() }),
    }),
  ),
});

export type ReviewDetail = z.infer<typeof detail>;
export type ReviewDecision = 'ACCEPTED' | 'REVISION_REQUIRED';
type Grade = {
  decision: ReviewDecision;
  feedbackComment: string;
  totalScore?: number;
  rubricScores?: { criterionId: string; score: number; comment: string }[];
};

const path = (orgId: string, id: string) =>
  `/org/${encodeURIComponent(orgId)}/submissions/${encodeURIComponent(id)}`;

export const orgReviewDetailRepository = {
  get: (orgId: string, id: string, signal: AbortSignal) =>
    apiClient.request(path(orgId, id), z.unknown(), { signal }).then((data) => detail.parse(data)),
  grade: (orgId: string, id: string, body: Grade) =>
    apiClient.request(`${path(orgId, id)}/evaluate`, z.unknown(), { method: 'POST', body }),
  comment: (orgId: string, id: string, body: string) =>
    apiClient.request(`${path(orgId, id)}/comments`, z.unknown(), {
      method: 'POST',
      body: { body },
    }),
  download: (id: string) =>
    apiClient.request(
      `/storage/files/${encodeURIComponent(id)}/download-url`,
      z.object({
        downloadUrl: z
          .string()
          .url()
          .refine((url) => /^https?:\/\//i.test(url)),
      }),
    ),
};
