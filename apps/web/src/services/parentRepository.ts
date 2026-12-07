import { ApiError } from '@career-nav/api-contracts';
import { normalizeAccessCode } from '@career-nav/domain';
import { z } from 'zod';
import { apiClient } from './apiClient';

export const parentQueryKeys = {
  children: ['parent-children'] as const,
  overviewAll: ['parent-overview'] as const,
  overview: (studentId: string | null) => ['parent-overview', studentId] as const,
  moreSummary: ['parent-more-summary'] as const,
};

export interface ParentVisibilityScope {
  canViewDiagnostics: boolean;
  canViewTrials: boolean;
  canViewRoadmap: boolean;
}

export interface ParentChildSummary {
  linkId: string;
  studentId: string;
  status: string;
  linkedAt: string;
  visibilityScope: ParentVisibilityScope;
  student: {
    id: string;
    fullName: string;
    email: string;
    educationStage: string;
    gradeOrCourse: string | null;
    city: string | null;
    gpa: number | null;
    enrollmentStatus: string;
    xp: number;
    level: number;
  };
}

export interface ParentPassingConditions {
  year: number;
  baseGrade: 'GRADE_9' | 'GRADE_11';
  fundingType: 'BUDGET' | 'PAID';
  studyForm: 'FULL_TIME' | 'PART_TIME' | 'EXTRAMURAL';
  placesCount: number;
}

export type ParentSpecialtyLevel = 'SPO' | 'VO_BACHELOR' | 'VO_SPECIALIST';

export interface ParentGoalSpecialty {
  id: string;
  code: string;
  title: string;
  instituteName: string;
  organizationName?: string | null;
  level?: ParentSpecialtyLevel | null;
  passingGpa: number | null;
  passingConditions?: ParentPassingConditions | null;
}

export interface ParentRoadmapStep {
  id: string;
  order: number;
  title: string;
  description: string;
  status: 'COMPLETED' | 'ACTIVE' | 'LOCKED';
  xpReward: number;
  completedAt: string | null;
}

export interface ParentSkillItem {
  id: string;
  name: string;
  score: number;
  levelLabel?: string;
  description?: string;
}

export interface ParentTrialItem {
  id: string;
  courseId: string;
  title: string;
  shortDescription: string;
  organizationName: string;
  format: 'ONLINE' | 'OFFLINE';
  status: 'COMPLETED' | 'IN_PROGRESS' | 'NOT_STARTED';
  progressPercent: number;
  durationHours: number;
  lessonsCount: number;
  skillTags: string[];
}

export interface ParentDiagnosticsReport {
  calculatedAt: string;
  summary: string;
  dominantTracks: string[];
  hardSkills: ParentSkillItem[];
  softSkills: ParentSkillItem[];
  recommendedSpecialties: ParentGoalSpecialty[];
}

export interface ParentChildOverview {
  student: ParentChildSummary['student'] & { streakDays: number };
  visibilityScope: ParentVisibilityScope;
  goalSpecialty: ParentGoalSpecialty | null;
  gpaReadinessPercent: number | null;
  roadmap: {
    id: string;
    currentGoalTitle: string;
    completionPercent: number;
    steps: ParentRoadmapStep[];
  } | null;
  diagnostics: ParentDiagnosticsReport | null;
  trials: ParentTrialItem[];
  pendingConsentsCount: number;
  signedConsentsCount: number;
}

const visibilityScopeSchema = z.object({
  canViewDiagnostics: z.boolean().optional(),
  canViewTrials: z.boolean().optional(),
  canViewRoadmap: z.boolean().optional(),
});

const rawChildSchema = z.object({
  linkId: z.string().optional(),
  id: z.string().optional(),
  studentId: z.string(),
  status: z.string().optional(),
  linkedAt: z.string().optional(),
  visibilityScope: visibilityScopeSchema.optional(),
  student: z.object({
    id: z.string(),
    fullName: z.string(),
    email: z.string().optional(),
    educationStage: z.string().optional(),
    gradeOrCourse: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    gpa: z.number().nullable().optional(),
    gpaOrExamScore: z.union([z.number(), z.string()]).nullable().optional(),
    enrollmentStatus: z.string().optional(),
    xp: z.number().optional(),
    level: z.number().optional(),
  }),
});

const rawPassingConditionsSchema = z.object({
  year: z.number().int(),
  baseGrade: z.enum(['GRADE_9', 'GRADE_11']),
  fundingType: z.enum(['BUDGET', 'PAID']),
  studyForm: z.enum(['FULL_TIME', 'PART_TIME', 'EXTRAMURAL']),
  placesCount: z.number().int().nonnegative(),
});

const rawSpecialtySchema = z.object({
  id: z.string(),
  code: z.string(),
  title: z.string(),
  instituteName: z.string().nullable().optional(),
  organizationName: z.string().nullable().optional(),
  level: z.enum(['SPO', 'VO_BACHELOR', 'VO_SPECIALIST']).nullable().optional(),
  passingGpa: z.number().nullable().optional(),
  passingScore: z.union([z.number(), z.string()]).nullable().optional(),
  passingConditions: rawPassingConditionsSchema.nullable().optional(),
});

const rawOverviewSchema = z.object({
  student: z.object({
    id: z.string(),
    fullName: z.string(),
    email: z.string().optional(),
    educationStage: z.string().optional(),
    gradeOrCourse: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    gpa: z.number().nullable().optional(),
    gpaOrExamScore: z.union([z.number(), z.string()]).nullable().optional(),
    enrollmentStatus: z.string().optional(),
    enrolledSpecialty: rawSpecialtySchema.nullable().optional(),
    xp: z.number().optional(),
    level: z.number().optional(),
    streakDays: z.number().optional(),
  }),
  visibilityScope: visibilityScopeSchema.optional(),
  goalSpecialty: rawSpecialtySchema.nullable().optional(),
  roadmap: z
    .object({
      id: z.string(),
      currentGoalTitle: z.string(),
      completionPercent: z.number().optional(),
      steps: z.array(
        z.object({
          id: z.string(),
          order: z.number().optional(),
          orderIndex: z.number().optional(),
          title: z.string(),
          description: z.string().optional(),
          status: z.string(),
          xpReward: z.number().optional(),
          completedAt: z.string().nullable().optional(),
        }),
      ),
    })
    .nullable()
    .optional(),
  learning: z
    .object({
      enrollments: z.array(
        z.object({
          id: z.string(),
          courseId: z.string(),
          title: z.string(),
          shortDescription: z.string().nullable().optional(),
          organizationName: z.string().nullable().optional(),
          format: z.enum(['ONLINE', 'OFFLINE']).optional(),
          isProTrial: z.boolean().optional(),
          status: z.string(),
          progressPercent: z.number().optional(),
          durationHours: z.union([z.number(), z.string()]).nullable().optional(),
          lessonsCount: z.number().nullable().optional(),
          skillTags: z.array(z.string()).optional(),
        }),
      ),
    })
    .nullable()
    .optional(),
  trials: z
    .array(
      z.object({
        id: z.string(),
        courseId: z.string(),
        title: z.string(),
        shortDescription: z.string().nullable().optional(),
        organizationName: z.string().nullable().optional(),
        format: z.enum(['ONLINE', 'OFFLINE']).optional(),
        status: z.string(),
        progressPercent: z.number().optional(),
        durationHours: z.union([z.number(), z.string()]).nullable().optional(),
        lessonsCount: z.number().nullable().optional(),
        skillTags: z.array(z.string()).optional(),
      }),
    )
    .optional(),
  latestDiagnosticSummary: z
    .object({
      id: z.string(),
      summary: z.string().nullable().optional(),
      dominantTracks: z.unknown().optional(),
      calculatedAt: z.string(),
    })
    .nullable()
    .optional(),
  skillProfile: z
    .object({
      hardSkills: z.unknown().optional(),
      softSkills: z.unknown().optional(),
      dominantTracks: z.unknown().optional(),
      updatedAt: z.string().optional(),
    })
    .nullable()
    .optional(),
});

const rawDiagnosticReportSchema = z.object({
  result: z
    .object({
      summary: z.string().nullable().optional(),
      dominantTracks: z.unknown().optional(),
      calculatedAt: z.string(),
    })
    .nullable()
    .optional(),
  skillProfile: z
    .object({
      hardSkills: z.unknown().optional(),
      softSkills: z.unknown().optional(),
      dominantTracks: z.unknown().optional(),
      updatedAt: z.string().optional(),
    })
    .nullable()
    .optional(),
  recommendedSpecialties: z.array(rawSpecialtySchema).optional(),
});

const rawConsentsSchema = z.object({
  consents: z
    .array(
      z.object({
        id: z.string(),
        status: z.string(),
        subjectUserId: z.string().optional(),
      }),
    )
    .optional(),
});

export function normalizeGpa(raw: number | string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const num = typeof raw === 'string' ? Number(raw) : raw;
  if (!Number.isFinite(num) || num < 2 || num > 5) return null;
  return Number(num.toFixed(2));
}

export function calculateGpaReadiness(
  gpa: number | null,
  passingGpa: number | null,
): number | null {
  if (
    gpa === null ||
    passingGpa === null ||
    gpa < 3 ||
    gpa > 5 ||
    passingGpa < 3 ||
    passingGpa > 5
  ) {
    return null;
  }
  const ratio = (gpa - 3) / Math.max(0.2, passingGpa - 3);
  return Math.min(100, Math.max(12, Math.round(ratio * 100)));
}

export function formatSpecialtyLevel(
  level: ParentSpecialtyLevel | null | undefined,
): string | null {
  switch (level) {
    case 'SPO':
      return 'СПО';
    case 'VO_BACHELOR':
      return 'ВО (бакалавриат)';
    case 'VO_SPECIALIST':
      return 'ВО (специалитет)';
    default:
      return null;
  }
}

export function formatSpecialtyAffiliation(
  organizationName: string | null | undefined,
  instituteName: string | null | undefined,
): string | null {
  const org = organizationName?.trim() ?? '';
  const inst = instituteName?.trim() ?? '';
  if (org && inst) {
    if (inst.toLowerCase().includes(org.toLowerCase())) {
      return inst;
    }
    return `${org} · ${inst}`;
  }
  return inst || org || null;
}

export function formatPassingConditions(
  conditions: ParentPassingConditions | null | undefined,
): string | null {
  if (!conditions) return null;
  const gradeLabel = conditions.baseGrade === 'GRADE_9' ? '9 кл.' : '11 кл.';
  const fundingLabel = conditions.fundingType === 'BUDGET' ? 'бюджет' : 'платное';
  const formLabel =
    conditions.studyForm === 'FULL_TIME'
      ? 'очная'
      : conditions.studyForm === 'PART_TIME'
        ? 'очно-заочная'
        : 'заочная';
  return `${gradeLabel}, ${fundingLabel}, ${formLabel}, ${conditions.year}`;
}

export function formatParentDate(iso: string | null | undefined): string {
  if (!iso) return 'Дата не указана';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Дата не указана';
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatEducationStage(stage: string, gradeOrCourse?: string | null): string {
  if (gradeOrCourse && gradeOrCourse.trim()) return gradeOrCourse.trim();
  switch (stage) {
    case 'SCHOOL_9':
      return '9 класс';
    case 'SCHOOL_10_11':
      return '10–11 класс';
    case 'COLLEGE':
      return 'Колледж';
    default:
      return 'Школьник';
  }
}

function inferTrialFormat(title: string, description: string): 'ONLINE' | 'OFFLINE' {
  const combined = `${title} ${description}`.toLowerCase();
  if (
    combined.includes('очн') ||
    combined.includes('лаборатор') ||
    combined.includes('кампус') ||
    combined.includes('стенд')
  ) {
    return 'OFFLINE';
  }
  return 'ONLINE';
}

function mapStepStatus(raw: string): ParentRoadmapStep['status'] {
  if (raw === 'COMPLETED') return 'COMPLETED';
  if (raw === 'ACTIVE' || raw === 'IN_PROGRESS') return 'ACTIVE';
  return 'LOCKED';
}

function mapTrialStatus(raw: string): ParentTrialItem['status'] {
  if (raw === 'COMPLETED') return 'COMPLETED';
  if (raw === 'IN_PROGRESS') return 'IN_PROGRESS';
  return 'NOT_STARTED';
}

function parseStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function parseSkills(raw: unknown, prefix: string): ParentSkillItem[] {
  if (Array.isArray(raw)) {
    return raw
      .map((entry, idx): ParentSkillItem | null => {
        if (typeof entry !== 'object' || entry === null) return null;
        const record = entry as Record<string, unknown>;
        const name =
          typeof record.name === 'string'
            ? record.name
            : typeof record.title === 'string'
              ? record.title
              : null;
        const score = typeof record.score === 'number' ? record.score : null;
        if (!name || score === null) return null;
        return {
          id: typeof record.id === 'string' ? record.id : `${prefix}-${idx + 1}`,
          name,
          score: Math.min(100, Math.max(0, Math.round(score))),
          levelLabel: typeof record.levelLabel === 'string' ? record.levelLabel : undefined,
          description: typeof record.description === 'string' ? record.description : undefined,
        };
      })
      .filter((item): item is ParentSkillItem => item !== null);
  }
  if (typeof raw === 'object' && raw !== null) {
    return Object.entries(raw as Record<string, unknown>)
      .filter(([, value]) => typeof value === 'number')
      .map(([key, value], idx) => ({
        id: `${prefix}-${idx + 1}`,
        name: key,
        score: Math.min(100, Math.max(0, Math.round(value as number))),
      }));
  }
  return [];
}

function mapSpecialty(raw: z.infer<typeof rawSpecialtySchema>): ParentGoalSpecialty {
  return {
    id: raw.id,
    code: raw.code,
    title: raw.title,
    instituteName: raw.instituteName?.trim() || '',
    organizationName: raw.organizationName?.trim() || null,
    level: raw.level ?? null,
    passingGpa: normalizeGpa(raw.passingGpa ?? raw.passingScore),
    passingConditions: raw.passingConditions ?? null,
  };
}

function mapVisibilityScope(raw?: z.infer<typeof visibilityScopeSchema>): ParentVisibilityScope {
  return {
    canViewDiagnostics: raw?.canViewDiagnostics ?? true,
    canViewTrials: raw?.canViewTrials ?? true,
    canViewRoadmap: raw?.canViewRoadmap ?? true,
  };
}

function mapChildSummary(raw: z.infer<typeof rawChildSchema>): ParentChildSummary {
  return {
    linkId: raw.linkId ?? raw.id ?? `link-${raw.studentId}`,
    studentId: raw.studentId,
    status: raw.status ?? 'ACTIVE',
    linkedAt: raw.linkedAt ?? new Date().toISOString(),
    visibilityScope: mapVisibilityScope(raw.visibilityScope),
    student: {
      id: raw.student.id,
      fullName: raw.student.fullName,
      email: raw.student.email ?? '',
      educationStage: raw.student.educationStage ?? 'SCHOOL_9',
      gradeOrCourse: raw.student.gradeOrCourse ?? null,
      city: raw.student.city ?? null,
      gpa: normalizeGpa(raw.student.gpa ?? raw.student.gpaOrExamScore),
      enrollmentStatus: raw.student.enrollmentStatus ?? 'NOT_APPLIED',
      xp: raw.student.xp ?? 0,
      level: raw.student.level ?? 1,
    },
  };
}

const INITIAL_DEMO_CHILD_1: ParentChildSummary = {
  linkId: 'demo-link-alexey',
  studentId: 'demo-student-alexey',
  status: 'ACTIVE',
  linkedAt: '2026-09-01T10:00:00.000Z',
  visibilityScope: {
    canViewDiagnostics: true,
    canViewTrials: true,
    canViewRoadmap: true,
  },
  student: {
    id: 'demo-student-alexey',
    fullName: 'Алексей Соколов',
    email: 'student@guap-demo.ru',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9 класс',
    city: 'Санкт-Петербург',
    gpa: 4.68,
    enrollmentStatus: 'NOT_APPLIED',
    xp: 480,
    level: 4,
  },
};

const DEMO_CHILD_2: ParentChildSummary = {
  linkId: 'demo-link-maria',
  studentId: 'demo-student-maria',
  status: 'ACTIVE',
  linkedAt: '2026-09-12T11:30:00.000Z',
  visibilityScope: {
    canViewDiagnostics: true,
    canViewTrials: true,
    canViewRoadmap: true,
  },
  student: {
    id: 'demo-student-maria',
    fullName: 'Мария Соколова',
    email: 'student2@guap-demo.ru',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9 класс',
    city: 'Санкт-Петербург',
    gpa: 4.85,
    enrollmentStatus: 'PENDING',
    xp: 640,
    level: 5,
  },
};

const DEMO_OVERVIEWS: Record<string, ParentChildOverview> = {
  'demo-student-alexey': {
    student: { ...INITIAL_DEMO_CHILD_1.student, streakDays: 6 },
    visibilityScope: INITIAL_DEMO_CHILD_1.visibilityScope,
    goalSpecialty: {
      id: 'spec-09-02-07',
      code: '09.02.07',
      title: 'Информационные системы и программирование',
      instituteName: 'Колледж (ФПТИ) СПО ГУАП',
      organizationName: 'ГУАП',
      level: 'SPO',
      passingGpa: 4.55,
      passingConditions: {
        year: 2025,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        placesCount: 75,
      },
    },
    gpaReadinessPercent: 100,
    roadmap: {
      id: 'roadmap-alexey',
      currentGoalTitle: 'Поступление в Колледж ГУАП на 09.02.07',
      completionPercent: 60,
      steps: [
        {
          id: 'step-1',
          order: 1,
          title: 'Пройти профориентационную диагностику ГУАП',
          description: 'Определить инженерные и ИТ-склонности для выбора специальности СПО.',
          status: 'COMPLETED',
          xpReward: 120,
          completedAt: '2026-09-05T14:20:00.000Z',
        },
        {
          id: 'step-2',
          order: 2,
          title: 'Рассчитать шансы по среднему баллу аттестата',
          description: 'Сверить текущий средний балл 4.68 с проходными баллами Колледжа ГУАП.',
          status: 'COMPLETED',
          xpReward: 80,
          completedAt: '2026-09-08T16:10:00.000Z',
        },
        {
          id: 'step-3',
          order: 3,
          title: 'Завершить онлайн-профпробу по разработке интерфейсов',
          description: 'Выполнить практическое задание и получить обратную связь от преподавателя.',
          status: 'ACTIVE',
          xpReward: 150,
          completedAt: null,
        },
        {
          id: 'step-4',
          order: 4,
          title: 'Посетить очную лабораторию телеметрии ГУАП',
          description: 'Пройти очную практику в кампусе Колледжа ГУАП и собрать сертификаты.',
          status: 'LOCKED',
          xpReward: 150,
          completedAt: null,
        },
        {
          id: 'step-5',
          order: 5,
          title: 'Подать документы в приёмную комиссию Колледжа ГУАП',
          description: 'Подготовить аттестат и отправить заявку на бюджетное место СПО.',
          status: 'LOCKED',
          xpReward: 200,
          completedAt: null,
        },
      ],
    },
    diagnostics: {
      calculatedAt: '2026-09-05T14:20:00.000Z',
      summary:
        'Выраженный интерес к алгоритмам, разработке программных модулей и системному проектированию.',
      dominantTracks: ['Разработка ПО', 'Информационные системы', 'Системный анализ'],
      hardSkills: [
        { id: 'hs-1', name: 'Алгоритмическое мышление', score: 86 },
        { id: 'hs-2', name: 'Веб-разработка и интерфейсы', score: 78 },
        { id: 'hs-3', name: 'Базы данных и SQL', score: 71 },
        { id: 'hs-4', name: 'Основы сетевой безопасности', score: 64 },
      ],
      softSkills: [
        {
          id: 'ss-1',
          name: 'Командная работа',
          score: 82,
          levelLabel: 'Высокий уровень',
          description: 'Уверенно распределяет задачи в проектной группе.',
        },
        {
          id: 'ss-2',
          name: 'Самоорганизация',
          score: 74,
          levelLabel: 'Уверенный уровень',
          description: 'Стабильно придерживается графика подготовки и дедлайнов.',
        },
      ],
      recommendedSpecialties: [
        {
          id: 'spec-09-02-07',
          code: '09.02.07',
          title: 'Информационные системы и программирование',
          instituteName: 'Колледж (ФПТИ) СПО ГУАП',
          organizationName: 'ГУАП',
          level: 'SPO',
          passingGpa: 4.55,
        },
        {
          id: 'spec-10-02-05',
          code: '10.02.05',
          title: 'Обеспечение информационной безопасности автоматизированных систем',
          instituteName: 'Колледж (ФПТИ) СПО ГУАП',
          organizationName: 'ГУАП',
          level: 'SPO',
          passingGpa: 4.62,
        },
      ],
    },
    trials: [
      {
        id: 'trial-alexey-1',
        courseId: 'course-web-ui',
        title: 'Онлайн-профпроба: Разработка веб-интерфейсов',
        shortDescription: 'Создание адаптивной страницы и разбор типовых сценариев верстки.',
        organizationName: 'Колледж ГУАП',
        format: 'ONLINE',
        status: 'IN_PROGRESS',
        progressPercent: 65,
        durationHours: 8,
        lessonsCount: 6,
        skillTags: ['HTML/CSS', 'TypeScript', 'UI'],
      },
      {
        id: 'trial-alexey-2',
        courseId: 'course-telemetry-lab',
        title: 'Очная лаборатория: Телеметрия и бортовые сети БПЛА',
        shortDescription: 'Практикум на лабораторном стенде в учебном корпусе ГУАП.',
        organizationName: 'Колледж ГУАП',
        format: 'OFFLINE',
        status: 'COMPLETED',
        progressPercent: 100,
        durationHours: 6,
        lessonsCount: 4,
        skillTags: ['Телеметрия', 'Сети', 'Практикум'],
      },
    ],
    pendingConsentsCount: 1,
    signedConsentsCount: 2,
  },
  'demo-student-maria': {
    student: { ...DEMO_CHILD_2.student, streakDays: 11 },
    visibilityScope: DEMO_CHILD_2.visibilityScope,
    goalSpecialty: {
      id: 'spec-10-02-05',
      code: '10.02.05',
      title: 'Обеспечение информационной безопасности автоматизированных систем',
      instituteName: 'Колледж (ФПТИ) СПО ГУАП',
      organizationName: 'ГУАП',
      level: 'SPO',
      passingGpa: 4.62,
      passingConditions: {
        year: 2025,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        placesCount: 50,
      },
    },
    gpaReadinessPercent: 100,
    roadmap: {
      id: 'roadmap-maria',
      currentGoalTitle: 'Поступление в Колледж ГУАП на 10.02.05',
      completionPercent: 80,
      steps: [
        {
          id: 'm-step-1',
          order: 1,
          title: 'Пройти диагностику компетенций ГУАП',
          description: 'Выявлен высокий потенциал в информационной безопасности и криптографии.',
          status: 'COMPLETED',
          xpReward: 120,
          completedAt: '2026-09-02T12:00:00.000Z',
        },
        {
          id: 'm-step-2',
          order: 2,
          title: 'Завершить профпробу по анализу сетевого трафика',
          description: 'Успешно выполнена практическая работа и получен сертификат ГУАП.',
          status: 'COMPLETED',
          xpReward: 150,
          completedAt: '2026-09-10T15:40:00.000Z',
        },
        {
          id: 'm-step-3',
          order: 3,
          title: 'Подтвердить заявку на поступление в Колледж ГУАП',
          description: 'Проверить перечень документов и статус заявки в приёмной кампании.',
          status: 'ACTIVE',
          xpReward: 200,
          completedAt: null,
        },
      ],
    },
    diagnostics: {
      calculatedAt: '2026-09-02T12:00:00.000Z',
      summary: 'Сильная склонность к анализу защищённости систем, сетевым протоколам и аудиту.',
      dominantTracks: ['Кибербезопасность', 'Сетевая инженерия'],
      hardSkills: [
        { id: 'm-hs-1', name: 'Анализ сетевого трафика', score: 92 },
        { id: 'm-hs-2', name: 'Основы криптографии', score: 85 },
        { id: 'm-hs-3', name: 'Администрирование Linux', score: 79 },
      ],
      softSkills: [
        {
          id: 'm-ss-1',
          name: 'Внимание к деталям',
          score: 91,
          levelLabel: 'Высокий уровень',
          description: 'Точно выявляет несоответствия и риски в технических заданиях.',
        },
      ],
      recommendedSpecialties: [
        {
          id: 'spec-10-02-05',
          code: '10.02.05',
          title: 'Обеспечение информационной безопасности автоматизированных систем',
          instituteName: 'Колледж (ФПТИ) СПО ГУАП',
          organizationName: 'ГУАП',
          level: 'SPO',
          passingGpa: 4.62,
        },
      ],
    },
    trials: [
      {
        id: 'trial-maria-1',
        courseId: 'course-cybersec',
        title: 'Онлайн-профпроба: Защита сетей и анализ пакетов',
        shortDescription: 'Поиск уязвимостей в тестовом контуре и настройка правил фильтрации.',
        organizationName: 'Колледж ГУАП',
        format: 'ONLINE',
        status: 'COMPLETED',
        progressPercent: 100,
        durationHours: 10,
        lessonsCount: 8,
        skillTags: ['Кибербезопасность', 'Сети'],
      },
      {
        id: 'trial-maria-2',
        courseId: 'course-cyber-lab',
        title: 'Очная смена: Киберполигон Колледжа ГУАП',
        shortDescription: 'Командная защита учебной инфраструктуры в лаборатории ГУАП.',
        organizationName: 'Колледж ГУАП',
        format: 'OFFLINE',
        status: 'IN_PROGRESS',
        progressPercent: 50,
        durationHours: 6,
        lessonsCount: 4,
        skillTags: ['Киберполигон', 'Офлайн'],
      },
    ],
    pendingConsentsCount: 0,
    signedConsentsCount: 3,
  },
};

let demoChildrenState: ParentChildSummary[] = [INITIAL_DEMO_CHILD_1];

export function resetDemoParentState(): void {
  demoChildrenState = [INITIAL_DEMO_CHILD_1];
}

export const parentDemoData = {
  getChildren: (): ParentChildSummary[] => [...demoChildrenState],
  getOverview: (studentId: string): ParentChildOverview =>
    DEMO_OVERVIEWS[studentId] ?? DEMO_OVERVIEWS['demo-student-alexey']!,
  linkByCode: (rawCode: string): ParentChildSummary => {
    const normalized = normalizeAccessCode(rawCode);
    if (normalized !== 'GUAP26') {
      throw new ApiError({
        code: 'NOT_FOUND',
        statusCode: 404,
        message: 'Код доступа не найден',
      });
    }
    if (demoChildrenState.some((c) => c.studentId === DEMO_CHILD_2.studentId)) {
      throw new ApiError({
        code: 'CONFLICT',
        statusCode: 409,
        message: 'Профиль ребёнка уже привязан',
      });
    }
    demoChildrenState = [...demoChildrenState, DEMO_CHILD_2];
    return DEMO_CHILD_2;
  },
};

export const parentRepository = {
  async listChildren(signal?: AbortSignal): Promise<ParentChildSummary[]> {
    const raw = await apiClient.request('/parent/children', z.array(rawChildSchema), { signal });
    return raw.map(mapChildSummary);
  },

  async linkChildByCode(rawCode: string): Promise<ParentChildSummary> {
    const code = normalizeAccessCode(rawCode);
    const raw = await apiClient.request('/parent/children/link', rawChildSchema, {
      method: 'POST',
      body: { code },
    });
    return mapChildSummary(raw);
  },

  async setActiveChild(studentId: string): Promise<void> {
    await apiClient.request('/parent/active-child', z.unknown(), {
      method: 'PATCH',
      body: { studentId },
    });
  },

  async getChildOverview(studentId: string, signal?: AbortSignal): Promise<ParentChildOverview> {
    const encodedId = encodeURIComponent(studentId);
    const [overviewRaw, diagnosticRaw, consentsRaw] = await Promise.all([
      apiClient.request(`/parent/children/${encodedId}/overview`, rawOverviewSchema, { signal }),
      apiClient
        .request(`/parent/children/${encodedId}/diagnostic-report`, rawDiagnosticReportSchema, {
          signal,
        })
        .catch(() => null),
      apiClient.request('/parent/consents', rawConsentsSchema, { signal }).catch(() => ({
        consents: [],
      })),
    ]);

    const gpa = normalizeGpa(overviewRaw.student.gpa ?? overviewRaw.student.gpaOrExamScore);
    const rawGoal = overviewRaw.goalSpecialty ?? overviewRaw.student.enrolledSpecialty ?? null;
    const goalSpecialty = rawGoal ? mapSpecialty(rawGoal) : null;
    const gpaReadinessPercent = calculateGpaReadiness(gpa, goalSpecialty?.passingGpa ?? null);

    const roadmap = overviewRaw.roadmap
      ? {
          id: overviewRaw.roadmap.id,
          currentGoalTitle: overviewRaw.roadmap.currentGoalTitle,
          completionPercent: Math.min(
            100,
            Math.max(0, Math.round(overviewRaw.roadmap.completionPercent ?? 0)),
          ),
          steps: overviewRaw.roadmap.steps
            .map((step, index) => ({
              id: step.id,
              order: step.order ?? step.orderIndex ?? index + 1,
              title: step.title,
              description: step.description ?? '',
              status: mapStepStatus(step.status),
              xpReward: step.xpReward ?? 0,
              completedAt: step.completedAt ?? null,
            }))
            .sort((a, b) => a.order - b.order),
        }
      : null;

    const rawTrialList = overviewRaw.trials ?? overviewRaw.learning?.enrollments ?? [];
    const trials: ParentTrialItem[] = rawTrialList.map((trial) => {
      const shortDescription = trial.shortDescription ?? '';
      return {
        id: trial.id,
        courseId: trial.courseId,
        title: trial.title,
        shortDescription,
        organizationName: trial.organizationName?.trim() || 'Колледж ГУАП',
        format: trial.format ?? inferTrialFormat(trial.title, shortDescription),
        status: mapTrialStatus(trial.status),
        progressPercent: Math.min(100, Math.max(0, Math.round(trial.progressPercent ?? 0))),
        durationHours: trial.durationHours ? Number(trial.durationHours) : 6,
        lessonsCount: trial.lessonsCount ?? 4,
        skillTags: trial.skillTags ?? [],
      };
    });

    const diagResult = diagnosticRaw?.result ?? overviewRaw.latestDiagnosticSummary;
    const diagProfile = diagnosticRaw?.skillProfile ?? overviewRaw.skillProfile;
    const diagnostics: ParentDiagnosticsReport | null = diagResult
      ? {
          calculatedAt: diagResult.calculatedAt,
          summary:
            diagResult.summary?.trim() ||
            'Результаты профориентационной диагностики сформированы и учтены в маршруте.',
          dominantTracks:
            parseStringArray(diagProfile?.dominantTracks).length > 0
              ? parseStringArray(diagProfile?.dominantTracks)
              : parseStringArray(diagResult.dominantTracks),
          hardSkills: parseSkills(diagProfile?.hardSkills, 'hard'),
          softSkills: parseSkills(diagProfile?.softSkills, 'soft'),
          recommendedSpecialties: (diagnosticRaw?.recommendedSpecialties ?? []).map(mapSpecialty),
        }
      : null;

    const consentsList = consentsRaw.consents ?? [];
    const childConsents = consentsList.filter(
      (c) => !c.subjectUserId || c.subjectUserId === studentId,
    );

    return {
      student: {
        id: overviewRaw.student.id,
        fullName: overviewRaw.student.fullName,
        email: overviewRaw.student.email ?? '',
        educationStage: overviewRaw.student.educationStage ?? 'SCHOOL_9',
        gradeOrCourse: overviewRaw.student.gradeOrCourse ?? null,
        city: overviewRaw.student.city ?? null,
        gpa,
        enrollmentStatus: overviewRaw.student.enrollmentStatus ?? 'NOT_APPLIED',
        xp: overviewRaw.student.xp ?? 0,
        level: overviewRaw.student.level ?? 1,
        streakDays: overviewRaw.student.streakDays ?? 0,
      },
      visibilityScope: mapVisibilityScope(overviewRaw.visibilityScope),
      goalSpecialty,
      gpaReadinessPercent,
      roadmap,
      diagnostics,
      trials,
      pendingConsentsCount: childConsents.filter((c) => c.status === 'PENDING').length,
      signedConsentsCount: childConsents.filter((c) => c.status === 'SIGNED').length,
    };
  },

  async getMoreSummary(
    signal?: AbortSignal,
  ): Promise<{ childrenCount: number; pendingConsentsCount: number }> {
    const [children, consentsRaw] = await Promise.all([
      this.listChildren(signal),
      apiClient.request('/parent/consents', rawConsentsSchema, { signal }).catch(() => ({
        consents: [],
      })),
    ]);
    const consentsList = consentsRaw.consents ?? [];
    return {
      childrenCount: children.length,
      pendingConsentsCount: consentsList.filter((c) => c.status === 'PENDING').length,
    };
  },
};
