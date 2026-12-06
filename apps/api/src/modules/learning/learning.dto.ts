import { z } from 'zod';

export const listTrialsQuerySchema = z.object({
  level: z.enum(['SCHOOL_9', 'SCHOOL_10_11', 'COLLEGE', 'UNIVERSITY', 'GRADUATE']).optional(),
  specialtyId: z.string().uuid().optional(),
  isProTrial: z.enum(['true', 'false']).optional(),
  search: z.string().trim().min(1).max(120).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListTrialsQueryDto = z.infer<typeof listTrialsQuerySchema>;

export const completeLessonSchema = z
  .object({
    checklistState: z.record(z.string(), z.boolean()).optional(),
  })
  .strict()
  .default({});

export type CompleteLessonDto = z.infer<typeof completeLessonSchema>;

export const submitAssignmentSchema = z
  .object({
    idempotencyKey: z.string().trim().min(1).max(128).optional(),
    textAnswer: z.string().trim().max(20_000).optional(),
    autoTestAnswers: z
      .union([
        z.record(z.string(), z.string()),
        z.array(
          z.object({
            questionId: z.string().min(1),
            selectedOption: z.string(),
          }),
        ),
      ])
      .optional(),
    attachmentFileIds: z.array(z.string().uuid()).max(10).default([]),
  })
  .strict();

export type SubmitAssignmentDto = z.infer<typeof submitAssignmentSchema>;

export const submissionCommentSchema = z
  .object({
    body: z.string().trim().min(1).max(4000),
  })
  .strict();

export type SubmissionCommentDto = z.infer<typeof submissionCommentSchema>;

export const appealSubmissionSchema = z
  .object({
    reason: z.string().trim().min(5).max(2000),
  })
  .strict();

export type AppealSubmissionDto = z.infer<typeof appealSubmissionSchema>;

export const createCourseSchema = z
  .object({
    title: z.string().trim().min(3).max(255),
    shortDescription: z.string().trim().min(10).max(4000),
    level: z.enum(['SCHOOL_9', 'SCHOOL_10_11', 'COLLEGE', 'UNIVERSITY', 'GRADUATE']),
    durationHours: z.number().min(0.5).max(500),
    skillTags: z.array(z.string().trim().min(1).max(80)).max(25).default([]),
    hasCertificate: z.boolean().default(true),
    isProTrial: z.boolean().default(false),
    deliveryFormat: z.enum(['ONLINE', 'OFFLINE']).optional(),
    specialtyIds: z.array(z.string().uuid()).max(20).optional(),
  })
  .strict();

export type CreateCourseDto = z.infer<typeof createCourseSchema>;

export const updateCourseSchema = createCourseSchema.partial().strict();
export type UpdateCourseDto = z.infer<typeof updateCourseSchema>;

export const upsertModuleSchema = z
  .object({
    moduleOrder: z.number().int().min(1).max(100),
    moduleTitle: z.string().trim().min(2).max(255),
  })
  .strict();

export type UpsertModuleDto = z.infer<typeof upsertModuleSchema>;

export const lessonAttachmentSchema = z
  .object({
    id: z.string().min(1).max(128).optional(),
    fileId: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(255),
    url: z.string().trim().min(1).max(2048),
    mimeType: z.string().trim().max(128).optional(),
    sizeBytes: z.number().int().nonnegative().optional(),
    kind: z.enum(['IMAGE', 'FILE', 'LINK']).optional(),
  })
  .strict();

export type LessonAttachmentDto = z.infer<typeof lessonAttachmentSchema>;

export const createLessonSchema = z
  .object({
    moduleOrder: z.number().int().min(1).max(100).default(1),
    moduleTitle: z.string().trim().min(1).max(255).nullable().optional(),
    orderIndex: z.number().int().min(1).max(500),
    title: z.string().trim().min(2).max(255),
    type: z.enum(['THEORY', 'VIDEO', 'CHECKLIST', 'ASSIGNMENT']),
    durationMinutes: z.number().int().min(1).max(600),
    description: z.string().max(20_000).nullable().optional(),
    theoryMarkdown: z.string().max(50_000).nullable().optional(),
    videoUrl: z.string().url().max(2048).nullable().optional(),
    videoTranscript: z.string().max(50_000).nullable().optional(),
    checklistItems: z
      .array(
        z.object({
          id: z.string().min(1).max(64),
          label: z.string().min(1).max(500),
        }),
      )
      .nullable()
      .optional(),
    imageUrls: z.array(z.string().trim().min(1).max(2048)).max(20).optional().default([]),
    attachments: z.array(lessonAttachmentSchema).max(20).nullable().optional(),
  })
  .strict();

export type CreateLessonDto = z.infer<typeof createLessonSchema>;

export const updateLessonSchema = createLessonSchema.partial().strict();
export type UpdateLessonDto = z.infer<typeof updateLessonSchema>;

export const rubricCriterionInputSchema = z
  .object({
    orderIndex: z.number().int().min(1).max(50),
    title: z.string().trim().min(2).max(255),
    description: z.string().trim().min(2).max(2000),
    maxScore: z.number().positive().max(1000),
  })
  .strict();

export const autoTestQuestionSchema = z
  .object({
    id: z.string().min(1).max(64),
    prompt: z.string().min(2).max(1000),
    options: z.array(z.string().min(1).max(500)).optional(),
    correctOption: z.string().min(1).max(500),
    points: z.number().positive().max(500),
  })
  .strict();

export const createAssignmentSchema = z
  .object({
    lessonId: z.string().uuid(),
    title: z.string().trim().min(2).max(255),
    instructions: z.string().trim().min(5).max(20_000),
    evaluationMode: z.enum(['AUTO', 'AI_RUBRIC', 'MANUAL']),
    maxScore: z.number().positive().max(1000),
    passingScore: z.number().min(0).max(1000),
    allowFileUpload: z.boolean().default(true),
    autoTestSchema: z
      .object({
        questions: z.array(autoTestQuestionSchema).min(1).max(100),
      })
      .nullable()
      .optional(),
    rubric: z
      .object({
        aiSystemPrompt: z.string().max(5000).optional(),
        criteria: z.array(rubricCriterionInputSchema).min(1).max(30),
      })
      .optional(),
  })
  .strict();

export type CreateAssignmentDto = z.infer<typeof createAssignmentSchema>;

export const updateAssignmentSchema = createAssignmentSchema
  .omit({ lessonId: true })
  .partial()
  .strict();

export type UpdateAssignmentDto = z.infer<typeof updateAssignmentSchema>;

export const listOrgSubmissionsQuerySchema = z.object({
  status: z
    .enum([
      'SUBMITTED',
      'AI_PENDING',
      'AI_SCORED',
      'APPEALED',
      'MANUAL_PENDING',
      'ACCEPTED',
      'REVISION_REQUIRED',
    ])
    .optional(),
  courseId: z.string().uuid().optional(),
  assignmentId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListOrgSubmissionsQueryDto = z.infer<typeof listOrgSubmissionsQuerySchema>;

export const reviewQueueGroupSchema = z.enum([
  'all',
  'reviewing',
  'appeals',
  'ai',
  'accepted',
  'revision',
]);

export type ReviewQueueGroup = z.infer<typeof reviewQueueGroupSchema>;

export const listOrgReviewsQuerySchema = z.object({
  group: reviewQueueGroupSchema.optional(),
  courseId: z.string().uuid().optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListOrgReviewsQueryDto = z.infer<typeof listOrgReviewsQuerySchema>;

export const evaluateSubmissionSchema = z
  .object({
    decision: z.enum(['ACCEPTED', 'REVISION_REQUIRED']),
    totalScore: z.number().min(0).max(1000).optional(),
    feedbackComment: z.string().trim().max(5000),
    rubricScores: z
      .array(
        z.object({
          criterionId: z.string().uuid(),
          score: z.number().min(0).max(1000),
          comment: z.string().max(2000).default(''),
        }),
      )
      .optional(),
  })
  .strict()
  .refine((value) => value.decision !== 'REVISION_REQUIRED' || value.feedbackComment.length >= 2, {
    path: ['feedbackComment'],
    message: 'Укажите причину возврата на доработку',
  });

export type EvaluateSubmissionDto = z.infer<typeof evaluateSubmissionSchema>;
