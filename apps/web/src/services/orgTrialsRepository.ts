import { z } from 'zod';
import { apiClient } from './apiClient';
import type { OrgTrialAssignment } from './assignmentModel';

const specialty = z.object({ id: z.string(), code: z.string(), title: z.string() });
const status = z.enum(['DRAFT', 'REVIEW', 'PUBLISHED', 'ARCHIVED']);
const format = z.enum(['ONLINE', 'OFFLINE']);
const level = z.enum(['SCHOOL_9', 'SCHOOL_10_11', 'COLLEGE', 'UNIVERSITY', 'GRADUATE']);
const assignmentCriterion = z.object({
  id: z.string().optional(),
  orderIndex: z.number().int(),
  title: z.string(),
  description: z.string(),
  maxScore: z.number(),
});
const assignmentRubric = z.object({
  id: z.string().optional(),
  version: z.number().int().optional(),
  criteria: z.array(assignmentCriterion),
});
const assignment = z.object({
  id: z.string(),
  title: z.string(),
  instructions: z.string(),
  evaluationMode: z.enum(['AUTO', 'AI_RUBRIC', 'MANUAL']),
  maxScore: z.number(),
  passingScore: z.number(),
  allowFileUpload: z.boolean(),
  autoTestSchema: z.unknown().nullable().optional(),
  rubric: assignmentRubric.nullable().optional(),
});
export const assignmentInput = z.object({
  title: z.string(),
  instructions: z.string(),
  evaluationMode: z.enum(['AUTO', 'AI_RUBRIC', 'MANUAL']),
  maxScore: z.number(),
  passingScore: z.number(),
  allowFileUpload: z.boolean(),
  autoTestSchema: z.unknown().nullable().optional(),
  rubric: z.object({ criteria: z.array(assignmentCriterion.omit({ id: true })) }).optional(),
});
const trial = z.object({
  id: z.string(),
  title: z.string(),
  shortDescription: z.string(),
  status,
  deliveryFormat: format,
  level,
  durationHours: z.number(),
  updatedAt: z.string().datetime({ offset: true }),
  isProTrial: z.boolean(),
  specialties: z.array(specialty),
  _count: z.object({ lessons: z.number().int().nonnegative() }),
});

export type OrgTrial = z.infer<typeof trial>;

const lesson = z.object({
  id: z.string(),
  title: z.string(),
  type: z.enum(['THEORY', 'VIDEO', 'CHECKLIST', 'ASSIGNMENT']),
  durationMinutes: z.number().int(),
  moduleOrder: z.number().int(),
  moduleTitle: z.string().nullable(),
  orderIndex: z.number().int(),
  description: z.string().nullable(),
  theoryMarkdown: z.string().nullable(),
  videoUrl: z.string().nullable(),
  videoTranscript: z.string().nullable(),
  imageUrls: z.array(z.string()).default([]),
  attachments: z
    .array(
      z.object({
        id: z.string().optional(),
        fileId: z.string().uuid().optional(),
        name: z.string(),
        url: z.string(),
        mimeType: z.string().optional(),
        sizeBytes: z.number().int().optional(),
        kind: z.enum(['IMAGE', 'FILE', 'LINK']).optional(),
      }),
    )
    .nullable()
    .optional(),
  assignment: assignment.nullable().optional(),
});
export interface OrgTrialLesson {
  id: string;
  title: string;
  type: 'THEORY' | 'VIDEO' | 'CHECKLIST' | 'ASSIGNMENT';
  durationMinutes: number;
  moduleOrder: number;
  moduleTitle: string | null;
  orderIndex: number;
  description: string | null;
  theoryMarkdown: string | null;
  videoUrl: string | null;
  videoTranscript: string | null;
  imageUrls?: string[];
  attachments?:
    | {
        id?: string;
        fileId?: string;
        name: string;
        url: string;
        mimeType?: string;
        sizeBytes?: number;
        kind?: 'IMAGE' | 'FILE' | 'LINK';
      }[]
    | null;
  attachmentsJson?: unknown;
  assignment?: OrgTrialAssignment | null;
}
export const trialFormSchema = z.object({
  title: z.string().trim().min(3, 'Введите название от трёх символов').max(255),
  shortDescription: z.string().trim().min(10, 'Введите описание от десяти символов').max(4000),
  level,
  deliveryFormat: format,
  durationHours: z.number().min(0.5, 'Укажите длительность от 0,5 часа').max(500),
  specialtyIds: z.array(z.string()).min(1, 'Выберите специальность СПО').max(20),
});

export type TrialForm = z.infer<typeof trialFormSchema>;

function path(orgId: string) {
  return `/org/${encodeURIComponent(orgId)}/courses`;
}

export const orgTrialsRepository = {
  async list(orgId: string, signal: AbortSignal) {
    const rows = await apiClient.request(path(orgId), z.array(trial), { signal });
    return rows.filter(({ isProTrial }) => isProTrial);
  },
  specialties(orgId: string, signal: AbortSignal) {
    return apiClient.request('/specialties', z.array(specialty), {
      query: { organizationId: orgId, level: 'SPO', limit: 100 },
      signal,
    });
  },
  course(orgId: string, courseId: string, signal: AbortSignal) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/courses/${encodeURIComponent(courseId)}`,
      z.object({ lessons: z.array(lesson) }),
      { signal },
    );
  },
  createLesson(
    orgId: string,
    courseId: string,
    orderIndex: number,
    module?: { moduleOrder: number; moduleTitle?: string | null },
  ) {
    const moduleOrder = module?.moduleOrder ?? 1;
    const moduleTitle = module?.moduleTitle?.trim() || `Модуль ${moduleOrder}`;
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/courses/${encodeURIComponent(courseId)}/lessons`,
      lesson,
      {
        method: 'POST',
        body: {
          moduleOrder,
          moduleTitle,
          orderIndex,
          title: 'Новый урок',
          type: 'THEORY',
          durationMinutes: 15,
        },
      },
    );
  },
  updateLessonOrder(
    orgId: string,
    lessonId: string,
    orderIndex: number,
    module?: { moduleOrder: number; moduleTitle: string | null },
  ) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/lessons/${encodeURIComponent(lessonId)}`,
      lesson,
      { method: 'PATCH', body: { orderIndex, ...module } },
    );
  },
  updateLesson(
    orgId: string,
    lessonId: string,
    values: Pick<
      OrgTrialLesson,
      | 'title'
      | 'type'
      | 'durationMinutes'
      | 'description'
      | 'theoryMarkdown'
      | 'videoUrl'
      | 'videoTranscript'
      | 'imageUrls'
      | 'attachments'
    >,
  ) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/lessons/${encodeURIComponent(lessonId)}`,
      lesson,
      { method: 'PATCH', body: values },
    );
  },
  deleteLesson(orgId: string, lessonId: string) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/lessons/${encodeURIComponent(lessonId)}`,
      z.object({ id: z.string(), deleted: z.literal(true) }),
      { method: 'DELETE' },
    );
  },
  createAssignment(
    orgId: string,
    courseId: string,
    lessonId: string,
    values: z.infer<typeof assignmentInput>,
  ) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/courses/${encodeURIComponent(courseId)}/assignments`,
      assignment,
      { method: 'POST', body: { ...values, lessonId } },
    );
  },
  updateAssignment(orgId: string, assignmentId: string, values: z.infer<typeof assignmentInput>) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/assignments/${encodeURIComponent(assignmentId)}`,
      assignment,
      { method: 'PATCH', body: values },
    );
  },
  deleteAssignment(orgId: string, assignmentId: string) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/assignments/${encodeURIComponent(assignmentId)}`,
      z.object({ id: z.string(), deleted: z.literal(true) }),
      { method: 'DELETE' },
    );
  },
  save(orgId: string, values: TrialForm, id?: string) {
    return apiClient.request(
      id ? `${path(orgId)}/${encodeURIComponent(id)}` : path(orgId),
      z.object({
        id: z.string(),
        status,
        updatedAt: z.string(),
      }),
      { method: id ? 'PATCH' : 'POST', body: { ...values, isProTrial: true } },
    );
  },
  publish(orgId: string, id: string, published: boolean) {
    return apiClient.request(
      `${path(orgId)}/${encodeURIComponent(id)}/${published ? 'publish' : 'unpublish'}`,
      z.object({ id: z.string(), status: z.enum(['DRAFT', 'PUBLISHED']), updatedAt: z.string() }),
      { method: 'POST' },
    );
  },
};

export const trialSpecialtyCatalog = [
  { code: '09.02.07', title: 'Информационные системы и программирование' },
  {
    code: '10.02.05',
    title: 'Обеспечение информационной безопасности автоматизированных систем',
  },
  { code: '09.02.06', title: 'Сетевое и системное администрирование' },
  {
    code: '11.02.16',
    title: 'Монтаж, техническое обслуживание и ремонт электронных приборов и устройств',
  },
  { code: '15.02.10', title: 'Мехатроника и робототехника' },
  { code: '27.02.07', title: 'Управление качеством продукции и систем' },
];

export const demoSpecialties = trialSpecialtyCatalog.map((item) => ({
  ...item,
  id: `demo-${item.code}`,
}));

export const demoTrials: OrgTrial[] = [
  {
    id: 'demo-online',
    title: 'Интерфейс учебной лаборатории',
    shortDescription: 'Спроектируйте интерфейс лабораторного стенда.',
    status: 'DRAFT',
    deliveryFormat: 'ONLINE',
    level: 'SCHOOL_9',
    durationHours: 3,
    updatedAt: '2026-09-10T10:00:00Z',
    isProTrial: true,
    specialties: demoSpecialties.slice(0, 1),
    _count: { lessons: 2 },
  },
  {
    id: 'demo-offline',
    title: 'Контроль качества на производстве',
    shortDescription: 'Разберите практический кейс по контролю качества.',
    status: 'PUBLISHED',
    deliveryFormat: 'OFFLINE',
    level: 'SCHOOL_10_11',
    durationHours: 4,
    updatedAt: '2026-09-12T10:00:00Z',
    isProTrial: true,
    specialties: demoSpecialties.slice(-1),
    _count: { lessons: 3 },
  },
];
