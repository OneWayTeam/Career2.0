import { z } from 'zod';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/store/authStore';

export const adminQueryKeys = {
  dashboard: ['admin-dashboard'] as const,
  organizations: ['admin-organizations'] as const,
  organizationsList: (params: AdminOrganizationsListParams) =>
    ['admin-organizations', params] as const,
  users: ['admin-users'] as const,
  usersList: (params: AdminUsersListParams) => ['admin-users', params] as const,
  diagnosticQuestions: ['admin-diagnostic-questions'] as const,
  diagnosticQuestionsList: (params: AdminDiagnosticQuestionsListParams) =>
    ['admin-diagnostic-questions', params] as const,
  legalDocuments: ['admin-legal-documents'] as const,
  aiMonitor: (days?: number) => ['admin-ai-monitor', days ?? 7] as const,
  auditLogs: ['admin-audit-logs'] as const,
  auditLogsList: (params: AdminAuditLogsListParams) => ['admin-audit-logs', params] as const,
};

export type AdminOrgVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export interface AdminOrganizationsListParams {
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
  search?: string;
  page?: number;
  pageSize?: number;
}

const adminUserRoleSchema = z.enum(['STUDENT', 'PARENT', 'ORG_MEMBER', 'PLATFORM_ADMIN']);

export type AdminUserRole = z.infer<typeof adminUserRoleSchema>;

export type AdminUserStatusFilter = 'ACTIVE' | 'BLOCKED';

export interface AdminUsersListParams {
  search?: string;
  role?: AdminUserRole;
  status?: AdminUserStatusFilter;
  page?: number;
  pageSize?: number;
}

export const diagnosticQuestionCategorySchema = z.enum([
  'CORE',
  'CROSS',
  'SPECIALTY_DEEP',
  'SOFT_SKILL',
]);

export type DiagnosticQuestionCategory = z.infer<typeof diagnosticQuestionCategorySchema>;

export const diagnosticQuestionPhaseSchema = z.enum(['CORE', 'CLARIFYING']);

export type DiagnosticQuestionPhase = z.infer<typeof diagnosticQuestionPhaseSchema>;

export const diagnosticQuestionTypeSchema = z.enum([
  'SINGLE',
  'MULTI',
  'SCALE',
  'CASE',
  'SCENARIO',
]);

export type DiagnosticQuestionType = z.infer<typeof diagnosticQuestionTypeSchema>;

export interface AdminDiagnosticQuestionsListParams {
  diagnosticId?: string;
  phase?: DiagnosticQuestionPhase;
  category?: DiagnosticQuestionCategory;
  track?: string;
  search?: string;
  isActive?: boolean;
  isPublished?: boolean;
  page?: number;
  limit?: number;
}

const diagnosticSkillRefSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['HARD', 'SOFT']).optional(),
  category: z.string().min(1),
});

export type AdminDiagnosticSkillRef = z.infer<typeof diagnosticSkillRefSchema>;

const diagnosticOptionWeightResponseSchema = z.object({
  id: z.string().optional(),
  optionId: z.string().optional(),
  skillId: z.string().min(1),
  skillCode: z.string().nullable().optional(),
  skillName: z.string().nullable().optional(),
  weight: z.coerce.number().min(-100).max(100),
  skill: z
    .object({
      id: z.string(),
      code: z.string().optional(),
      name: z.string().optional(),
      category: z.string().optional(),
    })
    .nullable()
    .optional(),
});

const diagnosticOptionResponseSchema = z.object({
  id: z.string().optional(),
  questionId: z.string().optional(),
  orderIndex: z.number().int().min(0),
  label: z.string().trim().min(1).max(500),
  description: z.string().trim().max(1000).nullable().optional(),
  weights: z.array(diagnosticOptionWeightResponseSchema).optional(),
});

const rawDiagnosticQuestionSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1).optional(),
  diagnosticId: z.string().min(1),
  orderIndex: z.number().int().min(0),
  category: diagnosticQuestionCategorySchema.optional(),
  phase: diagnosticQuestionPhaseSchema.optional(),
  type: diagnosticQuestionTypeSchema,
  prompt: z.string().min(1),
  track: z.string().trim().min(1).nullable().optional(),
  domain: z.string().trim().min(1).nullable().optional(),
  caseContext: z.string().nullable().optional(),
  scaleMin: z.number().int().nullable().optional(),
  scaleMax: z.number().int().nullable().optional(),
  scaleMinLabel: z.string().nullable().optional(),
  scaleMaxLabel: z.string().nullable().optional(),
  primarySkillId: z.string().nullable().optional(),
  primarySkill: z
    .object({
      id: z.string(),
      code: z.string().optional(),
      name: z.string().optional(),
      category: z.string().optional(),
    })
    .nullable()
    .optional(),
  isPublished: z.boolean().optional(),
  isActive: z.boolean().optional(),
  options: z.array(diagnosticOptionResponseSchema).optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export interface AdminDiagnosticOptionWeight {
  id?: string;
  optionId?: string;
  skillId: string;
  weight: number;
  skillCode?: string | null;
  skillName?: string | null;
}

export interface AdminDiagnosticOption {
  id?: string;
  questionId?: string;
  orderIndex: number;
  label: string;
  description: string | null;
  weights: AdminDiagnosticOptionWeight[];
}

export interface AdminDiagnosticQuestion {
  id: string;
  code: string;
  diagnosticId: string;
  orderIndex: number;
  category: DiagnosticQuestionCategory;
  phase: DiagnosticQuestionPhase;
  type: DiagnosticQuestionType;
  prompt: string;
  track: string;
  caseContext: string | null;
  scaleMin: number | null;
  scaleMax: number | null;
  scaleMinLabel: string | null;
  scaleMaxLabel: string | null;
  primarySkillId: string | null;
  primarySkillCode: string | null;
  primarySkillName: string | null;
  isPublished: boolean;
  isActive: boolean;
  options: AdminDiagnosticOption[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminDiagnosticQuestionsCounts {
  all: number;
  core: number;
  clarifying: number;
  active: number;
}

export interface AdminDiagnosticQuestionsList {
  items: AdminDiagnosticQuestion[];
  total: number;
  page: number;
  limit: number;
  counts: AdminDiagnosticQuestionsCounts;
  tracks: string[];
  skills: AdminDiagnosticSkillRef[];
  diagnosticId: string | null;
}

export interface DiagnosticOptionWeightInput {
  skillId?: string;
  skillCode?: string;
  weight: number;
}

export interface DiagnosticOptionInput {
  id?: string;
  orderIndex: number;
  label: string;
  description?: string;
  weights?: DiagnosticOptionWeightInput[];
}

export interface CreateDiagnosticQuestionInput {
  diagnosticId?: string;
  orderIndex?: number;
  category: DiagnosticQuestionCategory;
  phase?: DiagnosticQuestionPhase;
  type: DiagnosticQuestionType;
  prompt: string;
  track?: string;
  caseContext?: string | null;
  scaleMin?: number | null;
  scaleMax?: number | null;
  scaleMinLabel?: string | null;
  scaleMaxLabel?: string | null;
  primarySkillId?: string | null;
  isPublished: boolean;
  isActive?: boolean;
  options?: DiagnosticOptionInput[];
}

export interface UpdateDiagnosticQuestionInput {
  orderIndex?: number;
  category?: DiagnosticQuestionCategory;
  phase?: DiagnosticQuestionPhase;
  type?: DiagnosticQuestionType;
  prompt?: string;
  track?: string;
  caseContext?: string | null;
  scaleMin?: number | null;
  scaleMax?: number | null;
  scaleMinLabel?: string | null;
  scaleMaxLabel?: string | null;
  primarySkillId?: string | null;
  isPublished?: boolean;
  isActive?: boolean;
  options?: DiagnosticOptionInput[];
}

export interface ImportDiagnosticQuestionsInput {
  diagnosticId?: string;
  questions: Array<Omit<CreateDiagnosticQuestionInput, 'diagnosticId'>>;
}

export interface AdminDiagnosticQuestionMutationResult {
  question: AdminDiagnosticQuestion;
  counts?: AdminDiagnosticQuestionsCounts;
}

export interface AdminDiagnosticDeleteResult {
  deleted: true;
  id: string;
  counts?: AdminDiagnosticQuestionsCounts;
}

export interface AdminDiagnosticImportResult {
  importedCount: number;
  updatedCount: number;
  questionIds: string[];
  items?: AdminDiagnosticQuestion[];
  counts?: AdminDiagnosticQuestionsCounts;
}

export const diagnosticImportWeightSchema = z
  .object({
    skillId: z.string().uuid('Поле skillId должно быть корректным UUID').optional(),
    skillCode: z.string().trim().min(1).max(64).optional(),
    weight: z
      .number({
        required_error: 'Укажите числовой вес компетенции',
        invalid_type_error: 'Вес компетенции должен быть числом',
      })
      .min(-100, 'Вес не может быть меньше -100')
      .max(100, 'Вес не может быть больше 100'),
  })
  .refine((value) => Boolean(value.skillId || value.skillCode), {
    message: 'Для веса укажите skillId (UUID) или skillCode',
  });

export const diagnosticImportOptionSchema = z.object({
  orderIndex: z
    .number({
      required_error: 'Укажите orderIndex варианта ответа',
      invalid_type_error: 'Поле orderIndex варианта должно быть целым числом',
    })
    .int('Поле orderIndex варианта должно быть целым числом')
    .min(0, 'Поле orderIndex варианта не может быть отрицательным'),
  label: z
    .string({ required_error: 'Укажите текст варианта ответа (label)' })
    .trim()
    .min(1, 'Текст варианта ответа не может быть пустым')
    .max(500, 'Текст варианта ответа не должен превышать 500 символов'),
  description: z.string().trim().max(1000).nullable().optional(),
  weights: z.array(diagnosticImportWeightSchema).optional(),
});

export const diagnosticImportQuestionItemSchema = z
  .object({
    orderIndex: z
      .number({
        invalid_type_error: 'Поле orderIndex должно быть целым числом',
      })
      .int('Поле orderIndex должно быть целым числом')
      .min(0, 'Поле orderIndex должно быть не меньше 0')
      .optional(),
    category: diagnosticQuestionCategorySchema.optional(),
    phase: diagnosticQuestionPhaseSchema.optional(),
    type: diagnosticQuestionTypeSchema,
    prompt: z
      .string({ required_error: 'Укажите формулировку вопроса (prompt)' })
      .trim()
      .min(3, 'Формулировка вопроса должна содержать минимум 3 символа')
      .max(4000, 'Формулировка вопроса не должна превышать 4000 символов'),
    track: z.string().trim().max(120).optional(),
    domain: z.string().trim().max(120).optional(),
    caseContext: z.string().trim().max(4000).nullable().optional(),
    scaleMin: z.number().int().nullable().optional(),
    scaleMax: z.number().int().nullable().optional(),
    scaleMinLabel: z.string().trim().max(120).nullable().optional(),
    scaleMaxLabel: z.string().trim().max(120).nullable().optional(),
    primarySkillId: z
      .string()
      .uuid('Поле primarySkillId должно быть корректным UUID')
      .nullable()
      .optional(),
    isPublished: z.boolean().optional(),
    isActive: z.boolean().optional(),
    options: z.array(diagnosticImportOptionSchema).optional(),
  })
  .strict();

export const diagnosticImportPayloadSchema = z.union([
  z.object({
    version: z.string().optional(),
    exportedAt: z.string().optional(),
    diagnosticId: z.string().uuid('Поле diagnosticId должно быть корректным UUID').optional(),
    questions: z
      .array(diagnosticImportQuestionItemSchema)
      .min(1, 'Список questions должен содержать хотя бы 1 вопрос')
      .max(500, 'За один импорт можно загрузить не более 500 вопросов'),
  }),
  z.object({
    version: z.string().optional(),
    exportedAt: z.string().optional(),
    diagnosticId: z.string().uuid('Поле diagnosticId должно быть корректным UUID').optional(),
    items: z
      .array(diagnosticImportQuestionItemSchema)
      .min(1, 'Список items должен содержать хотя бы 1 вопрос')
      .max(500, 'За один импорт можно загрузить не более 500 вопросов'),
  }),
  z
    .array(diagnosticImportQuestionItemSchema)
    .min(1, 'Массив вопросов должен содержать хотя бы 1 вопрос')
    .max(500, 'За один импорт можно загрузить не более 500 вопросов'),
]);

export type DiagnosticImportPayload = z.infer<typeof diagnosticImportPayloadSchema>;

export interface ParsedDiagnosticImportResult {
  success: true;
  diagnosticId?: string;
  questions: Array<Omit<CreateDiagnosticQuestionInput, 'diagnosticId'>>;
}

export interface FailedDiagnosticImportResult {
  success: false;
  errors: string[];
}

const DIAGNOSTIC_CATEGORY_TRACK_FALLBACK: Record<DiagnosticQuestionCategory, string> = {
  CORE: 'Базовый профиль',
  CROSS: 'Междисциплинарные кейсы',
  SPECIALTY_DEEP: 'Профильные направления',
  SOFT_SKILL: 'Гибкие навыки',
};

function resolvePhaseFromCategory(category: DiagnosticQuestionCategory): DiagnosticQuestionPhase {
  return category === 'CORE' ? 'CORE' : 'CLARIFYING';
}

function resolveCategoryFromPhase(
  category: DiagnosticQuestionCategory | undefined,
  phase: DiagnosticQuestionPhase | undefined,
): DiagnosticQuestionCategory {
  if (category) return category;
  if (phase === 'CLARIFYING') return 'SPECIALTY_DEEP';
  return 'CORE';
}

function formatQuestionCode(orderIndex: number): string {
  const numeric = orderIndex > 0 ? orderIndex : orderIndex + 1;
  return `Q-${String(numeric).padStart(3, '0')}`;
}

function normalizeDiagnosticQuestion(
  raw: z.infer<typeof rawDiagnosticQuestionSchema>,
): AdminDiagnosticQuestion {
  const category: DiagnosticQuestionCategory = raw.category ?? 'CORE';
  const phase = raw.phase ?? resolvePhaseFromCategory(category);
  const isPublished = raw.isPublished ?? raw.isActive ?? true;
  const track =
    raw.track?.trim() ||
    raw.domain?.trim() ||
    raw.primarySkill?.category?.trim() ||
    DIAGNOSTIC_CATEGORY_TRACK_FALLBACK[category];

  return {
    id: raw.id,
    code: raw.code ?? formatQuestionCode(raw.orderIndex),
    diagnosticId: raw.diagnosticId,
    orderIndex: raw.orderIndex,
    category,
    phase,
    type: raw.type,
    prompt: raw.prompt,
    track,
    caseContext: raw.caseContext ?? null,
    scaleMin: raw.scaleMin ?? null,
    scaleMax: raw.scaleMax ?? null,
    scaleMinLabel: raw.scaleMinLabel ?? null,
    scaleMaxLabel: raw.scaleMaxLabel ?? null,
    primarySkillId: raw.primarySkillId ?? null,
    primarySkillCode: raw.primarySkill?.code ?? null,
    primarySkillName: raw.primarySkill?.name ?? null,
    isPublished,
    isActive: isPublished,
    options: (raw.options ?? []).map((opt) => ({
      id: opt.id,
      questionId: opt.questionId,
      orderIndex: opt.orderIndex,
      label: opt.label,
      description: opt.description ?? null,
      weights: (opt.weights ?? []).map((weight) => ({
        id: weight.id,
        optionId: weight.optionId,
        skillId: weight.skillId,
        weight: weight.weight,
        skillCode: weight.skillCode ?? weight.skill?.code ?? null,
        skillName: weight.skillName ?? weight.skill?.name ?? null,
      })),
    })),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function computeDiagnosticCounts(
  questions: readonly AdminDiagnosticQuestion[],
): AdminDiagnosticQuestionsCounts {
  let core = 0;
  let clarifying = 0;
  let active = 0;
  for (const question of questions) {
    if (question.phase === 'CORE') core += 1;
    else clarifying += 1;
    if (question.isPublished) active += 1;
  }
  return {
    all: questions.length,
    core,
    clarifying,
    active,
  };
}

function extractDistinctTracks(questions: readonly AdminDiagnosticQuestion[]): string[] {
  const unique = new Set<string>();
  for (const question of questions) {
    const trimmed = question.track.trim();
    if (trimmed) unique.add(trimmed);
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b, 'ru'));
}

function formatZodIssuePath(path: ReadonlyArray<string | number>): string {
  if (path.length === 0) return 'корень JSON';
  return path
    .map((segment, index) => {
      if (typeof segment === 'number') return `[${segment}]`;
      return index === 0 ? segment : `.${segment}`;
    })
    .join('');
}

function translateZodIssue(issue: z.ZodIssue): string {
  const pathLabel = formatZodIssuePath(issue.path);
  if (issue.code === 'invalid_enum_value') {
    return `${pathLabel}: недопустимое значение «${String(issue.received)}» (допустимы: ${issue.options.join(', ')})`;
  }
  if (issue.code === 'unrecognized_keys') {
    return `${pathLabel}: неизвестные поля (${issue.keys.join(', ')})`;
  }
  if (issue.code === 'invalid_type') {
    if (issue.received === 'undefined') {
      return `${pathLabel}: обязательное поле отсутствует`;
    }
    return `${pathLabel}: ожидался тип ${issue.expected}, получено ${issue.received}`;
  }
  return `${pathLabel}: ${issue.message}`;
}

export function parseDiagnosticImportJson(
  rawText: string,
): ParsedDiagnosticImportResult | FailedDiagnosticImportResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      success: false,
      errors: ['Вставьте JSON или загрузите файл с массивом вопросов перед импортом.'],
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(trimmed);
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'синтаксическая ошибка';
    return {
      success: false,
      errors: [`Некорректный синтаксис JSON: ${detail}`],
    };
  }

  const isArrayRoot = Array.isArray(parsedJson);
  const parsedRecord =
    typeof parsedJson === 'object' && parsedJson !== null && !isArrayRoot
      ? (parsedJson as Record<string, unknown>)
      : null;
  if (!isArrayRoot && !parsedRecord) {
    return {
      success: false,
      errors: [
        'Корневой элемент JSON должен быть массивом вопросов или объектом { questions: [...] }.',
      ],
    };
  }

  if (parsedRecord && !('questions' in parsedRecord) && !('items' in parsedRecord)) {
    return {
      success: false,
      errors: ['Объект JSON должен содержать поле "questions" (или "items") с массивом вопросов.'],
    };
  }

  const targetSchema = isArrayRoot
    ? z
        .array(diagnosticImportQuestionItemSchema)
        .min(1, 'Массив вопросов должен содержать хотя бы 1 вопрос')
        .max(500, 'За один импорт можно загрузить не более 500 вопросов')
    : parsedRecord && 'items' in parsedRecord && !('questions' in parsedRecord)
      ? z.object({
          version: z.string().optional(),
          exportedAt: z.string().optional(),
          diagnosticId: z.string().uuid('Поле diagnosticId должно быть корректным UUID').optional(),
          items: z
            .array(diagnosticImportQuestionItemSchema)
            .min(1, 'Список items должен содержать хотя бы 1 вопрос')
            .max(500, 'За один импорт можно загрузить не более 500 вопросов'),
        })
      : z.object({
          version: z.string().optional(),
          exportedAt: z.string().optional(),
          diagnosticId: z.string().uuid('Поле diagnosticId должно быть корректным UUID').optional(),
          questions: z
            .array(diagnosticImportQuestionItemSchema)
            .min(1, 'Список questions должен содержать хотя бы 1 вопрос')
            .max(500, 'За один импорт можно загрузить не более 500 вопросов'),
        });

  const validated = targetSchema.safeParse(parsedJson);
  if (!validated.success) {
    const messages = validated.error.issues.slice(0, 8).map(translateZodIssue);
    if (validated.error.issues.length > 8) {
      messages.push(`И ещё ${validated.error.issues.length - 8} ошибок валидации.`);
    }
    return { success: false, errors: messages };
  }

  const rawItems = Array.isArray(validated.data)
    ? validated.data
    : 'questions' in validated.data
      ? validated.data.questions
      : validated.data.items;
  const diagnosticId = Array.isArray(validated.data) ? undefined : validated.data.diagnosticId;

  const normalizedQuestions: Array<Omit<CreateDiagnosticQuestionInput, 'diagnosticId'>> =
    rawItems.map((item) => {
      const category = resolveCategoryFromPhase(item.category, item.phase);
      const isPublished = item.isPublished ?? item.isActive ?? true;
      const track = item.track?.trim() || item.domain?.trim();
      return {
        ...(item.orderIndex !== undefined ? { orderIndex: item.orderIndex } : {}),
        category,
        phase: item.phase ?? resolvePhaseFromCategory(category),
        type: item.type,
        prompt: item.prompt,
        ...(track ? { track } : {}),
        caseContext: item.caseContext ?? null,
        scaleMin: item.scaleMin ?? null,
        scaleMax: item.scaleMax ?? null,
        scaleMinLabel: item.scaleMinLabel ?? null,
        scaleMaxLabel: item.scaleMaxLabel ?? null,
        primarySkillId: item.primarySkillId ?? null,
        isPublished,
        isActive: isPublished,
        options: item.options?.map((opt) => ({
          orderIndex: opt.orderIndex,
          label: opt.label,
          ...(opt.description ? { description: opt.description } : {}),
          ...(opt.weights && opt.weights.length > 0 ? { weights: opt.weights } : {}),
        })),
      };
    });

  return {
    success: true,
    diagnosticId,
    questions: normalizedQuestions,
  };
}

const diagnosticQuestionsCountsSchema = z.object({
  all: z.number().int().nonnegative(),
  core: z.number().int().nonnegative(),
  clarifying: z.number().int().nonnegative(),
  active: z.number().int().nonnegative(),
});

const diagnosticQuestionsListResponseSchema = z.union([
  z.array(rawDiagnosticQuestionSchema),
  z.object({
    items: z.array(rawDiagnosticQuestionSchema),
    total: z.number().int().nonnegative().optional(),
    totalItems: z.number().int().nonnegative().optional(),
    page: z.number().int().positive().optional(),
    limit: z.number().int().positive().optional(),
    pageSize: z.number().int().positive().optional(),
    counts: diagnosticQuestionsCountsSchema.optional(),
    tracks: z.array(z.string()).optional(),
    domains: z.array(z.string()).optional(),
    skills: z.array(diagnosticSkillRefSchema).optional(),
    diagnosticId: z.string().nullable().optional(),
    defaultDiagnosticId: z.string().nullable().optional(),
  }),
  z.object({
    data: z.array(rawDiagnosticQuestionSchema),
    meta: z
      .object({
        page: z.number().int().positive().optional(),
        limit: z.number().int().positive().optional(),
        total: z.number().int().nonnegative().optional(),
      })
      .optional(),
  }),
]);

const diagnosticQuestionMutationResponseSchema = rawDiagnosticQuestionSchema.extend({
  counts: diagnosticQuestionsCountsSchema.optional(),
});

const deleteDiagnosticQuestionResponseSchema = z.object({
  deleted: z.literal(true),
  id: z.string().min(1),
  counts: diagnosticQuestionsCountsSchema.optional(),
});

const importDiagnosticQuestionsResponseSchema = z.object({
  importedCount: z.number().int().nonnegative(),
  updatedCount: z.number().int().nonnegative().optional(),
  questionIds: z.array(z.string()).optional(),
  items: z.array(rawDiagnosticQuestionSchema).optional(),
  counts: diagnosticQuestionsCountsSchema.optional(),
});

const adminDashboardSchema = z.object({
  generatedAt: z.string(),
  users: z.object({
    total: z.number().int().nonnegative(),
    active: z.number().int().nonnegative(),
    blocked: z.number().int().nonnegative(),
    byRole: z.object({
      STUDENT: z.number().int().nonnegative(),
      PARENT: z.number().int().nonnegative(),
      ORG_MEMBER: z.number().int().nonnegative(),
      PLATFORM_ADMIN: z.number().int().nonnegative(),
    }),
    activeStudents: z.number().int().nonnegative(),
  }),
  organizations: z.object({
    total: z.number().int().nonnegative(),
    pending: z.number().int().nonnegative(),
    approved: z.number().int().nonnegative(),
    rejected: z.number().int().nonnegative(),
  }),
  ai: z.object({
    totalRequests: z.number().int().nonnegative(),
    requestsLast7Days: z.number().int().nonnegative(),
    avgLatencyMs: z.number().nonnegative(),
    fallbackRatePercent: z.number().nonnegative(),
    errorCount: z.number().int().nonnegative(),
  }),
  content: z.object({
    diagnosticQuestionsCount: z.number().int().nonnegative(),
    activeLegalDocumentsCount: z.number().int().nonnegative(),
  }),
  audit: z.object({
    totalLast24h: z.number().int().nonnegative(),
    criticalLast24h: z.number().int().nonnegative(),
  }),
  sessionTtlMinutes: z.number().int().positive(),
});

export type AdminDashboard = z.infer<typeof adminDashboardSchema>;

const adminOrganizationItemSchema = z.object({
  id: z.string(),
  shortName: z.string(),
  fullName: z.string(),
  inn: z.string(),
  ogrn: z.string().nullable(),
  city: z.string(),
  verificationStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']),
  verifiedAt: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  contactName: z.string().nullable(),
  membersCount: z.number().int().nonnegative(),
  specialtiesCount: z.number().int().nonnegative(),
  coursesCount: z.number().int().nonnegative(),
  programsCount: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});

export type AdminOrganizationItem = z.infer<typeof adminOrganizationItemSchema>;

const adminOrganizationsCountsSchema = z.object({
  all: z.number().int().nonnegative(),
  pending: z.number().int().nonnegative(),
  approved: z.number().int().nonnegative(),
  rejected: z.number().int().nonnegative(),
});

export type AdminOrganizationsCounts = z.infer<typeof adminOrganizationsCountsSchema>;

const adminOrganizationsListSchema = z.object({
  items: z.array(adminOrganizationItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalPages: z.number().int().positive().optional(),
  counts: adminOrganizationsCountsSchema,
});

export type AdminOrganizationsList = z.infer<typeof adminOrganizationsListSchema>;

const adminOrganizationMutationResponseSchema = z.union([
  adminOrganizationItemSchema.extend({
    counts: adminOrganizationsCountsSchema.optional(),
  }),
  z.object({
    organization: adminOrganizationItemSchema,
    counts: adminOrganizationsCountsSchema.optional(),
  }),
]);

export type AdminOrganizationMutationResult = AdminOrganizationItem & {
  counts?: AdminOrganizationsCounts;
};

function normalizeOrganizationMutationResponse(
  payload: z.infer<typeof adminOrganizationMutationResponseSchema>,
): AdminOrganizationMutationResult {
  if ('organization' in payload) {
    return {
      ...payload.organization,
      ...(payload.counts ? { counts: payload.counts } : {}),
    };
  }
  return payload;
}

const adminUserItemSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  role: adminUserRoleSchema,
  status: z.string(),
  isBlocked: z.boolean(),
  organizationName: z.string().nullable(),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
});

export type AdminUserItem = z.infer<typeof adminUserItemSchema>;

const adminUsersCountsByRoleSchema = z.object({
  ALL: z.number().int().nonnegative(),
  STUDENT: z.number().int().nonnegative(),
  PARENT: z.number().int().nonnegative(),
  ORG_MEMBER: z.number().int().nonnegative(),
  PLATFORM_ADMIN: z.number().int().nonnegative(),
});

export type AdminUsersCountsByRole = z.infer<typeof adminUsersCountsByRoleSchema>;

const adminUsersCountsByStatusSchema = z.object({
  ALL: z.number().int().nonnegative(),
  ACTIVE: z.number().int().nonnegative(),
  BLOCKED: z.number().int().nonnegative(),
});

export type AdminUsersCountsByStatus = z.infer<typeof adminUsersCountsByStatusSchema>;

const adminUsersListSchema = z.object({
  items: z.array(adminUserItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  countsByRole: adminUsersCountsByRoleSchema,
  countsByStatus: adminUsersCountsByStatusSchema,
});

export type AdminUsersList = z.infer<typeof adminUsersListSchema>;

const adminUserStatusMutationResponseSchema = z.union([
  adminUserItemSchema.extend({
    countsByStatus: adminUsersCountsByStatusSchema.optional(),
  }),
  z.object({
    user: adminUserItemSchema,
    countsByStatus: adminUsersCountsByStatusSchema.optional(),
  }),
]);

export type AdminUserStatusMutationResult = AdminUserItem & {
  countsByStatus?: AdminUsersCountsByStatus;
};

function normalizeUserStatusMutationResponse(
  payload: z.infer<typeof adminUserStatusMutationResponseSchema>,
): AdminUserStatusMutationResult {
  if ('user' in payload) {
    return {
      ...payload.user,
      ...(payload.countsByStatus ? { countsByStatus: payload.countsByStatus } : {}),
    };
  }
  return payload;
}

export const adminLegalDocumentTypeSchema = z.enum([
  'PRIVACY_POLICY',
  'TERMS_OF_USE',
  'MINOR_DATA_CONSENT',
  'AI_PROCESSING_NOTICE',
]);

export type AdminLegalDocumentType = z.infer<typeof adminLegalDocumentTypeSchema>;

export const ADMIN_LEGAL_DOCUMENT_TYPE_LABELS: Record<AdminLegalDocumentType, string> = {
  PRIVACY_POLICY: 'Политика обработки данных',
  TERMS_OF_USE: 'Условия использования платформы',
  MINOR_DATA_CONSENT: 'Согласие родителя на участие школьника',
  AI_PROCESSING_NOTICE: 'Уведомление об использовании ИИ-помощника',
};

export const PROHIBITED_LEGAL_JARGON_REGEX =
  /152-?\s*фз|фз-?\s*152|федеральн[а-яё]*\s+закон[а-яё]*|ст\.\s*9/i;

export function hasProhibitedLegalJargon(value: string): boolean {
  return PROHIBITED_LEGAL_JARGON_REGEX.test(value);
}

export function sanitizeLegalCopy(value: string): string {
  let cleaned = value
    .replace(
      /\(\s*(?:№\s*)?(?:152-?\s*фз|фз-?\s*152|федеральн[а-яё]*\s+закон[а-яё]*|ст\.\s*9)[^)]*\)/gi,
      '',
    )
    .replace(
      /(?:в\s+соответствии\s+с\s+|согласно\s+|по\s+)?(?:№\s*)?федеральн[а-яё]*\s+закон[а-яё]*(?:\s+рф)?(?:\s+от\s+\d{1,2}\.\d{1,2}\.\d{4})?(?:\s*№\s*[\d-]+)?/gi,
      '',
    )
    .replace(
      /(?:в\s+соответствии\s+с\s+|согласно\s+|по\s+)?(?:№\s*)?(?:152-?\s*фз|фз-?\s*152)/gi,
      '',
    )
    .replace(/(?:и\s+)?ст\.\s*9(?:\s*ч\.\s*\d+)?/gi, '');

  for (let attempt = 0; attempt < 3 && PROHIBITED_LEGAL_JARGON_REGEX.test(cleaned); attempt += 1) {
    cleaned = cleaned.replace(
      /152-?\s*фз|фз-?\s*152|федеральн[а-яё]*\s+закон[а-яё]*|ст\.\s*9/gi,
      '',
    );
  }

  return cleaned
    .replace(/\(\s*[,.;:—–-]*\s*\)/g, '')
    .replace(/«\s*»/g, '')
    .split('\n')
    .map((line) =>
      line
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/[ \t]+([,.;:!?])/g, '$1')
        .replace(/([,.;:])\s*([,.;:])+/g, '$1')
        .replace(/[ \t]+$/g, '')
        .replace(/,\s*$/g, ''),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const rawLegalDocumentSchema = z.object({
  id: z.string().min(1),
  type: adminLegalDocumentTypeSchema,
  version: z.string().min(1),
  title: z.string().min(1),
  friendlyTypeLabel: z.string().nullable().optional(),
  contentMarkdown: z.string().nullable().optional(),
  isCurrent: z.boolean(),
  effectiveFrom: z.string(),
  publishedAt: z.string().nullable().optional(),
  signaturesCount: z.number().int().nonnegative().optional(),
  consentsCount: z.number().int().nonnegative().optional(),
  _count: z
    .object({
      consents: z.number().int().nonnegative().optional(),
    })
    .optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export interface AdminLegalDocumentItem {
  id: string;
  type: AdminLegalDocumentType;
  version: string;
  title: string;
  friendlyTypeLabel: string;
  contentMarkdown: string;
  isCurrent: boolean;
  effectiveFrom: string;
  publishedAt?: string | null;
  signaturesCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminLegalDocumentsList {
  items: AdminLegalDocumentItem[];
  total: number;
  activeCount: number;
  archivedCount: number;
}

export interface PublishLegalVersionInput {
  type: AdminLegalDocumentType;
  version: string;
  title: string;
  contentMarkdown: string;
  effectiveFrom?: string;
}

const legalDocumentsListResponseSchema = z.union([
  z.object({
    items: z.array(rawLegalDocumentSchema),
    total: z.number().int().nonnegative().optional(),
    activeCount: z.number().int().nonnegative().optional(),
    archivedCount: z.number().int().nonnegative().optional(),
  }),
  z.array(rawLegalDocumentSchema),
  z.object({
    data: z.array(rawLegalDocumentSchema),
  }),
]);

const publishLegalVersionResponseSchema = z.union([
  rawLegalDocumentSchema,
  z.object({
    document: rawLegalDocumentSchema,
  }),
  z.object({
    item: rawLegalDocumentSchema,
  }),
]);

export function normalizeLegalDocumentItem(
  raw: z.infer<typeof rawLegalDocumentSchema>,
): AdminLegalDocumentItem {
  const defaultLabel = ADMIN_LEGAL_DOCUMENT_TYPE_LABELS[raw.type];
  const cleanedTitle = sanitizeLegalCopy(raw.title);
  const cleanedFriendly = raw.friendlyTypeLabel ? sanitizeLegalCopy(raw.friendlyTypeLabel) : '';
  const cleanedContent = sanitizeLegalCopy(raw.contentMarkdown ?? '');

  return {
    id: raw.id,
    type: raw.type,
    version: raw.version.trim(),
    title: cleanedTitle || defaultLabel,
    friendlyTypeLabel: cleanedFriendly || defaultLabel,
    contentMarkdown:
      cleanedContent || 'Актуальная редакция документа платформы «Карьерный навигатор ГУАП».',
    isCurrent: raw.isCurrent,
    effectiveFrom: raw.effectiveFrom,
    publishedAt: raw.publishedAt ?? raw.createdAt ?? raw.effectiveFrom,
    signaturesCount: raw.signaturesCount ?? raw.consentsCount ?? raw._count?.consents ?? 0,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function computeLegalDocumentsSummary(items: readonly AdminLegalDocumentItem[]): {
  total: number;
  activeCount: number;
  archivedCount: number;
} {
  let activeCount = 0;
  for (const item of items) {
    if (item.isCurrent) activeCount += 1;
  }
  return {
    total: items.length,
    activeCount,
    archivedCount: items.length - activeCount,
  };
}

function normalizeLegalDocumentsListResponse(
  payload: z.infer<typeof legalDocumentsListResponseSchema>,
): AdminLegalDocumentsList {
  if (Array.isArray(payload)) {
    const items = payload.map(normalizeLegalDocumentItem);
    return {
      items,
      ...computeLegalDocumentsSummary(items),
    };
  }
  if ('items' in payload) {
    const items = payload.items.map(normalizeLegalDocumentItem);
    const computed = computeLegalDocumentsSummary(items);
    return {
      items,
      total: payload.total ?? computed.total,
      activeCount: payload.activeCount ?? computed.activeCount,
      archivedCount: payload.archivedCount ?? computed.archivedCount,
    };
  }
  const items = payload.data.map(normalizeLegalDocumentItem);
  return {
    items,
    ...computeLegalDocumentsSummary(items),
  };
}

function normalizePublishLegalVersionResponse(
  payload: z.infer<typeof publishLegalVersionResponseSchema>,
): AdminLegalDocumentItem {
  if ('document' in payload) {
    return normalizeLegalDocumentItem(payload.document);
  }
  if ('item' in payload) {
    return normalizeLegalDocumentItem(payload.item);
  }
  return normalizeLegalDocumentItem(payload);
}

export interface AdminSessionExtension {
  extended: true;
  sessionTtlMinutes: number;
  expiresAt: string;
}

export const adminAiProviderIdSchema = z.enum(['openai', 'gemini', 'gigachat', 'mock']);
export type AdminAiProviderId = z.infer<typeof adminAiProviderIdSchema>;

export const adminAiProviderStatusSchema = z.enum([
  'ACTIVE',
  'DEGRADED',
  'NOT_CONFIGURED',
  'FALLBACK_ONLY',
]);
export type AdminAiProviderStatus = z.infer<typeof adminAiProviderStatusSchema>;

export const adminAiRequestStatusSchema = z.enum(['SUCCESS', 'FALLBACK', 'ERROR']);
export type AdminAiRequestStatus = z.infer<typeof adminAiRequestStatusSchema>;

export const adminAiMonitorKpiSchema = z.object({
  totalRequests: z.number().int().nonnegative(),
  avgLatencyMs: z.number().nonnegative(),
  fallbackRatePercent: z.number().nonnegative(),
  errorCount: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
});
export type AdminAiMonitorKpi = z.infer<typeof adminAiMonitorKpiSchema>;

export const adminAiProviderSchema = z.object({
  id: adminAiProviderIdSchema,
  name: z.string().min(1),
  status: adminAiProviderStatusSchema,
  configured: z.boolean(),
  model: z.string(),
  requestsCount: z.number().int().nonnegative(),
  avgLatencyMs: z.number().nonnegative(),
  errorRatePercent: z.number().nonnegative(),
});
export type AdminAiProviderItem = z.infer<typeof adminAiProviderSchema>;

export const adminAiDailyRequestSchema = z.object({
  date: z.string().min(1),
  dayLabel: z.string().min(1),
  total: z.number().int().nonnegative(),
  fallback: z.number().int().nonnegative(),
  errors: z.number().int().nonnegative(),
});
export type AdminAiDailyRequestPoint = z.infer<typeof adminAiDailyRequestSchema>;

export const adminAiRecentRequestSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string().min(1),
  scenario: z.string().min(1),
  provider: z.string().min(1),
  model: z.string(),
  status: adminAiRequestStatusSchema,
  fallbackUsed: z.boolean(),
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  latencyMs: z.number().nonnegative(),
  actorLabel: z.string().nullable().optional(),
  errorSummary: z.string().nullable().optional(),
});

export const adminAiMonitorResponseSchema = z.object({
  generatedAt: z.string().min(1),
  periodDays: z.number().int().positive(),
  kpi: adminAiMonitorKpiSchema,
  providers: z.array(adminAiProviderSchema),
  dailyRequests: z.array(adminAiDailyRequestSchema),
  recentRequests: z.array(adminAiRecentRequestSchema),
});

export interface AdminAiRecentRequest {
  id: string;
  createdAt: string;
  scenario: string;
  provider: string;
  model: string;
  status: AdminAiRequestStatus;
  fallbackUsed: boolean;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  actorLabel: string | null;
  errorSummary: string | null;
}

export interface AdminAiMonitor {
  generatedAt: string;
  periodDays: number;
  kpi: AdminAiMonitorKpi;
  providers: AdminAiProviderItem[];
  dailyRequests: AdminAiDailyRequestPoint[];
  recentRequests: AdminAiRecentRequest[];
}

export function redactSecretTokens(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/Bearer\s+[^\s"',;}\])]+/gi, '[REDACTED]')
    .replace(/Basic\s+[A-Za-z0-9+/=._-]{6,}/gi, '[REDACTED]')
    .replace(/sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{4,}/g, '[REDACTED]')
    .replace(/AIza[A-Za-z0-9_-]{4,}/g, '[REDACTED]')
    .replace(/\b(?:gsk_|gh[pousr]_|xox[baprs]-)[A-Za-z0-9_-]{6,}/g, '[REDACTED]')
    .replace(
      /\b(api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|secret[_-]?key|client[_-]?secret|authorization|password|passwd|token|secret)\s*([:=])\s*["']?[^\s"',;}\])]+["']?/gi,
      '$1$2[REDACTED]',
    );
}

export function normalizeAiProviderKey(raw: string): AdminAiProviderId | 'other' {
  const normalized = raw.trim().toLowerCase();
  if (normalized.includes('openai') || normalized.startsWith('gpt')) return 'openai';
  if (normalized.includes('gemini') || normalized.includes('google')) return 'gemini';
  if (normalized.includes('gigachat') || normalized.includes('sber')) return 'gigachat';
  if (normalized.includes('mock') || normalized.includes('local') || normalized.includes('stub')) {
    return 'mock';
  }
  return 'other';
}

export function sanitizeAdminAiMonitor(
  raw: z.infer<typeof adminAiMonitorResponseSchema>,
): AdminAiMonitor {
  return {
    generatedAt: raw.generatedAt,
    periodDays: raw.periodDays,
    kpi: {
      totalRequests: raw.kpi.totalRequests,
      avgLatencyMs: Math.round(raw.kpi.avgLatencyMs),
      fallbackRatePercent: Math.round(raw.kpi.fallbackRatePercent * 10) / 10,
      errorCount: raw.kpi.errorCount,
      totalTokens: raw.kpi.totalTokens,
    },
    providers: raw.providers.map((provider) => ({
      id: provider.id,
      name: redactSecretTokens(provider.name) || provider.name,
      status: provider.status,
      configured: provider.configured,
      model: redactSecretTokens(provider.model).trim() || '—',
      requestsCount: provider.requestsCount,
      avgLatencyMs: Math.round(provider.avgLatencyMs),
      errorRatePercent: Math.round(provider.errorRatePercent * 10) / 10,
    })),
    dailyRequests: raw.dailyRequests.map((point) => ({
      date: point.date,
      dayLabel: point.dayLabel,
      total: point.total,
      fallback: point.fallback,
      errors: point.errors,
    })),
    recentRequests: raw.recentRequests.map((req) => {
      const cleanedActor = req.actorLabel ? redactSecretTokens(req.actorLabel).trim() : '';
      const cleanedError = req.errorSummary ? redactSecretTokens(req.errorSummary).trim() : '';
      return {
        id: req.id,
        createdAt: req.createdAt,
        scenario: redactSecretTokens(req.scenario).trim() || 'NAVI_CHAT',
        provider: redactSecretTokens(req.provider).trim() || 'mock',
        model: redactSecretTokens(req.model).trim() || '—',
        status: req.status,
        fallbackUsed: req.fallbackUsed,
        promptTokens: req.promptTokens,
        completionTokens: req.completionTokens,
        totalTokens: req.totalTokens,
        latencyMs: Math.round(req.latencyMs),
        actorLabel: cleanedActor || null,
        errorSummary: cleanedError || null,
      };
    }),
  };
}

export const adminAuditCategorySchema = z.enum([
  'AUTH',
  'ORGANIZATIONS',
  'CONTENT',
  'DOCUMENTS',
  'ADMIN',
]);

export type AdminAuditCategory = z.infer<typeof adminAuditCategorySchema>;

export type AdminAuditCategoryFilter = 'ALL' | AdminAuditCategory;

export const adminAuditPeriodSchema = z.enum(['ALL', '24H', '7D', '30D']);

export type AdminAuditPeriod = z.infer<typeof adminAuditPeriodSchema>;

export const adminAuditSeveritySchema = z.enum(['INFO', 'WARNING', 'CRITICAL']);

export type AdminAuditSeverity = z.infer<typeof adminAuditSeveritySchema>;

export interface AdminAuditLogsListParams {
  category?: AdminAuditCategoryFilter;
  search?: string;
  period?: AdminAuditPeriod;
  severity?: AdminAuditSeverity;
  page?: number;
  pageSize?: number;
}

export const ADMIN_AUDIT_CATEGORY_LABELS: Record<AdminAuditCategory, string> = {
  AUTH: 'Авторизация',
  ORGANIZATIONS: 'Организации',
  CONTENT: 'Контент',
  DOCUMENTS: 'Документы и согласия',
  ADMIN: 'Администрирование',
};

export const ADMIN_AUDIT_PERIOD_LABELS: Record<AdminAuditPeriod, string> = {
  ALL: 'За всё время',
  '24H': 'За 24 часа',
  '7D': 'За 7 дней',
  '30D': 'За 30 дней',
};

export const ADMIN_AUDIT_SEVERITY_LABELS: Record<AdminAuditSeverity, string> = {
  INFO: 'Инфо',
  WARNING: 'Внимание',
  CRITICAL: 'Критично',
};

const rawAdminAuditLogItemSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string().min(1),
  action: z.string().min(1),
  actionLabel: z.string(),
  category: adminAuditCategorySchema,
  categoryLabel: z.string(),
  severity: adminAuditSeveritySchema,
  actorUserId: z.string().nullable().optional(),
  actorName: z.string().nullable().optional(),
  actorEmail: z.string().nullable().optional(),
  actorRole: z.string().nullable().optional(),
  ipAddress: z.string().nullable().optional(),
  targetType: z.string().nullable().optional(),
  targetId: z.string().nullable().optional(),
  details: z.record(z.string(), z.unknown()).nullable().optional(),
});

const adminAuditCountsByCategorySchema = z.object({
  ALL: z.number().int().nonnegative(),
  AUTH: z.number().int().nonnegative(),
  ORGANIZATIONS: z.number().int().nonnegative(),
  CONTENT: z.number().int().nonnegative(),
  DOCUMENTS: z.number().int().nonnegative(),
  ADMIN: z.number().int().nonnegative(),
});

const adminAuditLogsListResponseSchema = z.object({
  items: z.array(rawAdminAuditLogItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  countsByCategory: adminAuditCountsByCategorySchema,
});

export type AdminAuditCountsByCategory = z.infer<typeof adminAuditCountsByCategorySchema>;

export interface AdminAuditLogItem {
  id: string;
  createdAt: string;
  action: string;
  actionLabel: string;
  category: AdminAuditCategory;
  categoryLabel: string;
  severity: AdminAuditSeverity;
  actorUserId: string | null;
  actorName: string;
  actorEmail: string | null;
  actorRole: string | null;
  ipAddress: string | null;
  targetType: string | null;
  targetId: string | null;
  details: Record<string, unknown>;
}

export interface AdminAuditLogsList {
  items: AdminAuditLogItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  countsByCategory: AdminAuditCountsByCategory;
}

const SENSITIVE_AUDIT_KEY_REGEX =
  /password|passwd|pwd|secret|token|authorization|api[_-]?key|cookie|credential|private[_-]?key|jwt/i;

export function sanitizeAuditText(raw: string | null | undefined): string {
  if (!raw) return '';
  return sanitizeLegalCopy(redactSecretTokens(raw));
}

function sanitizeAuditValue(value: unknown, depth: number): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return sanitizeAuditText(value);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (depth >= 6) {
    return '[TRUNCATED]';
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeAuditValue(entry, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      const safeKey = sanitizeAuditText(key) || key;
      if (SENSITIVE_AUDIT_KEY_REGEX.test(key)) {
        out[safeKey] = '[REDACTED]';
      } else {
        out[safeKey] = sanitizeAuditValue(nested, depth + 1);
      }
    }
    return out;
  }
  return sanitizeAuditText(String(value));
}

export function sanitizeAuditDetails(
  raw: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const sanitized = sanitizeAuditValue(raw, 0);
  if (sanitized && typeof sanitized === 'object' && !Array.isArray(sanitized)) {
    return sanitized as Record<string, unknown>;
  }
  return {};
}

export function sanitizeAdminAuditLogItem(
  raw: z.infer<typeof rawAdminAuditLogItemSchema>,
): AdminAuditLogItem {
  const safeAction = sanitizeAuditText(raw.action) || raw.action;
  const safeActionLabel = sanitizeAuditText(raw.actionLabel) || safeAction;
  const safeCategoryLabel =
    sanitizeAuditText(raw.categoryLabel) || ADMIN_AUDIT_CATEGORY_LABELS[raw.category];
  const safeActorName = sanitizeAuditText(raw.actorName) || 'Система';
  const safeActorEmail = raw.actorEmail ? sanitizeAuditText(raw.actorEmail) || null : null;
  const safeActorRole = raw.actorRole ? sanitizeAuditText(raw.actorRole) || null : null;
  const safeIp = raw.ipAddress ? sanitizeAuditText(raw.ipAddress) || null : null;
  const safeTargetType = raw.targetType ? sanitizeAuditText(raw.targetType) || null : null;
  const safeTargetId = raw.targetId ? sanitizeAuditText(raw.targetId) || null : null;

  return {
    id: raw.id,
    createdAt: raw.createdAt,
    action: safeAction,
    actionLabel: safeActionLabel,
    category: raw.category,
    categoryLabel: safeCategoryLabel,
    severity: raw.severity,
    actorUserId: raw.actorUserId ?? null,
    actorName: safeActorName,
    actorEmail: safeActorEmail,
    actorRole: safeActorRole,
    ipAddress: safeIp,
    targetType: safeTargetType,
    targetId: safeTargetId,
    details: sanitizeAuditDetails(raw.details),
  };
}

function sanitizeAdminAuditLogsList(
  raw: z.infer<typeof adminAuditLogsListResponseSchema>,
): AdminAuditLogsList {
  return {
    items: raw.items.map(sanitizeAdminAuditLogItem),
    total: raw.total,
    page: raw.page,
    pageSize: raw.pageSize,
    totalPages: raw.totalPages,
    countsByCategory: raw.countsByCategory,
  };
}

const AUDIT_PERIOD_MS: Record<Exclude<AdminAuditPeriod, 'ALL'>, number> = {
  '24H': 24 * 60 * 60 * 1000,
  '7D': 7 * 24 * 60 * 60 * 1000,
  '30D': 30 * 24 * 60 * 60 * 1000,
};

function buildDemoAuditLogs(): AdminAuditLogItem[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000).toISOString();
  const daysAgo = (d: number) => new Date(now - d * 24 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: 'audit-001',
      createdAt: hoursAgo(1),
      action: 'AUTH_LOGIN_SUCCESS',
      actionLabel: 'Успешный вход оператора в панель управления',
      category: 'AUTH',
      categoryLabel: 'Авторизация',
      severity: 'INFO',
      actorUserId: 'admin-user-1',
      actorName: 'Сергей Волков',
      actorEmail: 'admin@guap-demo.ru',
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'SESSION',
      targetId: 'sess-9a41c2',
      details: {
        mfaVerified: true,
        channel: 'web-operator',
        userAgent: 'Chrome 131 / Windows 11',
      },
    },
    {
      id: 'audit-002',
      createdAt: hoursAgo(3),
      action: 'ORGANIZATION_APPROVED',
      actionLabel: 'Верификация организации одобрена',
      category: 'ORGANIZATIONS',
      categoryLabel: 'Организации',
      severity: 'INFO',
      actorUserId: 'admin-user-1',
      actorName: 'Сергей Волков',
      actorEmail: 'admin@guap-demo.ru',
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'ORGANIZATION',
      targetId: 'demo-org-guap-college',
      details: {
        shortName: 'Колледж ГУАП',
        inn: '7812003110',
        previousStatus: 'PENDING',
        newStatus: 'APPROVED',
      },
    },
    {
      id: 'audit-003',
      createdAt: hoursAgo(6),
      action: 'DIAGNOSTIC_QUESTION_UPDATED',
      actionLabel: 'Обновлён вопрос банка адаптивной диагностики',
      category: 'CONTENT',
      categoryLabel: 'Контент',
      severity: 'INFO',
      actorUserId: 'admin-user-1',
      actorName: 'Сергей Волков',
      actorEmail: 'admin@guap-demo.ru',
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'DIAGNOSTIC_QUESTION',
      targetId: 'Q-004',
      details: {
        phase: 'CLARIFYING',
        track: 'Аэрокосмическая инженерия',
        changedFields: ['prompt', 'options'],
      },
    },
    {
      id: 'audit-004',
      createdAt: hoursAgo(11),
      action: 'AUTH_LOGIN_FAILED',
      actionLabel: 'Неудачная попытка входа в операторский контур',
      category: 'AUTH',
      categoryLabel: 'Авторизация',
      severity: 'WARNING',
      actorUserId: null,
      actorName: 'Неизвестный клиент',
      actorEmail: 'unknown-op@external.test',
      actorRole: null,
      ipAddress: '185.220.101.44',
      targetType: 'AUTH',
      targetId: 'login-attempt-409',
      details: {
        reason: 'INVALID_CREDENTIALS',
        attemptsInWindow: 4,
        blockedTemporarily: false,
      },
    },
    {
      id: 'audit-005',
      createdAt: hoursAgo(18),
      action: 'LEGAL_VERSION_PUBLISHED',
      actionLabel: 'Опубликована новая редакция документа платформы',
      category: 'DOCUMENTS',
      categoryLabel: 'Документы и согласия',
      severity: 'INFO',
      actorUserId: 'admin-user-1',
      actorName: 'Сергей Волков',
      actorEmail: 'admin@guap-demo.ru',
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'LEGAL_DOCUMENT',
      targetId: 'PRIVACY_POLICY:v2.0',
      details: {
        documentType: 'PRIVACY_POLICY',
        version: '2.0',
        title: 'Политика обработки данных платформы ГУАП',
      },
    },
    {
      id: 'audit-006',
      createdAt: daysAgo(2),
      action: 'USER_STATUS_SUSPENDED',
      actionLabel: 'Учётная запись пользователя временно заблокирована',
      category: 'ADMIN',
      categoryLabel: 'Администрирование',
      severity: 'CRITICAL',
      actorUserId: 'admin-user-1',
      actorName: 'Сергей Волков',
      actorEmail: 'admin@guap-demo.ru',
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'USER',
      targetId: 'demo-student-3',
      details: {
        targetEmail: 'daria.smirnova@spb-edu.ru',
        previousStatus: 'ACTIVE',
        nextStatus: 'SUSPENDED',
        reason: 'Подозрительная автоматизированная активность в диагностике',
      },
    },
    {
      id: 'audit-007',
      createdAt: daysAgo(4),
      action: 'ORGANIZATION_REJECTED',
      actionLabel: 'Заявка организации на верификацию отклонена',
      category: 'ORGANIZATIONS',
      categoryLabel: 'Организации',
      severity: 'WARNING',
      actorUserId: 'demo-PLATFORM_ADMIN',
      actorName: 'Оператор платформы',
      actorEmail: 'demo@guap.example',
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.19.12',
      targetType: 'ORGANIZATION',
      targetId: 'demo-org-orbita',
      details: {
        shortName: 'Учебный центр «Орбита»',
        reason: 'Не приложена скан-копия лицензии на образовательную деятельность',
      },
    },
    {
      id: 'audit-008',
      createdAt: daysAgo(5),
      action: 'CONSENT_SIGNED',
      actionLabel: 'Подписано согласие родителя на участие школьника',
      category: 'DOCUMENTS',
      categoryLabel: 'Документы и согласия',
      severity: 'INFO',
      actorUserId: 'demo-parent-1',
      actorName: 'Елена Соколова',
      actorEmail: 'elena.sokolova@mail-demo.ru',
      actorRole: 'PARENT',
      ipAddress: '91.122.45.78',
      targetType: 'CONSENT',
      targetId: 'consent-7741',
      details: {
        documentType: 'MINOR_DATA_CONSENT',
        version: '1.4',
        studentProfileId: 'demo-student-1',
      },
    },
    {
      id: 'audit-009',
      createdAt: daysAgo(12),
      action: 'DIAGNOSTIC_QUESTIONS_IMPORTED',
      actionLabel: 'Выполнен пакетный импорт вопросов диагностики',
      category: 'CONTENT',
      categoryLabel: 'Контент',
      severity: 'INFO',
      actorUserId: 'demo-PLATFORM_ADMIN',
      actorName: 'Оператор платформы',
      actorEmail: 'demo@guap.example',
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.19.12',
      targetType: 'DIAGNOSTIC',
      targetId: DEMO_DIAGNOSTIC_ID,
      details: {
        importedCount: 6,
        updatedCount: 2,
        source: 'json-upload',
      },
    },
    {
      id: 'audit-010',
      createdAt: daysAgo(16),
      action: 'FEATURE_FLAG_UPDATED',
      actionLabel: 'Изменена конфигурация параметров платформы',
      category: 'ADMIN',
      categoryLabel: 'Администрирование',
      severity: 'WARNING',
      actorUserId: 'admin-user-1',
      actorName: 'Сергей Волков',
      actorEmail: 'admin@guap-demo.ru',
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'FEATURE_FLAG',
      targetId: 'ai-navi-fallback-routing',
      details: {
        previousEnabled: false,
        nextEnabled: true,
        rolloutPercent: 100,
      },
    },
    {
      id: 'audit-011',
      createdAt: daysAgo(24),
      action: 'AUTH_SESSION_EXTENDED',
      actionLabel: 'Продлена активная сессия оператора',
      category: 'AUTH',
      categoryLabel: 'Авторизация',
      severity: 'INFO',
      actorUserId: 'demo-PLATFORM_ADMIN',
      actorName: 'Оператор платформы',
      actorEmail: 'demo@guap.example',
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.19.12',
      targetType: 'SESSION',
      targetId: 'sess-6e21b0',
      details: {
        ttlMinutes: 30,
        method: 'refresh-cookie-rotation',
      },
    },
    {
      id: 'audit-012',
      createdAt: daysAgo(45),
      action: 'ADMIN_ROLE_POLICY_REVIEWED',
      actionLabel: 'Проведена плановая ревизия прав администраторов',
      category: 'ADMIN',
      categoryLabel: 'Администрирование',
      severity: 'INFO',
      actorUserId: 'admin-user-1',
      actorName: 'Сергей Волков',
      actorEmail: 'admin@guap-demo.ru',
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'POLICY',
      targetId: 'rbac-matrix-2026',
      details: {
        reviewedAccounts: 7,
        mfaCoveragePercent: 100,
      },
    },
  ];
}

const RUSSIAN_WEEKDAY_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] as const;

function buildDemoAiDailyRequests(): AdminAiDailyRequestPoint[] {
  const volumes = [
    { total: 74, fallback: 2, errors: 0 },
    { total: 88, fallback: 2, errors: 1 },
    { total: 81, fallback: 1, errors: 0 },
    { total: 96, fallback: 3, errors: 1 },
    { total: 109, fallback: 4, errors: 2 },
    { total: 78, fallback: 1, errors: 0 },
    { total: 86, fallback: 2, errors: 1 },
  ];
  const today = new Date();
  return volumes.map((entry, idx) => {
    const d = new Date(today.getTime() - (volumes.length - 1 - idx) * 86_400_000);
    const isoDate = d.toISOString().slice(0, 10);
    const dayLabel = RUSSIAN_WEEKDAY_SHORT[d.getDay()] ?? 'Пн';
    return {
      date: isoDate,
      dayLabel,
      total: entry.total,
      fallback: entry.fallback,
      errors: entry.errors,
    };
  });
}

const DEFAULT_OPERATOR_TTL_MINUTES = 30;

const INITIAL_DEMO_ORGANIZATIONS: readonly AdminOrganizationItem[] = [
  {
    id: 'demo-org-guap-college',
    shortName: 'Колледж ГУАП',
    fullName: 'Факультет среднего профессионального образования — Колледж ГУАП',
    inn: '7812003110',
    ogrn: '1027810232680',
    city: 'Санкт-Петербург',
    verificationStatus: 'APPROVED',
    verifiedAt: '2026-09-12T10:15:00.000Z',
    rejectionReason: null,
    contactName: 'Марина Волкова',
    contactEmail: 'college@guap.ru',
    contactPhone: '+7 (812) 494-70-15',
    membersCount: 14,
    specialtiesCount: 9,
    coursesCount: 6,
    programsCount: 15,
    createdAt: '2026-09-01T09:00:00.000Z',
    updatedAt: '2026-11-20T12:00:00.000Z',
  },
  {
    id: 'demo-org-nevsky-it',
    shortName: 'ИТ-Колледж Невского района',
    fullName: 'СПб ГБПОУ «Колледж информационных технологий Невского района»',
    inn: '7811456789',
    ogrn: '1157847012345',
    city: 'Санкт-Петербург',
    verificationStatus: 'PENDING',
    verifiedAt: null,
    rejectionReason: null,
    contactName: 'Алексей Морозов',
    contactEmail: 'admissions@nevsky-it.edu.ru',
    contactPhone: '+7 (812) 560-44-12',
    membersCount: 4,
    specialtiesCount: 3,
    coursesCount: 2,
    programsCount: 5,
    createdAt: '2026-12-02T14:20:00.000Z',
    updatedAt: '2026-12-02T14:20:00.000Z',
  },
  {
    id: 'demo-org-pribor',
    shortName: 'Техникум приборостроения',
    fullName: 'ГАПОУ «Техникум приборостроения и бортовой автоматики»',
    inn: '7805987654',
    ogrn: '1037811044321',
    city: 'Санкт-Петербург',
    verificationStatus: 'PENDING',
    verifiedAt: null,
    rejectionReason: null,
    contactName: 'Елена Соколова',
    contactEmail: 'office@pribor-spo.ru',
    contactPhone: '+7 (812) 784-11-90',
    membersCount: 3,
    specialtiesCount: 2,
    coursesCount: 1,
    programsCount: 3,
    createdAt: '2026-12-05T11:10:00.000Z',
    updatedAt: '2026-12-05T11:10:00.000Z',
  },
  {
    id: 'demo-org-adt',
    shortName: 'Академия цифровых технологий',
    fullName: 'ГБНОУ «Академия цифровых технологий» Санкт-Петербурга',
    inn: '7813264891',
    ogrn: '1177847199201',
    city: 'Санкт-Петербург',
    verificationStatus: 'APPROVED',
    verifiedAt: '2026-10-08T08:40:00.000Z',
    rejectionReason: null,
    contactName: 'Дмитрий Ковалёв',
    contactEmail: 'partners@adtspb.ru',
    contactPhone: '+7 (812) 679-24-30',
    membersCount: 8,
    specialtiesCount: 4,
    coursesCount: 5,
    programsCount: 9,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-11-18T16:30:00.000Z',
  },
  {
    id: 'demo-org-orbita',
    shortName: 'Учебный центр «Орбита»',
    fullName: 'АНО ДПО «Инженерный учебный центр Орбита»',
    inn: '7840112233',
    ogrn: '1197847088912',
    city: 'Гатчина',
    verificationStatus: 'REJECTED',
    verifiedAt: null,
    rejectionReason: 'Не приложена скан-копия лицензии на образовательную деятельность',
    contactName: 'Игорь Фёдоров',
    contactEmail: 'info@orbita-center.ru',
    contactPhone: '+7 (813) 719-33-05',
    membersCount: 1,
    specialtiesCount: 0,
    coursesCount: 0,
    programsCount: 0,
    createdAt: '2026-11-24T15:45:00.000Z',
    updatedAt: '2026-11-26T09:15:00.000Z',
  },
];

const INITIAL_DEMO_USERS: readonly AdminUserItem[] = [
  {
    id: 'demo-PLATFORM_ADMIN',
    fullName: 'Оператор платформы',
    email: 'demo@guap.example',
    phone: '+7 (812) 494-70-01',
    role: 'PLATFORM_ADMIN',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-07T08:40:00.000Z',
    createdAt: '2026-08-15T09:00:00.000Z',
  },
  {
    id: 'admin-user-1',
    fullName: 'Сергей Волков',
    email: 'admin@guap-demo.ru',
    phone: '+7 (812) 494-70-02',
    role: 'PLATFORM_ADMIN',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-07T07:55:00.000Z',
    createdAt: '2026-08-20T10:15:00.000Z',
  },
  {
    id: 'demo-student-1',
    fullName: 'Алина Соколова',
    email: 'alina.sokolova@school9.ru',
    phone: '+7 (921) 412-18-04',
    role: 'STUDENT',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-06T19:12:00.000Z',
    createdAt: '2026-09-10T11:30:00.000Z',
  },
  {
    id: 'demo-student-2',
    fullName: 'Максим Орлов',
    email: 'm.orlov@lyceum239.ru',
    phone: '+7 (911) 834-55-20',
    role: 'STUDENT',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-05T16:40:00.000Z',
    createdAt: '2026-09-18T14:05:00.000Z',
  },
  {
    id: 'demo-student-3',
    fullName: 'Дарья Смирнова',
    email: 'daria.smirnova@spb-edu.ru',
    phone: null,
    role: 'STUDENT',
    status: 'SUSPENDED',
    isBlocked: true,
    organizationName: null,
    lastLoginAt: '2026-11-28T13:20:00.000Z',
    createdAt: '2026-09-24T09:45:00.000Z',
  },
  {
    id: 'demo-student-4',
    fullName: 'Никита Лебедев',
    email: 'n.lebedev@school-spb.ru',
    phone: '+7 (952) 201-77-11',
    role: 'STUDENT',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-06T12:15:00.000Z',
    createdAt: '2026-10-03T15:10:00.000Z',
  },
  {
    id: 'demo-parent-1',
    fullName: 'Елена Соколова',
    email: 'elena.sokolova@mail-demo.ru',
    phone: '+7 (921) 412-18-01',
    role: 'PARENT',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-06T18:05:00.000Z',
    createdAt: '2026-09-10T11:45:00.000Z',
  },
  {
    id: 'demo-parent-2',
    fullName: 'Андрей Орлов',
    email: 'andrey.orlov@mail-demo.ru',
    phone: '+7 (911) 834-55-01',
    role: 'PARENT',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-04T20:10:00.000Z',
    createdAt: '2026-09-19T08:30:00.000Z',
  },
  {
    id: 'demo-parent-3',
    fullName: 'Ольга Павлова',
    email: 'olga.pavlova@mail-demo.ru',
    phone: '+7 (905) 740-19-82',
    role: 'PARENT',
    status: 'LOCKED',
    isBlocked: true,
    organizationName: null,
    lastLoginAt: '2026-11-19T10:00:00.000Z',
    createdAt: '2026-10-12T12:00:00.000Z',
  },
  {
    id: 'demo-org-member-1',
    fullName: 'Марина Волкова',
    email: 'college@guap.ru',
    phone: '+7 (812) 494-70-15',
    role: 'ORG_MEMBER',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: 'Колледж ГУАП',
    lastLoginAt: '2026-12-07T06:50:00.000Z',
    createdAt: '2026-09-01T09:10:00.000Z',
  },
  {
    id: 'demo-org-member-2',
    fullName: 'Алексей Морозов',
    email: 'admissions@nevsky-it.edu.ru',
    phone: '+7 (812) 560-44-12',
    role: 'ORG_MEMBER',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: 'ИТ-Колледж Невского района',
    lastLoginAt: '2026-12-05T15:30:00.000Z',
    createdAt: '2026-12-02T14:25:00.000Z',
  },
  {
    id: 'demo-org-member-3',
    fullName: 'Дмитрий Ковалёв',
    email: 'partners@adtspb.ru',
    phone: '+7 (812) 679-24-30',
    role: 'ORG_MEMBER',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: 'Академия цифровых технологий',
    lastLoginAt: null,
    createdAt: '2026-10-01T10:15:00.000Z',
  },
];

export const DEMO_DIAGNOSTIC_ID = '11111111-1111-4111-8111-111111111111';

export const DIAGNOSTIC_DEMO_SKILLS = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    code: 'PROG',
    name: 'Программирование и разработка ПО',
    kind: 'HARD' as const,
    category: 'ИТ и разработка',
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    code: 'DATA_AI',
    name: 'Анализ данных и искусственный интеллект',
    kind: 'HARD' as const,
    category: 'Данные и ИИ',
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    code: 'CYBERSEC',
    name: 'Информационная безопасность',
    kind: 'HARD' as const,
    category: 'Кибербезопасность',
  },
  {
    id: '22222222-2222-4222-8222-222222222204',
    code: 'AERO_NAV',
    name: 'Аэрокосмические системы и навигация',
    kind: 'HARD' as const,
    category: 'Аэрокосмическая инженерия',
  },
  {
    id: '22222222-2222-4222-8222-222222222205',
    code: 'EMBEDDED',
    name: 'Встраиваемые системы и робототехника',
    kind: 'HARD' as const,
    category: 'Инженерия и электроника',
  },
  {
    id: '22222222-2222-4222-8222-222222222206',
    code: 'TEAMWORK',
    name: 'Командное взаимодействие',
    kind: 'SOFT' as const,
    category: 'Гибкие навыки',
  },
] as const satisfies readonly AdminDiagnosticSkillRef[];

const INITIAL_DEMO_DIAGNOSTIC_QUESTIONS: readonly AdminDiagnosticQuestion[] = [
  {
    id: '33333333-3333-4333-8333-333333333301',
    code: 'Q-001',
    diagnosticId: DEMO_DIAGNOSTIC_ID,
    orderIndex: 1,
    category: 'CORE',
    phase: 'CORE',
    type: 'SINGLE',
    prompt:
      'Какая роль при создании нового цифрового сервиса с нуля вызывает у тебя наибольший интерес?',
    track: 'ИТ и разработка',
    caseContext: null,
    scaleMin: null,
    scaleMax: null,
    scaleMinLabel: null,
    scaleMaxLabel: null,
    primarySkillId: DIAGNOSTIC_DEMO_SKILLS[0].id,
    primarySkillCode: 'PROG',
    primarySkillName: DIAGNOSTIC_DEMO_SKILLS[0].name,
    isPublished: true,
    isActive: true,
    options: [
      {
        id: '44444444-4444-4444-8444-444444444101',
        orderIndex: 0,
        label: 'Проектировать архитектуру и писать серверный код',
        description: null,
        weights: [{ skillId: DIAGNOSTIC_DEMO_SKILLS[0].id, weight: 10, skillCode: 'PROG' }],
      },
      {
        id: '44444444-4444-4444-8444-444444444102',
        orderIndex: 1,
        label: 'Анализировать метрики и строить модели прогнозов',
        description: null,
        weights: [{ skillId: DIAGNOSTIC_DEMO_SKILLS[1].id, weight: 8, skillCode: 'DATA_AI' }],
      },
    ],
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-11-12T10:00:00.000Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333302',
    code: 'Q-002',
    diagnosticId: DEMO_DIAGNOSTIC_ID,
    orderIndex: 2,
    category: 'CORE',
    phase: 'CORE',
    type: 'SCALE',
    prompt:
      'Насколько тебе интересно исследовать закономерности в больших таблицах данных и обучать алгоритмы?',
    track: 'Данные и ИИ',
    caseContext: null,
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: 'Совсем не интересно',
    scaleMaxLabel: 'Хочу заниматься этим постоянно',
    primarySkillId: DIAGNOSTIC_DEMO_SKILLS[1].id,
    primarySkillCode: 'DATA_AI',
    primarySkillName: DIAGNOSTIC_DEMO_SKILLS[1].name,
    isPublished: true,
    isActive: true,
    options: [],
    createdAt: '2026-09-01T10:05:00.000Z',
    updatedAt: '2026-11-12T10:05:00.000Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333303',
    code: 'Q-003',
    diagnosticId: DEMO_DIAGNOSTIC_ID,
    orderIndex: 3,
    category: 'CORE',
    phase: 'CORE',
    type: 'SINGLE',
    prompt:
      'Если в школьной сети обнаружится уязвимость, что ты захочешь сделать в первую очередь?',
    track: 'Кибербезопасность',
    caseContext: null,
    scaleMin: null,
    scaleMax: null,
    scaleMinLabel: null,
    scaleMaxLabel: null,
    primarySkillId: DIAGNOSTIC_DEMO_SKILLS[2].id,
    primarySkillCode: 'CYBERSEC',
    primarySkillName: DIAGNOSTIC_DEMO_SKILLS[2].name,
    isPublished: true,
    isActive: true,
    options: [
      {
        id: '44444444-4444-4444-8444-444444444201',
        orderIndex: 0,
        label: 'Провести аудит журналов и закрыть точку проникновения',
        description: null,
        weights: [{ skillId: DIAGNOSTIC_DEMO_SKILLS[2].id, weight: 12, skillCode: 'CYBERSEC' }],
      },
      {
        id: '44444444-4444-4444-8444-444444444202',
        orderIndex: 1,
        label: 'Написать автоматический скрипт мониторинга трафика',
        description: null,
        weights: [
          { skillId: DIAGNOSTIC_DEMO_SKILLS[2].id, weight: 7, skillCode: 'CYBERSEC' },
          { skillId: DIAGNOSTIC_DEMO_SKILLS[0].id, weight: 5, skillCode: 'PROG' },
        ],
      },
    ],
    createdAt: '2026-09-01T10:10:00.000Z',
    updatedAt: '2026-11-12T10:10:00.000Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333304',
    code: 'Q-004',
    diagnosticId: DEMO_DIAGNOSTIC_ID,
    orderIndex: 4,
    category: 'SPECIALTY_DEEP',
    phase: 'CLARIFYING',
    type: 'CASE',
    prompt:
      'Бортовой контроллер беспилотника теряет 15% пакетов телеметрии. Какое инженерное решение выберешь?',
    track: 'Аэрокосмическая инженерия',
    caseContext:
      'Испытания автономного аппарата проходят на дистанции 2 км при переменном уровне радиопомех.',
    scaleMin: null,
    scaleMax: null,
    scaleMinLabel: null,
    scaleMaxLabel: null,
    primarySkillId: DIAGNOSTIC_DEMO_SKILLS[3].id,
    primarySkillCode: 'AERO_NAV',
    primarySkillName: DIAGNOSTIC_DEMO_SKILLS[3].name,
    isPublished: true,
    isActive: true,
    options: [
      {
        id: '44444444-4444-4444-8444-444444444301',
        orderIndex: 0,
        label: 'Настроить помехоустойчивое кодирование и буферизацию кадров',
        description: null,
        weights: [
          { skillId: DIAGNOSTIC_DEMO_SKILLS[3].id, weight: 10, skillCode: 'AERO_NAV' },
          { skillId: DIAGNOSTIC_DEMO_SKILLS[4].id, weight: 6, skillCode: 'EMBEDDED' },
        ],
      },
      {
        id: '44444444-4444-4444-8444-444444444302',
        orderIndex: 1,
        label: 'Оптимизировать частоту опроса датчиков и схему питания антенны',
        description: null,
        weights: [{ skillId: DIAGNOSTIC_DEMO_SKILLS[4].id, weight: 11, skillCode: 'EMBEDDED' }],
      },
    ],
    createdAt: '2026-09-02T11:00:00.000Z',
    updatedAt: '2026-11-14T11:00:00.000Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333305',
    code: 'Q-005',
    diagnosticId: DEMO_DIAGNOSTIC_ID,
    orderIndex: 5,
    category: 'CROSS',
    phase: 'CLARIFYING',
    type: 'SCENARIO',
    prompt:
      'За 48 часов до финала хакатона ГУАП требования изменились на 30%. Как ты перестроишь работу?',
    track: 'ИТ и разработка',
    caseContext: 'В команде 4 участника: разработчик, дизайнер, аналитик и инженер по датчикам.',
    scaleMin: null,
    scaleMax: null,
    scaleMinLabel: null,
    scaleMaxLabel: null,
    primarySkillId: DIAGNOSTIC_DEMO_SKILLS[0].id,
    primarySkillCode: 'PROG',
    primarySkillName: DIAGNOSTIC_DEMO_SKILLS[0].name,
    isPublished: true,
    isActive: true,
    options: [
      {
        id: '44444444-4444-4444-8444-444444444401',
        orderIndex: 0,
        label: 'Зафиксировать критичный сценарий MVP и распределить задачи по блокам',
        description: null,
        weights: [
          { skillId: DIAGNOSTIC_DEMO_SKILLS[0].id, weight: 8, skillCode: 'PROG' },
          { skillId: DIAGNOSTIC_DEMO_SKILLS[5].id, weight: 7, skillCode: 'TEAMWORK' },
        ],
      },
    ],
    createdAt: '2026-09-02T11:30:00.000Z',
    updatedAt: '2026-11-14T11:30:00.000Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333306',
    code: 'Q-006',
    diagnosticId: DEMO_DIAGNOSTIC_ID,
    orderIndex: 6,
    category: 'SOFT_SKILL',
    phase: 'CLARIFYING',
    type: 'MULTI',
    prompt:
      'Какие способы синхронизации в проектной команде помогают тебе сохранять высокий темп работы?',
    track: 'Гибкие навыки',
    caseContext: null,
    scaleMin: null,
    scaleMax: null,
    scaleMinLabel: null,
    scaleMaxLabel: null,
    primarySkillId: DIAGNOSTIC_DEMO_SKILLS[5].id,
    primarySkillCode: 'TEAMWORK',
    primarySkillName: DIAGNOSTIC_DEMO_SKILLS[5].name,
    isPublished: false,
    isActive: false,
    options: [
      {
        id: '44444444-4444-4444-8444-444444444501',
        orderIndex: 0,
        label: 'Короткие ежедневные стендапы и общая доска задач',
        description: null,
        weights: [{ skillId: DIAGNOSTIC_DEMO_SKILLS[5].id, weight: 9, skillCode: 'TEAMWORK' }],
      },
      {
        id: '44444444-4444-4444-8444-444444444502',
        orderIndex: 1,
        label: 'Совместный разбор технических решений перед релизом',
        description: null,
        weights: [{ skillId: DIAGNOSTIC_DEMO_SKILLS[5].id, weight: 6, skillCode: 'TEAMWORK' }],
      },
    ],
    createdAt: '2026-09-03T09:00:00.000Z',
    updatedAt: '2026-11-15T09:00:00.000Z',
  },
];

const INITIAL_DEMO_LEGAL_DOCUMENTS: readonly AdminLegalDocumentItem[] = [
  {
    id: '55555555-5555-4555-8555-555555555501',
    type: 'PRIVACY_POLICY',
    version: '2.0',
    title: 'Политика обработки данных платформы ГУАП',
    friendlyTypeLabel: 'Политика обработки данных',
    contentMarkdown: [
      '# Политика обработки данных',
      '',
      'Мы бережно храним сведения, которые школьники, родители и представители колледжей указывают в личном кабинете сервиса «Карьерный навигатор ГУАП».',
      '',
      '## Какие данные используются',
      '- Имя, электронная почта и выбранная роль участника.',
      '- Результаты профориентационной диагностики и сохранённые интересы.',
      '- Заявки на профориентационные мероприятия и образовательные программы.',
      '',
      'Доступ к данным имеют только уполномоченные сотрудники платформы, а участник может в любой момент запросить обновление или удаление профиля.',
    ].join('\n'),
    isCurrent: true,
    effectiveFrom: '2026-09-01T09:00:00.000Z',
    publishedAt: '2026-09-01T09:00:00.000Z',
    signaturesCount: 1184,
    createdAt: '2026-09-01T09:00:00.000Z',
    updatedAt: '2026-09-01T09:00:00.000Z',
  },
  {
    id: '55555555-5555-4555-8555-555555555502',
    type: 'TERMS_OF_USE',
    version: '2.0',
    title: 'Условия использования платформы «Карьерный навигатор ГУАП»',
    friendlyTypeLabel: 'Условия использования платформы',
    contentMarkdown: [
      '# Условия использования платформы',
      '',
      'Платформа помогает школьникам 8–11 классов исследовать инженерные и цифровые специальности, проходить адаптивную диагностику и планировать поступление.',
      '',
      '## Правила работы с сервисом',
      '- Участники указывают достоверные контактные данные при записи на очные мероприятия.',
      '- Материалы диагностики и рекомендации носят информационный и профориентационный характер.',
      '- Образовательные организации своевременно актуализируют сведения о приёмных кампаниях.',
    ].join('\n'),
    isCurrent: true,
    effectiveFrom: '2026-09-01T09:00:00.000Z',
    publishedAt: '2026-09-01T09:00:00.000Z',
    signaturesCount: 1184,
    createdAt: '2026-09-01T09:00:00.000Z',
    updatedAt: '2026-09-01T09:00:00.000Z',
  },
  {
    id: '55555555-5555-4555-8555-555555555503',
    type: 'MINOR_DATA_CONSENT',
    version: '1.4',
    title: 'Согласие родителя на участие школьника в профориентации',
    friendlyTypeLabel: 'Согласие родителя на участие школьника',
    contentMarkdown: [
      '# Согласие родителя на участие школьника',
      '',
      'Родитель или законный представитель подтверждает участие школьника в профориентационной диагностике, просмотр рекомендаций по траекториям обучения и запись на дни открытых дверей ГУАП.',
      '',
      'Родитель получает доступ к сводке результатов диагностики и может в любой момент отозвать согласие в настройках семейного кабинета.',
    ].join('\n'),
    isCurrent: true,
    effectiveFrom: '2026-09-15T10:00:00.000Z',
    publishedAt: '2026-09-15T10:00:00.000Z',
    signaturesCount: 794,
    createdAt: '2026-09-15T10:00:00.000Z',
    updatedAt: '2026-09-15T10:00:00.000Z',
  },
  {
    id: '55555555-5555-4555-8555-555555555504',
    type: 'AI_PROCESSING_NOTICE',
    version: '1.2',
    title: 'Уведомление об использовании ИИ-помощника',
    friendlyTypeLabel: 'Уведомление об использовании ИИ-помощника',
    contentMarkdown: [
      '# Уведомление об использовании ИИ-помощника',
      '',
      'Встроенный ИИ-консультант помогает разбираться в направлениях подготовки, сравнивать программы колледжей и вузов и подбирать учебные проекты.',
      '',
      '## Важные ограничения',
      '- Ответы формируются автоматически на основе каталога программ и профиля интересов.',
      '- Персональные контакты участника не передаются во внешние модели.',
      '- Итоговые правила приёма всегда уточняются в приёмной комиссии ГУАП.',
    ].join('\n'),
    isCurrent: true,
    effectiveFrom: '2026-10-01T08:00:00.000Z',
    publishedAt: '2026-10-01T08:00:00.000Z',
    signaturesCount: 912,
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: '55555555-5555-4555-8555-555555555505',
    type: 'PRIVACY_POLICY',
    version: '1.0',
    title: 'Политика обработки данных (редакция 2025)',
    friendlyTypeLabel: 'Политика обработки данных',
    contentMarkdown: [
      '# Политика обработки данных (архивная редакция 2025)',
      '',
      'Предыдущая редакция правил хранения и защиты сведений участников профориентационной платформы ГУАП.',
    ].join('\n'),
    isCurrent: false,
    effectiveFrom: '2025-09-01T09:00:00.000Z',
    publishedAt: '2025-09-01T09:00:00.000Z',
    signaturesCount: 412,
    createdAt: '2025-09-01T09:00:00.000Z',
    updatedAt: '2026-09-01T09:00:00.000Z',
  },
  {
    id: '55555555-5555-4555-8555-555555555506',
    type: 'TERMS_OF_USE',
    version: '1.0',
    title: 'Условия использования платформы (редакция 2025)',
    friendlyTypeLabel: 'Условия использования платформы',
    contentMarkdown: [
      '# Условия использования платформы (архивная редакция 2025)',
      '',
      'Базовая редакция пользовательских правил сервиса для пилотного запуска в школах Санкт-Петербурга.',
    ].join('\n'),
    isCurrent: false,
    effectiveFrom: '2025-09-01T09:00:00.000Z',
    publishedAt: '2025-09-01T09:00:00.000Z',
    signaturesCount: 389,
    createdAt: '2025-09-01T09:00:00.000Z',
    updatedAt: '2026-09-01T09:00:00.000Z',
  },
];

function cloneDemoOrganizations(): AdminOrganizationItem[] {
  return INITIAL_DEMO_ORGANIZATIONS.map((org) => ({ ...org }));
}

function cloneDemoUsers(): AdminUserItem[] {
  return INITIAL_DEMO_USERS.map((user) => ({ ...user }));
}

function cloneDemoDiagnosticQuestion(question: AdminDiagnosticQuestion): AdminDiagnosticQuestion {
  return {
    ...question,
    options: question.options.map((option) => ({
      ...option,
      weights: option.weights.map((weight) => ({ ...weight })),
    })),
  };
}

function cloneDemoDiagnosticQuestions(): AdminDiagnosticQuestion[] {
  return INITIAL_DEMO_DIAGNOSTIC_QUESTIONS.map(cloneDemoDiagnosticQuestion);
}

function cloneDemoLegalDocuments(): AdminLegalDocumentItem[] {
  return INITIAL_DEMO_LEGAL_DOCUMENTS.map((doc) => ({ ...doc }));
}

let demoOrganizations: AdminOrganizationItem[] = cloneDemoOrganizations();
let demoUsers: AdminUserItem[] = cloneDemoUsers();
let demoDiagnosticQuestions: AdminDiagnosticQuestion[] = cloneDemoDiagnosticQuestions();
let demoLegalDocuments: AdminLegalDocumentItem[] = cloneDemoLegalDocuments();
let demoQuestionSeq = 100;
let demoLegalDocSeq = 100;

const INITIAL_DEMO_BLOCKED_USERS_COUNT = INITIAL_DEMO_USERS.filter((u) => u.isBlocked).length;

function computeDemoOrganizationCounts(): AdminOrganizationsCounts {
  return {
    all: demoOrganizations.length,
    pending: demoOrganizations.filter((item) => item.verificationStatus === 'PENDING').length,
    approved: demoOrganizations.filter((item) => item.verificationStatus === 'APPROVED').length,
    rejected: demoOrganizations.filter((item) => item.verificationStatus === 'REJECTED').length,
  };
}

function computeDemoUserCountsByRole(): AdminUsersCountsByRole {
  return {
    ALL: demoUsers.length,
    STUDENT: demoUsers.filter((item) => item.role === 'STUDENT').length,
    PARENT: demoUsers.filter((item) => item.role === 'PARENT').length,
    ORG_MEMBER: demoUsers.filter((item) => item.role === 'ORG_MEMBER').length,
    PLATFORM_ADMIN: demoUsers.filter((item) => item.role === 'PLATFORM_ADMIN').length,
  };
}

function computeDemoUserCountsByStatus(): AdminUsersCountsByStatus {
  const blocked = demoUsers.filter((item) => item.isBlocked).length;
  return {
    ALL: demoUsers.length,
    ACTIVE: demoUsers.length - blocked,
    BLOCKED: blocked,
  };
}

export function resetDemoAdminState(): void {
  demoOrganizations = cloneDemoOrganizations();
  demoUsers = cloneDemoUsers();
  demoDiagnosticQuestions = cloneDemoDiagnosticQuestions();
  demoLegalDocuments = cloneDemoLegalDocuments();
  demoQuestionSeq = 100;
  demoLegalDocSeq = 100;
}

export const adminDemoData = {
  getDashboard(): AdminDashboard {
    const counts = computeDemoOrganizationCounts();
    const blockedDelta =
      demoUsers.filter((item) => item.isBlocked).length - INITIAL_DEMO_BLOCKED_USERS_COUNT;
    return {
      generatedAt: new Date().toISOString(),
      users: {
        total: 1248,
        active: Math.max(0, 1236 - blockedDelta),
        blocked: Math.max(0, 12 + blockedDelta),
        byRole: {
          STUDENT: 842,
          PARENT: 318,
          ORG_MEMBER: 81,
          PLATFORM_ADMIN: 7,
        },
        activeStudents: 794,
      },
      organizations: {
        total: counts.all,
        pending: counts.pending,
        approved: counts.approved,
        rejected: counts.rejected,
      },
      ai: {
        totalRequests: 4820,
        requestsLast7Days: 612,
        avgLatencyMs: 640,
        fallbackRatePercent: 2.4,
        errorCount: 5,
      },
      content: {
        diagnosticQuestionsCount: demoDiagnosticQuestions.length,
        activeLegalDocumentsCount: demoLegalDocuments.filter((doc) => doc.isCurrent).length,
      },
      audit: {
        totalLast24h: 184,
        criticalLast24h: 1,
      },
      sessionTtlMinutes: DEFAULT_OPERATOR_TTL_MINUTES,
    };
  },

  listOrganizations(params: AdminOrganizationsListParams = {}): AdminOrganizationsList {
    const query = params.search?.trim().toLowerCase() ?? '';
    const page = params.page && params.page > 0 ? params.page : 1;
    const pageSize = params.pageSize && params.pageSize > 0 ? params.pageSize : 20;

    const counts = computeDemoOrganizationCounts();

    const filtered = demoOrganizations.filter((org) => {
      if (params.status && org.verificationStatus !== params.status) return false;
      if (!query) return true;
      return (
        org.shortName.toLowerCase().includes(query) ||
        org.fullName.toLowerCase().includes(query) ||
        org.inn.toLowerCase().includes(query) ||
        org.city.toLowerCase().includes(query)
      );
    });

    const start = (page - 1) * pageSize;
    return {
      items: filtered.slice(start, start + pageSize).map((item) => ({ ...item })),
      total: filtered.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
      counts,
    };
  },

  approveOrganization(id: string): AdminOrganizationMutationResult {
    const index = demoOrganizations.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error('Организация не найдена');
    }
    const existing = demoOrganizations[index];
    if (!existing) {
      throw new Error('Организация не найдена');
    }
    const now = new Date().toISOString();
    const updated: AdminOrganizationItem = {
      ...existing,
      verificationStatus: 'APPROVED',
      verifiedAt: now,
      rejectionReason: null,
      updatedAt: now,
    };
    demoOrganizations[index] = updated;
    return {
      ...updated,
      counts: computeDemoOrganizationCounts(),
    };
  },

  rejectOrganization(id: string, reason: string): AdminOrganizationMutationResult {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      throw new Error('Укажите причину отклонения (не менее 3 символов)');
    }
    const index = demoOrganizations.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error('Организация не найдена');
    }
    const existing = demoOrganizations[index];
    if (!existing) {
      throw new Error('Организация не найдена');
    }
    const now = new Date().toISOString();
    const updated: AdminOrganizationItem = {
      ...existing,
      verificationStatus: 'REJECTED',
      verifiedAt: null,
      rejectionReason: trimmedReason,
      updatedAt: now,
    };
    demoOrganizations[index] = updated;
    return {
      ...updated,
      counts: computeDemoOrganizationCounts(),
    };
  },

  listUsers(params: AdminUsersListParams = {}): AdminUsersList {
    const query = params.search?.trim().toLowerCase() ?? '';
    const page = params.page && params.page > 0 ? params.page : 1;
    const pageSize = params.pageSize && params.pageSize > 0 ? params.pageSize : 20;

    const countsByRole = computeDemoUserCountsByRole();
    const countsByStatus = computeDemoUserCountsByStatus();

    const filtered = demoUsers.filter((user) => {
      if (params.role && user.role !== params.role) return false;
      if (params.status === 'ACTIVE' && user.isBlocked) return false;
      if (params.status === 'BLOCKED' && !user.isBlocked) return false;
      if (!query) return true;
      return (
        user.fullName.toLowerCase().includes(query) || user.email.toLowerCase().includes(query)
      );
    });

    const total = filtered.length;
    const totalPages = total === 0 ? 1 : Math.ceil(total / pageSize);
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;

    return {
      items: filtered.slice(start, start + pageSize).map((item) => ({ ...item })),
      total,
      page: safePage,
      pageSize,
      totalPages,
      countsByRole,
      countsByStatus,
    };
  },

  updateUserStatus(
    id: string,
    status: 'ACTIVE' | 'SUSPENDED',
    _reason?: string,
  ): AdminUserStatusMutationResult {
    const index = demoUsers.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error('Пользователь не найден');
    }
    const existing = demoUsers[index];
    if (!existing) {
      throw new Error('Пользователь не найден');
    }

    const currentUser = useAuthStore.getState().user;
    if (
      currentUser &&
      (currentUser.id === existing.id ||
        currentUser.email.trim().toLowerCase() === existing.email.trim().toLowerCase())
    ) {
      throw new Error('Нельзя изменить статус собственной учётной записи администратора');
    }

    const updated: AdminUserItem = {
      ...existing,
      status,
      isBlocked: status !== 'ACTIVE',
    };
    demoUsers[index] = updated;

    return {
      ...updated,
      countsByStatus: computeDemoUserCountsByStatus(),
    };
  },

  listDiagnosticQuestions(
    params: AdminDiagnosticQuestionsListParams = {},
  ): AdminDiagnosticQuestionsList {
    const query = params.search?.trim().toLowerCase() ?? '';
    const counts = computeDiagnosticCounts(demoDiagnosticQuestions);
    const tracks = extractDistinctTracks(demoDiagnosticQuestions);

    const filtered = demoDiagnosticQuestions
      .filter((question) => {
        if (params.diagnosticId && question.diagnosticId !== params.diagnosticId) return false;
        if (params.phase && question.phase !== params.phase) return false;
        if (params.category && question.category !== params.category) return false;
        if (params.track && question.track !== params.track) return false;
        const activeFilter = params.isActive ?? params.isPublished;
        if (activeFilter !== undefined && question.isPublished !== activeFilter) return false;
        if (!query) return true;
        return (
          question.prompt.toLowerCase().includes(query) ||
          question.code.toLowerCase().includes(query) ||
          question.track.toLowerCase().includes(query) ||
          (question.caseContext?.toLowerCase().includes(query) ?? false)
        );
      })
      .sort((a, b) => a.orderIndex - b.orderIndex);

    const page = params.page && params.page > 0 ? params.page : 1;
    const limit = params.limit && params.limit > 0 ? params.limit : 200;
    const start = (page - 1) * limit;

    return {
      items: filtered.slice(start, start + limit).map(cloneDemoDiagnosticQuestion),
      total: filtered.length,
      page,
      limit,
      counts,
      tracks,
      skills: DIAGNOSTIC_DEMO_SKILLS.map((skill) => ({ ...skill })),
      diagnosticId: demoDiagnosticQuestions[0]?.diagnosticId ?? DEMO_DIAGNOSTIC_ID,
    };
  },

  createDiagnosticQuestion(dto: CreateDiagnosticQuestionInput): AdminDiagnosticQuestion {
    demoQuestionSeq += 1;
    const now = new Date().toISOString();
    const skillMeta = DIAGNOSTIC_DEMO_SKILLS.find((skill) => skill.id === dto.primarySkillId);
    const phase = dto.phase ?? resolvePhaseFromCategory(dto.category);
    const isPublished = dto.isPublished ?? dto.isActive ?? true;
    const nextOrderIndex =
      dto.orderIndex ??
      demoDiagnosticQuestions.reduce((max, item) => Math.max(max, item.orderIndex), 0) + 1;
    const created: AdminDiagnosticQuestion = {
      id: `33333333-3333-4333-8333-${String(demoQuestionSeq).padStart(12, '0')}`,
      code: formatQuestionCode(nextOrderIndex),
      diagnosticId: dto.diagnosticId || DEMO_DIAGNOSTIC_ID,
      orderIndex: nextOrderIndex,
      category: dto.category,
      phase,
      type: dto.type,
      prompt: dto.prompt.trim(),
      track:
        dto.track?.trim() ||
        skillMeta?.category ||
        DIAGNOSTIC_CATEGORY_TRACK_FALLBACK[dto.category],
      caseContext: dto.caseContext?.trim() || null,
      scaleMin: dto.scaleMin ?? null,
      scaleMax: dto.scaleMax ?? null,
      scaleMinLabel: dto.scaleMinLabel?.trim() || null,
      scaleMaxLabel: dto.scaleMaxLabel?.trim() || null,
      primarySkillId: dto.primarySkillId ?? null,
      primarySkillCode: skillMeta?.code ?? null,
      primarySkillName: skillMeta?.name ?? null,
      isPublished,
      isActive: isPublished,
      options: (dto.options ?? []).map((opt, index) => ({
        id: `44444444-4444-4444-8444-${String(demoQuestionSeq * 10 + index).padStart(12, '0')}`,
        orderIndex: opt.orderIndex,
        label: opt.label.trim(),
        description: opt.description?.trim() || null,
        weights: (opt.weights ?? []).map((weight) => {
          const wSkill = DIAGNOSTIC_DEMO_SKILLS.find(
            (item) => item.id === weight.skillId || item.code === weight.skillCode,
          );
          return {
            skillId: weight.skillId ?? wSkill?.id ?? DIAGNOSTIC_DEMO_SKILLS[0]!.id,
            weight: weight.weight,
            skillCode: weight.skillCode ?? wSkill?.code ?? null,
            skillName: wSkill?.name ?? null,
          };
        }),
      })),
      createdAt: now,
      updatedAt: now,
    };
    demoDiagnosticQuestions = [...demoDiagnosticQuestions, created];
    return cloneDemoDiagnosticQuestion(created);
  },

  updateDiagnosticQuestion(
    id: string,
    dto: UpdateDiagnosticQuestionInput,
  ): AdminDiagnosticQuestion {
    const index = demoDiagnosticQuestions.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error('Вопрос диагностики не найден');
    }
    const existing = demoDiagnosticQuestions[index];
    if (!existing) {
      throw new Error('Вопрос диагностики не найден');
    }

    const nextCategory = dto.category ?? existing.category;
    const nextPhase = dto.phase ?? resolvePhaseFromCategory(nextCategory);
    const nextOrderIndex = dto.orderIndex ?? existing.orderIndex;
    const nextPublished = dto.isPublished ?? dto.isActive ?? existing.isPublished;
    const nextSkillId =
      dto.primarySkillId !== undefined ? dto.primarySkillId : existing.primarySkillId;
    const skillMeta = DIAGNOSTIC_DEMO_SKILLS.find((skill) => skill.id === nextSkillId);

    const updated: AdminDiagnosticQuestion = {
      ...existing,
      code: formatQuestionCode(nextOrderIndex),
      orderIndex: nextOrderIndex,
      category: nextCategory,
      phase: nextPhase,
      type: dto.type ?? existing.type,
      prompt: dto.prompt !== undefined ? dto.prompt.trim() : existing.prompt,
      track:
        dto.track?.trim() ||
        skillMeta?.category ||
        existing.track ||
        DIAGNOSTIC_CATEGORY_TRACK_FALLBACK[nextCategory],
      caseContext:
        dto.caseContext !== undefined ? dto.caseContext?.trim() || null : existing.caseContext,
      scaleMin: dto.scaleMin !== undefined ? dto.scaleMin : existing.scaleMin,
      scaleMax: dto.scaleMax !== undefined ? dto.scaleMax : existing.scaleMax,
      scaleMinLabel:
        dto.scaleMinLabel !== undefined
          ? dto.scaleMinLabel?.trim() || null
          : existing.scaleMinLabel,
      scaleMaxLabel:
        dto.scaleMaxLabel !== undefined
          ? dto.scaleMaxLabel?.trim() || null
          : existing.scaleMaxLabel,
      primarySkillId: nextSkillId,
      primarySkillCode: skillMeta?.code ?? (nextSkillId ? existing.primarySkillCode : null),
      primarySkillName: skillMeta?.name ?? (nextSkillId ? existing.primarySkillName : null),
      isPublished: nextPublished,
      isActive: nextPublished,
      options:
        dto.options !== undefined
          ? dto.options.map((opt, optIdx) => ({
              ...(opt.id ? { id: opt.id } : {}),
              orderIndex: opt.orderIndex ?? optIdx,
              label: opt.label.trim(),
              description: opt.description?.trim() || null,
              weights: (opt.weights ?? []).map((weight) => {
                const wSkill = DIAGNOSTIC_DEMO_SKILLS.find(
                  (item) => item.id === weight.skillId || item.code === weight.skillCode,
                );
                return {
                  skillId: weight.skillId ?? wSkill?.id ?? DIAGNOSTIC_DEMO_SKILLS[0]!.id,
                  weight: weight.weight,
                  skillCode: weight.skillCode ?? wSkill?.code ?? null,
                  skillName: wSkill?.name ?? null,
                };
              }),
            }))
          : existing.options,
      updatedAt: new Date().toISOString(),
    };

    demoDiagnosticQuestions[index] = updated;
    return cloneDemoDiagnosticQuestion(updated);
  },

  deleteDiagnosticQuestion(id: string): AdminDiagnosticDeleteResult {
    const exists = demoDiagnosticQuestions.some((item) => item.id === id);
    if (!exists) {
      throw new Error('Вопрос диагностики не найден');
    }
    demoDiagnosticQuestions = demoDiagnosticQuestions.filter((item) => item.id !== id);
    return { deleted: true, id, counts: computeDiagnosticCounts(demoDiagnosticQuestions) };
  },

  importDiagnosticQuestions(payload: ImportDiagnosticQuestionsInput): AdminDiagnosticImportResult {
    const createdItems: AdminDiagnosticQuestion[] = [];
    for (const question of payload.questions) {
      const created = this.createDiagnosticQuestion({
        ...question,
        diagnosticId: payload.diagnosticId || DEMO_DIAGNOSTIC_ID,
      });
      createdItems.push(created);
    }
    return {
      importedCount: createdItems.length,
      updatedCount: 0,
      questionIds: createdItems.map((item) => item.id),
      items: createdItems,
      counts: computeDiagnosticCounts(demoDiagnosticQuestions),
    };
  },

  listLegalDocuments(): AdminLegalDocumentsList {
    const items = demoLegalDocuments.map((doc) => ({ ...doc }));
    return {
      items,
      ...computeLegalDocumentsSummary(items),
    };
  },

  publishLegalVersion(dto: PublishLegalVersionInput): AdminLegalDocumentItem {
    const trimmedVersion = dto.version.trim();
    const cleanedTitle = sanitizeLegalCopy(dto.title);
    const cleanedContent = sanitizeLegalCopy(dto.contentMarkdown);

    if (!trimmedVersion) {
      throw new Error('Укажите номер версии документа');
    }
    if (cleanedTitle.length < 2) {
      throw new Error('Укажите понятное название документа (минимум 2 символа)');
    }
    if (cleanedContent.length < 10) {
      throw new Error('Текст документа должен содержать минимум 10 символов');
    }

    demoLegalDocSeq += 1;
    const now = new Date().toISOString();
    const effectiveFrom = dto.effectiveFrom?.trim() || now;

    demoLegalDocuments = demoLegalDocuments.map((item) =>
      item.type === dto.type && item.isCurrent
        ? { ...item, isCurrent: false, updatedAt: now }
        : item,
    );

    const created: AdminLegalDocumentItem = {
      id: `55555555-5555-4555-8555-${String(demoLegalDocSeq).padStart(12, '0')}`,
      type: dto.type,
      version: trimmedVersion,
      title: cleanedTitle,
      friendlyTypeLabel: ADMIN_LEGAL_DOCUMENT_TYPE_LABELS[dto.type],
      contentMarkdown: cleanedContent,
      isCurrent: true,
      effectiveFrom,
      publishedAt: now,
      signaturesCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    demoLegalDocuments = [created, ...demoLegalDocuments];
    return { ...created };
  },

  getAiMonitor(days = 7): AdminAiMonitor {
    const safeDays = Math.min(30, Math.max(1, Math.round(days)));
    const now = Date.now();
    const dailyRequests = buildDemoAiDailyRequests();

    const providers: AdminAiProviderItem[] = [
      {
        id: 'openai',
        name: 'OpenAI',
        status: 'ACTIVE',
        configured: true,
        model: 'gpt-4o-mini',
        requestsCount: 398,
        avgLatencyMs: 615,
        errorRatePercent: 0.8,
      },
      {
        id: 'gemini',
        name: 'Gemini',
        status: 'ACTIVE',
        configured: true,
        model: 'gemini-2.0-flash',
        requestsCount: 164,
        avgLatencyMs: 540,
        errorRatePercent: 1.2,
      },
      {
        id: 'gigachat',
        name: 'GigaChat',
        status: 'NOT_CONFIGURED',
        configured: false,
        model: 'GigaChat-2-Pro',
        requestsCount: 0,
        avgLatencyMs: 0,
        errorRatePercent: 0,
      },
      {
        id: 'mock',
        name: 'Local/Mock',
        status: 'FALLBACK_ONLY',
        configured: true,
        model: 'navi-local-rules-v2',
        requestsCount: 50,
        avgLatencyMs: 42,
        errorRatePercent: 0,
      },
    ];

    const recentRequests: AdminAiRecentRequest[] = [
      {
        id: 'ai-req-001',
        createdAt: new Date(now - 8 * 60_000).toISOString(),
        scenario: 'NAVI_CHAT',
        provider: 'openai',
        model: 'gpt-4o-mini',
        status: 'SUCCESS',
        fallbackUsed: false,
        promptTokens: 540,
        completionTokens: 312,
        totalTokens: 852,
        latencyMs: 584,
        actorLabel: 'Школьник · А. Смирнова',
        errorSummary: null,
      },
      {
        id: 'ai-req-002',
        createdAt: new Date(now - 23 * 60_000).toISOString(),
        scenario: 'ASSIGNMENT_GRADING',
        provider: 'gemini',
        model: 'gemini-2.0-flash',
        status: 'SUCCESS',
        fallbackUsed: false,
        promptTokens: 1120,
        completionTokens: 465,
        totalTokens: 1585,
        latencyMs: 690,
        actorLabel: 'Школьник · Д. Орлов',
        errorSummary: null,
      },
      {
        id: 'ai-req-003',
        createdAt: new Date(now - 47 * 60_000).toISOString(),
        scenario: 'NAVI_CHAT',
        provider: 'mock',
        model: 'navi-local-rules-v2',
        status: 'FALLBACK',
        fallbackUsed: true,
        promptTokens: 310,
        completionTokens: 185,
        totalTokens: 495,
        latencyMs: 48,
        actorLabel: 'Школьник · М. Козлов',
        errorSummary:
          'Превышено время ожидания основного шлюза; ответ сформирован резервным контуром',
      },
      {
        id: 'ai-req-004',
        createdAt: new Date(now - 95 * 60_000).toISOString(),
        scenario: 'MEMORY_SUMMARY',
        provider: 'openai',
        model: 'gpt-4o-mini',
        status: 'SUCCESS',
        fallbackUsed: false,
        promptTokens: 890,
        completionTokens: 210,
        totalTokens: 1100,
        latencyMs: 610,
        actorLabel: 'Системная задача «Нави»',
        errorSummary: null,
      },
      {
        id: 'ai-req-005',
        createdAt: new Date(now - 160 * 60_000).toISOString(),
        scenario: 'ASSIGNMENT_GRADING',
        provider: 'gemini',
        model: 'gemini-2.0-flash',
        status: 'ERROR',
        fallbackUsed: false,
        promptTokens: 980,
        completionTokens: 0,
        totalTokens: 980,
        latencyMs: 4120,
        actorLabel: 'Школьник · Е. Лебедева',
        errorSummary:
          'Код ответа 429 от внешнего провайдера: временное ограничение частоты запросов',
      },
      {
        id: 'ai-req-006',
        createdAt: new Date(now - 245 * 60_000).toISOString(),
        scenario: 'NAVI_CHAT',
        provider: 'openai',
        model: 'gpt-4o-mini',
        status: 'SUCCESS',
        fallbackUsed: false,
        promptTokens: 430,
        completionTokens: 274,
        totalTokens: 704,
        latencyMs: 530,
        actorLabel: 'Школьник · И. Морозов',
        errorSummary: null,
      },
    ];

    return {
      generatedAt: new Date(now).toISOString(),
      periodDays: safeDays,
      kpi: {
        totalRequests: 612,
        avgLatencyMs: 640,
        fallbackRatePercent: 2.4,
        errorCount: 5,
        totalTokens: 486240,
      },
      providers,
      dailyRequests,
      recentRequests,
    };
  },

  listAuditLogs(params: AdminAuditLogsListParams = {}): AdminAuditLogsList {
    const allLogs = buildDemoAuditLogs();
    const period: AdminAuditPeriod = params.period ?? 'ALL';
    const category: AdminAuditCategoryFilter = params.category ?? 'ALL';
    const query = params.search?.trim().toLowerCase() ?? '';
    const page = params.page && params.page > 0 ? params.page : 1;
    const pageSize = params.pageSize && params.pageSize > 0 ? params.pageSize : 25;
    const now = Date.now();

    const baseFiltered = allLogs.filter((item) => {
      if (period !== 'ALL') {
        const cutoff = now - AUDIT_PERIOD_MS[period];
        const ts = Date.parse(item.createdAt);
        if (!Number.isFinite(ts) || ts < cutoff) return false;
      }
      if (params.severity && item.severity !== params.severity) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        item.action,
        item.actionLabel,
        item.categoryLabel,
        item.actorName,
        item.actorEmail ?? '',
        item.actorRole ?? '',
        item.ipAddress ?? '',
        item.targetType ?? '',
        item.targetId ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });

    const countsByCategory: AdminAuditCountsByCategory = {
      ALL: baseFiltered.length,
      AUTH: 0,
      ORGANIZATIONS: 0,
      CONTENT: 0,
      DOCUMENTS: 0,
      ADMIN: 0,
    };
    for (const item of baseFiltered) {
      countsByCategory[item.category] += 1;
    }

    const categoryFiltered =
      category === 'ALL' ? baseFiltered : baseFiltered.filter((item) => item.category === category);

    const total = categoryFiltered.length;
    const totalPages = total === 0 ? 1 : Math.ceil(total / pageSize);
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;

    return {
      items: categoryFiltered.slice(start, start + pageSize).map((item) => ({
        ...item,
        details: { ...item.details },
      })),
      total,
      page: safePage,
      pageSize,
      totalPages,
      countsByCategory,
    };
  },
};

export const adminRepository = {
  async getDashboard(signal?: AbortSignal): Promise<AdminDashboard> {
    return apiClient.request('/admin/dashboard', adminDashboardSchema, { signal });
  },

  async listOrganizations(
    params: AdminOrganizationsListParams = {},
    signal?: AbortSignal,
  ): Promise<AdminOrganizationsList> {
    const trimmedSearch = params.search?.trim();
    return apiClient.request('/admin/organizations', adminOrganizationsListSchema, {
      query: {
        status: params.status,
        search: trimmedSearch ? trimmedSearch : undefined,
        page: params.page,
        pageSize: params.pageSize,
      },
      signal,
    });
  },

  async approveOrganization(
    id: string,
    comment?: string,
    demo?: boolean,
  ): Promise<AdminOrganizationMutationResult> {
    if (demo) {
      return adminDemoData.approveOrganization(id);
    }
    const trimmedComment = comment?.trim();
    const payload = await apiClient.request(
      `/admin/organizations/${id}/approve`,
      adminOrganizationMutationResponseSchema,
      {
        method: 'POST',
        body: trimmedComment ? { comment: trimmedComment } : {},
      },
    );
    return normalizeOrganizationMutationResponse(payload);
  },

  async rejectOrganization(
    id: string,
    reason: string,
    demo?: boolean,
  ): Promise<AdminOrganizationMutationResult> {
    const trimmedReason = reason.trim();
    if (demo) {
      return adminDemoData.rejectOrganization(id, trimmedReason);
    }
    const payload = await apiClient.request(
      `/admin/organizations/${id}/reject`,
      adminOrganizationMutationResponseSchema,
      {
        method: 'POST',
        body: { reason: trimmedReason },
      },
    );
    return normalizeOrganizationMutationResponse(payload);
  },

  async listUsers(
    params: AdminUsersListParams = {},
    signal?: AbortSignal,
  ): Promise<AdminUsersList> {
    const trimmedSearch = params.search?.trim();
    return apiClient.request('/admin/users', adminUsersListSchema, {
      query: {
        search: trimmedSearch ? trimmedSearch : undefined,
        role: params.role,
        status: params.status,
        page: params.page,
        pageSize: params.pageSize,
      },
      signal,
    });
  },

  async updateUserStatus(
    id: string,
    status: 'ACTIVE' | 'SUSPENDED',
    reason?: string,
    demo?: boolean,
  ): Promise<AdminUserStatusMutationResult> {
    const trimmedReason = reason?.trim();
    if (demo) {
      return adminDemoData.updateUserStatus(id, status, trimmedReason || undefined);
    }
    const payload = await apiClient.request(
      `/admin/users/${id}/status`,
      adminUserStatusMutationResponseSchema,
      {
        method: 'PATCH',
        body: {
          status,
          ...(trimmedReason ? { reason: trimmedReason } : {}),
        },
      },
    );
    return normalizeUserStatusMutationResponse(payload);
  },

  async listDiagnosticQuestions(
    params: AdminDiagnosticQuestionsListParams = {},
    signal?: AbortSignal,
  ): Promise<AdminDiagnosticQuestionsList> {
    const requestedLimit = params.limit ?? 200;
    const requestedPage = params.page;
    const trimmedSearch = params.search?.trim();

    const fetchPage = async (pageNumber: number) => {
      const activeFlag = params.isActive ?? params.isPublished;
      return apiClient.request(
        '/admin/diagnostic-questions',
        diagnosticQuestionsListResponseSchema,
        {
          query: {
            diagnosticId: params.diagnosticId,
            phase: params.phase,
            category: params.category,
            track: params.track,
            search: trimmedSearch ? trimmedSearch : undefined,
            isPublished: activeFlag !== undefined ? String(activeFlag) : undefined,
            isActive: activeFlag !== undefined ? String(activeFlag) : undefined,
            page: pageNumber,
            limit: requestedLimit,
          },
          signal,
        },
      );
    };

    const firstPayload = await fetchPage(requestedPage ?? 1);

    if (Array.isArray(firstPayload)) {
      const allRaw = [...firstPayload];
      if (!requestedPage && firstPayload.length >= requestedLimit) {
        for (let nextPage = 2; nextPage <= 5; nextPage += 1) {
          const batch = await fetchPage(nextPage);
          const batchItems = Array.isArray(batch)
            ? batch
            : 'items' in batch
              ? batch.items
              : batch.data;
          if (batchItems.length === 0) break;
          allRaw.push(...batchItems);
          if (batchItems.length < requestedLimit) break;
        }
      }
      const items = allRaw.map(normalizeDiagnosticQuestion);
      return {
        items,
        total: items.length,
        page: requestedPage ?? 1,
        limit: requestedLimit,
        counts: computeDiagnosticCounts(items),
        tracks: extractDistinctTracks(items),
        skills: [],
        diagnosticId: items[0]?.diagnosticId ?? null,
      };
    }

    if ('items' in firstPayload) {
      const allRaw = [...firstPayload.items];
      const serverTotal = firstPayload.total ?? firstPayload.totalItems ?? allRaw.length;
      const pageSize = firstPayload.limit ?? firstPayload.pageSize ?? requestedLimit;
      if (!requestedPage && allRaw.length < serverTotal && allRaw.length >= pageSize) {
        const maxPages = Math.min(5, Math.ceil(serverTotal / pageSize));
        for (let nextPage = 2; nextPage <= maxPages; nextPage += 1) {
          const batch = await fetchPage(nextPage);
          const batchItems = Array.isArray(batch)
            ? batch
            : 'items' in batch
              ? batch.items
              : batch.data;
          if (batchItems.length === 0) break;
          allRaw.push(...batchItems);
        }
      }
      const items = allRaw.map(normalizeDiagnosticQuestion);
      const tracks =
        firstPayload.tracks && firstPayload.tracks.length > 0
          ? firstPayload.tracks
          : firstPayload.domains && firstPayload.domains.length > 0
            ? firstPayload.domains
            : extractDistinctTracks(items);
      return {
        items,
        total: serverTotal,
        page: firstPayload.page ?? requestedPage ?? 1,
        limit: pageSize,
        counts: firstPayload.counts ?? computeDiagnosticCounts(items),
        tracks,
        skills: firstPayload.skills ?? [],
        diagnosticId:
          firstPayload.defaultDiagnosticId ??
          firstPayload.diagnosticId ??
          items[0]?.diagnosticId ??
          null,
      };
    }

    const items = firstPayload.data.map(normalizeDiagnosticQuestion);
    return {
      items,
      total: firstPayload.meta?.total ?? items.length,
      page: firstPayload.meta?.page ?? requestedPage ?? 1,
      limit: firstPayload.meta?.limit ?? requestedLimit,
      counts: computeDiagnosticCounts(items),
      tracks: extractDistinctTracks(items),
      skills: [],
      diagnosticId: items[0]?.diagnosticId ?? null,
    };
  },

  async createDiagnosticQuestion(
    dto: CreateDiagnosticQuestionInput,
    demo?: boolean,
  ): Promise<AdminDiagnosticQuestion> {
    if (demo) {
      return adminDemoData.createDiagnosticQuestion(dto);
    }
    const body = {
      ...(dto.diagnosticId ? { diagnosticId: dto.diagnosticId } : {}),
      ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
      category: dto.category,
      phase: dto.phase ?? resolvePhaseFromCategory(dto.category),
      type: dto.type,
      prompt: dto.prompt.trim(),
      ...(dto.track?.trim() ? { track: dto.track.trim() } : {}),
      caseContext: dto.caseContext?.trim() || null,
      scaleMin: dto.scaleMin ?? null,
      scaleMax: dto.scaleMax ?? null,
      scaleMinLabel: dto.scaleMinLabel?.trim() || null,
      scaleMaxLabel: dto.scaleMaxLabel?.trim() || null,
      primarySkillId: dto.primarySkillId ?? null,
      isPublished: dto.isPublished,
      isActive: dto.isPublished,
      ...(dto.options && dto.options.length > 0 ? { options: dto.options } : {}),
    };
    const payload = await apiClient.request(
      '/admin/diagnostic-questions',
      diagnosticQuestionMutationResponseSchema,
      {
        method: 'POST',
        body,
      },
    );
    return normalizeDiagnosticQuestion(payload);
  },

  async updateDiagnosticQuestion(
    id: string,
    dto: UpdateDiagnosticQuestionInput,
    demo?: boolean,
  ): Promise<AdminDiagnosticQuestion> {
    if (demo) {
      return adminDemoData.updateDiagnosticQuestion(id, dto);
    }
    const body = {
      ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
      ...(dto.category !== undefined ? { category: dto.category } : {}),
      ...(dto.phase !== undefined ? { phase: dto.phase } : {}),
      ...(dto.type !== undefined ? { type: dto.type } : {}),
      ...(dto.prompt !== undefined ? { prompt: dto.prompt.trim() } : {}),
      ...(dto.track !== undefined ? { track: dto.track.trim() } : {}),
      ...(dto.caseContext !== undefined ? { caseContext: dto.caseContext?.trim() || null } : {}),
      ...(dto.scaleMin !== undefined ? { scaleMin: dto.scaleMin } : {}),
      ...(dto.scaleMax !== undefined ? { scaleMax: dto.scaleMax } : {}),
      ...(dto.scaleMinLabel !== undefined
        ? { scaleMinLabel: dto.scaleMinLabel?.trim() || null }
        : {}),
      ...(dto.scaleMaxLabel !== undefined
        ? { scaleMaxLabel: dto.scaleMaxLabel?.trim() || null }
        : {}),
      ...(dto.primarySkillId !== undefined ? { primarySkillId: dto.primarySkillId } : {}),
      ...(dto.isPublished !== undefined
        ? { isPublished: dto.isPublished, isActive: dto.isPublished }
        : {}),
      ...(dto.options !== undefined ? { options: dto.options } : {}),
    };
    const payload = await apiClient.request(
      `/admin/diagnostic-questions/${id}`,
      diagnosticQuestionMutationResponseSchema,
      {
        method: 'PATCH',
        body,
      },
    );
    return normalizeDiagnosticQuestion(payload);
  },

  async deleteDiagnosticQuestion(id: string, demo?: boolean): Promise<AdminDiagnosticDeleteResult> {
    if (demo) {
      return adminDemoData.deleteDiagnosticQuestion(id);
    }
    return apiClient.request(
      `/admin/diagnostic-questions/${id}`,
      deleteDiagnosticQuestionResponseSchema,
      {
        method: 'DELETE',
      },
    );
  },

  async importDiagnosticQuestions(
    payload: ImportDiagnosticQuestionsInput,
    demo?: boolean,
  ): Promise<AdminDiagnosticImportResult> {
    if (demo) {
      return adminDemoData.importDiagnosticQuestions(payload);
    }
    const body = {
      ...(payload.diagnosticId ? { diagnosticId: payload.diagnosticId } : {}),
      questions: payload.questions.map((q) => ({
        orderIndex: q.orderIndex,
        category: q.category,
        phase: q.phase ?? resolvePhaseFromCategory(q.category),
        type: q.type,
        prompt: q.prompt.trim(),
        ...(q.track?.trim() ? { track: q.track.trim() } : {}),
        caseContext: q.caseContext?.trim() || null,
        scaleMin: q.scaleMin ?? null,
        scaleMax: q.scaleMax ?? null,
        scaleMinLabel: q.scaleMinLabel?.trim() || null,
        scaleMaxLabel: q.scaleMaxLabel?.trim() || null,
        primarySkillId: q.primarySkillId ?? null,
        isPublished: q.isPublished,
        isActive: q.isPublished,
        ...(q.options && q.options.length > 0 ? { options: q.options } : {}),
      })),
    };
    const response = await apiClient.request(
      '/admin/diagnostic-questions/import',
      importDiagnosticQuestionsResponseSchema,
      {
        method: 'POST',
        body,
      },
    );
    return {
      importedCount: response.importedCount,
      updatedCount: response.updatedCount ?? 0,
      questionIds: response.questionIds ?? [],
      items: response.items?.map(normalizeDiagnosticQuestion),
      counts: response.counts,
    };
  },

  async listLegalDocuments(signal?: AbortSignal): Promise<AdminLegalDocumentsList> {
    const payload = await apiClient.request(
      '/admin/legal-versions',
      legalDocumentsListResponseSchema,
      { signal },
    );
    return normalizeLegalDocumentsListResponse(payload);
  },

  async publishLegalVersion(
    dto: PublishLegalVersionInput,
    demo?: boolean,
  ): Promise<AdminLegalDocumentItem> {
    const cleanedTitle = sanitizeLegalCopy(dto.title) || ADMIN_LEGAL_DOCUMENT_TYPE_LABELS[dto.type];
    const cleanedContent = sanitizeLegalCopy(dto.contentMarkdown);

    if (demo) {
      return adminDemoData.publishLegalVersion({
        ...dto,
        title: cleanedTitle,
        contentMarkdown: cleanedContent,
      });
    }

    const body = {
      type: dto.type,
      version: dto.version.trim(),
      title: cleanedTitle,
      contentMarkdown: cleanedContent,
      ...(dto.effectiveFrom?.trim() ? { effectiveFrom: dto.effectiveFrom.trim() } : {}),
    };

    const payload = await apiClient.request(
      '/admin/legal-versions',
      publishLegalVersionResponseSchema,
      {
        method: 'POST',
        body,
      },
    );
    return normalizePublishLegalVersionResponse(payload);
  },

  async getAiMonitor(days = 7, signal?: AbortSignal): Promise<AdminAiMonitor> {
    const safeDays = Math.min(30, Math.max(1, Math.round(days)));
    const payload = await apiClient.request('/admin/ai/monitor', adminAiMonitorResponseSchema, {
      query: { days: safeDays },
      signal,
    });
    return sanitizeAdminAiMonitor(payload);
  },

  async listAuditLogs(
    params: AdminAuditLogsListParams = {},
    signal?: AbortSignal,
  ): Promise<AdminAuditLogsList> {
    const trimmedSearch = params.search?.trim();
    const payload = await apiClient.request('/admin/audit-logs', adminAuditLogsListResponseSchema, {
      query: {
        category: params.category && params.category !== 'ALL' ? params.category : undefined,
        search: trimmedSearch ? trimmedSearch : undefined,
        period: params.period && params.period !== 'ALL' ? params.period : undefined,
        severity: params.severity,
        page: params.page,
        pageSize: params.pageSize,
      },
      signal,
    });
    return sanitizeAdminAuditLogsList(payload);
  },

  async exportAllAuditLogs(
    params: Omit<AdminAuditLogsListParams, 'page' | 'pageSize'> = {},
    demo?: boolean,
    signal?: AbortSignal,
    options?: { batchSize?: number; maxPages?: number },
  ): Promise<{ items: AdminAuditLogItem[]; total: number; truncated: boolean }> {
    const batchSize = Math.max(1, Math.min(200, options?.batchSize ?? 200));
    const maxPages =
      options?.maxPages !== undefined ? Math.max(1, Math.floor(options.maxPages)) : undefined;
    const collected: AdminAuditLogItem[] = [];
    let currentPage = 1;
    let totalPages = 1;
    let total = 0;

    while (currentPage <= totalPages && (maxPages === undefined || currentPage <= maxPages)) {
      const pageResult = demo
        ? adminDemoData.listAuditLogs({
            ...params,
            page: currentPage,
            pageSize: batchSize,
          })
        : await this.listAuditLogs(
            {
              ...params,
              page: currentPage,
              pageSize: batchSize,
            },
            signal,
          );
      total = Math.max(total, pageResult.total);
      collected.push(...pageResult.items);
      totalPages = Math.max(1, pageResult.totalPages);
      if (pageResult.items.length === 0) break;
      currentPage += 1;
    }

    const expectedTotal = Math.max(total, collected.length);
    const truncated =
      (maxPages !== undefined && currentPage <= totalPages) || collected.length < expectedTotal;

    return {
      items: collected,
      total: expectedTotal,
      truncated,
    };
  },

  async extendOperatorSession(): Promise<AdminSessionExtension> {
    const authState = useAuthStore.getState();
    const fallbackExpiresAt = new Date(
      Date.now() + DEFAULT_OPERATOR_TTL_MINUTES * 60_000,
    ).toISOString();

    if (authState.session?.source === 'mock') {
      return {
        extended: true,
        sessionTtlMinutes: DEFAULT_OPERATOR_TTL_MINUTES,
        expiresAt: fallbackExpiresAt,
      };
    }

    // Route manual extension through apiClient's single-flight refresh lock so it never races background 401 rotation.
    const refreshed = await apiClient.refreshSession();
    const sessionTtlMinutes = refreshed.idleTimeoutMinutes ?? DEFAULT_OPERATOR_TTL_MINUTES;
    const expiresAt =
      refreshed.sessionExpiresAt ?? new Date(Date.now() + sessionTtlMinutes * 60_000).toISOString();

    const latestAuthState = useAuthStore.getState();
    if (
      latestAuthState.user &&
      latestAuthState.session &&
      refreshed.user &&
      refreshed.user.id === latestAuthState.user.id
    ) {
      const updatedUser = {
        ...latestAuthState.user,
        ...(refreshed.user.fullName ? { fullName: refreshed.user.fullName } : {}),
        ...(refreshed.user.email ? { email: refreshed.user.email } : {}),
      };
      useAuthStore.setState({
        user: updatedUser,
        sessionExpiresAt: expiresAt,
        session: {
          ...latestAuthState.session,
          user: updatedUser,
          expiresAt,
        },
      });
    }

    return {
      extended: true,
      sessionTtlMinutes,
      expiresAt,
    };
  },
};
