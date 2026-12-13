import { ApiError } from '@career-nav/api-contracts';
import {
  calculateSpecialtyMatches,
  evaluateAdaptiveStep,
  getSoftSkillLevelLabel,
  scoreDiagnosticAttempt,
} from '@career-nav/domain';
import type {
  AdaptiveQuestionStage,
  Diagnostic,
  DiagnosticAnswer,
  DiagnosticAttempt,
  DiagnosticQuestion,
  DiagnosticResult,
  HardSkill,
  SoftSkill,
  SoftSkillLevelLabel,
  Specialty,
  SpecialtyMatch,
} from '@career-nav/shared-types';
import { z } from 'zod';
import { env } from '@/config/env';
import { useAuthStore } from '@/store/authStore';
import { apiClient } from './apiClient';
import { normalizeCertificateGpa } from './studentRepository';

export const diagnosticsQueryKeys = {
  hub: ['student', 'diagnostics', 'hub'] as const,
  active: ['student', 'diagnostics', 'active'] as const,
  attempt: ['student', 'diagnostics', 'attempt'] as const,
  latestResult: ['student', 'diagnostics', 'result', 'latest'] as const,
  result: (id: string) => ['student', 'diagnostics', 'result', id] as const,
  skills: ['student', 'diagnostics', 'skills'] as const,
  specialties: ['student', 'diagnostics', 'specialties'] as const,
  trials: (skill?: string) => ['student', 'diagnostics', 'trials', skill ?? 'all'] as const,
} as const;

export interface DiagnosticAxisScore {
  label: string;
  score: number;
  category?: string;
}

export interface EnrichedDiagnosticResult extends DiagnosticResult {
  confidencePercent: number;
  directionScores: DiagnosticAxisScore[];
  specialtyScores: Array<{
    specialtyId: string;
    code: string;
    title: string;
    matchScore: number;
    matchingSkills: string[];
    gapSkills: string[];
  }>;
}

export interface DiagnosticHubSummary {
  diagnostic: Diagnostic;
  questions: DiagnosticQuestion[];
  attempt: DiagnosticAttempt | null;
  latestResult: EnrichedDiagnosticResult | null;
}

export interface SkillSpecialtyTag {
  code: string;
  title: string;
}

export interface StudentSkillItem {
  id: string;
  code?: string;
  name: string;
  kind: 'HARD' | 'SOFT';
  category: string;
  score: number;
  levelLabel: SoftSkillLevelLabel;
  description?: string;
  specialtyTags: SkillSpecialtyTag[];
}

export interface StudentSkillsProfileData {
  hasProfile: boolean;
  updatedAt: string | null;
  lastResultId: string | null;
  dominantTracks: string[];
  hardSkills: StudentSkillItem[];
  softSkills: StudentSkillItem[];
}

export interface RecommendedTrialItem {
  id: string;
  title: string;
  shortDescription: string;
  organizationName: string;
  format: 'ONLINE' | 'OFFLINE';
  durationHours: number;
  skillTags: string[];
  skillCodes: string[];
  specialtyCodes: string[];
}

export interface RunnerDraftSnapshot {
  attemptId: string;
  historyIds: string[];
  cursor: number;
  draftAnswers: Record<string, DiagnosticAnswer>;
  updatedAt: string;
}

const RUNNER_DRAFT_PREFIX = 'cn_diagnostic_draft_v1:';

const apiSkillInfoSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  kind: z.enum(['HARD', 'SOFT']),
  category: z.string(),
});

const apiActiveDiagnosticResponseSchema = z.object({
  diagnostic: z.object({
    id: z.string(),
    slug: z.string().optional(),
    title: z.string(),
    description: z.string().nullable().optional(),
    methodologySummary: z.string().nullable().optional(),
    estimatedMinutes: z.number().optional(),
    version: z.string().optional(),
    questionCount: z.number().optional(),
  }),
  questions: z.array(
    z.object({
      id: z.string(),
      diagnosticId: z.string(),
      orderIndex: z.number(),
      category: z.enum(['CORE', 'CROSS', 'SPECIALTY_DEEP', 'SOFT_SKILL']),
      type: z.enum(['SINGLE', 'MULTI', 'SCALE', 'CASE', 'SCENARIO']),
      prompt: z.string(),
      caseContext: z.string().nullable().optional(),
      scaleMin: z.number().nullable().optional(),
      scaleMax: z.number().nullable().optional(),
      scaleMinLabel: z.string().nullable().optional(),
      scaleMaxLabel: z.string().nullable().optional(),
      primarySkill: apiSkillInfoSchema.nullable().optional(),
      options: z
        .array(
          z.object({
            id: z.string(),
            orderIndex: z.number().optional(),
            label: z.string(),
            description: z.string().nullable().optional(),
            weights: z
              .array(
                z.object({
                  skillCode: z.string(),
                  skillName: z.string(),
                  weight: z.number(),
                }),
              )
              .optional(),
          }),
        )
        .optional(),
    }),
  ),
});

const apiAnswerSchema = z.object({
  questionId: z.string(),
  selectedOptionIds: z.unknown().optional(),
  scaleValue: z.number().nullable().optional(),
  answeredAt: z.string().optional(),
});

const apiAttemptSchema = z.object({
  id: z.string(),
  diagnosticId: z.string(),
  studentId: z.string(),
  status: z.enum(['IN_PROGRESS', 'PAUSED', 'PROCESSING', 'COMPLETED']),
  currentQuestionIndex: z.number().optional(),
  startedAt: z.string(),
  pausedAt: z.string().nullable().optional(),
  completedAt: z.string().nullable().optional(),
  answers: z.array(apiAnswerSchema).optional(),
});

const apiNullableAttemptSchema = apiAttemptSchema.nullable();

const apiResultSchema = z.object({
  id: z.string(),
  attemptId: z.string(),
  studentId: z.string(),
  summary: z.string(),
  scoresSnapshot: z.record(z.unknown()).nullable().optional(),
  dominantTracks: z.array(z.string()).nullable().optional(),
  recommendedSpecialtyIds: z.array(z.string()).nullable().optional(),
  recommendedTrialIds: z.array(z.string()).nullable().optional(),
  calculatedAt: z.string(),
});

const apiSkillTagSchema = z.object({
  code: z.string(),
  title: z.string(),
});

const apiSkillsResponseSchema = z.object({
  hasProfile: z.boolean(),
  studentId: z.string().optional(),
  lastResultId: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  dominantTracks: z.array(z.string()).optional(),
  hardSkills: z
    .array(
      z.object({
        id: z.string(),
        code: z.string().optional(),
        name: z.string(),
        category: z.string().optional(),
        score: z.number(),
        levelLabel: z.enum(['Базовый', 'Уверенный', 'Высокий']).optional(),
        specialtyTags: z.array(apiSkillTagSchema).optional(),
      }),
    )
    .optional(),
  softSkills: z
    .array(
      z.object({
        id: z.string(),
        code: z.string().optional(),
        name: z.string(),
        category: z.string().optional(),
        score: z.number(),
        levelLabel: z.enum(['Базовый', 'Уверенный', 'Высокий']).optional(),
        description: z.string().optional(),
        specialtyTags: z.array(apiSkillTagSchema).optional(),
      }),
    )
    .optional(),
});

const apiSpecialtyItemSchema = z.object({
  id: z.string(),
  code: z.string(),
  title: z.string(),
  level: z.string().optional(),
  directionName: z.string().nullable().optional(),
  durationYears: z.number().optional(),
  keySkills: z.unknown().optional(),
  organization: z
    .object({
      id: z.string().optional(),
      shortName: z.string().nullable().optional(),
      fullName: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  passingScores: z
    .array(
      z.object({
        year: z.number(),
        baseGrade: z.string(),
        fundingType: z.string(),
        passingScore: z.number(),
        placesCount: z.number().optional(),
      }),
    )
    .optional(),
});

const apiSpecialtiesResponseSchema = z.union([
  z.array(apiSpecialtyItemSchema),
  z.object({
    items: z.array(apiSpecialtyItemSchema).optional(),
    data: z.array(apiSpecialtyItemSchema).optional(),
  }),
]);

const apiTrialItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  shortDescription: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  format: z.string().optional(),
  deliveryFormat: z.string().optional(),
  durationHours: z.number().optional(),
  estimatedHours: z.number().optional(),
  skillTags: z.unknown().optional(),
  organization: z
    .object({
      shortName: z.string().nullable().optional(),
      fullName: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  courseSpecialties: z
    .array(
      z.object({
        specialty: z.object({ code: z.string() }).optional(),
      }),
    )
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
});

const apiTrialsResponseSchema = z.union([
  z.array(apiTrialItemSchema),
  z.object({
    items: z.array(apiTrialItemSchema).optional(),
    data: z.array(apiTrialItemSchema).optional(),
  }),
]);

const DB_SKILL_CODE_TO_DIRECTION: Record<string, string> = {
  PROG: 'it_dev',
  ALGO: 'it_dev',
  DATA_AI: 'it_dev',
  CYBERSEC: 'cyber',
  MATH_LOGIC: 'networks',
  AERO_NAV: 'embedded',
  EMBEDDED: 'robotics',
  UX_PRODUCT: 'quality',
};

export const SKILL_CODE_LABELS: Record<string, string> = {
  PROG: 'Программирование и разработка ПО',
  ALGO: 'Алгоритмы и системная архитектура',
  CYBERSEC: 'Информационная безопасность',
  DATA_AI: 'Анализ данных и искусственный интеллект',
  EMBEDDED: 'Встраиваемые системы и робототехника',
  AERO_NAV: 'Аэрокосмические системы и навигация',
  UX_PRODUCT: 'Продуктовый дизайн и проектирование интерфейсов',
  MATH_LOGIC: 'Математическое моделирование и логика',
  TEAMWORK: 'Командное взаимодействие',
  ANALYTICAL: 'Критическое и аналитическое мышление',
  COMMUNICATION: 'Деловая коммуникация и презентация',
  LEADERSHIP: 'Инициативность и лидерство',
  NETWORK: 'Компьютерные сети',
  PRACTICE: 'Лабораторная практика',
};

const SKILL_SYNONYM_TO_CODE: Record<string, string> = {
  'алгоритмы и программирование': 'PROG',
  'программирование и разработка по': 'PROG',
  'алгоритмы и системная архитектура': 'ALGO',
  'системное проектирование': 'ALGO',
  'информационная безопасность': 'CYBERSEC',
  'телекоммуникации и сети': 'CYBERSEC',
  'анализ данных и ии': 'DATA_AI',
  'анализ данных и искусственный интеллект': 'DATA_AI',
  'встраиваемые системы и робототехника': 'EMBEDDED',
  'мехатроника и робототехника': 'EMBEDDED',
  'аэрокосмические системы и навигация': 'AERO_NAV',
  'электроника и навигация': 'AERO_NAV',
  'продуктовый дизайн и проектирование интерфейсов': 'UX_PRODUCT',
  'управление качеством': 'UX_PRODUCT',
  'математическое моделирование и логика': 'MATH_LOGIC',
  'командное взаимодействие': 'TEAMWORK',
  'командная работа': 'TEAMWORK',
  'критическое и аналитическое мышление': 'ANALYTICAL',
  'аналитическое мышление': 'ANALYTICAL',
  'деловая коммуникация и презентация': 'COMMUNICATION',
  'инициативность и лидерство': 'LEADERSHIP',
};

export function formatSkillTagLabel(rawTag: string): string {
  const trimmed = rawTag.trim();
  if (!trimmed) return '';
  return SKILL_CODE_LABELS[trimmed.toUpperCase()] ?? trimmed;
}

export function resolveSkillCode(rawSkill: string): string | undefined {
  const trimmed = rawSkill.trim();
  if (!trimmed) return undefined;
  const upper = trimmed.toUpperCase();
  if (SKILL_CODE_LABELS[upper]) return upper;
  const lower = trimmed.toLowerCase();
  if (SKILL_SYNONYM_TO_CODE[lower]) return SKILL_SYNONYM_TO_CODE[lower];
  for (const [synonym, code] of Object.entries(SKILL_SYNONYM_TO_CODE)) {
    if (lower.includes(synonym) || synonym.includes(lower)) {
      return code;
    }
  }
  return undefined;
}

const SKILL_NAME_TO_SPECIALTIES: Record<string, readonly SkillSpecialtyTag[]> = {
  'алгоритмы и программирование': [
    { code: '09.02.07', title: 'Информационные системы и программирование' },
    { code: '10.02.05', title: 'Информационная безопасность АС' },
  ],
  'программирование и разработка по': [
    { code: '09.02.07', title: 'Информационные системы и программирование' },
  ],
  'системное проектирование': [
    { code: '09.02.07', title: 'Информационные системы и программирование' },
    { code: '09.02.06', title: 'Сетевое и системное администрирование' },
  ],
  'анализ данных и ии': [
    { code: '09.02.07', title: 'Информационные системы и программирование' },
    { code: '27.02.07', title: 'Управление качеством продукции' },
  ],
  'информационная безопасность': [
    { code: '10.02.05', title: 'Информационная безопасность АС' },
    { code: '09.02.06', title: 'Сетевое и системное администрирование' },
  ],
  'телекоммуникации и сети': [
    { code: '09.02.06', title: 'Сетевое и системное администрирование' },
    { code: '10.02.05', title: 'Информационная безопасность АС' },
  ],
  'электроника и навигация': [
    { code: '11.02.16', title: 'Монтаж и ремонт электронных приборов' },
    { code: '15.02.10', title: 'Мехатроника и робототехника' },
  ],
  'мехатроника и робототехника': [
    { code: '15.02.10', title: 'Мехатроника и робототехника' },
    { code: '11.02.16', title: 'Монтаж и ремонт электронных приборов' },
  ],
  'управление качеством': [
    { code: '27.02.07', title: 'Управление качеством продукции' },
    { code: '09.02.07', title: 'Информационные системы и программирование' },
  ],
  'командная работа': [
    { code: '09.02.07', title: 'Информационные системы и программирование' },
    { code: '27.02.07', title: 'Управление качеством продукции' },
  ],
  'аналитическое мышление': [
    { code: '10.02.05', title: 'Информационная безопасность АС' },
    { code: '09.02.07', title: 'Информационные системы и программирование' },
  ],
};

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

function mapDbCategoryToAdaptiveStage(
  category: 'CORE' | 'CROSS' | 'SPECIALTY_DEEP' | 'SOFT_SKILL',
): AdaptiveQuestionStage {
  if (category === 'CROSS') return 'CLARIFYING';
  return category;
}

function resolveDirectionFromDbSkill(skillCode?: string, skillName?: string): string | undefined {
  if (skillCode) {
    const mapped = DB_SKILL_CODE_TO_DIRECTION[skillCode.toUpperCase()];
    if (mapped) return mapped;
  }
  const lower = (skillName ?? '').toLowerCase();
  if (lower.includes('программир') || lower.includes('алгоритм') || lower.includes('данн')) {
    return 'it_dev';
  }
  if (lower.includes('безопасн')) return 'cyber';
  if (lower.includes('сет') || lower.includes('телеком') || lower.includes('математ')) {
    return 'networks';
  }
  if (lower.includes('робот') || lower.includes('мехатрон')) return 'robotics';
  if (lower.includes('электрон') || lower.includes('навигац') || lower.includes('аэро')) {
    return 'embedded';
  }
  if (lower.includes('качеств') || lower.includes('дизайн') || lower.includes('продукт')) {
    return 'quality';
  }
  return undefined;
}

function mapApiAttempt(raw: z.infer<typeof apiAttemptSchema>): DiagnosticAttempt {
  return {
    id: raw.id,
    diagnosticId: raw.diagnosticId,
    studentId: raw.studentId,
    status: raw.status,
    currentQuestionIndex: raw.currentQuestionIndex ?? 0,
    startedAt: raw.startedAt,
    pausedAt: raw.pausedAt ?? undefined,
    completedAt: raw.completedAt ?? undefined,
    answers: (raw.answers ?? []).map((ans) => ({
      questionId: ans.questionId,
      selectedOptionIds: Array.isArray(ans.selectedOptionIds)
        ? toStringArray(ans.selectedOptionIds)
        : undefined,
      scaleValue: ans.scaleValue ?? undefined,
      answeredAt: ans.answeredAt ?? raw.startedAt,
    })),
  };
}

function mapApiResult(raw: z.infer<typeof apiResultSchema>): EnrichedDiagnosticResult {
  const snapshot = raw.scoresSnapshot ?? {};
  const rawHard = Array.isArray(snapshot.hardSkillScores) ? snapshot.hardSkillScores : [];
  const rawSoft = Array.isArray(snapshot.softSkillScores) ? snapshot.softSkillScores : [];
  const rawDirections = Array.isArray(snapshot.directionScores) ? snapshot.directionScores : [];
  const rawSpecialties = Array.isArray(snapshot.specialtyScores) ? snapshot.specialtyScores : [];

  const hardSkills: HardSkill[] = rawHard
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id:
        typeof item.skillId === 'string'
          ? item.skillId
          : typeof item.id === 'string'
            ? item.id
            : `hard_${idx + 1}`,
      name: typeof item.name === 'string' ? item.name : `Компетенция ${idx + 1}`,
      score: typeof item.score === 'number' ? Math.round(item.score) : 0,
      category: typeof item.category === 'string' ? item.category : 'Инженерная компетенция',
    }));

  const softSkills: SoftSkill[] = rawSoft
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const score = typeof item.score === 'number' ? Math.round(item.score) : 0;
      const name = typeof item.name === 'string' ? item.name : `Гибкий навык ${idx + 1}`;
      const label =
        item.levelLabel === 'Высокий' ||
        item.levelLabel === 'Уверенный' ||
        item.levelLabel === 'Базовый'
          ? item.levelLabel
          : getSoftSkillLevelLabel(score);
      return {
        id:
          typeof item.skillId === 'string'
            ? item.skillId
            : typeof item.id === 'string'
              ? item.id
              : `soft_${idx + 1}`,
        name,
        score,
        levelLabel: label,
        description:
          typeof item.description === 'string'
            ? item.description
            : `Уровень проявленности компетенции «${name}» по итогам диагностики.`,
      };
    });

  const directionScores: DiagnosticAxisScore[] = rawDirections
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      label: typeof item.direction === 'string' ? item.direction : 'Направление',
      score: typeof item.score === 'number' ? Math.round(item.score) : 0,
    }));

  const fallbackAxes =
    directionScores.length > 0
      ? directionScores
      : hardSkills.slice(0, 6).map((skill) => ({
          label: skill.name,
          score: skill.score,
          category: skill.category,
        }));

  const specialtyScores = rawSpecialties
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      specialtyId: typeof item.specialtyId === 'string' ? item.specialtyId : '',
      code: typeof item.code === 'string' ? item.code : '',
      title: typeof item.title === 'string' ? item.title : '',
      matchScore: typeof item.matchScore === 'number' ? Math.round(item.matchScore) : 0,
      matchingSkills: toStringArray(item.matchingSkills),
      gapSkills: toStringArray(item.gapSkills),
    }))
    .filter((item) => item.specialtyId.length > 0);

  const sortedScores = [...fallbackAxes].sort((a, b) => b.score - a.score);
  const top1 = sortedScores[0]?.score ?? 75;
  const top2 = sortedScores[1]?.score ?? 60;
  const confidencePercent = Math.min(
    98,
    Math.max(72, Math.round(74 + Math.max(0, top1 - top2) * 0.65)),
  );

  const dominantTracks =
    raw.dominantTracks && raw.dominantTracks.length > 0
      ? raw.dominantTracks
      : fallbackAxes.slice(0, 3).map((axis) => axis.label);

  return {
    id: raw.id,
    attemptId: raw.attemptId,
    studentId: raw.studentId,
    summary: raw.summary,
    skillProfile: {
      studentId: raw.studentId,
      updatedAt: raw.calculatedAt,
      hardSkills,
      softSkills,
      dominantTracks,
    },
    recommendedSpecialtyIds: raw.recommendedSpecialtyIds ?? [],
    recommendedTrialIds: raw.recommendedTrialIds ?? [],
    calculatedAt: raw.calculatedAt,
    confidencePercent,
    directionScores: fallbackAxes,
    specialtyScores,
  };
}

// ============================================================================
// Mock Data (GUAP College SPO Adaptive Diagnostics + Specialties + Trials)
// ============================================================================

const MOCK_DIAGNOSTIC_ID = 'diag-guap-adaptive-2026';

const MOCK_DIAGNOSTIC: Diagnostic = {
  id: MOCK_DIAGNOSTIC_ID,
  title: 'Адаптивная профориентация Колледжа ГУАП',
  description:
    'Интеллектуальный подбор вопросов под ваши ответы: система определяет ведущий инженерно-цифровой профиль и рассчитывает совпадение со специальностями СПО ГУАП.',
  methodologySummary:
    'Адаптивная модель оценки по 6 направлениям Колледжа (ФПТИ) СПО ГУАП и ключевым гибким навыкам.',
  estimatedMinutes: 8,
  questionCount: 16,
  version: '3.0',
};

export const ADAPTIVE_MOCK_QUESTIONS: readonly DiagnosticQuestion[] = [
  {
    id: 'aq-core-1',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 1,
    type: 'SINGLE',
    adaptiveStage: 'CORE',
    targetDirections: ['it_dev', 'cyber', 'networks', 'embedded', 'robotics', 'quality'],
    prompt: 'Какая задача в командном технологическом проекте привлекает вас сильнее всего?',
    skillDomain: 'Алгоритмы и программирование',
    isPublished: true,
    options: [
      {
        id: 'aq-c1-it',
        label: 'Писать код, проектировать алгоритмы и веб-приложения',
        weightMap: { 'Алгоритмы и программирование': 35, 'Системное проектирование': 18 },
      },
      {
        id: 'aq-c1-cyber',
        label: 'Искать уязвимости, защищать серверы и расследовать киберинциденты',
        weightMap: { 'Информационная безопасность': 35 },
      },
      {
        id: 'aq-c1-net',
        label: 'Настраивать маршрутизаторы, серверы и корпоративные сети',
        weightMap: { 'Телекоммуникации и сети': 35 },
      },
      {
        id: 'aq-c1-emb',
        label: 'Собирать электронные платы, паять схемы и настраивать датчики',
        weightMap: { 'Электроника и навигация': 35 },
      },
    ],
  },
  {
    id: 'aq-core-2',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 2,
    type: 'MULTI',
    adaptiveStage: 'CORE',
    targetDirections: ['it_dev', 'cyber', 'networks', 'robotics', 'quality'],
    prompt: 'Какие направления хочется попробовать на практике в Колледже ГУАП (можно несколько)?',
    skillDomain: 'Системное проектирование',
    isPublished: true,
    options: [
      {
        id: 'aq-c2-it',
        label: 'Разработка ПО на Python/TypeScript и базы данных',
        weightMap: { 'Алгоритмы и программирование': 32, 'Системное проектирование': 18 },
      },
      {
        id: 'aq-c2-cyber',
        label: 'Киберполигон: защита данных и анализ сетевого трафика',
        weightMap: { 'Информационная безопасность': 34 },
      },
      {
        id: 'aq-c2-rob',
        label: 'Сборка и программирование робототехнических манипуляторов',
        weightMap: { 'Мехатроника и робототехника': 34 },
      },
      {
        id: 'aq-c2-qual',
        label: 'Контроль стандартов, тестирование и аудит качества изделий',
        weightMap: { 'Управление качеством': 34 },
      },
    ],
  },
  {
    id: 'aq-core-3',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 3,
    type: 'SINGLE',
    adaptiveStage: 'CORE',
    targetDirections: ['it_dev', 'cyber', 'networks', 'embedded'],
    prompt: 'Если в школьной лаборатории сломался стенд, с чего вы начнёте диагностику?',
    skillDomain: 'Алгоритмы и программирование',
    isPublished: true,
    options: [
      {
        id: 'aq-c3-it',
        label: 'Открою логи программы и найду ошибку в коде',
        weightMap: { 'Алгоритмы и программирование': 35 },
      },
      {
        id: 'aq-c3-cyber',
        label: 'Проверю права доступа, журнал событий и подозрительные подключения',
        weightMap: { 'Информационная безопасность': 35 },
      },
      {
        id: 'aq-c3-net',
        label: 'Проверю сетевые интерфейсы, IP-маршруты и коммутатор',
        weightMap: { 'Телекоммуникации и сети': 35 },
      },
      {
        id: 'aq-c3-emb',
        label: 'Возьму мультиметр и проверю питание, контакты и датчики',
        weightMap: { 'Электроника и навигация': 35 },
      },
    ],
  },
  {
    id: 'aq-core-4',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 4,
    type: 'CASE',
    adaptiveStage: 'CORE',
    targetDirections: ['it_dev', 'cyber', 'robotics', 'quality'],
    caseContext:
      'Команда колледжа готовит умную теплицу с датчиками, сервером телеметрии и мобильным экраном для выставки ГУАП.',
    prompt: 'Какую роль в этой команде вы выберете?',
    skillDomain: 'Анализ данных и ИИ',
    isPublished: true,
    options: [
      {
        id: 'aq-c4-it',
        label: 'Разработчик бэкенда и интерфейса отображения телеметрии',
        weightMap: { 'Алгоритмы и программирование': 32, 'Анализ данных и ИИ': 16 },
      },
      {
        id: 'aq-c4-cyber',
        label: 'Специалист по защите канала связи и авторизации устройств',
        weightMap: { 'Информационная безопасность': 35 },
      },
      {
        id: 'aq-c4-rob',
        label: 'Инженер приводов, микроконтроллера и автоматического полива',
        weightMap: { 'Мехатроника и робототехника': 35 },
      },
      {
        id: 'aq-c4-qual',
        label: 'Инженер по испытаниям, чек-листам надёжности и документации',
        weightMap: { 'Управление качеством': 35 },
      },
    ],
  },
  {
    id: 'aq-core-5',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 5,
    type: 'SINGLE',
    adaptiveStage: 'CORE',
    targetDirections: ['it_dev', 'cyber', 'networks', 'embedded', 'robotics', 'quality'],
    prompt: 'Какой результат работы приносит вам наибольшее удовлетворение?',
    skillDomain: 'Алгоритмы и программирование',
    isPublished: true,
    options: [
      {
        id: 'aq-c5-it',
        label: 'Запущенное приложение или алгоритм, работающий быстро и без багов',
        weightMap: { 'Алгоритмы и программирование': 35 },
      },
      {
        id: 'aq-c5-cyber',
        label: 'Успешно отражённая учебная атака и закрытая уязвимость',
        weightMap: { 'Информационная безопасность': 35 },
      },
      {
        id: 'aq-c5-net',
        label: 'Стабильно работающая сеть из десятков устройств без потерь пакетов',
        weightMap: { 'Телекоммуникации и сети': 35 },
      },
      {
        id: 'aq-c5-rob',
        label: 'Собранный механизм или робот, точно выполняющий команды',
        weightMap: { 'Мехатроника и робототехника': 35 },
      },
    ],
  },
  // CLARIFYING questions dynamically injected when Top-1 and Top-2 compete
  {
    id: 'aq-clar-it-cyber',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 6,
    type: 'SINGLE',
    adaptiveStage: 'CLARIFYING',
    targetDirections: ['it_dev', 'cyber'],
    prompt: 'Что вам ближе: создавать новый функционал программ или проверять системы на взлом?',
    skillDomain: 'Информационная безопасность',
    isPublished: true,
    options: [
      {
        id: 'aq-cl1-it',
        label: 'Создавать новые сервисы, API и алгоритмы обработки данных',
        weightMap: { 'Алгоритмы и программирование': 42 },
      },
      {
        id: 'aq-cl1-cyber',
        label: 'Проводить аудит безопасности, шифрование и мониторинг атак',
        weightMap: { 'Информационная безопасность': 42 },
      },
    ],
  },
  {
    id: 'aq-clar-it-net',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 7,
    type: 'SINGLE',
    adaptiveStage: 'CLARIFYING',
    targetDirections: ['it_dev', 'networks'],
    prompt: 'Выбирая практическое задание, на чём вы сосредоточитесь?',
    skillDomain: 'Телекоммуникации и сети',
    isPublished: true,
    options: [
      {
        id: 'aq-cl2-it',
        label: 'Написать код веб-сервиса и оптимизировать SQL-запросы',
        weightMap: { 'Алгоритмы и программирование': 42 },
      },
      {
        id: 'aq-cl2-net',
        label: 'Развернуть Linux-сервер, VPN, VLAN и балансировку трафика',
        weightMap: { 'Телекоммуникации и сети': 42 },
      },
    ],
  },
  {
    id: 'aq-clar-cyber-net',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 8,
    type: 'SINGLE',
    adaptiveStage: 'CLARIFYING',
    targetDirections: ['cyber', 'networks'],
    prompt: 'В работе с сетевой инфраструктурой что увлекает вас больше?',
    skillDomain: 'Информационная безопасность',
    isPublished: true,
    options: [
      {
        id: 'aq-cl3-cyber',
        label: 'Криптография, расследование инцидентов и защита периметра',
        weightMap: { 'Информационная безопасность': 42 },
      },
      {
        id: 'aq-cl3-net',
        label: 'Проектирование топологии сети, маршрутизация и отказоустойчивость',
        weightMap: { 'Телекоммуникации и сети': 42 },
      },
    ],
  },
  {
    id: 'aq-clar-emb-rob',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 9,
    type: 'SINGLE',
    adaptiveStage: 'CLARIFYING',
    targetDirections: ['embedded', 'robotics'],
    prompt: 'В инженерном кружке вы охотнее займётесь схемотехникой или движением робота?',
    skillDomain: 'Электроника и навигация',
    isPublished: true,
    options: [
      {
        id: 'aq-cl4-emb',
        label: 'Пайка печатных плат, осциллограф и диагностика электронных модулей',
        weightMap: { 'Электроника и навигация': 42 },
      },
      {
        id: 'aq-cl4-rob',
        label: 'Приводы, кинематика, автоматизация и программирование робота',
        weightMap: { 'Мехатроника и робототехника': 42 },
      },
    ],
  },
  {
    id: 'aq-clar-it-qual',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 10,
    type: 'SINGLE',
    adaptiveStage: 'CLARIFYING',
    targetDirections: ['it_dev', 'quality'],
    prompt: 'При выпуске цифрового продукта какая роль вам комфортнее?',
    skillDomain: 'Управление качеством',
    isPublished: true,
    options: [
      {
        id: 'aq-cl5-it',
        label: 'Разрабатывать архитектуру и реализовывать новые модули в коде',
        weightMap: { 'Алгоритмы и программирование': 42 },
      },
      {
        id: 'aq-cl5-qual',
        label: 'Выстраивать метрики качества, регламенты и контроль дефектов',
        weightMap: { 'Управление качеством': 42 },
      },
    ],
  },
  // SPECIALTY_DEEP confirmation questions
  {
    id: 'aq-deep-it',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 11,
    type: 'SCALE',
    adaptiveStage: 'SPECIALTY_DEEP',
    targetDirections: ['it_dev'],
    prompt: 'Насколько вам интересно ежедневно программировать и разбираться в сложных алгоритмах?',
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: 'Скорее редко',
    scaleMaxLabel: 'Очень интересно, готов заниматься каждый день',
    skillDomain: 'Алгоритмы и программирование',
    isPublished: true,
  },
  {
    id: 'aq-deep-cyber',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 12,
    type: 'SCALE',
    adaptiveStage: 'SPECIALTY_DEEP',
    targetDirections: ['cyber'],
    prompt:
      'Насколько вам интересны задачи информационной безопасности, анализа логов и криптографии?',
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: 'Минимальный интерес',
    scaleMaxLabel: 'Хочу развиваться именно в кибербезопасности',
    skillDomain: 'Информационная безопасность',
    isPublished: true,
  },
  {
    id: 'aq-deep-net',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 13,
    type: 'SCALE',
    adaptiveStage: 'SPECIALTY_DEEP',
    targetDirections: ['networks'],
    prompt:
      'Насколько вам комфортно работать с серверами, командной строкой Linux и сетевым оборудованием?',
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: 'Пока не пробовал',
    scaleMaxLabel: 'Очень увлекает сетевая инфраструктура',
    skillDomain: 'Телекоммуникации и сети',
    isPublished: true,
  },
  {
    id: 'aq-deep-emb',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 14,
    type: 'SCALE',
    adaptiveStage: 'SPECIALTY_DEEP',
    targetDirections: ['embedded'],
    prompt:
      'Насколько вам нравится собирать, тестировать и ремонтировать электронные приборы руками?',
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: 'Предпочитаю только софт',
    scaleMaxLabel: 'Обожаю работать с железом и приборами',
    skillDomain: 'Электроника и навигация',
    isPublished: true,
  },
  {
    id: 'aq-deep-rob',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 15,
    type: 'SCALE',
    adaptiveStage: 'SPECIALTY_DEEP',
    targetDirections: ['robotics'],
    prompt:
      'Насколько вам интересно проектировать роботов и автоматизированные мехатронные комплексы?',
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: 'Не очень близко',
    scaleMaxLabel: 'Главная мечта в инженерии',
    skillDomain: 'Мехатроника и робототехника',
    isPublished: true,
  },
  {
    id: 'aq-deep-qual',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 16,
    type: 'SCALE',
    adaptiveStage: 'SPECIALTY_DEEP',
    targetDirections: ['quality'],
    prompt:
      'Насколько вам нравится систематизировать процессы, проверять стандарты и улучшать качество?',
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: 'Редко этим занимаюсь',
    scaleMaxLabel: 'Сильная сторона — люблю порядок и точность',
    skillDomain: 'Управление качеством',
    isPublished: true,
  },
  // SOFT_SKILL calibration questions
  {
    id: 'aq-soft-1',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 17,
    type: 'SCALE',
    adaptiveStage: 'SOFT_SKILL',
    prompt: 'Насколько легко вы договариваетесь в команде и распределяете задачи на общем проекте?',
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: 'Проще работать в одиночку',
    scaleMaxLabel: 'Отлично координирую работу команды',
    skillDomain: 'Командная работа',
    isPublished: true,
  },
  {
    id: 'aq-soft-2',
    diagnosticId: MOCK_DIAGNOSTIC_ID,
    order: 18,
    type: 'SCALE',
    adaptiveStage: 'SOFT_SKILL',
    prompt: 'Насколько уверенно вы раскладываете сложную незнакомую задачу на понятные шаги?',
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: 'Нужна подробная инструкция',
    scaleMaxLabel: 'Быстро нахожу структуру и план действий',
    skillDomain: 'Аналитическое мышление',
    isPublished: true,
  },
];

const MOCK_SPECIALTIES: readonly Specialty[] = [
  {
    id: 'spec-09-02-07',
    code: '09.02.07',
    title: 'Информационные системы и программирование',
    level: 'SPO',
    organizationId: 'org-guap',
    organizationName: 'Колледж ГУАП',
    instituteName: 'Колледж (ФПТИ) СПО ГУАП',
    durationYears: 4,
    budgetPlaces: 75,
    paidSeats: 45,
    cutoffScoreLastYear: 4.68,
    cutoffPaidGpa: 3.85,
    admissionScale: 'COLLEGE_GPA',
    baseGrades: [9, 11],
    requiredExams: ['Конкурс аттестатов'],
    keySkills: ['Алгоритмы и программирование', 'Системное проектирование', 'Анализ данных и ИИ'],
    averageJuniorSalaryRub: 90000,
  },
  {
    id: 'spec-10-02-05',
    code: '10.02.05',
    title: 'Обеспечение информационной безопасности автоматизированных систем',
    level: 'SPO',
    organizationId: 'org-guap',
    organizationName: 'Колледж ГУАП',
    instituteName: 'Колледж (ФПТИ) СПО ГУАП',
    durationYears: 4,
    budgetPlaces: 50,
    paidSeats: 30,
    cutoffScoreLastYear: 4.62,
    cutoffPaidGpa: 3.8,
    admissionScale: 'COLLEGE_GPA',
    baseGrades: [9, 11],
    requiredExams: ['Конкурс аттестатов'],
    keySkills: ['Информационная безопасность', 'Телекоммуникации и сети', 'Аналитическое мышление'],
    averageJuniorSalaryRub: 95000,
  },
  {
    id: 'spec-09-02-06',
    code: '09.02.06',
    title: 'Сетевое и системное администрирование',
    level: 'SPO',
    organizationId: 'org-guap',
    organizationName: 'Колледж ГУАП',
    instituteName: 'Колледж (ФПТИ) СПО ГУАП',
    durationYears: 4,
    budgetPlaces: 50,
    paidSeats: 40,
    cutoffScoreLastYear: 4.54,
    cutoffPaidGpa: 3.75,
    admissionScale: 'COLLEGE_GPA',
    baseGrades: [9, 11],
    requiredExams: ['Конкурс аттестатов'],
    keySkills: ['Телекоммуникации и сети', 'Системное проектирование'],
    averageJuniorSalaryRub: 85000,
  },
  {
    id: 'spec-11-02-16',
    code: '11.02.16',
    title: 'Монтаж, техническое обслуживание и ремонт электронных приборов и устройств',
    level: 'SPO',
    organizationId: 'org-guap',
    organizationName: 'Колледж ГУАП',
    instituteName: 'Колледж (ФПТИ) СПО ГУАП',
    durationYears: 4,
    budgetPlaces: 50,
    paidSeats: 0,
    cutoffScoreLastYear: 4.42,
    cutoffPaidGpa: 3.65,
    admissionScale: 'COLLEGE_GPA',
    baseGrades: [9, 11],
    requiredExams: ['Конкурс аттестатов'],
    keySkills: ['Электроника и навигация', 'Аналитическое мышление'],
    averageJuniorSalaryRub: 82000,
  },
  {
    id: 'spec-15-02-10',
    code: '15.02.10',
    title: 'Мехатроника и робототехника (по отраслям)',
    level: 'SPO',
    organizationId: 'org-guap',
    organizationName: 'Колледж ГУАП',
    instituteName: 'Колледж (ФПТИ) СПО ГУАП',
    durationYears: 4,
    budgetPlaces: 40,
    paidSeats: 0,
    cutoffScoreLastYear: 4.5,
    cutoffPaidGpa: 3.7,
    admissionScale: 'COLLEGE_GPA',
    baseGrades: [9, 11],
    requiredExams: ['Конкурс аттестатов'],
    keySkills: ['Мехатроника и робототехника', 'Электроника и навигация'],
    averageJuniorSalaryRub: 88000,
  },
  {
    id: 'spec-27-02-07',
    code: '27.02.07',
    title: 'Управление качеством продукции, процессов и услуг',
    level: 'SPO',
    organizationId: 'org-guap',
    organizationName: 'Колледж ГУАП',
    instituteName: 'Колледж (ФПТИ) СПО ГУАП',
    durationYears: 4,
    budgetPlaces: 0,
    paidSeats: 35,
    cutoffScoreLastYear: 4.38,
    cutoffPaidGpa: 3.6,
    admissionScale: 'COLLEGE_GPA',
    baseGrades: [9, 11],
    requiredExams: ['Конкурс аттестатов'],
    keySkills: ['Управление качеством', 'Аналитическое мышление', 'Командная работа'],
    averageJuniorSalaryRub: 78000,
  },
];

const MOCK_TRIALS: readonly RecommendedTrialItem[] = [
  {
    id: 'trial-telemetry-dev',
    title: 'Профпроба: Инженер-разработчик систем телеметрии ГУАП',
    shortDescription:
      'Соберите сервис обработки данных с датчиков на Python и проверьте алгоритмы фильтрации.',
    organizationName: 'Колледж (ФПТИ) СПО ГУАП',
    format: 'ONLINE',
    durationHours: 6,
    skillTags: ['Алгоритмы и программирование', 'Системное проектирование', 'Анализ данных и ИИ'],
    skillCodes: ['PROG', 'ALGO', 'DATA_AI'],
    specialtyCodes: ['09.02.07'],
  },
  {
    id: 'trial-cyber-polygon',
    title: 'Профпроба: Киберполигон и защита автоматизированных систем',
    shortDescription:
      'Разбор сетевого трафика, выявление уязвимостей и защита корпоративного узла.',
    organizationName: 'Лаборатория ИБ ГУАП',
    format: 'OFFLINE',
    durationHours: 4,
    skillTags: ['Информационная безопасность', 'Телекоммуникации и сети', 'Аналитическое мышление'],
    skillCodes: ['CYBERSEC', 'ANALYTICAL'],
    specialtyCodes: ['10.02.05', '09.02.06'],
  },
  {
    id: 'trial-robotics-lab',
    title: 'Профпроба: Сборка и программирование робототехнического модуля',
    shortDescription: 'Настройка микроконтроллера, приводов и датчиков в лаборатории ФПТИ ГУАП.',
    organizationName: 'Колледж (ФПТИ) СПО ГУАП',
    format: 'OFFLINE',
    durationHours: 5,
    skillTags: ['Мехатроника и робототехника', 'Электроника и навигация'],
    skillCodes: ['EMBEDDED', 'AERO_NAV'],
    specialtyCodes: ['15.02.10', '11.02.16'],
  },
  {
    id: 'trial-quality-team',
    title: 'Профпроба: Инженер по качеству и тестированию цифровых решений',
    shortDescription: 'Составление чек-листов испытаний, поиск дефектов и командная защита отчёта.',
    organizationName: 'Колледж (ФПТИ) СПО ГУАП',
    format: 'ONLINE',
    durationHours: 4,
    skillTags: ['Управление качеством', 'Командная работа', 'Аналитическое мышление'],
    skillCodes: ['UX_PRODUCT', 'TEAMWORK', 'ANALYTICAL'],
    specialtyCodes: ['27.02.07', '09.02.07'],
  },
];

function createDefaultMockResult(): EnrichedDiagnosticResult {
  const hardSkills: HardSkill[] = [
    {
      id: 'hs-1',
      name: 'Алгоритмы и программирование',
      score: 88,
      category: 'ИТ и разработка',
    },
    {
      id: 'hs-2',
      name: 'Системное проектирование',
      score: 79,
      category: 'ИТ и разработка',
    },
    {
      id: 'hs-2b',
      name: 'Анализ данных и ИИ',
      score: 82,
      category: 'ИТ и разработка',
    },
    {
      id: 'hs-3',
      name: 'Информационная безопасность',
      score: 72,
      category: 'Кибербезопасность',
    },
    {
      id: 'hs-4',
      name: 'Телекоммуникации и сети',
      score: 64,
      category: 'Сети и инфраструктура',
    },
    {
      id: 'hs-5',
      name: 'Мехатроника и робототехника',
      score: 58,
      category: 'Инженерия',
    },
    {
      id: 'hs-6',
      name: 'Управление качеством',
      score: 54,
      category: 'Контроль и стандарты',
    },
  ];

  const softSkills: SoftSkill[] = [
    {
      id: 'ss-1',
      name: 'Аналитическое мышление',
      score: 84,
      levelLabel: 'Высокий',
      description: 'Умение декомпозировать инженерную задачу на шаги и проверять гипотезы.',
    },
    {
      id: 'ss-2',
      name: 'Командная работа',
      score: 76,
      levelLabel: 'Высокий',
      description: 'Уверенное взаимодействие в проектных группах и распределение ролей.',
    },
    {
      id: 'ss-3',
      name: 'Самоорганизация',
      score: 68,
      levelLabel: 'Уверенный',
      description: 'Соблюдение сроков подготовки и регулярная практика на профпробах.',
    },
  ];

  const skillProfile = {
    studentId: 'demo-STUDENT',
    updatedAt: '2026-12-01T15:30:00.000Z',
    hardSkills,
    softSkills,
    dominantTracks: [
      'Алгоритмы и программирование',
      'Системное проектирование',
      'Информационная безопасность',
    ],
  };

  const matches = calculateSpecialtyMatches(skillProfile, MOCK_SPECIALTIES);

  return {
    id: 'res-mock-initial',
    attemptId: 'att-mock-initial',
    studentId: 'demo-STUDENT',
    summary:
      'Выраженный интерес к разработке программного обеспечения и проектированию цифровых систем. Сильная аналитическая база подходит для IT-направлений Колледжа ГУАП.',
    skillProfile,
    recommendedSpecialtyIds: matches.slice(0, 3).map((m) => m.specialty.id),
    recommendedTrialIds: ['trial-telemetry-dev', 'trial-cyber-polygon', 'trial-quality-team'],
    calculatedAt: '2026-12-01T15:30:00.000Z',
    confidencePercent: 89,
    directionScores: hardSkills.map((skill) => ({
      label: skill.name,
      score: skill.score,
      category: skill.category,
    })),
    specialtyScores: matches.map((match) => ({
      specialtyId: match.specialty.id,
      code: match.specialty.code,
      title: match.specialty.title,
      matchScore: match.matchPercent,
      matchingSkills: match.matchingSkills,
      gapSkills: match.gapSkills,
    })),
  };
}

let mockAttempt: DiagnosticAttempt | null = null;
let mockResults: EnrichedDiagnosticResult[] = [createDefaultMockResult()];
let mockAttemptCounter = 1;

export function resetMockDiagnosticsState(options?: {
  withInitialResult?: boolean;
  withInProgressAttempt?: boolean;
}) {
  mockAttemptCounter = 1;
  mockResults = options?.withInitialResult === false ? [] : [createDefaultMockResult()];
  if (options?.withInProgressAttempt) {
    mockAttempt = {
      id: 'att-mock-in-progress',
      diagnosticId: MOCK_DIAGNOSTIC_ID,
      studentId: 'demo-STUDENT',
      status: 'IN_PROGRESS',
      currentQuestionIndex: 2,
      startedAt: '2026-12-05T10:00:00.000Z',
      answers: [
        {
          questionId: 'aq-core-1',
          selectedOptionIds: ['aq-c1-it'],
          answeredAt: '2026-12-05T10:01:00.000Z',
        },
        {
          questionId: 'aq-core-2',
          selectedOptionIds: ['aq-c2-it'],
          answeredAt: '2026-12-05T10:02:00.000Z',
        },
      ],
    };
  } else {
    mockAttempt = null;
  }
}

export function loadRunnerDraft(attemptId: string): RunnerDraftSnapshot | null {
  try {
    const raw = localStorage.getItem(`${RUNNER_DRAFT_PREFIX}${attemptId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RunnerDraftSnapshot>;
    if (
      parsed.attemptId !== attemptId ||
      !Array.isArray(parsed.historyIds) ||
      typeof parsed.cursor !== 'number' ||
      !parsed.draftAnswers ||
      typeof parsed.draftAnswers !== 'object'
    ) {
      return null;
    }
    return parsed as RunnerDraftSnapshot;
  } catch {
    return null;
  }
}

export function saveRunnerDraft(snapshot: RunnerDraftSnapshot): void {
  try {
    localStorage.setItem(`${RUNNER_DRAFT_PREFIX}${snapshot.attemptId}`, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function clearRunnerDraft(attemptId: string): void {
  try {
    localStorage.removeItem(`${RUNNER_DRAFT_PREFIX}${attemptId}`);
  } catch {
    // Ignore storage errors
  }
}

function resolveTagsForSkill(skillName: string): SkillSpecialtyTag[] {
  const normalized = skillName.trim().toLowerCase();
  const direct = SKILL_NAME_TO_SPECIALTIES[normalized];
  if (direct) return [...direct];

  const matched = MOCK_SPECIALTIES.filter((spec) =>
    spec.keySkills.some(
      (k) => k.toLowerCase().includes(normalized) || normalized.includes(k.toLowerCase()),
    ),
  )
    .slice(0, 2)
    .map((spec) => ({ code: spec.code, title: spec.title }));
  return matched;
}

function buildMockResultFromAnswers(
  attempt: DiagnosticAttempt,
  questions: readonly DiagnosticQuestion[],
): EnrichedDiagnosticResult {
  const nowIso = new Date().toISOString();
  const adaptiveState = evaluateAdaptiveStep(questions, attempt.answers);
  const scored = scoreDiagnosticAttempt({
    attemptId: attempt.id,
    studentId: attempt.studentId,
    questions,
    answers: attempt.answers,
    specialties: MOCK_SPECIALTIES,
    nowIso,
  });

  const softDomainSet = new Set(['командная работа', 'аналитическое мышление', 'самоорганизация']);
  const hardSkills = scored.skillProfile.hardSkills.filter(
    (skill) => !softDomainSet.has(skill.name.toLowerCase()),
  );
  const softSkills = scored.skillProfile.softSkills.filter((skill) =>
    softDomainSet.has(skill.name.toLowerCase()),
  );

  const normalizedHard =
    hardSkills.length > 0 ? hardSkills : createDefaultMockResult().skillProfile.hardSkills;
  const normalizedSoft =
    softSkills.length > 0 ? softSkills : createDefaultMockResult().skillProfile.softSkills;

  const skillProfile = {
    studentId: attempt.studentId,
    updatedAt: nowIso,
    hardSkills: normalizedHard,
    softSkills: normalizedSoft,
    dominantTracks: normalizedHard.slice(0, 3).map((s) => s.name),
  };

  const matches = calculateSpecialtyMatches(skillProfile, MOCK_SPECIALTIES);
  const topNames = new Set(skillProfile.dominantTracks.map((t) => t.toLowerCase()));
  const recommendedTrialIds = [...MOCK_TRIALS]
    .sort((a, b) => {
      const aHits = a.skillTags.filter((tag) => topNames.has(tag.toLowerCase())).length;
      const bHits = b.skillTags.filter((tag) => topNames.has(tag.toLowerCase())).length;
      return bHits - aHits;
    })
    .slice(0, 3)
    .map((t) => t.id);

  return {
    id: `res-${attempt.id}`,
    attemptId: attempt.id,
    studentId: attempt.studentId,
    summary: `Ведущие склонности вашего профиля: ${skillProfile.dominantTracks.join(', ')}. Подобраны оптимальные специальности Колледжа (ФПТИ) СПО ГУАП и практические профпробы.`,
    skillProfile,
    recommendedSpecialtyIds: matches.slice(0, 3).map((m) => m.specialty.id),
    recommendedTrialIds,
    calculatedAt: nowIso,
    confidencePercent: Math.max(75, adaptiveState.confidencePercent),
    directionScores: normalizedHard.slice(0, 6).map((s) => ({
      label: s.name,
      score: s.score,
      category: s.category,
    })),
    specialtyScores: matches.map((m) => ({
      specialtyId: m.specialty.id,
      code: m.specialty.code,
      title: m.specialty.title,
      matchScore: m.matchPercent,
      matchingSkills: m.matchingSkills,
      gapSkills: m.gapSkills,
    })),
  };
}

export const diagnosticsRepository = {
  async getActiveDiagnostic(signal?: AbortSignal): Promise<{
    diagnostic: Diagnostic;
    questions: DiagnosticQuestion[];
  }> {
    if (isMockSession()) {
      return {
        diagnostic: { ...MOCK_DIAGNOSTIC },
        questions: ADAPTIVE_MOCK_QUESTIONS.map((q) => ({
          ...q,
          options: q.options?.map((o) => ({ ...o, weightMap: { ...o.weightMap } })),
        })),
      };
    }

    const raw = await apiClient.request('/diagnostics/active', apiActiveDiagnosticResponseSchema, {
      signal,
    });

    const questions: DiagnosticQuestion[] = raw.questions.map((q) => {
      const directionSet = new Set<string>();
      const primaryDir = resolveDirectionFromDbSkill(q.primarySkill?.code, q.primarySkill?.name);
      if (primaryDir) directionSet.add(primaryDir);

      const options = (q.options ?? []).map((opt) => {
        const weightMap: Record<string, number> = {};
        for (const entry of opt.weights ?? []) {
          const mappedDir = resolveDirectionFromDbSkill(entry.skillCode, entry.skillName);
          if (mappedDir) {
            weightMap[mappedDir] = (weightMap[mappedDir] ?? 0) + entry.weight;
            directionSet.add(mappedDir);
          } else {
            weightMap[entry.skillName] = (weightMap[entry.skillName] ?? 0) + entry.weight;
          }
        }
        return {
          id: opt.id,
          label: opt.label,
          description: opt.description ?? undefined,
          weightMap,
        };
      });

      return {
        id: q.id,
        diagnosticId: q.diagnosticId,
        order: q.orderIndex,
        type: q.type,
        prompt: q.prompt,
        caseContext: q.caseContext ?? undefined,
        options: options.length > 0 ? options : undefined,
        scaleMin: q.scaleMin ?? undefined,
        scaleMax: q.scaleMax ?? undefined,
        scaleMinLabel: q.scaleMinLabel ?? undefined,
        scaleMaxLabel: q.scaleMaxLabel ?? undefined,
        skillDomain: q.primarySkill?.name ?? 'Профильная компетенция',
        isPublished: true,
        adaptiveStage: mapDbCategoryToAdaptiveStage(q.category),
        targetDirections: directionSet.size > 0 ? Array.from(directionSet) : undefined,
      };
    });

    return {
      diagnostic: {
        id: raw.diagnostic.id,
        title: raw.diagnostic.title,
        description:
          raw.diagnostic.description ??
          'Адаптивная профориентационная диагностика Колледжа (ФПТИ) СПО ГУАП.',
        methodologySummary:
          raw.diagnostic.methodologySummary ??
          'Динамический подбор вопросов и сопоставление со специальностями СПО.',
        estimatedMinutes: raw.diagnostic.estimatedMinutes ?? 10,
        questionCount: raw.diagnostic.questionCount ?? questions.length,
        version: raw.diagnostic.version ?? '2.2',
      },
      questions,
    };
  },

  async getCurrentAttempt(signal?: AbortSignal): Promise<DiagnosticAttempt | null> {
    if (isMockSession()) {
      return mockAttempt
        ? {
            ...mockAttempt,
            answers: mockAttempt.answers.map((a) => ({
              ...a,
              selectedOptionIds: a.selectedOptionIds ? [...a.selectedOptionIds] : undefined,
            })),
          }
        : null;
    }

    const raw = await apiClient.request('/diagnostics/attempt', apiNullableAttemptSchema, {
      signal,
    });
    return raw ? mapApiAttempt(raw) : null;
  },

  async getAttemptById(attemptId: string, signal?: AbortSignal): Promise<DiagnosticAttempt> {
    if (isMockSession()) {
      if (mockAttempt && mockAttempt.id === attemptId) {
        return {
          ...mockAttempt,
          answers: mockAttempt.answers.map((a) => ({
            ...a,
            selectedOptionIds: a.selectedOptionIds ? [...a.selectedOptionIds] : undefined,
          })),
        };
      }
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Попытка диагностики не найдена',
        statusCode: 404,
      });
    }

    const raw = await apiClient.request(
      `/diagnostics/attempts/${encodeURIComponent(attemptId)}`,
      apiAttemptSchema,
      { signal },
    );
    return mapApiAttempt(raw);
  },

  async startAttempt(diagnosticId?: string, resumeExisting = true): Promise<DiagnosticAttempt> {
    if (isMockSession()) {
      if (resumeExisting && mockAttempt && mockAttempt.status !== 'COMPLETED') {
        return {
          ...mockAttempt,
          answers: mockAttempt.answers.map((a) => ({ ...a })),
        };
      }
      const created: DiagnosticAttempt = {
        id: `att-mock-${mockAttemptCounter++}`,
        diagnosticId: diagnosticId ?? MOCK_DIAGNOSTIC_ID,
        studentId: useAuthStore.getState().user?.id ?? 'demo-STUDENT',
        status: 'IN_PROGRESS',
        currentQuestionIndex: 0,
        answers: [],
        startedAt: new Date().toISOString(),
      };
      mockAttempt = created;
      return { ...created, answers: [] };
    }

    const raw = await apiClient.request('/diagnostics/attempts', apiAttemptSchema, {
      method: 'POST',
      body: {
        ...(diagnosticId ? { diagnosticId } : {}),
        resumeExisting,
      },
    });
    return mapApiAttempt(raw);
  },

  async submitAnswer(attemptId: string, answer: DiagnosticAnswer): Promise<DiagnosticAnswer> {
    if (isMockSession()) {
      if (!mockAttempt || mockAttempt.id !== attemptId) {
        throw new ApiError({
          code: 'NOT_FOUND',
          message: 'Попытка диагностики не найдена',
          statusCode: 404,
        });
      }
      const sanitized: DiagnosticAnswer = {
        questionId: answer.questionId,
        selectedOptionIds: answer.selectedOptionIds ? [...answer.selectedOptionIds] : undefined,
        scaleValue: answer.scaleValue,
        answeredAt: answer.answeredAt || new Date().toISOString(),
      };
      const idx = mockAttempt.answers.findIndex((item) => item.questionId === answer.questionId);
      if (idx >= 0) {
        mockAttempt.answers[idx] = sanitized;
      } else {
        mockAttempt.answers.push(sanitized);
      }
      mockAttempt.currentQuestionIndex = mockAttempt.answers.length;
      return sanitized;
    }

    const payload: Record<string, unknown> = { questionId: answer.questionId };
    if (answer.scaleValue !== undefined) {
      payload.scaleValue = answer.scaleValue;
    } else if (answer.selectedOptionIds) {
      payload.selectedOptionIds = answer.selectedOptionIds;
    }

    const raw = await apiClient.request(
      `/diagnostics/attempts/${encodeURIComponent(attemptId)}/answer`,
      apiAnswerSchema,
      { method: 'POST', body: payload },
    );

    return {
      questionId: raw.questionId,
      selectedOptionIds: Array.isArray(raw.selectedOptionIds)
        ? toStringArray(raw.selectedOptionIds)
        : answer.selectedOptionIds,
      scaleValue: raw.scaleValue ?? answer.scaleValue,
      answeredAt: raw.answeredAt ?? new Date().toISOString(),
    };
  },

  async completeAttempt(attemptId: string): Promise<EnrichedDiagnosticResult> {
    if (isMockSession()) {
      if (!mockAttempt || mockAttempt.id !== attemptId) {
        throw new ApiError({
          code: 'NOT_FOUND',
          message: 'Попытка диагностики не найдена',
          statusCode: 404,
        });
      }
      const result = buildMockResultFromAnswers(mockAttempt, ADAPTIVE_MOCK_QUESTIONS);
      mockAttempt = null;
      mockResults = [result, ...mockResults];
      clearRunnerDraft(attemptId);
      return result;
    }

    const raw = await apiClient.request(
      `/diagnostics/attempts/${encodeURIComponent(attemptId)}/complete`,
      apiResultSchema,
      { method: 'POST', body: {} },
    );
    clearRunnerDraft(attemptId);
    return mapApiResult(raw);
  },

  async getLatestResult(signal?: AbortSignal): Promise<EnrichedDiagnosticResult | null> {
    if (isMockSession()) {
      return mockResults[0] ?? null;
    }

    try {
      const raw = await apiClient.request('/diagnostics/results/latest', apiResultSchema, {
        signal,
      });
      return mapApiResult(raw);
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  },

  async getResultById(
    resultId: string,
    signal?: AbortSignal,
  ): Promise<EnrichedDiagnosticResult | null> {
    if (isMockSession()) {
      return mockResults.find((item) => item.id === resultId) ?? mockResults[0] ?? null;
    }

    try {
      const raw = await apiClient.request(
        `/diagnostics/results/${encodeURIComponent(resultId)}`,
        apiResultSchema,
        { signal },
      );
      return mapApiResult(raw);
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  },

  async getHubSummary(signal?: AbortSignal): Promise<DiagnosticHubSummary> {
    const [{ diagnostic, questions }, attempt, latestResult] = await Promise.all([
      this.getActiveDiagnostic(signal),
      this.getCurrentAttempt(signal),
      this.getLatestResult(signal),
    ]);
    return { diagnostic, questions, attempt, latestResult };
  },

  async listSpecialties(signal?: AbortSignal): Promise<Specialty[]> {
    if (isMockSession()) {
      return MOCK_SPECIALTIES.map((spec) => ({ ...spec, keySkills: [...spec.keySkills] }));
    }

    const raw = await apiClient.request('/specialties', apiSpecialtiesResponseSchema, { signal });
    const rows = Array.isArray(raw) ? raw : (raw.items ?? raw.data ?? []);

    return rows.map((row) => {
      const scores = row.passingScores ?? [];
      const latestYear =
        scores.length > 0 ? Math.max(...scores.map((item) => item.year)) : undefined;
      const latestScores =
        latestYear !== undefined ? scores.filter((item) => item.year === latestYear) : scores;
      const budgetScores = latestScores.filter(
        (item) => item.fundingType === 'BUDGET' && item.passingScore > 0,
      );
      const paidScores = latestScores.filter(
        (item) => item.fundingType === 'PAID' && item.passingScore > 0,
      );
      const preferredBudget =
        budgetScores.find((item) => item.baseGrade === 'GRADE_9') ?? budgetScores[0];
      const preferredPaid =
        paidScores.find((item) => item.baseGrade === 'GRADE_9') ?? paidScores[0];
      const totalBudgetPlaces = latestScores
        .filter((item) => item.fundingType === 'BUDGET')
        .reduce((sum, item) => sum + (item.placesCount ?? 0), 0);
      const totalPaidPlaces = latestScores
        .filter((item) => item.fundingType === 'PAID')
        .reduce((sum, item) => sum + (item.placesCount ?? 0), 0);

      return {
        id: row.id,
        code: row.code,
        title: row.title,
        level: row.level === 'VO_BACHELOR' || row.level === 'VO_SPECIALIST' ? row.level : 'SPO',
        organizationId: row.organization?.id ?? 'org-guap',
        organizationName: row.organization?.shortName ?? 'Колледж ГУАП',
        instituteName: row.organization?.fullName ?? row.directionName ?? 'Колледж (ФПТИ) СПО ГУАП',
        durationYears: row.durationYears ?? 4,
        budgetPlaces: totalBudgetPlaces,
        paidSeats: totalPaidPlaces,
        cutoffScoreLastYear: normalizeCertificateGpa(preferredBudget?.passingScore ?? 4.55),
        cutoffPaidGpa: preferredPaid
          ? normalizeCertificateGpa(preferredPaid.passingScore)
          : undefined,
        admissionScale: 'COLLEGE_GPA',
        baseGrades: [9, 11],
        requiredExams: ['Конкурс аттестатов'],
        keySkills: toStringArray(row.keySkills),
        averageJuniorSalaryRub: 85000,
      };
    });
  },

  async getMatchedSpecialties(
    result: EnrichedDiagnosticResult,
    signal?: AbortSignal,
  ): Promise<SpecialtyMatch[]> {
    const specialties = await this.listSpecialties(signal);
    const byId = new Map(specialties.map((s) => [s.id, s]));

    if (result.specialtyScores.length > 0) {
      const fromSnapshot: SpecialtyMatch[] = [];
      for (const item of result.specialtyScores) {
        const spec = byId.get(item.specialtyId) ?? specialties.find((s) => s.code === item.code);
        if (!spec) continue;
        fromSnapshot.push({
          specialty: spec,
          matchPercent: item.matchScore,
          matchingSkills: item.matchingSkills,
          gapSkills: item.gapSkills,
        });
      }
      if (fromSnapshot.length > 0) {
        return fromSnapshot.sort((a, b) => b.matchPercent - a.matchPercent);
      }
    }

    return calculateSpecialtyMatches(result.skillProfile, specialties);
  },

  async listTrials(skillFilter?: string, signal?: AbortSignal): Promise<RecommendedTrialItem[]> {
    const trimmedFilter = (skillFilter ?? '').trim();
    const normalizedFilter = trimmedFilter.toLowerCase();
    const filterCode = resolveSkillCode(trimmedFilter);
    const filterLabel = formatSkillTagLabel(trimmedFilter).toLowerCase();

    const applyFilter = (items: RecommendedTrialItem[]): RecommendedTrialItem[] => {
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
      return applyFilter(
        MOCK_TRIALS.map((item) => ({
          ...item,
          skillTags: [...item.skillTags],
          skillCodes: [...item.skillCodes],
          specialtyCodes: [...item.specialtyCodes],
        })),
      );
    }

    const raw = await apiClient.request('/trials', apiTrialsResponseSchema, { signal });
    const rows = Array.isArray(raw) ? raw : (raw.items ?? raw.data ?? []);
    const mapped: RecommendedTrialItem[] = rows.map((row) => {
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

      return {
        id: row.id,
        title: row.title,
        shortDescription:
          row.shortDescription ??
          row.description ??
          'Практическое задание от преподавателей Колледжа ГУАП.',
        organizationName: row.organization?.shortName ?? 'Колледж ГУАП',
        format: rawFormat === 'OFFLINE' ? 'OFFLINE' : 'ONLINE',
        durationHours: row.durationHours ?? row.estimatedHours ?? 4,
        skillTags,
        skillCodes,
        specialtyCodes,
      };
    });

    return applyFilter(mapped);
  },

  async getSkillProfile(signal?: AbortSignal): Promise<StudentSkillsProfileData> {
    if (isMockSession()) {
      const latest = mockResults[0];
      if (!latest) {
        return {
          hasProfile: false,
          updatedAt: null,
          lastResultId: null,
          dominantTracks: [],
          hardSkills: [],
          softSkills: [],
        };
      }
      return {
        hasProfile: true,
        updatedAt: latest.calculatedAt,
        lastResultId: latest.id,
        dominantTracks: [...latest.skillProfile.dominantTracks],
        hardSkills: latest.skillProfile.hardSkills.map((skill) => ({
          id: skill.id,
          name: skill.name,
          kind: 'HARD',
          category: skill.category,
          score: skill.score,
          levelLabel: getSoftSkillLevelLabel(skill.score),
          specialtyTags: resolveTagsForSkill(skill.name),
        })),
        softSkills: latest.skillProfile.softSkills.map((skill) => ({
          id: skill.id,
          name: skill.name,
          kind: 'SOFT',
          category: 'Гибкие навыки',
          score: skill.score,
          levelLabel: skill.levelLabel,
          description: skill.description,
          specialtyTags: resolveTagsForSkill(skill.name),
        })),
      };
    }

    const raw = await apiClient.request('/diagnostics/skills', apiSkillsResponseSchema, { signal });
    return {
      hasProfile: raw.hasProfile,
      updatedAt: raw.updatedAt ?? null,
      lastResultId: raw.lastResultId ?? null,
      dominantTracks: raw.dominantTracks ?? [],
      hardSkills: (raw.hardSkills ?? []).map((skill) => ({
        id: skill.id,
        code: skill.code,
        name: skill.name,
        kind: 'HARD',
        category: skill.category ?? 'Инженерная компетенция',
        score: Math.round(skill.score),
        levelLabel: skill.levelLabel ?? getSoftSkillLevelLabel(skill.score),
        specialtyTags:
          skill.specialtyTags && skill.specialtyTags.length > 0
            ? skill.specialtyTags
            : resolveTagsForSkill(skill.name),
      })),
      softSkills: (raw.softSkills ?? []).map((skill) => ({
        id: skill.id,
        code: skill.code,
        name: skill.name,
        kind: 'SOFT',
        category: skill.category ?? 'Гибкие навыки',
        score: Math.round(skill.score),
        levelLabel: skill.levelLabel ?? getSoftSkillLevelLabel(skill.score),
        description: skill.description,
        specialtyTags:
          skill.specialtyTags && skill.specialtyTags.length > 0
            ? skill.specialtyTags
            : resolveTagsForSkill(skill.name),
      })),
    };
  },
};
