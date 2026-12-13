import { ApiError } from '@career-nav/api-contracts';
import type {
  AssignmentCheckMode,
  AssignmentSubmission,
  Lesson,
  LessonAttachment,
  LessonChecklistItem,
  LessonType,
  RubricCriterion,
  RubricScore,
  SubmissionMessage,
  SubmissionStatus,
  TrialEnrollmentStatus,
} from '@career-nav/shared-types';
import { z } from 'zod';
import { env } from '@/config/env';
import { useAuthStore } from '@/store/authStore';
import { apiClient } from './apiClient';
import { formatSkillTagLabel, resolveSkillCode } from './diagnosticsRepository';
import { storageRepository } from './storageRepository';

export const learningQueryKeys = {
  trials: (skill?: string) => ['student', 'learning', 'trials', skill ?? 'all'] as const,
  trialDetail: (trialId: string) => ['student', 'learning', 'trial', trialId] as const,
  lessonDetail: (trialId: string, lessonId: string) =>
    ['student', 'learning', 'lesson', trialId, lessonId] as const,
  assignmentDetail: (trialId: string, assignmentId: string, lessonId?: string) =>
    ['student', 'learning', 'assignment', trialId, assignmentId, lessonId ?? 'auto'] as const,
  submission: (submissionId: string) =>
    ['student', 'learning', 'submission', submissionId] as const,
  submissionComments: (submissionId: string) =>
    ['student', 'learning', 'submission', submissionId, 'comments'] as const,
} as const;

export type TrialFormat = 'ONLINE' | 'OFFLINE';

export interface TrialCatalogItem {
  id: string;
  title: string;
  shortDescription: string;
  organizationName: string;
  format: TrialFormat;
  durationHours: number;
  lessonsCount: number;
  hasPractice: boolean;
  hasCertificate: boolean;
  level: string;
  targetGradesLabel: string;
  skillTags: string[];
  skillCodes: string[];
  specialtyCodes: string[];
  studentStatus: TrialEnrollmentStatus;
  progressPercent: number;
}

export interface TrialMentorInfo {
  name: string;
  role: string;
  department: string;
}

export interface TrialCertificateInfo {
  id: string;
  certificateNumber: string;
  title: string;
  issuedAt: string;
}

export interface TrialLessonSummary {
  id: string;
  courseId: string;
  moduleOrder: number;
  moduleTitle: string;
  order: number;
  title: string;
  type: LessonType;
  durationMinutes: number;
  isCompleted: boolean;
  assignmentId?: string;
  assignmentMode?: AssignmentCheckMode;
}

export interface AutoTestQuestionItem {
  id: string;
  prompt: string;
  options: string[];
  points: number;
}

export interface StudentAssignmentDetail {
  id: string;
  courseId: string;
  lessonId: string;
  title: string;
  instructions: string;
  checkMode: AssignmentCheckMode;
  maxScore: number;
  passingScore: number;
  allowFileUpload: boolean;
  rubric: RubricCriterion[];
  autoTestQuestions: AutoTestQuestionItem[];
}

export interface StudentLessonAttachment extends LessonAttachment {
  fileId?: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface StudentLessonDetail extends Omit<Lesson, 'attachments'> {
  moduleOrder: number;
  moduleTitle: string;
  attachments?: StudentLessonAttachment[];
  assignment: StudentAssignmentDetail | null;
}

export interface UploadedAssignmentFile {
  id?: string;
  fileId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  url?: string;
}

export interface StudentSubmissionDetail extends AssignmentSubmission {
  attachmentFiles: UploadedAssignmentFile[];
}

export interface StudentSubmissionMessage extends SubmissionMessage {
  rawSenderRole?: string;
  senderRoleLabel?: string;
}

export interface TrialDetailData {
  trial: TrialCatalogItem;
  mentor?: TrialMentorInfo;
  lessons: TrialLessonSummary[];
  certificate: TrialCertificateInfo | null;
  submissions: StudentSubmissionDetail[];
}

export interface AssignmentWorkspaceData {
  trial: TrialCatalogItem;
  lesson: StudentLessonDetail;
  assignment: StudentAssignmentDetail;
  latestSubmission: StudentSubmissionDetail | null;
  comments: StudentSubmissionMessage[];
}

export const ALLOWED_UPLOAD_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'application/zip',
] as const;

export const MAX_UPLOAD_SIZE_BYTES = 20 * 1024 * 1024;

// ============================================================================
// Zod API Schemas
// ============================================================================

const apiTrialListItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  shortDescription: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  level: z.string().optional(),
  format: z.string().optional(),
  deliveryFormat: z.string().optional(),
  durationHours: z.number().optional(),
  estimatedHours: z.number().optional(),
  lessonsCount: z.number().optional(),
  assignmentsCount: z.number().optional(),
  hasCertificate: z.boolean().optional(),
  skillTags: z.unknown().optional(),
  organization: z
    .object({
      shortName: z.string().nullable().optional(),
      fullName: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  specialties: z
    .array(
      z.object({
        id: z.string().optional(),
        code: z.string(),
        title: z.string().optional(),
        level: z.string().optional(),
      }),
    )
    .optional(),
  courseSpecialties: z
    .array(
      z.object({
        specialty: z.object({ code: z.string() }).optional(),
      }),
    )
    .optional(),
});

const apiTrialsResponseSchema = z.union([
  z.array(apiTrialListItemSchema),
  z.object({
    items: z.array(apiTrialListItemSchema).optional(),
    data: z.array(apiTrialListItemSchema).optional(),
  }),
]);

const apiMyEnrollmentsSchema = z.array(
  z.object({
    courseId: z.string(),
    status: z.string(),
    progressPercent: z.number().optional(),
    completedAt: z.string().nullable().optional(),
  }),
);

const apiTrialDetailSchema = z.object({
  id: z.string(),
  title: z.string(),
  shortDescription: z.string().nullable().optional(),
  level: z.string().optional(),
  deliveryFormat: z.string().optional(),
  format: z.string().optional(),
  durationHours: z.number().optional(),
  skillTags: z.unknown().optional(),
  hasCertificate: z.boolean().optional(),
  organization: z
    .object({
      shortName: z.string().nullable().optional(),
      fullName: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  specialties: z
    .array(
      z.object({
        id: z.string().optional(),
        code: z.string(),
        title: z.string().optional(),
      }),
    )
    .optional(),
  lessons: z
    .array(
      z.object({
        id: z.string(),
        moduleOrder: z.number().optional(),
        moduleTitle: z.string().nullable().optional(),
        orderIndex: z.number(),
        title: z.string(),
        type: z.enum(['THEORY', 'VIDEO', 'CHECKLIST', 'ASSIGNMENT']),
        durationMinutes: z.number().optional(),
        assignment: z
          .object({
            id: z.string(),
            title: z.string().optional(),
            evaluationMode: z.string().optional(),
          })
          .nullable()
          .optional(),
      }),
    )
    .optional(),
});

const apiSubmissionSchema = z.object({
  id: z.string(),
  assignmentId: z.string(),
  studentId: z.string().optional(),
  attemptNumber: z.number().optional(),
  textAnswer: z.string().nullable().optional(),
  attachmentFileIds: z.unknown().optional(),
  status: z.enum([
    'DRAFT',
    'SUBMITTED',
    'AI_PENDING',
    'AI_SCORED',
    'APPEALED',
    'MANUAL_PENDING',
    'ACCEPTED',
    'REVISION_REQUIRED',
  ]),
  totalScore: z.number().nullable().optional(),
  feedbackComment: z.string().nullable().optional(),
  reviewerId: z.string().nullable().optional(),
  reviewerUserId: z.string().nullable().optional(),
  appealReason: z.string().nullable().optional(),
  submittedAt: z.string().optional(),
  reviewedAt: z.string().nullable().optional(),
  rubricScores: z
    .array(
      z.object({
        criterionId: z.string(),
        score: z.number(),
        comment: z.string().nullable().optional(),
        scoredByType: z.enum(['AI', 'HUMAN', 'TEACHER', 'MANUAL', 'AUTO']).optional(),
      }),
    )
    .optional(),
});

const apiTrialProgressSchema = z.object({
  courseId: z.string(),
  enrolled: z.boolean().optional(),
  status: z.string().optional(),
  progressPercent: z.number().optional(),
  certificate: z
    .object({
      id: z.string(),
      certificateNumber: z.string().optional(),
      title: z.string().optional(),
      issuedAt: z.string().optional(),
    })
    .nullable()
    .optional(),
  lessons: z
    .array(
      z.object({
        id: z.string(),
        completed: z.boolean().optional(),
      }),
    )
    .optional(),
  submissions: z.array(apiSubmissionSchema).optional(),
});

const apiLessonDetailSchema = z.object({
  id: z.string(),
  courseId: z.string(),
  moduleOrder: z.number().optional(),
  moduleTitle: z.string().nullable().optional(),
  orderIndex: z.number().optional(),
  title: z.string(),
  type: z.enum(['THEORY', 'VIDEO', 'CHECKLIST', 'ASSIGNMENT']),
  durationMinutes: z.number().optional(),
  description: z.string().nullable().optional(),
  theoryMarkdown: z.string().nullable().optional(),
  videoUrl: z.string().nullable().optional(),
  videoTranscript: z.string().nullable().optional(),
  imageUrls: z.array(z.string()).nullable().optional(),
  attachments: z.array(z.record(z.unknown())).nullable().optional(),
  checklistItems: z.array(z.record(z.unknown())).nullable().optional(),
  assignment: z
    .object({
      id: z.string(),
      title: z.string(),
      instructions: z.string(),
      evaluationMode: z.string(),
      maxScore: z.number(),
      passingScore: z.number(),
      allowFileUpload: z.boolean().optional(),
      autoTestSchema: z.record(z.unknown()).nullable().optional(),
      rubric: z
        .object({
          id: z.string().optional(),
          criteria: z
            .array(
              z.object({
                id: z.string(),
                title: z.string(),
                description: z.string(),
                maxScore: z.number(),
              }),
            )
            .optional(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
});

const apiEnrollResponseSchema = z.object({
  id: z.string().optional(),
  status: z.string().optional(),
  progressPercent: z.number().optional(),
});

const apiCompleteLessonResponseSchema = z.object({
  xpAdded: z.number().optional(),
  enrollment: z
    .object({
      status: z.string().optional(),
      progressPercent: z.number().optional(),
    })
    .optional(),
});

const apiUploadUrlResponseSchema = z.object({
  fileId: z.string(),
  uploadUrl: z.string(),
  expiresInSeconds: z.number().optional(),
});

const apiConfirmUploadResponseSchema = z.object({
  id: z.string(),
  originalFilename: z.string().optional(),
  mimeType: z.string().optional(),
  sizeBytes: z.number().optional(),
});

const apiSubmissionCommentSchema = z.object({
  id: z.string(),
  submissionId: z.string().optional(),
  senderUserId: z.string().optional(),
  senderRole: z.string().optional(),
  body: z.string(),
  createdAt: z.string(),
  sender: z
    .object({
      id: z.string().optional(),
      fullName: z.string().optional(),
      role: z.string().optional(),
    })
    .nullable()
    .optional(),
});

const apiSubmissionCommentsListSchema = z.array(apiSubmissionCommentSchema);

// ============================================================================
// Helpers
// ============================================================================

function isMockSession(): boolean {
  const session = useAuthStore.getState().session;
  if (session?.source === 'mock') return true;
  if (session?.source === 'api') return false;
  return env.dataSource === 'mock';
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function mapLevelToGradesLabel(level?: string): string {
  switch ((level ?? '').toUpperCase()) {
    case 'SCHOOL_9':
      return '8–9 классы';
    case 'SCHOOL_10_11':
      return '10–11 классы';
    case 'COLLEGE':
      return 'СПО · 1–2 курс';
    default:
      return '8–11 классы';
  }
}

function mapEnrollmentStatus(raw?: string): TrialEnrollmentStatus {
  const upper = (raw ?? 'NOT_STARTED').toUpperCase();
  if (upper === 'COMPLETED') return 'COMPLETED';
  if (upper === 'IN_PROGRESS') return 'IN_PROGRESS';
  if (upper === 'LOCKED') return 'LOCKED';
  return 'NOT_STARTED';
}

function mapEvaluationModeToCheckMode(raw?: string): AssignmentCheckMode {
  const upper = (raw ?? 'MANUAL').toUpperCase();
  if (upper === 'AUTO' || upper === 'AUTO_TEST') return 'AUTO_TEST';
  if (upper === 'AI_RUBRIC') return 'AI_RUBRIC';
  return 'MANUAL_REVIEW';
}

function resolveMentorForTrial(trialId: string, organizationName: string): TrialMentorInfo {
  if (trialId.includes('cyber')) {
    return {
      name: 'Алексей Викторович Громов',
      role: 'Руководитель киберполигона, к.т.н.',
      department: 'Кафедра информационной безопасности · Колледж ГУАП',
    };
  }
  if (trialId.includes('robot')) {
    return {
      name: 'Дмитрий Сергеевич Орлов',
      role: 'Преподаватель-наставник лаборатории ФПТИ',
      department: 'Лаборатория мехатроники и робототехники ГУАП',
    };
  }
  if (trialId.includes('quality')) {
    return {
      name: 'Елена Павловна Смирнова',
      role: 'Старший методист программ СПО',
      department: 'Отделение управления качеством и тестирования ГУАП',
    };
  }
  return {
    name: 'Игорь Николаевич Ковалёв',
    role: 'Ведущий преподаватель СПО, инженер ПО',
    department: `${organizationName} · Факультет СПО (ФПТИ)`,
  };
}

function parseAutoTestQuestions(
  rawSchema: Record<string, unknown> | null | undefined,
): AutoTestQuestionItem[] {
  if (!rawSchema || !Array.isArray(rawSchema.questions)) return [];
  return rawSchema.questions
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' ? item.id : `q-${idx + 1}`,
      prompt: typeof item.prompt === 'string' ? item.prompt : `Вопрос ${idx + 1}`,
      options: toStringArray(item.options),
      points: typeof item.points === 'number' ? item.points : 10,
    }));
}

function inferMimeType(file: File): string {
  const direct = file.type.trim().toLowerCase();
  if (direct && direct !== 'application/octet-stream') {
    return direct;
  }
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.txt')) return 'text/plain';
  if (lowerName.endsWith('.zip')) return 'application/zip';
  return direct || 'application/octet-stream';
}

export function formatLearningError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.code === 'SESSION_EXPIRED' || error.statusCode === 401) {
      return 'Сессия истекла — войдите в аккаунт повторно.';
    }
    if (error.code === 'NETWORK_OFFLINE' || error.statusCode === 0) {
      return 'Нет подключения к серверу. Проверьте сеть и повторите попытку.';
    }
    if (error.statusCode === 408) {
      return 'Сервер не ответил вовремя. Повторите попытку.';
    }
    if (error.statusCode === 429 || error.code === 'RATE_LIMITED') {
      return 'Слишком много запросов. Подождите немного и попробуйте снова.';
    }
    if (error.statusCode >= 500) {
      return 'Ошибка на сервере. Повторите попытку через несколько секунд.';
    }
    const raw = error.message.trim();
    const lower = raw.toLowerCase();
    if (lower.includes('magic-byte') || lower.includes('signature')) {
      return 'Содержимое файла не соответствует его формату. Выберите корректный файл.';
    }
    if (lower.includes('disallowed') && lower.includes('mime')) {
      return 'Неподдерживаемый формат файла. Допустимы: PDF, PNG, JPG, WEBP, TXT или ZIP.';
    }
    if (lower.includes('exceeds maximum')) {
      return 'Размер файла превышает допустимый лимит 20 МБ.';
    }
    if (lower.includes('file attachments are disabled')) {
      return 'Для этого задания прикрепление файлов отключено — введите текстовое решение.';
    }
    if (lower.includes('textanswer or attachmentfileids required')) {
      return 'Введите текст решения или прикрепите файл перед отправкой.';
    }
    if (lower.includes('cannot be appealed')) {
      return 'Апелляцию можно подать только после завершения проверки работы.';
    }
    if (lower.includes('requires an accepted submission')) {
      return 'Чтобы завершить этот этап, сначала дождитесь зачёта практического задания.';
    }
    if (lower.includes('not found') || error.statusCode === 404) {
      return 'Запрошенная профпроба, урок или задание не найдены.';
    }
    if (
      error.statusCode === 403 ||
      lower.includes('access denied') ||
      lower.includes('forbidden')
    ) {
      return 'Недостаточно прав для выполнения этого действия.';
    }
    if (/[А-Яа-яЁё]/.test(raw)) {
      return raw;
    }
    return fallback;
  }

  if (error instanceof Error) {
    const raw = error.message.trim();
    const lower = raw.toLowerCase();
    if (
      lower.includes('failed to fetch') ||
      lower.includes('networkerror') ||
      lower.includes('load failed') ||
      lower.includes('network request failed')
    ) {
      return 'Не удалось выполнить сетевой запрос. Проверьте подключение и работу сервисов.';
    }
    if (error.name === 'AbortError' || lower.includes('aborted')) {
      return 'Превышено время ожидания ответа. Повторите попытку.';
    }
    if (/[А-Яа-яЁё]/.test(raw)) {
      return raw;
    }
  }

  return fallback;
}

function parseApiAttachments(
  raw: Array<Record<string, unknown>> | null | undefined,
): StudentLessonAttachment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx): StudentLessonAttachment | null => {
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      const fileId = typeof item.fileId === 'string' ? item.fileId : undefined;
      const urlRaw = typeof item.url === 'string' ? item.url.trim() : '';
      const url = urlRaw || (fileId ? `asset://lesson-file/${fileId}` : '');
      if (!name || !url) return null;
      const kindRaw = typeof item.kind === 'string' ? item.kind.toUpperCase() : 'FILE';
      const kind: LessonAttachment['kind'] =
        kindRaw === 'IMAGE' || kindRaw === 'LINK' ? kindRaw : 'FILE';
      return {
        id: typeof item.id === 'string' ? item.id : (fileId ?? `att-${idx + 1}`),
        fileId,
        name,
        url,
        kind,
        mimeType: typeof item.mimeType === 'string' ? item.mimeType : undefined,
        sizeBytes: typeof item.sizeBytes === 'number' ? item.sizeBytes : undefined,
      };
    })
    .filter((item): item is StudentLessonAttachment => item !== null);
}

function parseApiChecklist(
  raw: Array<Record<string, unknown>> | null | undefined,
  isCompleted: boolean,
): LessonChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx): LessonChecklistItem | null => {
      const text =
        typeof item.text === 'string'
          ? item.text
          : typeof item.label === 'string'
            ? item.label
            : null;
      if (!text) return null;
      return {
        id: typeof item.id === 'string' ? item.id : `chk-${idx + 1}`,
        text,
        checked: Boolean(item.checked) || isCompleted,
      };
    })
    .filter((item): item is LessonChecklistItem => item !== null);
}

function isNotFoundApiError(error: unknown): boolean {
  return error instanceof ApiError && error.statusCode === 404;
}

function isSafeDirectUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.startsWith('/\\');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getRubricScorerRank(scoredByType?: string): number {
  const upper = (scoredByType ?? '').toUpperCase();
  if (upper === 'HUMAN' || upper === 'TEACHER' || upper === 'MANUAL') return 2;
  return 1;
}

function mapSubmissionComment(
  item: z.infer<typeof apiSubmissionCommentSchema>,
  fallbackSubmissionId: string,
  fallbackSenderName = 'Участник',
  defaultRole: 'STUDENT' | 'TEACHER_REVIEWER' = 'TEACHER_REVIEWER',
): StudentSubmissionMessage {
  const rawRole = (item.senderRole ?? item.sender?.role ?? defaultRole).toUpperCase();
  const isStudent = rawRole === 'STUDENT';
  const isPlatformAdmin = rawRole === 'PLATFORM_ADMIN';
  const baseName = item.sender?.fullName?.trim();
  const senderName = isPlatformAdmin
    ? baseName
      ? `${baseName} (Администратор)`
      : 'Администратор платформы'
    : baseName || fallbackSenderName;

  return {
    id: item.id,
    submissionId: item.submissionId ?? fallbackSubmissionId,
    senderId: item.senderUserId ?? item.sender?.id ?? (isStudent ? 'student' : 'user'),
    senderName,
    senderRole: isStudent ? 'STUDENT' : 'TEACHER_REVIEWER',
    rawSenderRole: rawRole || undefined,
    senderRoleLabel: isStudent
      ? 'Школьник'
      : isPlatformAdmin
        ? 'Администратор платформы'
        : 'Преподаватель',
    body: item.body,
    createdAt: item.createdAt,
  };
}

function mapApiSubmission(
  raw: z.infer<typeof apiSubmissionSchema>,
  studentName = 'Школьник',
): StudentSubmissionDetail {
  const fileIds = toStringArray(raw.attachmentFileIds)
    .map((value) => value.trim())
    .filter(Boolean);
  const rubricByCriterion = new Map<string, { rank: number; score: RubricScore }>();
  for (const item of raw.rubricScores ?? []) {
    const rank = getRubricScorerRank(item.scoredByType);
    const existing = rubricByCriterion.get(item.criterionId);
    if (!existing || rank >= existing.rank) {
      rubricByCriterion.set(item.criterionId, {
        rank,
        score: {
          criterionId: item.criterionId,
          score: Math.round(item.score),
          comment: item.comment ?? '',
        },
      });
    }
  }
  const rubricScores = Array.from(rubricByCriterion.values(), (entry) => entry.score);

  return {
    id: raw.id,
    assignmentId: raw.assignmentId,
    studentId: raw.studentId ?? useAuthStore.getState().user?.id ?? 'student',
    studentName,
    attemptNumber: raw.attemptNumber ?? 1,
    textAnswer: raw.textAnswer ?? undefined,
    attachmentUrls: fileIds.filter(isSafeDirectUrl),
    attachmentFiles: fileIds.map((fileId, idx) => ({
      id: fileId,
      fileId,
      filename: `Вложение ${idx + 1}`,
      mimeType: 'application/octet-stream',
      sizeBytes: 0,
      url: isSafeDirectUrl(fileId) ? fileId : undefined,
    })),
    status: raw.status,
    totalScore:
      raw.totalScore !== null && raw.totalScore !== undefined ? raw.totalScore : undefined,
    rubricScores,
    feedbackComment: raw.feedbackComment ?? undefined,
    reviewerId: raw.reviewerUserId ?? raw.reviewerId ?? undefined,
    appealReason: raw.appealReason ?? undefined,
    submittedAt: raw.submittedAt ?? new Date().toISOString(),
    reviewedAt: raw.reviewedAt ?? undefined,
  };
}

async function readFileHeaderBase64(file: File): Promise<string> {
  const slice = file.slice(0, 64);
  let bytes: Uint8Array;
  if (typeof slice.arrayBuffer === 'function') {
    bytes = new Uint8Array(await slice.arrayBuffer());
  } else {
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Не удалось прочитать заголовок файла'));
      reader.readAsBinaryString(slice);
    });
    bytes = Uint8Array.from(text, (ch) => ch.charCodeAt(0));
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

// ============================================================================
// Rich Mock State (Full Parity with Methodist Lesson Editor & Review Flow)
// ============================================================================

interface MockLearningDb {
  trials: TrialCatalogItem[];
  lessonsByTrial: Record<string, StudentLessonDetail[]>;
  submissionsByAssignment: Record<string, StudentSubmissionDetail[]>;
  commentsBySubmission: Record<string, SubmissionMessage[]>;
  certificatesByTrial: Record<string, TrialCertificateInfo | null>;
  autoTestAnswersKey: Record<string, Record<string, string>>;
}

function createInitialMockLearningDb(): MockLearningDb {
  const trials: TrialCatalogItem[] = [
    {
      id: 'trial-telemetry-dev',
      title: 'Профпроба: Инженер-разработчик систем телеметрии ГУАП',
      shortDescription:
        'Соберите сервис обработки данных с датчиков на Python, изучите лабораторные стенды и защитите решение по AI-рубрике.',
      organizationName: 'Колледж (ФПТИ) СПО ГУАП',
      format: 'ONLINE',
      durationHours: 6,
      lessonsCount: 4,
      hasPractice: true,
      hasCertificate: true,
      level: 'SCHOOL_9',
      targetGradesLabel: '8–9 классы',
      skillTags: ['Алгоритмы и программирование', 'Системное проектирование', 'Анализ данных и ИИ'],
      skillCodes: ['PROG', 'ALGO', 'DATA_AI'],
      specialtyCodes: ['09.02.07'],
      studentStatus: 'IN_PROGRESS',
      progressPercent: 50,
    },
    {
      id: 'trial-cyber-polygon',
      title: 'Профпроба: Киберполигон и защита автоматизированных систем',
      shortDescription:
        'Разбор сетевого трафика, выявление уязвимостей и защита корпоративного узла на стенде Колледжа ГУАП.',
      organizationName: 'Лаборатория ИБ ГУАП',
      format: 'OFFLINE',
      durationHours: 4,
      lessonsCount: 3,
      hasPractice: true,
      hasCertificate: true,
      level: 'SCHOOL_10_11',
      targetGradesLabel: '10–11 классы',
      skillTags: [
        'Информационная безопасность',
        'Телекоммуникации и сети',
        'Аналитическое мышление',
      ],
      skillCodes: ['CYBERSEC', 'ANALYTICAL'],
      specialtyCodes: ['10.02.05', '09.02.06'],
      studentStatus: 'NOT_STARTED',
      progressPercent: 0,
    },
    {
      id: 'trial-robotics-lab',
      title: 'Профпроба: Сборка и программирование робототехнического модуля',
      shortDescription:
        'Настройка микроконтроллера, приводов и датчиков в очной инженерной лаборатории ФПТИ ГУАП.',
      organizationName: 'Колледж (ФПТИ) СПО ГУАП',
      format: 'OFFLINE',
      durationHours: 5,
      lessonsCount: 2,
      hasPractice: true,
      hasCertificate: true,
      level: 'SCHOOL_9',
      targetGradesLabel: '8–9 классы',
      skillTags: ['Мехатроника и робототехника', 'Электроника и навигация'],
      skillCodes: ['EMBEDDED', 'AERO_NAV'],
      specialtyCodes: ['15.02.10', '11.02.16'],
      studentStatus: 'COMPLETED',
      progressPercent: 100,
    },
    {
      id: 'trial-quality-team',
      title: 'Профпроба: Инженер по качеству и тестированию цифровых решений',
      shortDescription:
        'Составление чек-листов испытаний, поиск дефектов и командная защита отчёта для эксперта ГУАП.',
      organizationName: 'Колледж (ФПТИ) СПО ГУАП',
      format: 'ONLINE',
      durationHours: 4,
      lessonsCount: 2,
      hasPractice: true,
      hasCertificate: true,
      level: 'SCHOOL_9',
      targetGradesLabel: '8–9 классы',
      skillTags: ['Управление качеством', 'Командная работа', 'Аналитическое мышление'],
      skillCodes: ['UX_PRODUCT', 'TEAMWORK', 'ANALYTICAL'],
      specialtyCodes: ['27.02.07', '09.02.07'],
      studentStatus: 'NOT_STARTED',
      progressPercent: 0,
    },
  ];

  const telemetryAssignment: StudentAssignmentDetail = {
    id: 'asgn-telemetry-rubric',
    courseId: 'trial-telemetry-dev',
    lessonId: 'les-tel-4',
    title: 'Практика: Фильтр пакетов телеметрии БПЛА',
    instructions:
      'Опишите алгоритм фильтрации выбросов в потоке телеметрии (высота, заряд батареи, температура) и прикрепите схему или исходный файл решения.',
    checkMode: 'AI_RUBRIC',
    maxScore: 100,
    passingScore: 70,
    allowFileUpload: true,
    autoTestQuestions: [],
    rubric: [
      {
        id: 'crit-arch',
        title: 'Архитектура обработчика',
        description: 'Чёткое разделение этапов приёма, валидации и фильтрации пакета.',
        maxScore: 40,
      },
      {
        id: 'crit-edge',
        title: 'Обработка сбоев и выбросов',
        description: 'Учёт пропущенных пакетов и некорректных значений датчиков.',
        maxScore: 35,
      },
      {
        id: 'crit-clarity',
        title: 'Оформление и аргументация',
        description: 'Понятный формат ответа, примеры входных и выходных данных.',
        maxScore: 25,
      },
    ],
  };

  const cyberQuizAssignment: StudentAssignmentDetail = {
    id: 'asgn-cyber-autotest',
    courseId: 'trial-cyber-polygon',
    lessonId: 'les-cyb-3',
    title: 'Автотест: Базовая диагностика сетевых инцидентов',
    instructions:
      'Ответьте на 3 контрольных вопроса по результатам лабораторного занятия на киберполигоне ГУАП.',
    checkMode: 'AUTO_TEST',
    maxScore: 100,
    passingScore: 66,
    allowFileUpload: false,
    rubric: [],
    autoTestQuestions: [
      {
        id: 'cyb-q1',
        prompt: 'Какой протокол обеспечивает шифрование трафика между браузером и сервером?',
        options: ['TLS / HTTPS', 'Plain HTTP', 'Telnet'],
        points: 34,
      },
      {
        id: 'cyb-q2',
        prompt: 'Что нужно сделать в первую очередь при обнаружении подозрительного входа?',
        options: [
          'Проверить журнал аудита и отозвать активные сессии',
          'Отключить логирование',
          'Игнорировать событие',
        ],
        points: 33,
      },
      {
        id: 'cyb-q3',
        prompt: 'Зачем сегментировать учебную и корпоративную сети через VLAN?',
        options: [
          'Чтобы ограничить распространение инцидента внутри сегмента',
          'Чтобы убрать пароли на серверах',
          'Чтобы увеличить размер пакетов',
        ],
        points: 33,
      },
    ],
  };

  const qualityManualAssignment: StudentAssignmentDetail = {
    id: 'asgn-quality-manual',
    courseId: 'trial-quality-team',
    lessonId: 'les-qual-2',
    title: 'Практика: Чек-лист приёмочного тестирования',
    instructions:
      'Подготовьте чек-лист проверки веб-формы регистрации абитуриента (позитивные и негативные сценарии).',
    checkMode: 'MANUAL_REVIEW',
    maxScore: 100,
    passingScore: 75,
    allowFileUpload: true,
    autoTestQuestions: [],
    rubric: [
      {
        id: 'crit-pos',
        title: 'Позитивные сценарии',
        description: 'Проверка валидного ввода и сохранения данных.',
        maxScore: 50,
      },
      {
        id: 'crit-neg',
        title: 'Негативные и граничные проверки',
        description: 'Пустые поля, неверные форматы, граничные значения.',
        maxScore: 50,
      },
    ],
  };

  const lessonsByTrial: Record<string, StudentLessonDetail[]> = {
    'trial-telemetry-dev': [
      {
        id: 'les-tel-1',
        courseId: 'trial-telemetry-dev',
        moduleOrder: 1,
        moduleTitle: 'Модуль 1. Архитектура телеметрии',
        order: 1,
        title: 'Протоколы телеметрии и стенд Колледжа ГУАП',
        type: 'THEORY',
        durationMinutes: 20,
        description:
          'В этом вводном уроке вы познакомитесь со структурой телеметрических пакетов и увидите реальный лабораторный стенд ФПТИ ГУАП.',
        imageUrls: ['asset://guap-robotics-practice', 'asset://guap-aerospace-lab'],
        theoryMarkdown: [
          '# Структура пакета телеметрии',
          'Каждый бортовой датчик отправляет компактный пакет данных с меткой времени и контрольной суммой.',
          '## Ключевые поля пакета',
          '- `timestamp`: время измерения в миллисекундах',
          '- `altitude`: текущая высота в метрах',
          '- `batteryPercent`: заряд батареи от 0 до 100',
          '> Совет наставника ГУАП: всегда проверяйте диапазон значений до записи в журнал, чтобы исключить шум датчика.',
          '```python',
          'def is_valid_packet(pkt: dict) -> bool:',
          '    return 0 <= pkt["batteryPercent"] <= 100 and pkt["altitude"] >= 0',
          '```',
        ].join('\n'),
        videoUrl: 'https://video.guap.ru/trials/telemetry-intro',
        videoTranscript:
          'На видеоразборе преподаватель кафедры демонстрирует подключение контроллера телеметрии и чтение потока пакетов в консоли Python.',
        attachments: [
          {
            id: 'att-guide-pdf',
            name: 'Методичка по телеметрии ГУАП.txt',
            url: '/materials/guap-telemetry-guide.txt',
            mimeType: 'text/plain',
            sizeBytes: 1887,
            kind: 'FILE',
          },
          {
            id: 'att-schema-link',
            name: 'Спецификация JSON-схемы пакета',
            url: 'https://guap.ru/fpti',
            kind: 'LINK',
          },
        ],
        checklistItems: [
          { id: 'chk-1', text: 'Изучил состав полей телеметрического пакета', checked: true },
          { id: 'chk-2', text: 'Разобрал пример функции валидации на Python', checked: true },
        ],
        isCompleted: true,
        assignment: null,
      },
      {
        id: 'les-tel-2',
        courseId: 'trial-telemetry-dev',
        moduleOrder: 1,
        moduleTitle: 'Модуль 1. Архитектура телеметрии',
        order: 2,
        title: 'Фильтрация шумов и скользящее среднее',
        type: 'THEORY',
        durationMinutes: 15,
        // Legacy lesson without description/images/attachments to guarantee backward compatibility!
        theoryMarkdown: [
          '# Сглаживание показаний датчиков',
          'Скользящее среднее позволяет отсечь случайные пики на графике высоты.',
          '- Выберите размер окна N = 5 измерений',
          '- Отбрасывайте пакеты с нарушенной контрольной суммой',
        ].join('\n'),
        isCompleted: true,
        assignment: null,
      },
      {
        id: 'les-tel-3',
        courseId: 'trial-telemetry-dev',
        moduleOrder: 2,
        moduleTitle: 'Модуль 2. Практическая реализация',
        order: 3,
        title: 'Разбор примера обработки потока в лаборатории',
        type: 'VIDEO',
        durationMinutes: 25,
        description: 'Пошаговый видеоразбор запуска тестового генератора телеметрии.',
        videoUrl: 'https://video.guap.ru/trials/telemetry-practice',
        videoTranscript:
          'В данном разборе запускаем локальный симулятор датчиков, логируем ошибки валидации и собираем отчёт.',
        checklistItems: [
          { id: 'chk-v1', text: 'Посмотрел разбор тестового потока', checked: false },
          { id: 'chk-v2', text: 'Подготовил план решения для практики', checked: false },
        ],
        isCompleted: false,
        assignmentId: 'asgn-telemetry-rubric',
        assignment: null,
      },
      {
        id: 'les-tel-4',
        courseId: 'trial-telemetry-dev',
        moduleOrder: 2,
        moduleTitle: 'Модуль 2. Практическая реализация',
        order: 4,
        title: 'Практическое задание: Фильтр телеметрии',
        type: 'ASSIGNMENT',
        durationMinutes: 40,
        description: 'Сдайте алгоритм фильтрации на проверку по AI-рубрике наставника ГУАП.',
        isCompleted: false,
        assignmentId: 'asgn-telemetry-rubric',
        assignment: telemetryAssignment,
      },
    ],
    'trial-cyber-polygon': [
      {
        id: 'les-cyb-1',
        courseId: 'trial-cyber-polygon',
        moduleOrder: 1,
        moduleTitle: 'Модуль 1. Очный инструктаж',
        order: 1,
        title: 'Устройство киберполигона Колледжа ГУАП',
        type: 'THEORY',
        durationMinutes: 20,
        description:
          'Подготовка к очному занятию в кампусе ГУАП: топология стенда и правила безопасности.',
        imageUrls: ['asset://guap-college'],
        theoryMarkdown:
          '# Очный стенд ИБ\nНа занятии в лаборатории разбираем сетевые сегменты и анализ логов.\n- Проверка правил межсетевого экрана\n- Фиксация подозрительных подключений',
        isCompleted: false,
        assignment: null,
      },
      {
        id: 'les-cyb-2',
        courseId: 'trial-cyber-polygon',
        moduleOrder: 1,
        moduleTitle: 'Модуль 1. Очный инструктаж',
        order: 2,
        title: 'Разбор кейса сетевой атаки',
        type: 'CHECKLIST',
        durationMinutes: 20,
        checklistItems: [
          { id: 'cyb-chk-1', text: 'Определил источник аномального трафика', checked: false },
          { id: 'cyb-chk-2', text: 'Сформировал правило блокировки', checked: false },
        ],
        isCompleted: false,
        assignment: null,
      },
      {
        id: 'les-cyb-3',
        courseId: 'trial-cyber-polygon',
        moduleOrder: 2,
        moduleTitle: 'Модуль 2. Проверка знаний',
        order: 3,
        title: 'Итоговый автотест киберполигона',
        type: 'ASSIGNMENT',
        durationMinutes: 15,
        isCompleted: false,
        assignmentId: 'asgn-cyber-autotest',
        assignment: cyberQuizAssignment,
      },
    ],
    'trial-robotics-lab': [
      {
        id: 'les-rob-1',
        courseId: 'trial-robotics-lab',
        moduleOrder: 1,
        moduleTitle: 'Модуль 1. Сборка',
        order: 1,
        title: 'Подключение датчиков и сервоприводов',
        type: 'THEORY',
        durationMinutes: 30,
        theoryMarkdown: '# Сборка стенда\nВсе шаги очной практики успешно выполнены.',
        isCompleted: true,
        assignment: null,
      },
      {
        id: 'les-rob-2',
        courseId: 'trial-robotics-lab',
        moduleOrder: 1,
        moduleTitle: 'Модуль 1. Сборка',
        order: 2,
        title: 'Калибровка и защита модели',
        type: 'CHECKLIST',
        durationMinutes: 30,
        isCompleted: true,
        assignment: null,
      },
    ],
    'trial-quality-team': [
      {
        id: 'les-qual-1',
        courseId: 'trial-quality-team',
        moduleOrder: 1,
        moduleTitle: 'Модуль 1. Основы QA',
        order: 1,
        title: 'Чек-листы и баг-репорты',
        type: 'THEORY',
        durationMinutes: 20,
        theoryMarkdown:
          '# Введение в QA\nКак составить воспроизводимый сценарий проверки веб-формы.',
        isCompleted: false,
        assignment: null,
      },
      {
        id: 'les-qual-2',
        courseId: 'trial-quality-team',
        moduleOrder: 1,
        moduleTitle: 'Модуль 1. Основы QA',
        order: 2,
        title: 'Практика: Чек-лист формы регистрации',
        type: 'ASSIGNMENT',
        durationMinutes: 30,
        isCompleted: false,
        assignmentId: 'asgn-quality-manual',
        assignment: qualityManualAssignment,
      },
    ],
  };

  const certificatesByTrial: Record<string, TrialCertificateInfo | null> = {
    'trial-telemetry-dev': null,
    'trial-cyber-polygon': null,
    'trial-robotics-lab': {
      id: 'cert-rob-1',
      certificateNumber: 'GUAP-SPO-2026-0142',
      title: 'Профпроба: Сборка и программирование робототехнического модуля',
      issuedAt: '2026-12-02T14:00:00.000Z',
    },
    'trial-quality-team': null,
  };

  const submissionsByAssignment: Record<string, StudentSubmissionDetail[]> = {
    'asgn-quality-manual': [
      {
        id: 'sub-qual-rev-1',
        assignmentId: 'asgn-quality-manual',
        studentId: 'demo-STUDENT',
        studentName: 'Артём Соколов',
        attemptNumber: 1,
        textAnswer: 'Проверил только успешную регистрацию нового аккаунта.',
        attachmentUrls: [],
        attachmentFiles: [],
        status: 'REVISION_REQUIRED',
        totalScore: 52,
        rubricScores: [
          {
            criterionId: 'crit-pos',
            score: 42,
            comment: 'Позитивные шаги описаны чётко.',
          },
          {
            criterionId: 'crit-neg',
            score: 10,
            comment: 'Добавьте проверки пустого email и слишком короткого пароля.',
          },
        ],
        feedbackComment:
          'Хорошее начало! Дополните чек-лист негативными сценариями и отправьте повторно.',
        submittedAt: '2026-12-03T11:00:00.000Z',
        reviewedAt: '2026-12-03T15:30:00.000Z',
      },
    ],
  };

  const commentsBySubmission: Record<string, SubmissionMessage[]> = {
    'sub-qual-rev-1': [
      {
        id: 'msg-qual-1',
        submissionId: 'sub-qual-rev-1',
        senderId: 'teacher-1',
        senderName: 'Елена Павловна Смирнова',
        senderRole: 'TEACHER_REVIEWER',
        body: 'Добавьте минимум 3 негативных кейса — после этого сразу зачтём работу.',
        createdAt: '2026-12-03T15:35:00.000Z',
      },
    ],
  };

  return {
    trials,
    lessonsByTrial,
    submissionsByAssignment,
    commentsBySubmission,
    certificatesByTrial,
    autoTestAnswersKey: {
      'asgn-cyber-autotest': {
        'cyb-q1': 'TLS / HTTPS',
        'cyb-q2': 'Проверить журнал аудита и отозвать активные сессии',
        'cyb-q3': 'Чтобы ограничить распространение инцидента внутри сегмента',
      },
    },
  };
}

let mockLearningDb: MockLearningDb = createInitialMockLearningDb();
let mockCounter = 1;

export function resetMockLearningState() {
  mockLearningDb = createInitialMockLearningDb();
  mockCounter = 1;
}

function recomputeMockTrialProgress(trialId: string) {
  const trial = mockLearningDb.trials.find((item) => item.id === trialId);
  const lessons = mockLearningDb.lessonsByTrial[trialId] ?? [];
  if (!trial || lessons.length === 0) return;
  const completedCount = lessons.filter((l) => l.isCompleted).length;
  const percent = Math.round((completedCount / lessons.length) * 100);
  trial.progressPercent = percent;
  if (percent >= 100) {
    trial.studentStatus = 'COMPLETED';
    if (!mockLearningDb.certificatesByTrial[trialId] && trial.hasCertificate) {
      mockLearningDb.certificatesByTrial[trialId] = {
        id: `cert-${trialId}`,
        certificateNumber: `GUAP-SPO-2026-${String(200 + mockCounter++).padStart(4, '0')}`,
        title: trial.title,
        issuedAt: new Date().toISOString(),
      };
    }
  } else if (completedCount > 0 && trial.studentStatus === 'NOT_STARTED') {
    trial.studentStatus = 'IN_PROGRESS';
  }
}

async function fetchLessonForTrial(
  trialDetail: TrialDetailData,
  lessonId: string,
  signal?: AbortSignal,
): Promise<StudentLessonDetail> {
  const trialId = trialDetail.trial.id;
  if (isMockSession()) {
    const lessons = mockLearningDb.lessonsByTrial[trialId] ?? [];
    const found = lessons.find((item) => item.id === lessonId);
    if (!found) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Урок не найден',
        statusCode: 404,
      });
    }
    return {
      ...found,
      imageUrls: found.imageUrls ? [...found.imageUrls] : undefined,
      attachments: found.attachments ? found.attachments.map((a) => ({ ...a })) : undefined,
      checklistItems: found.checklistItems
        ? found.checklistItems.map((c) => ({ ...c }))
        : undefined,
    };
  }

  const raw = await apiClient.request(
    `/lessons/${encodeURIComponent(lessonId)}`,
    apiLessonDetailSchema,
    { signal },
  );
  const summary = trialDetail.lessons.find((l) => l.id === raw.id);
  const isCompleted = summary?.isCompleted ?? false;

  const assignment: StudentAssignmentDetail | null = raw.assignment
    ? {
        id: raw.assignment.id,
        courseId: raw.courseId,
        lessonId: raw.id,
        title: raw.assignment.title,
        instructions: raw.assignment.instructions,
        checkMode: mapEvaluationModeToCheckMode(raw.assignment.evaluationMode),
        maxScore: raw.assignment.maxScore,
        passingScore: raw.assignment.passingScore,
        allowFileUpload: raw.assignment.allowFileUpload ?? true,
        rubric: (raw.assignment.rubric?.criteria ?? []).map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description,
          maxScore: c.maxScore,
        })),
        autoTestQuestions: parseAutoTestQuestions(raw.assignment.autoTestSchema),
      }
    : null;

  return {
    id: raw.id,
    courseId: raw.courseId,
    moduleOrder: raw.moduleOrder ?? 1,
    moduleTitle: raw.moduleTitle ?? `Модуль ${raw.moduleOrder ?? 1}`,
    order: raw.orderIndex ?? summary?.order ?? 1,
    title: raw.title,
    type: raw.type,
    durationMinutes: raw.durationMinutes ?? 0,
    description: raw.description ?? undefined,
    theoryMarkdown: raw.theoryMarkdown ?? undefined,
    videoUrl: raw.videoUrl ?? undefined,
    videoTranscript: raw.videoTranscript ?? undefined,
    imageUrls: raw.imageUrls ?? undefined,
    attachments: parseApiAttachments(raw.attachments),
    checklistItems: parseApiChecklist(raw.checklistItems, isCompleted),
    assignmentId: assignment?.id ?? summary?.assignmentId,
    isCompleted,
    assignment,
  };
}

// ============================================================================
// Repository
// ============================================================================

export const learningRepository = {
  async listTrials(skillFilter?: string, signal?: AbortSignal): Promise<TrialCatalogItem[]> {
    const trimmedFilter = (skillFilter ?? '').trim();
    const normalizedFilter = trimmedFilter.toLowerCase();
    const filterCode = resolveSkillCode(trimmedFilter);
    const filterLabel = formatSkillTagLabel(trimmedFilter).toLowerCase();

    const applySkillFilter = (items: TrialCatalogItem[]): TrialCatalogItem[] => {
      if (!normalizedFilter) return items;
      return items.filter((item) => {
        if (filterCode && item.skillCodes.includes(filterCode)) {
          return true;
        }
        const inTags = item.skillTags.some((tag) => {
          const lowerTag = tag.toLowerCase();
          return (
            lowerTag.includes(normalizedFilter) ||
            normalizedFilter.includes(lowerTag) ||
            (filterLabel.length > 0 &&
              (lowerTag.includes(filterLabel) || filterLabel.includes(lowerTag)))
          );
        });
        const inText =
          item.title.toLowerCase().includes(normalizedFilter) ||
          item.shortDescription.toLowerCase().includes(normalizedFilter) ||
          item.specialtyCodes.some((code) => code.toLowerCase().includes(normalizedFilter));
        return inTags || inText;
      });
    };

    if (isMockSession()) {
      return applySkillFilter(
        mockLearningDb.trials.map((item) => ({
          ...item,
          skillTags: [...item.skillTags],
          skillCodes: [...item.skillCodes],
          specialtyCodes: [...item.specialtyCodes],
        })),
      );
    }

    const [rawTrials, enrollments] = await Promise.all([
      apiClient.request('/trials', apiTrialsResponseSchema, { query: { limit: 100 }, signal }),
      apiClient.request('/trials/my-enrollments', apiMyEnrollmentsSchema, { signal }),
    ]);

    const enrollmentByCourse = new Map(enrollments.map((e) => [e.courseId, e]));
    const rows = Array.isArray(rawTrials) ? rawTrials : (rawTrials.items ?? rawTrials.data ?? []);

    const mapped: TrialCatalogItem[] = rows.map((row) => {
      const rawFormat = (row.deliveryFormat ?? row.format ?? 'ONLINE').toUpperCase();
      const rawTags = toStringArray(row.skillTags);
      const skillTags = Array.from(
        new Set(rawTags.map((tag) => formatSkillTagLabel(tag)).filter(Boolean)),
      );
      const skillCodes = Array.from(
        new Set(
          rawTags
            .map((tag) => resolveSkillCode(tag))
            .filter((code): code is string => Boolean(code)),
        ),
      );
      const fromSpecialties = (row.specialties ?? []).map((spec) => spec.code);
      const fromCourseSpecialties = (row.courseSpecialties ?? [])
        .map((item) => item.specialty?.code)
        .filter((code): code is string => Boolean(code));
      const specialtyCodes = Array.from(new Set([...fromSpecialties, ...fromCourseSpecialties]));
      const enrollment = enrollmentByCourse.get(row.id);

      return {
        id: row.id,
        title: row.title,
        shortDescription:
          row.shortDescription ??
          row.description ??
          'Практическое задание от преподавателей Колледжа ГУАП.',
        organizationName:
          row.organization?.shortName ?? row.organization?.fullName ?? 'Колледж ГУАП',
        format: rawFormat === 'OFFLINE' ? 'OFFLINE' : 'ONLINE',
        durationHours: row.durationHours ?? row.estimatedHours ?? 0,
        lessonsCount: row.lessonsCount ?? 0,
        hasPractice: (row.assignmentsCount ?? 0) > 0,
        hasCertificate: row.hasCertificate ?? false,
        level: row.level ?? 'SCHOOL_9',
        targetGradesLabel: mapLevelToGradesLabel(row.level),
        skillTags,
        skillCodes,
        specialtyCodes,
        studentStatus: mapEnrollmentStatus(enrollment?.status),
        progressPercent: Math.round(enrollment?.progressPercent ?? 0),
      };
    });

    return applySkillFilter(mapped);
  },

  async getTrialDetail(trialId: string, signal?: AbortSignal): Promise<TrialDetailData> {
    if (isMockSession()) {
      const trial = mockLearningDb.trials.find((item) => item.id === trialId);
      if (!trial) {
        throw new ApiError({
          code: 'NOT_FOUND',
          message: 'Профпроба не найдена',
          statusCode: 404,
        });
      }
      const lessons = mockLearningDb.lessonsByTrial[trialId] ?? [];
      const submissions: StudentSubmissionDetail[] = [];
      for (const lesson of lessons) {
        if (lesson.assignmentId) {
          const list = mockLearningDb.submissionsByAssignment[lesson.assignmentId] ?? [];
          submissions.push(...list.map((s) => ({ ...s, rubricScores: [...s.rubricScores] })));
        }
      }
      return {
        trial: {
          ...trial,
          skillTags: [...trial.skillTags],
          skillCodes: [...trial.skillCodes],
          specialtyCodes: [...trial.specialtyCodes],
        },
        mentor: resolveMentorForTrial(trial.id, trial.organizationName),
        lessons: lessons.map((l) => ({
          id: l.id,
          courseId: l.courseId,
          moduleOrder: l.moduleOrder,
          moduleTitle: l.moduleTitle,
          order: l.order,
          title: l.title,
          type: l.type,
          durationMinutes: l.durationMinutes,
          isCompleted: l.isCompleted,
          assignmentId: l.assignmentId,
          assignmentMode: l.assignment?.checkMode,
        })),
        certificate: mockLearningDb.certificatesByTrial[trialId] ?? null,
        submissions,
      };
    }

    const [detail, progress] = await Promise.all([
      apiClient.request(`/trials/${encodeURIComponent(trialId)}`, apiTrialDetailSchema, { signal }),
      apiClient
        .request(`/trials/${encodeURIComponent(trialId)}/progress`, apiTrialProgressSchema, {
          signal,
        })
        .catch((error: unknown) => {
          if (isNotFoundApiError(error)) return null;
          throw error;
        }),
    ]);

    const completedIds = new Set(
      (progress?.lessons ?? []).filter((l) => l.completed).map((l) => l.id),
    );
    const rawFormat = (detail.deliveryFormat ?? detail.format ?? 'ONLINE').toUpperCase();
    const rawTags = toStringArray(detail.skillTags);
    const skillTags = Array.from(
      new Set(rawTags.map((tag) => formatSkillTagLabel(tag)).filter(Boolean)),
    );
    const skillCodes = Array.from(
      new Set(rawTags.map((tag) => resolveSkillCode(tag)).filter((c): c is string => Boolean(c))),
    );
    const lessonsList = (detail.lessons ?? []).map((lesson, idx): TrialLessonSummary => ({
      id: lesson.id,
      courseId: detail.id,
      moduleOrder: lesson.moduleOrder ?? 1,
      moduleTitle: lesson.moduleTitle ?? `Модуль ${lesson.moduleOrder ?? 1}`,
      order: lesson.orderIndex ?? idx + 1,
      title: lesson.title,
      type: lesson.type,
      durationMinutes: lesson.durationMinutes ?? 0,
      isCompleted: completedIds.has(lesson.id),
      assignmentId: lesson.assignment?.id,
      assignmentMode: lesson.assignment
        ? mapEvaluationModeToCheckMode(lesson.assignment.evaluationMode)
        : undefined,
    }));

    const organizationName =
      detail.organization?.shortName ?? detail.organization?.fullName ?? 'Колледж ГУАП';
    const trial: TrialCatalogItem = {
      id: detail.id,
      title: detail.title,
      shortDescription:
        detail.shortDescription ?? 'Практическая программа от преподавателей Колледжа ГУАП.',
      organizationName,
      format: rawFormat === 'OFFLINE' ? 'OFFLINE' : 'ONLINE',
      durationHours: detail.durationHours ?? 0,
      lessonsCount: lessonsList.length,
      hasPractice: lessonsList.some((l) => Boolean(l.assignmentId) || l.type === 'ASSIGNMENT'),
      hasCertificate: detail.hasCertificate ?? false,
      level: detail.level ?? 'SCHOOL_9',
      targetGradesLabel: mapLevelToGradesLabel(detail.level),
      skillTags,
      skillCodes,
      specialtyCodes: (detail.specialties ?? []).map((s) => s.code),
      studentStatus: progress?.enrolled ? mapEnrollmentStatus(progress.status) : 'NOT_STARTED',
      progressPercent: Math.round(progress?.progressPercent ?? 0),
    };

    const cert = progress?.certificate
      ? {
          id: progress.certificate.id,
          certificateNumber: progress.certificate.certificateNumber ?? progress.certificate.id,
          title: progress.certificate.title ?? detail.title,
          issuedAt: progress.certificate.issuedAt ?? new Date().toISOString(),
        }
      : null;

    const studentName = useAuthStore.getState().user?.fullName ?? 'Школьник';

    return {
      trial,
      mentor: undefined,
      lessons: lessonsList,
      certificate: cert,
      submissions: (progress?.submissions ?? []).map((sub) => mapApiSubmission(sub, studentName)),
    };
  },

  async enrollInTrial(trialId: string): Promise<TrialDetailData> {
    if (isMockSession()) {
      const trial = mockLearningDb.trials.find((item) => item.id === trialId);
      if (!trial) {
        throw new ApiError({
          code: 'NOT_FOUND',
          message: 'Профпроба не найдена',
          statusCode: 404,
        });
      }
      if (trial.studentStatus === 'NOT_STARTED') {
        trial.studentStatus = 'IN_PROGRESS';
      }
      return this.getTrialDetail(trialId);
    }

    const enrollment = await apiClient.request(
      `/trials/${encodeURIComponent(trialId)}/enroll`,
      apiEnrollResponseSchema,
      { method: 'POST', body: {} },
    );
    const detail = await this.getTrialDetail(trialId);
    if (
      detail.trial.studentStatus === 'COMPLETED' ||
      detail.trial.studentStatus === 'IN_PROGRESS'
    ) {
      return detail;
    }

    return {
      ...detail,
      trial: {
        ...detail.trial,
        studentStatus: mapEnrollmentStatus(enrollment.status),
        progressPercent: enrollment.progressPercent ?? detail.trial.progressPercent,
      },
    };
  },

  async getLessonDetail(
    trialId: string,
    lessonId: string,
    signal?: AbortSignal,
  ): Promise<{ trialDetail: TrialDetailData; lesson: StudentLessonDetail }> {
    const trialDetail = await this.getTrialDetail(trialId, signal);
    const lesson = await fetchLessonForTrial(trialDetail, lessonId, signal);
    return { trialDetail, lesson };
  },

  async completeLesson(
    trialId: string,
    lessonId: string,
    checklistState?: Record<string, boolean>,
  ): Promise<{ xpAdded: number; progressPercent: number }> {
    if (isMockSession()) {
      const lessons = mockLearningDb.lessonsByTrial[trialId] ?? [];
      const target = lessons.find((item) => item.id === lessonId);
      if (!target) {
        throw new ApiError({
          code: 'NOT_FOUND',
          message: 'Урок не найден',
          statusCode: 404,
        });
      }
      const alreadyDone = target.isCompleted;
      target.isCompleted = true;
      if (checklistState && target.checklistItems) {
        target.checklistItems = target.checklistItems.map((item) => ({
          ...item,
          checked: Boolean(checklistState[item.id] ?? item.checked),
        }));
      }
      recomputeMockTrialProgress(trialId);
      const trial = mockLearningDb.trials.find((item) => item.id === trialId);
      return {
        xpAdded: alreadyDone ? 0 : 40,
        progressPercent: trial?.progressPercent ?? 100,
      };
    }

    const res = await apiClient.request(
      `/lessons/${encodeURIComponent(lessonId)}/complete`,
      apiCompleteLessonResponseSchema,
      {
        method: 'POST',
        body: checklistState ? { checklistState } : {},
      },
    );
    return {
      xpAdded: res.xpAdded ?? 0,
      progressPercent: Math.round(res.enrollment?.progressPercent ?? 0),
    };
  },

  async getAssignmentWorkspace(
    trialId: string,
    assignmentId: string,
    lessonIdHint?: string,
    signal?: AbortSignal,
  ): Promise<AssignmentWorkspaceData> {
    const trialDetail = await this.getTrialDetail(trialId, signal);
    const matchingSummary =
      trialDetail.lessons.find((l) => l.type === 'ASSIGNMENT' && l.assignmentId === assignmentId) ??
      trialDetail.lessons.find((l) => l.assignmentId === assignmentId) ??
      (lessonIdHint
        ? trialDetail.lessons.find(
            (l) => l.id === lessonIdHint && (!l.assignmentId || l.assignmentId === assignmentId),
          )
        : undefined);

    if (!matchingSummary) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Задание не найдено',
        statusCode: 404,
      });
    }

    const lesson = await fetchLessonForTrial(trialDetail, matchingSummary.id, signal);
    if (!lesson.assignment || lesson.assignment.id !== assignmentId) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Задание не найдено',
        statusCode: 404,
      });
    }

    const matchingSubmissions = trialDetail.submissions.filter(
      (sub) => sub.assignmentId === lesson.assignment?.id,
    );
    let latestSubmission = matchingSubmissions[0] ?? null;

    if (!isMockSession() && latestSubmission) {
      try {
        latestSubmission = await this.getSubmissionDetail(latestSubmission.id, signal);
      } catch (error: unknown) {
        if (isNotFoundApiError(error)) {
          latestSubmission = null;
        } else {
          throw error;
        }
      }
    }

    const comments = latestSubmission
      ? await this.listSubmissionComments(latestSubmission.id, signal).catch((error: unknown) => {
          if (isNotFoundApiError(error)) return [];
          throw error;
        })
      : [];

    return {
      trial: trialDetail.trial,
      lesson,
      assignment: lesson.assignment,
      latestSubmission,
      comments,
    };
  },

  async getSubmissionAttachmentUrl(fileId: string, signal?: AbortSignal): Promise<string> {
    const trimmed = fileId.trim();
    if (!trimmed) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Не указан идентификатор вложения',
        statusCode: 400,
      });
    }
    if (isMockSession()) {
      return isSafeDirectUrl(trimmed) ? trimmed : '/materials/guap-telemetry-guide.txt';
    }
    return storageRepository.lessonFileUrl(trimmed, signal);
  },

  async uploadAssignmentFile(
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<UploadedAssignmentFile> {
    if (file.size <= 0) {
      throw new Error('Файл пустой — выберите другой файл');
    }
    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      throw new Error('Размер файла превышает 20 МБ');
    }
    const normalizedMime = inferMimeType(file);
    if (!(ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(normalizedMime)) {
      throw new Error('Допустимые форматы: PDF, PNG, JPG, WEBP, TXT или ZIP');
    }

    if (isMockSession()) {
      onProgress?.(40);
      onProgress?.(100);
      const mockFileId = `00000000-0000-4000-8000-${String(mockCounter++).padStart(12, '0')}`;
      return {
        id: mockFileId,
        fileId: mockFileId,
        filename: file.name,
        mimeType: normalizedMime,
        sizeBytes: file.size,
      };
    }

    onProgress?.(15);
    const headerBytesBase64 = await readFileHeaderBase64(file);

    let issued: z.infer<typeof apiUploadUrlResponseSchema>;
    try {
      issued = await apiClient.request('/storage/upload-url', apiUploadUrlResponseSchema, {
        method: 'POST',
        body: {
          filename: file.name,
          mimeType: normalizedMime,
          sizeBytes: file.size,
          purpose: 'ASSIGNMENT_ATTACHMENT',
          headerBytesBase64,
        },
      });
    } catch (error) {
      throw new Error(formatLearningError(error, 'Не удалось подготовить загрузку файла.'));
    }

    onProgress?.(55);
    const uploadController = new AbortController();
    const uploadTimeout = setTimeout(() => uploadController.abort(), 20_000);
    let putResponse: Response;
    try {
      putResponse = await fetch(issued.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': normalizedMime },
        body: file,
        signal: uploadController.signal,
      });
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'AbortError';
      throw new Error(
        isTimeout
          ? 'Превышено время ожидания загрузки файла в хранилище. Попробуйте ещё раз или отправьте текстовое решение.'
          : 'Хранилище файлов (MinIO) недоступно. Вы можете отправить текстовое решение без вложения или повторить попытку позже.',
      );
    } finally {
      clearTimeout(uploadTimeout);
    }

    if (!putResponse.ok) {
      throw new Error(
        `Не удалось сохранить файл в хранилище (код ${putResponse.status}). Попробуйте ещё раз или отправьте решение текстом.`,
      );
    }

    onProgress?.(85);
    try {
      await apiClient.request(
        `/storage/files/${encodeURIComponent(issued.fileId)}/confirm`,
        apiConfirmUploadResponseSchema,
        {
          method: 'POST',
          body: { headerBytesBase64 },
        },
      );
    } catch (error) {
      throw new Error(formatLearningError(error, 'Не удалось подтвердить загрузку файла.'));
    }

    onProgress?.(100);
    return {
      id: issued.fileId,
      fileId: issued.fileId,
      filename: file.name,
      mimeType: normalizedMime,
      sizeBytes: file.size,
    };
  },

  async submitAssignment(
    trialId: string,
    assignment: StudentAssignmentDetail,
    payload: {
      textAnswer?: string;
      autoTestAnswers?: Record<string, string>;
      uploadedFiles?: UploadedAssignmentFile[];
    },
  ): Promise<StudentSubmissionDetail> {
    const attachmentFileIds = (payload.uploadedFiles ?? []).map((f) => f.fileId);

    if (isMockSession()) {
      const existingList = mockLearningDb.submissionsByAssignment[assignment.id] ?? [];
      const attemptNumber = (existingList[0]?.attemptNumber ?? 0) + 1;
      const nowIso = new Date().toISOString();
      const studentName = useAuthStore.getState().user?.fullName ?? 'Артём Соколов';
      const subId = `sub-mock-${mockCounter++}`;

      let status: SubmissionStatus = 'SUBMITTED';
      let totalScore: number | undefined;
      let rubricScores: RubricScore[] = [];
      let feedbackComment: string | undefined;
      let reviewedAt: string | undefined;

      if (assignment.checkMode === 'AUTO_TEST') {
        const answerKey = mockLearningDb.autoTestAnswersKey[assignment.id] ?? {};
        let earned = 0;
        for (const q of assignment.autoTestQuestions) {
          if (payload.autoTestAnswers?.[q.id] === answerKey[q.id]) {
            earned += q.points;
          }
        }
        totalScore = Math.min(assignment.maxScore, Math.round(earned));
        status = totalScore >= assignment.passingScore ? 'ACCEPTED' : 'REVISION_REQUIRED';
        feedbackComment =
          status === 'ACCEPTED'
            ? `Автотест пройден: ${totalScore} из ${assignment.maxScore} б.`
            : `Набрано ${totalScore} из ${assignment.maxScore} б. (порог ${assignment.passingScore} б.). Попробуйте ещё раз.`;
        reviewedAt = nowIso;
      } else if (assignment.checkMode === 'AI_RUBRIC') {
        const answerLen = (payload.textAnswer ?? '').trim().length;
        const qualityRatio = answerLen >= 40 || attachmentFileIds.length > 0 ? 0.88 : 0.62;
        rubricScores = assignment.rubric.map((criterion) => {
          const pts = Math.round(criterion.maxScore * qualityRatio);
          return {
            criterionId: criterion.id,
            score: pts,
            comment:
              qualityRatio >= 0.8
                ? `Критерий «${criterion.title}» раскрыт полно и аргументировано.`
                : `Рекомендуется подробнее раскрыть критерий «${criterion.title}».`,
          };
        });
        totalScore = rubricScores.reduce((sum, item) => sum + item.score, 0);
        status = totalScore >= assignment.passingScore ? 'AI_SCORED' : 'REVISION_REQUIRED';
        feedbackComment =
          status === 'AI_SCORED'
            ? 'AI-проверка завершена: решение соответствует требованиям рубрики Колледжа ГУАП.'
            : 'AI-проверка выявила неполное раскрытие критериев — доработайте ответ или подайте апелляцию.';
        reviewedAt = nowIso;
      } else {
        status = 'SUBMITTED';
        feedbackComment = 'Работа отправлена преподавателю ГУАП на ручную проверку.';
      }

      const created: StudentSubmissionDetail = {
        id: subId,
        assignmentId: assignment.id,
        studentId: useAuthStore.getState().user?.id ?? 'demo-STUDENT',
        studentName,
        attemptNumber,
        textAnswer: payload.textAnswer,
        attachmentUrls: attachmentFileIds.filter(isSafeDirectUrl),
        attachmentFiles: (payload.uploadedFiles ?? []).map((file) => ({
          ...file,
          id: file.id ?? file.fileId,
        })),
        status,
        totalScore,
        rubricScores,
        feedbackComment,
        submittedAt: nowIso,
        reviewedAt,
      };

      mockLearningDb.submissionsByAssignment[assignment.id] = [created, ...existingList];

      if (status === 'ACCEPTED') {
        const lessons = mockLearningDb.lessonsByTrial[trialId] ?? [];
        const lesson = lessons.find((l) => l.id === assignment.lessonId);
        if (lesson) {
          lesson.isCompleted = true;
          recomputeMockTrialProgress(trialId);
        }
      }

      return { ...created, rubricScores: [...created.rubricScores] };
    }

    const body: Record<string, unknown> = {
      attachmentFileIds,
    };
    if (payload.textAnswer && payload.textAnswer.trim().length > 0) {
      body.textAnswer = payload.textAnswer.trim();
    }
    if (payload.autoTestAnswers && Object.keys(payload.autoTestAnswers).length > 0) {
      body.autoTestAnswers = payload.autoTestAnswers;
    }

    const raw = await apiClient.request(
      `/assignments/${encodeURIComponent(assignment.id)}/submit`,
      apiSubmissionSchema,
      { method: 'POST', body },
    );

    const mapped = mapApiSubmission(raw, useAuthStore.getState().user?.fullName ?? 'Школьник');
    if (payload.uploadedFiles && payload.uploadedFiles.length > 0) {
      mapped.attachmentFiles = payload.uploadedFiles.map((file) => ({
        ...file,
        id: file.id ?? file.fileId,
      }));
    }
    return mapped;
  },

  async getSubmissionDetail(
    submissionId: string,
    signal?: AbortSignal,
  ): Promise<StudentSubmissionDetail> {
    if (isMockSession()) {
      for (const list of Object.values(mockLearningDb.submissionsByAssignment)) {
        const found = list.find((s) => s.id === submissionId);
        if (found) {
          return { ...found, rubricScores: [...found.rubricScores] };
        }
      }
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Посылка не найдена',
        statusCode: 404,
      });
    }

    const raw = await apiClient.request(
      `/submissions/${encodeURIComponent(submissionId)}`,
      apiSubmissionSchema,
      { signal },
    );
    return mapApiSubmission(raw, useAuthStore.getState().user?.fullName ?? 'Школьник');
  },

  async appealSubmission(submissionId: string, reason: string): Promise<StudentSubmissionDetail> {
    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      throw new Error('Опишите причину апелляции подробнее (от 5 символов)');
    }

    if (isMockSession()) {
      for (const list of Object.values(mockLearningDb.submissionsByAssignment)) {
        const found = list.find((s) => s.id === submissionId);
        if (found) {
          found.status = 'MANUAL_PENDING';
          found.appealReason = trimmed;
          return { ...found, rubricScores: [...found.rubricScores] };
        }
      }
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Посылка не найдена',
        statusCode: 404,
      });
    }

    const raw = await apiClient.request(
      `/submissions/${encodeURIComponent(submissionId)}/appeal`,
      apiSubmissionSchema,
      { method: 'POST', body: { reason: trimmed } },
    );
    return mapApiSubmission(raw, useAuthStore.getState().user?.fullName ?? 'Школьник');
  },

  async listSubmissionComments(
    submissionId: string,
    signal?: AbortSignal,
  ): Promise<StudentSubmissionMessage[]> {
    if (isMockSession()) {
      return [...(mockLearningDb.commentsBySubmission[submissionId] ?? [])];
    }

    const raw = await apiClient.request(
      `/submissions/${encodeURIComponent(submissionId)}/comments`,
      apiSubmissionCommentsListSchema,
      { signal },
    );

    return raw.map((item) => mapSubmissionComment(item, submissionId, 'Участник'));
  },

  async addSubmissionComment(
    submissionId: string,
    body: string,
  ): Promise<StudentSubmissionMessage> {
    const trimmed = body.trim();
    if (!trimmed) {
      throw new Error('Введите текст сообщения');
    }

    if (isMockSession()) {
      const msg: StudentSubmissionMessage = {
        id: `msg-mock-${mockCounter++}`,
        submissionId,
        senderId: useAuthStore.getState().user?.id ?? 'demo-STUDENT',
        senderName: useAuthStore.getState().user?.fullName ?? 'Артём Соколов',
        senderRole: 'STUDENT',
        rawSenderRole: 'STUDENT',
        senderRoleLabel: 'Школьник',
        body: trimmed,
        createdAt: new Date().toISOString(),
      };
      const existing = mockLearningDb.commentsBySubmission[submissionId] ?? [];
      mockLearningDb.commentsBySubmission[submissionId] = [...existing, msg];
      return msg;
    }

    const raw = await apiClient.request(
      `/submissions/${encodeURIComponent(submissionId)}/comments`,
      apiSubmissionCommentSchema,
      { method: 'POST', body: { body: trimmed } },
    );

    return mapSubmissionComment(
      raw,
      submissionId,
      useAuthStore.getState().user?.fullName ?? 'Школьник',
      'STUDENT',
    );
  },
};
