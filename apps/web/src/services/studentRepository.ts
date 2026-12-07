import { generateAccessCode } from '@career-nav/domain';
import type { AchievementType, RoadmapStep, RoadmapStepStatus } from '@career-nav/shared-types';
import { z } from 'zod';
import { useAuthStore } from '@/store/authStore';
import { apiClient } from './apiClient';

export type BackendEducationStage =
  'SCHOOL_9' | 'SCHOOL_10_11' | 'COLLEGE' | 'UNIVERSITY' | 'GRADUATE';

export interface StudentOnboardingPayload {
  birthDate?: string | null;
  educationStage: BackendEducationStage;
  gradeOrCourse: string;
  city: string;
  region: string;
  gpaOrExamScore: number;
  interests: string[];
  onboardingCompleted?: boolean;
}

export interface UpdateStudentProfilePayload {
  fullName: string;
  phone?: string;
  city: string;
  gradeOrCourse: string;
  gpaOrExamScore?: number;
}

export interface StudentAccessCode {
  code: string;
  formattedCode?: string;
  expiresAt: string;
}

export interface StudentProfileUserSummary {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  avatarUrl?: string;
}

export interface StudentProfileFull {
  user: StudentProfileUserSummary;
  profile: StudentProfileData;
  activeAccessCode: StudentAccessCode;
}

export interface StudentRoadmapData {
  id: string;
  studentId: string;
  currentGoalTitle: string;
  currentGoalSpecialtyId: string | null;
  currentGoalSpecialtyCode: string | null;
  completionPercent: number;
  steps: RoadmapStep[];
}

export interface StudentGoalSpecialty {
  id: string;
  code: string;
  title: string;
  instituteName: string;
  organizationName: string;
  cutoffScoreLastYear: number;
  cutoffPaidGpa?: number;
  budgetPlaces: number;
}

export interface StudentAchievementItem {
  id: string;
  code?: string;
  type: AchievementType;
  title: string;
  subtitle: string;
  issuedBy: string;
  xpBonus: number;
  progressPercent: number;
  earnedAt: string | null;
}

export interface StudentCertificateItem {
  id: string;
  certificateNumber: string;
  trialTitle: string;
  organizationName: string;
  issuedAt: string;
  scorePercent?: number;
}

export interface StudentAchievementsData {
  xp: number;
  level: number;
  currentStreakDays: number;
  achievements: StudentAchievementItem[];
  certificates: StudentCertificateItem[];
}

export const studentQueryKeys = {
  profile: ['student', 'profile'] as const,
  roadmap: ['student', 'roadmap'] as const,
  achievements: ['student', 'achievements'] as const,
  goalSpecialty: (idOrCode: string | null) => ['student', 'specialty', idOrCode] as const,
  dashboard: ['student', 'dashboard'] as const,
};

const studentProfileDataSchema = z.object({
  birthDate: z.string().nullable().optional(),
  educationStage: z
    .enum(['SCHOOL_9', 'SCHOOL_10_11', 'COLLEGE', 'UNIVERSITY', 'GRADUATE'])
    .nullable()
    .optional(),
  gradeOrCourse: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  region: z.string().nullable().optional(),
  gpaOrExamScore: z.number(),
  interests: z.array(z.string()),
  onboardingCompleted: z.boolean(),
  xp: z.number(),
  level: z.number(),
});

const getProfileResponseSchema = z.object({
  user: z
    .object({
      id: z.string(),
      email: z.string(),
      fullName: z.string(),
      phone: z.string().nullable().optional(),
    })
    .optional(),
  profile: studentProfileDataSchema,
  activeAccessCode: z
    .object({
      code: z.string(),
      formattedCode: z.string().optional(),
      expiresAt: z.string(),
    })
    .nullable()
    .optional(),
});

const updateMeResponseSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  phone: z.string().nullable().optional(),
});

const accessCodeResponseSchema = z.object({
  code: z.string(),
  formattedCode: z.string().optional(),
  expiresAt: z.string(),
});

const roadmapNodeApiSchema = z.object({
  id: z.string(),
  roadmapId: z.string().optional(),
  orderIndex: z.number().optional(),
  order: z.number().optional(),
  title: z.string(),
  description: z.string().optional(),
  category: z.string().optional(),
  status: z.enum(['LOCKED', 'ACTIVE', 'COMPLETED']),
  targetRoute: z.string().optional(),
  xpReward: z.number().optional(),
  completedAt: z.string().nullable().optional(),
});

const roadmapResponseSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  currentGoalTitle: z.string(),
  currentGoalSpecialtyId: z.string().nullable().optional(),
  currentGoalSpecialty: z
    .object({
      id: z.string(),
      code: z.string(),
      title: z.string(),
      level: z.string().optional(),
    })
    .nullable()
    .optional(),
  completionPercent: z.number().optional(),
  nodes: z.array(roadmapNodeApiSchema).optional(),
  steps: z.array(roadmapNodeApiSchema).optional(),
});

const specialtyPassingScoreSchema = z.object({
  year: z.number(),
  baseGrade: z.string(),
  fundingType: z.string(),
  passingScore: z.number(),
  placesCount: z.number().optional(),
});

const specialtyDetailResponseSchema = z.object({
  id: z.string(),
  code: z.string(),
  title: z.string(),
  directionName: z.string().nullable().optional(),
  organization: z
    .object({
      shortName: z.string().nullable().optional(),
      fullName: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  passingScores: z.array(specialtyPassingScoreSchema).optional(),
});

const gamificationAchievementApiSchema = z.object({
  id: z.string(),
  code: z.string().optional(),
  type: z.enum(['CERTIFICATE', 'ROADMAP_BADGE', 'DIAGNOSTIC_MILESTONE']).optional(),
  title: z.string(),
  subtitle: z.string().optional(),
  issuedBy: z.string().optional(),
  xpBonus: z.number().optional(),
  progressPercent: z.number().optional(),
  earnedAt: z.string().nullable().optional(),
});

const gamificationCertificateApiSchema = z.object({
  id: z.string(),
  certificateNumber: z.string(),
  trialTitle: z.string(),
  organizationName: z.string(),
  issuedAt: z.string(),
  scorePercent: z.number().optional(),
});

const gamificationResponseSchema = z.object({
  xp: z.number().optional(),
  level: z.number().optional(),
  streak: z
    .object({
      currentStreakDays: z.number().optional(),
    })
    .optional(),
  achievements: z.array(gamificationAchievementApiSchema).optional(),
  certificates: z.array(gamificationCertificateApiSchema).optional(),
});

export type StudentProfileData = z.infer<typeof studentProfileDataSchema>;

export const DEMO_ACCESS_CODE = 'GUAP26';

export const STUDENT_EDUCATION_STAGE_LABELS: Record<BackendEducationStage, string> = {
  SCHOOL_9: '9 класс (поступление в СПО)',
  SCHOOL_10_11: '10–11 класс (поступление в СПО)',
  COLLEGE: 'Колледж СПО ГУАП',
  UNIVERSITY: 'Бакалавриат / специалитет',
  GRADUATE: 'Выпускник',
};

function createDefaultMockProfile(): StudentProfileData {
  return {
    birthDate: '2009-05-14',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9 класс',
    city: 'Санкт-Петербург',
    region: 'Санкт-Петербург',
    gpaOrExamScore: 4.65,
    interests: ['Программная инженерия', 'Беспилотные авиационные системы', 'Кибербезопасность'],
    onboardingCompleted: true,
    xp: 420,
    level: 2,
  };
}

function createDefaultMockAccessCode(): StudentAccessCode {
  return {
    code: DEMO_ACCESS_CODE,
    formattedCode: DEMO_ACCESS_CODE,
    expiresAt: '2026-12-31T23:59:00.000Z',
  };
}

function createDefaultMockRoadmap(): StudentRoadmapData {
  const steps: RoadmapStep[] = [
    {
      id: 'step-profile',
      roadmapId: 'roadmap-guap-1',
      order: 1,
      title: 'Заполнить профиль и средний балл аттестата',
      description:
        'Укажите класс, город и средний балл аттестата для расчёта шансов в Колледж ГУАП.',
      category: 'DIAGNOSTIC',
      status: 'COMPLETED',
      targetRoute: '/student/profile',
      xpReward: 100,
      completedAt: '2026-11-28T12:00:00.000Z',
    },
    {
      id: 'step-diagnostic',
      roadmapId: 'roadmap-guap-1',
      order: 2,
      title: 'Пройти адаптивную диагностику склонностей',
      description:
        'Определите сильные технические направления и получите подборку специальностей СПО.',
      category: 'DIAGNOSTIC',
      status: 'COMPLETED',
      targetRoute: '/student/diagnostics',
      xpReward: 150,
      completedAt: '2026-12-01T15:30:00.000Z',
    },
    {
      id: 'step-trial',
      roadmapId: 'roadmap-guap-1',
      order: 3,
      title: 'Пройти онлайн-профпробу по программированию',
      description:
        'Решите практический кейс Колледжа ГУАП и получите обратную связь преподавателя.',
      category: 'TRIAL',
      status: 'ACTIVE',
      targetRoute: '/student/trials',
      xpReward: 200,
    },
    {
      id: 'step-specialties',
      roadmapId: 'roadmap-guap-1',
      order: 4,
      title: 'Сравнить специальности СПО и проходные баллы',
      description: 'Изучите бюджетные и контрактные места по специальностям Колледжа ГУАП.',
      category: 'SPECIALTY',
      status: 'LOCKED',
      targetRoute: '/student/specialties',
      xpReward: 120,
    },
    {
      id: 'step-calculator',
      roadmapId: 'roadmap-guap-1',
      order: 5,
      title: 'Проверить шансы в калькуляторе аттестата',
      description: 'Оцените запас по среднему баллу аттестата на бюджет и контракт.',
      category: 'ADMISSION',
      status: 'LOCKED',
      targetRoute: '/student/calculator',
      xpReward: 120,
    },
    {
      id: 'step-admission',
      roadmapId: 'roadmap-guap-1',
      order: 6,
      title: 'Подать оригинал аттестата в приёмную комиссию',
      description: 'Подготовьте документы к срокам приёмной кампании Колледжа СПО ГУАП 2026.',
      category: 'ADMISSION',
      status: 'LOCKED',
      targetRoute: '/student/specialties',
      xpReward: 250,
    },
  ];

  return {
    id: 'roadmap-guap-1',
    studentId: 'demo-STUDENT',
    currentGoalTitle: 'Информационные системы и программирование',
    currentGoalSpecialtyId: '09.02.07',
    currentGoalSpecialtyCode: '09.02.07',
    completionPercent: 33,
    steps,
  };
}

function createDefaultMockGoalSpecialty(): StudentGoalSpecialty {
  return {
    id: 'spec-09-02-07',
    code: '09.02.07',
    title: 'Информационные системы и программирование',
    instituteName: 'Колледж (ФПТИ) СПО ГУАП',
    organizationName: 'Колледж ГУАП',
    cutoffScoreLastYear: 4.68,
    cutoffPaidGpa: 3.85,
    budgetPlaces: 75,
  };
}

function createDefaultMockAchievements(): StudentAchievementsData {
  return {
    xp: 420,
    level: 2,
    currentStreakDays: 4,
    achievements: [
      {
        id: 'ach-onboarding',
        code: 'PROFILE_READY',
        type: 'ROADMAP_BADGE',
        title: 'Старт траектории ГУАП',
        subtitle: 'Профиль школьника заполнен, средний балл аттестата добавлен',
        issuedBy: 'Колледж СПО ГУАП',
        xpBonus: 100,
        progressPercent: 100,
        earnedAt: '2026-11-28T12:00:00.000Z',
      },
      {
        id: 'ach-diagnostic',
        code: 'DIAGNOSTIC_DONE',
        type: 'DIAGNOSTIC_MILESTONE',
        title: 'Карта склонностей открыта',
        subtitle: 'Пройдена адаптивная диагностика для выбора специальности СПО',
        issuedBy: 'Центр профориентации ГУАП',
        xpBonus: 150,
        progressPercent: 100,
        earnedAt: '2026-12-01T15:30:00.000Z',
      },
      {
        id: 'ach-trial-cert',
        code: 'FIRST_TRIAL_CERT',
        type: 'CERTIFICATE',
        title: 'Первая профпроба с сертификатом',
        subtitle: 'Завершён практический модуль «Основы Python и алгоритмы»',
        issuedBy: 'Колледж СПО ГУАП',
        xpBonus: 200,
        progressPercent: 100,
        earnedAt: '2026-12-04T11:20:00.000Z',
      },
      {
        id: 'ach-three-trials',
        code: 'THREE_TRIALS',
        type: 'ROADMAP_BADGE',
        title: 'Исследователь инженерных треков',
        subtitle: 'Пройдите 3 профессиональные пробы разных направлений СПО',
        issuedBy: 'Колледж СПО ГУАП',
        xpBonus: 250,
        progressPercent: 67,
        earnedAt: null,
      },
      {
        id: 'ach-streak',
        code: 'WEEK_STREAK',
        type: 'DIAGNOSTIC_MILESTONE',
        title: 'Ритм подготовки: 7 дней подряд',
        subtitle: 'Возвращайтесь к шагам маршрута и профпробам 7 дней подряд',
        issuedBy: 'Карьерный навигатор ГУАП',
        xpBonus: 120,
        progressPercent: 57,
        earnedAt: null,
      },
    ],
    certificates: [
      {
        id: 'cert-python-1',
        certificateNumber: 'GUAP-SPO-2026-0148',
        trialTitle: 'Онлайн-профпроба: Основы Python и алгоритмы',
        organizationName: 'Колледж (ФПТИ) СПО ГУАП',
        issuedAt: '2026-12-04T11:20:00.000Z',
        scorePercent: 94,
      },
    ],
  };
}

let mockStudentProfile: StudentProfileData = createDefaultMockProfile();
let mockAccessCode: StudentAccessCode = createDefaultMockAccessCode();
let mockRoadmap: StudentRoadmapData = createDefaultMockRoadmap();
let mockAchievements: StudentAchievementsData = createDefaultMockAchievements();
let cachedApiAccessCode: StudentAccessCode | null = null;

export function resetMockStudentProfile() {
  mockStudentProfile = createDefaultMockProfile();
}

export function resetMockStudentState() {
  mockStudentProfile = createDefaultMockProfile();
  mockAccessCode = createDefaultMockAccessCode();
  mockRoadmap = createDefaultMockRoadmap();
  mockAchievements = createDefaultMockAchievements();
  cachedApiAccessCode = null;
}

export function mapGradeToBackendStage(gradeOrCourse: string): BackendEducationStage {
  if (gradeOrCourse.includes('8') || gradeOrCourse.includes('9')) return 'SCHOOL_9';
  if (gradeOrCourse.includes('10') || gradeOrCourse.includes('11')) return 'SCHOOL_10_11';
  if (gradeOrCourse.includes('СПО') || gradeOrCourse.toLowerCase().includes('курс')) {
    return 'COLLEGE';
  }
  return 'SCHOOL_9';
}

export function mapBackendStageToShared(stage: BackendEducationStage): 'SCHOOL' | 'SPO' {
  return stage === 'COLLEGE' ? 'SPO' : 'SCHOOL';
}

export function normalizeCertificateGpa(score: number | undefined): number {
  if (score === undefined || !Number.isFinite(score)) {
    return 4.5;
  }
  if (score >= 3 && score <= 5) {
    return Math.round(score * 100) / 100;
  }
  if (score > 5) {
    const scale = score <= 100 ? 100 : 300;
    const normalized = 3 + (Math.min(score, scale) / scale) * 2;
    return Math.round(Math.min(5, Math.max(3, normalized)) * 100) / 100;
  }
  return 3;
}

export function parseCertificateGpa(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return Math.round(parsed * 100) / 100;
}

export function parseStrictCertificateGpa(raw: string): number | null {
  const parsed = parseCertificateGpa(raw);
  if (parsed === null || parsed < 3 || parsed > 5) {
    return null;
  }
  return parsed;
}

export function calculateReadiness(score: number, cutoff: number): number {
  if (!Number.isFinite(cutoff) || cutoff <= 0) {
    return 0;
  }
  const normalizedScore = normalizeCertificateGpa(score);
  const normalizedCutoff = normalizeCertificateGpa(cutoff);
  return Math.max(0, Math.min(100, Math.round((normalizedScore / normalizedCutoff) * 100)));
}

export function formatShortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function mapRoadmapTargetToWebRoute(targetRoute: string): string {
  const normalized = targetRoute.trim().toLowerCase();
  if (normalized.includes('profile')) return '/student/profile';
  if (normalized.includes('diagnostic')) return '/student/diagnostics';
  if (normalized.includes('trial')) return '/student/trials';
  if (normalized.includes('calculator') || normalized.includes('admission')) {
    return '/student/calculator';
  }
  if (normalized.includes('specialt') || normalized.includes('catalog')) {
    return '/student/specialties';
  }
  if (normalized.includes('navi') || normalized.includes('assistant')) return '/student/navi';
  if (normalized.includes('achiev')) return '/student/achievements';
  if (normalized.includes('skill')) return '/student/skills';
  if (normalized.startsWith('/student')) return targetRoute;
  return '/student/roadmap';
}

function mapCategory(raw: string): RoadmapStep['category'] {
  switch (raw) {
    case 'DIAGNOSTIC':
    case 'TRIAL':
    case 'SPECIALTY':
    case 'ADMISSION':
    case 'CAREER':
      return raw;
    default:
      return 'ADMISSION';
  }
}

function isMockSession() {
  return useAuthStore.getState().session?.source === 'mock';
}

export const studentRepository = {
  async getProfile(signal?: AbortSignal): Promise<StudentProfileData> {
    if (isMockSession()) {
      return { ...mockStudentProfile, interests: [...mockStudentProfile.interests] };
    }
    const { profile } = await apiClient.request('/student/profile', getProfileResponseSchema, {
      signal,
    });
    return profile;
  },

  async getProfileDetails(signal?: AbortSignal): Promise<StudentProfileFull> {
    const authUser = useAuthStore.getState().user;
    if (isMockSession()) {
      return {
        user: {
          id: authUser?.id ?? 'demo-STUDENT',
          email: authUser?.email ?? 'artem.sokolov@guap.ru',
          fullName: authUser?.fullName ?? 'Артём Соколов',
          phone: authUser?.phone ?? '+7 (921) 555-26-09',
          avatarUrl: authUser?.avatarUrl,
        },
        profile: { ...mockStudentProfile, interests: [...mockStudentProfile.interests] },
        activeAccessCode: { ...mockAccessCode },
      };
    }

    const response = await apiClient.request('/student/profile', getProfileResponseSchema, {
      signal,
    });
    const activeAccessCode =
      response.activeAccessCode ?? cachedApiAccessCode ?? createDefaultMockAccessCode();

    return {
      user: {
        id: response.user?.id ?? authUser?.id ?? 'student',
        email: response.user?.email ?? authUser?.email ?? '',
        fullName: response.user?.fullName ?? authUser?.fullName ?? 'Школьник',
        phone: response.user?.phone ?? authUser?.phone ?? null,
        avatarUrl: authUser?.avatarUrl,
      },
      profile: response.profile,
      activeAccessCode,
    };
  },

  async updateProfile(payload: UpdateStudentProfilePayload): Promise<StudentProfileFull> {
    const trimmedName = payload.fullName.trim();
    const trimmedPhone = payload.phone?.trim() ?? '';
    const trimmedCity = payload.city.trim();
    const trimmedGrade = payload.gradeOrCourse.trim();
    const roundedGpa =
      payload.gpaOrExamScore !== undefined
        ? Math.round(payload.gpaOrExamScore * 100) / 100
        : undefined;
    const educationStage = mapGradeToBackendStage(trimmedGrade);

    if (isMockSession()) {
      mockStudentProfile = {
        ...mockStudentProfile,
        city: trimmedCity,
        gradeOrCourse: trimmedGrade,
        educationStage,
        ...(roundedGpa !== undefined ? { gpaOrExamScore: roundedGpa } : {}),
      };
      useAuthStore.getState().syncUserProfile({
        fullName: trimmedName,
        phone: trimmedPhone,
      });
      return this.getProfileDetails();
    }

    const studentBody: Record<string, unknown> = {
      city: trimmedCity,
      gradeOrCourse: trimmedGrade,
      educationStage,
      ...(roundedGpa !== undefined ? { gpaOrExamScore: Number(roundedGpa.toFixed(2)) } : {}),
    };

    const [updatedProfile] = await Promise.all([
      apiClient.request('/student/profile', studentProfileDataSchema, {
        method: 'PATCH',
        body: studentBody,
      }),
      apiClient.request('/me', updateMeResponseSchema, {
        method: 'PATCH',
        body: {
          fullName: trimmedName,
          phone: trimmedPhone.length > 0 ? trimmedPhone : null,
        },
      }),
    ]);

    useAuthStore.getState().syncUserProfile({
      fullName: trimmedName,
      phone: trimmedPhone,
    });

    const authUser = useAuthStore.getState().user;
    return {
      user: {
        id: authUser?.id ?? 'student',
        email: authUser?.email ?? '',
        fullName: trimmedName,
        phone: trimmedPhone || null,
        avatarUrl: authUser?.avatarUrl,
      },
      profile: updatedProfile,
      activeAccessCode: cachedApiAccessCode ?? createDefaultMockAccessCode(),
    };
  },

  async regenerateParentAccessCode(): Promise<StudentAccessCode> {
    if (isMockSession()) {
      let nextCode = generateAccessCode(6);
      while (nextCode === mockAccessCode.code) {
        nextCode = generateAccessCode(6);
      }
      mockAccessCode = {
        code: nextCode,
        formattedCode: nextCode,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      };
      return { ...mockAccessCode };
    }

    const generated = await apiClient.request(
      '/student/access-code/regenerate',
      accessCodeResponseSchema,
      {
        method: 'POST',
        body: {
          canViewDiagnostics: true,
          canViewTrials: true,
          canViewRoadmap: true,
        },
      },
    );
    cachedApiAccessCode = generated;
    return generated;
  },

  async getRoadmap(signal?: AbortSignal): Promise<StudentRoadmapData> {
    if (isMockSession()) {
      return {
        ...mockRoadmap,
        steps: mockRoadmap.steps.map((step) => ({ ...step })),
      };
    }

    const raw = await apiClient.request('/roadmap', roadmapResponseSchema, { signal });
    const sourceSteps = raw.nodes ?? raw.steps ?? [];
    const steps: RoadmapStep[] = sourceSteps.map((step, index) => ({
      id: step.id,
      roadmapId: step.roadmapId ?? raw.id,
      order: step.orderIndex ?? step.order ?? index + 1,
      title: step.title,
      description: step.description ?? '',
      category: mapCategory(step.category ?? 'ADMISSION'),
      status: step.status as RoadmapStepStatus,
      targetRoute: mapRoadmapTargetToWebRoute(step.targetRoute ?? '/student/roadmap'),
      xpReward: step.xpReward ?? 0,
      completedAt: step.completedAt ?? undefined,
    }));

    return {
      id: raw.id,
      studentId: raw.studentId,
      currentGoalTitle: raw.currentGoalTitle,
      currentGoalSpecialtyId: raw.currentGoalSpecialtyId ?? raw.currentGoalSpecialty?.id ?? null,
      currentGoalSpecialtyCode: raw.currentGoalSpecialty?.code ?? null,
      completionPercent: raw.completionPercent ?? 0,
      steps,
    };
  },

  async getGoalSpecialty(
    idOrCode: string,
    signal?: AbortSignal,
  ): Promise<StudentGoalSpecialty | null> {
    if (isMockSession()) {
      return { ...createDefaultMockGoalSpecialty() };
    }

    try {
      const raw = await apiClient.request(
        `/specialties/${encodeURIComponent(idOrCode)}`,
        specialtyDetailResponseSchema,
        { signal },
      );

      const passingScores = raw.passingScores ?? [];
      const budgetScores = passingScores.filter(
        (item) => item.fundingType === 'BUDGET' && item.passingScore > 0,
      );
      const paidScores = passingScores.filter(
        (item) => item.fundingType === 'PAID' && item.passingScore > 0,
      );
      const preferredBudget =
        budgetScores.find((item) => item.baseGrade === 'GRADE_9') ?? budgetScores[0];
      const preferredPaid =
        paidScores.find((item) => item.baseGrade === 'GRADE_9') ?? paidScores[0];

      const totalBudgetPlaces = budgetScores.reduce(
        (sum, item) => sum + (item.placesCount ?? 0),
        0,
      );

      return {
        id: raw.id,
        code: raw.code,
        title: raw.title,
        instituteName: raw.organization?.fullName ?? raw.directionName ?? 'Колледж СПО ГУАП',
        organizationName: raw.organization?.shortName ?? 'Колледж ГУАП',
        cutoffScoreLastYear: normalizeCertificateGpa(preferredBudget?.passingScore ?? 4.65),
        cutoffPaidGpa: preferredPaid
          ? normalizeCertificateGpa(preferredPaid.passingScore)
          : undefined,
        budgetPlaces: totalBudgetPlaces > 0 ? totalBudgetPlaces : 75,
      };
    } catch {
      return null;
    }
  },

  async getAchievements(signal?: AbortSignal): Promise<StudentAchievementsData> {
    if (isMockSession()) {
      return {
        ...mockAchievements,
        achievements: mockAchievements.achievements.map((item) => ({ ...item })),
        certificates: mockAchievements.certificates.map((cert) => ({ ...cert })),
      };
    }

    const raw = await apiClient.request('/gamification/me', gamificationResponseSchema, { signal });
    return {
      xp: raw.xp ?? 0,
      level: raw.level ?? 1,
      currentStreakDays: raw.streak?.currentStreakDays ?? 0,
      achievements: (raw.achievements ?? []).map((item) => ({
        id: item.id,
        code: item.code,
        type: item.type ?? 'ROADMAP_BADGE',
        title: item.title,
        subtitle: item.subtitle ?? '',
        issuedBy: item.issuedBy ?? 'Колледж СПО ГУАП',
        xpBonus: item.xpBonus ?? 0,
        progressPercent: item.progressPercent ?? 0,
        earnedAt: item.earnedAt ?? null,
      })),
      certificates: raw.certificates ?? [],
    };
  },

  async completeOnboarding(payload: StudentOnboardingPayload): Promise<StudentProfileData> {
    const body = {
      ...payload,
      gpaOrExamScore: Number(payload.gpaOrExamScore.toFixed(2)),
      onboardingCompleted: true,
    };

    if (isMockSession()) {
      const bonus = mockStudentProfile.onboardingCompleted ? 0 : 100;
      mockStudentProfile = {
        ...mockStudentProfile,
        ...body,
        xp: mockStudentProfile.xp + bonus,
      };
      return { ...mockStudentProfile, interests: [...mockStudentProfile.interests] };
    }

    return apiClient.request('/student/profile', studentProfileDataSchema, {
      method: 'PATCH',
      body,
    });
  },

  async skipOnboarding(): Promise<StudentProfileData> {
    if (isMockSession()) {
      mockStudentProfile = {
        ...mockStudentProfile,
        onboardingCompleted: true,
      };
      return { ...mockStudentProfile, interests: [...mockStudentProfile.interests] };
    }

    return apiClient.request('/student/profile', studentProfileDataSchema, {
      method: 'PATCH',
      body: { onboardingCompleted: true },
    });
  },
};
