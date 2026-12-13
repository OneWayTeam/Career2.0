import { ApiError } from '@career-nav/api-contracts';
import { normalizeAccessCode } from '@career-nav/domain';
import { z } from 'zod';
import { apiClient } from './apiClient';

export const parentQueryKeys = {
  children: ['parent-children'] as const,
  overviewAll: ['parent-overview'] as const,
  overview: (studentId: string | null) => ['parent-overview', studentId] as const,
  reportAll: ['parent-report'] as const,
  report: (studentId: string | null) => ['parent-report', studentId] as const,
  consents: ['parent-consents'] as const,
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

export type ParentBaseGrade = 'GRADE_9' | 'GRADE_11';
export type ParentFundingType = 'BUDGET' | 'PAID';
export type ParentStudyForm = 'FULL_TIME' | 'PART_TIME' | 'EXTRAMURAL';
export type ParentAdmissionChanceBand = 'HIGH' | 'BORDERLINE' | 'BELOW';
export type ParentRecommendationCategory =
  'GPA' | 'TRIALS' | 'DIAGNOSTICS' | 'CONSENTS' | 'ROADMAP' | 'GOAL';
export type ParentRecommendationPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ParentReportQuotaSlot {
  year: number;
  studyForm: ParentStudyForm;
  passingGpa: number | null;
  placesCount: number;
  available: boolean;
  tuitionPerYearRub: number | null;
}

export interface ParentReportConditionSlot extends ParentReportQuotaSlot {
  baseGrade: ParentBaseGrade;
  fundingType: ParentFundingType;
}

export interface ParentReportAdmissionChance {
  band: ParentAdmissionChanceBand;
  delta: number;
  readinessPercent: number;
  comparedAgainst: ParentFundingType;
}

export interface ParentReportTargetSpecialty {
  id: string;
  code: string;
  title: string;
  instituteName: string;
  organizationName: string | null;
  level: ParentSpecialtyLevel | null;
  campaignYear: number | null;
  baseGrade: ParentBaseGrade;
  activePassingGpa: number | null;
  activePassingConditions: ParentPassingConditions | null;
  budget: ParentReportQuotaSlot | null;
  paid: ParentReportQuotaSlot | null;
  allConditions: ParentReportConditionSlot[];
  admissionChance: ParentReportAdmissionChance | null;
}

export interface ParentReportActiveApplication {
  id: string;
  specialtyId: string;
  specialtyCode: string | null;
  specialtyTitle: string | null;
  specialtyLevel: 'SPO' | 'VO_BACHELOR' | 'VO_SPECIALIST' | null;
  organizationName: string | null;
  matchesTargetSpecialty: boolean;
  baseGrade: ParentBaseGrade;
  fundingType: ParentFundingType;
  status: string;
  submittedAt: string | null;
}

export interface ParentReportRoadmapStepSummary {
  id: string;
  order: number;
  title: string;
  status: ParentRoadmapStep['status'];
  completedAt: string | null;
}

export interface ParentReportRoadmapSummary {
  id: string;
  currentGoalTitle: string;
  completionPercent: number;
  totalSteps: number;
  completedSteps: number;
  activeStepTitle: string | null;
  steps: ParentReportRoadmapStepSummary[];
}

export interface ParentReportTrialItem {
  id: string;
  courseId: string;
  title: string;
  organizationName: string;
  format: 'ONLINE' | 'OFFLINE';
  status: ParentTrialItem['status'];
  progressPercent: number;
  durationHours: number;
  lessonsCount: number;
}

export interface ParentReportTrialsSummary {
  totalCount: number;
  completedCount: number;
  inProgressCount: number;
  onlineCount: number;
  offlineCount: number;
  certificatesCount: number;
  items: ParentReportTrialItem[];
}

export interface ParentReportRecommendedSpecialty extends ParentGoalSpecialty {
  budgetPlaces: number | null;
  paidPlaces: number | null;
}

export interface ParentReportDiagnosticsSummary {
  calculatedAt: string;
  summary: string;
  dominantTracks: string[];
  topHardSkills: ParentSkillItem[];
  topSoftSkills: ParentSkillItem[];
  recommendedSpecialties: ParentReportRecommendedSpecialty[];
}

export interface ParentReportConsentsSummary {
  pendingCount: number;
  signedCount: number;
  revokedCount: number;
  pendingTitles: string[];
}

export interface ParentReportRecommendation {
  id: string;
  category: ParentRecommendationCategory;
  priority: ParentRecommendationPriority;
  title: string;
  description: string;
  timeframe: string;
  actionRoute: string | null;
}

export interface ParentChildReport {
  generatedAt: string;
  student: ParentChildSummary['student'] & {
    baseGrade: ParentBaseGrade;
    streakDays: number;
  };
  visibilityScope: ParentVisibilityScope;
  targetSpecialty: ParentReportTargetSpecialty | null;
  activeApplication: ParentReportActiveApplication | null;
  roadmapSummary: ParentReportRoadmapSummary | null;
  trialsSummary: ParentReportTrialsSummary | null;
  diagnosticsSummary: ParentReportDiagnosticsSummary | null;
  consentsSummary: ParentReportConsentsSummary;
  recommendations: ParentReportRecommendation[];
}

export type ParentConsentStatus = 'PENDING' | 'SIGNED' | 'REVOKED';

export interface ParentConsentItem {
  id: string;
  documentId: string;
  documentType: string;
  subjectUserId: string;
  signerUserId: string | null;
  subjectName: string;
  status: ParentConsentStatus;
  isOwnConsent: boolean;
  isCurrentEdition: boolean;
  canSign: boolean;
  canWithdraw: boolean;
  friendlyTitle: string;
  purpose: string;
  isRequired: boolean;
  documentVersion: string;
  documentBody: string;
  signedAt: string | null;
  revokedAt: string | null;
  withdrawalReason: string | null;
  updatedAt: string;
}

export interface ParentConsentsCounts {
  all: number;
  pending: number;
  signed: number;
  revoked: number;
}

export interface ParentConsentsBundle {
  consents: ParentConsentItem[];
  counts: ParentConsentsCounts;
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

const rawEnrichedConsentSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  documentType: z.string(),
  subjectUserId: z.string(),
  signerUserId: z.string().nullable().optional(),
  subjectName: z.string().nullable().optional(),
  status: z.string(),
  isOwnConsent: z.boolean().optional(),
  isCurrentEdition: z.boolean().optional(),
  canSign: z.boolean().optional(),
  canWithdraw: z.boolean().optional(),
  friendlyTitle: z.string().nullable().optional(),
  purpose: z.string().nullable().optional(),
  isRequired: z.boolean().optional(),
  documentVersion: z.string().nullable().optional(),
  documentBody: z.string().nullable().optional(),
  signedAt: z.string().nullable().optional(),
  revokedAt: z.string().nullable().optional(),
  withdrawnAt: z.string().nullable().optional(),
  withdrawalReason: z.string().nullable().optional(),
  updatedAt: z.string().optional(),
  document: z
    .object({
      title: z.string().nullable().optional(),
      version: z.string().nullable().optional(),
      contentMarkdown: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  subjectUser: z
    .object({
      fullName: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
});

const rawConsentsBundleSchema = z.object({
  consents: z.array(rawEnrichedConsentSchema).optional(),
  counts: z
    .object({
      all: z.number().int().nonnegative(),
      pending: z.number().int().nonnegative(),
      signed: z.number().int().nonnegative(),
      revoked: z.number().int().nonnegative(),
    })
    .optional(),
});

const rawConsentMutationResponseSchema = z.union([
  rawEnrichedConsentSchema,
  z.object({
    consent: rawEnrichedConsentSchema,
  }),
]);

const rawReportQuotaSlotSchema = z.object({
  year: z.number().int(),
  studyForm: z.enum(['FULL_TIME', 'PART_TIME', 'EXTRAMURAL']),
  passingGpa: z.union([z.number(), z.string()]).nullable().optional(),
  placesCount: z.number().int().nonnegative(),
  available: z.boolean(),
  tuitionPerYearRub: z.union([z.number(), z.string()]).nullable().optional(),
});

const rawReportConditionSlotSchema = rawReportQuotaSlotSchema.extend({
  baseGrade: z.enum(['GRADE_9', 'GRADE_11']),
  fundingType: z.enum(['BUDGET', 'PAID']),
});

const rawReportAdmissionChanceSchema = z.object({
  band: z.enum(['HIGH', 'BORDERLINE', 'BELOW']),
  delta: z.number(),
  readinessPercent: z.number(),
  comparedAgainst: z.enum(['BUDGET', 'PAID']),
});

const rawReportTargetSpecialtySchema = z.object({
  id: z.string(),
  code: z.string(),
  title: z.string(),
  instituteName: z.string().nullable().optional(),
  organizationName: z.string().nullable().optional(),
  level: z.enum(['SPO', 'VO_BACHELOR', 'VO_SPECIALIST']).nullable().optional(),
  campaignYear: z.number().int().nullable().optional(),
  baseGrade: z.enum(['GRADE_9', 'GRADE_11']),
  activePassingGpa: z.union([z.number(), z.string()]).nullable().optional(),
  activePassingConditions: rawPassingConditionsSchema.nullable().optional(),
  budget: rawReportQuotaSlotSchema.nullable().optional(),
  paid: rawReportQuotaSlotSchema.nullable().optional(),
  allConditions: z.array(rawReportConditionSlotSchema).optional(),
  admissionChance: rawReportAdmissionChanceSchema.nullable().optional(),
});

const rawReportRecommendedSpecialtySchema = rawSpecialtySchema.extend({
  budgetPlaces: z.number().int().nonnegative().nullable().optional(),
  paidPlaces: z.number().int().nonnegative().nullable().optional(),
});

const rawChildReportSchema = z.object({
  generatedAt: z.string(),
  student: z.object({
    id: z.string(),
    fullName: z.string(),
    email: z.string().optional(),
    educationStage: z.string().optional(),
    gradeOrCourse: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    baseGrade: z.enum(['GRADE_9', 'GRADE_11']).optional(),
    gpa: z.number().nullable().optional(),
    gpaOrExamScore: z.union([z.number(), z.string()]).nullable().optional(),
    enrollmentStatus: z.string().optional(),
    xp: z.number().optional(),
    level: z.number().optional(),
    streakDays: z.number().optional(),
  }),
  visibilityScope: visibilityScopeSchema.optional(),
  targetSpecialty: rawReportTargetSpecialtySchema.nullable().optional(),
  activeApplication: z
    .object({
      id: z.string(),
      specialtyId: z.string(),
      specialtyCode: z.string().nullable().optional(),
      specialtyTitle: z.string().nullable().optional(),
      specialtyLevel: z.enum(['SPO', 'VO_BACHELOR', 'VO_SPECIALIST']).nullable().optional(),
      organizationName: z.string().nullable().optional(),
      matchesTargetSpecialty: z.boolean().optional(),
      baseGrade: z.enum(['GRADE_9', 'GRADE_11']),
      fundingType: z.enum(['BUDGET', 'PAID']),
      status: z.string(),
      submittedAt: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  roadmapSummary: z
    .object({
      id: z.string(),
      currentGoalTitle: z.string(),
      completionPercent: z.number(),
      totalSteps: z.number().int().nonnegative(),
      completedSteps: z.number().int().nonnegative(),
      activeStepTitle: z.string().nullable().optional(),
      steps: z.array(
        z.object({
          id: z.string(),
          order: z.number().int(),
          title: z.string(),
          status: z.string(),
          completedAt: z.string().nullable().optional(),
        }),
      ),
    })
    .nullable()
    .optional(),
  trialsSummary: z
    .object({
      totalCount: z.number().int().nonnegative(),
      completedCount: z.number().int().nonnegative(),
      inProgressCount: z.number().int().nonnegative(),
      onlineCount: z.number().int().nonnegative(),
      offlineCount: z.number().int().nonnegative(),
      certificatesCount: z.number().int().nonnegative(),
      items: z.array(
        z.object({
          id: z.string(),
          courseId: z.string(),
          title: z.string(),
          organizationName: z.string().nullable().optional(),
          format: z.enum(['ONLINE', 'OFFLINE']),
          status: z.string(),
          progressPercent: z.number(),
          durationHours: z.union([z.number(), z.string()]).nullable().optional(),
          lessonsCount: z.number().nullable().optional(),
        }),
      ),
    })
    .nullable()
    .optional(),
  diagnosticsSummary: z
    .object({
      calculatedAt: z.string(),
      summary: z.string().nullable().optional(),
      dominantTracks: z.unknown().optional(),
      topHardSkills: z.unknown().optional(),
      topSoftSkills: z.unknown().optional(),
      recommendedSpecialties: z.array(rawReportRecommendedSpecialtySchema).optional(),
    })
    .nullable()
    .optional(),
  consentsSummary: z
    .object({
      pendingCount: z.number().int().nonnegative(),
      signedCount: z.number().int().nonnegative(),
      revokedCount: z.number().int().nonnegative(),
      pendingTitles: z.array(z.string()).optional(),
    })
    .optional(),
  recommendations: z
    .array(
      z.object({
        id: z.string(),
        category: z.enum(['GPA', 'TRIALS', 'DIAGNOSTICS', 'CONSENTS', 'ROADMAP', 'GOAL']),
        priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
        title: z.string(),
        description: z.string(),
        timeframe: z.string(),
        actionRoute: z.string().nullable().optional(),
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

export function formatStudyForm(studyForm: ParentStudyForm): string {
  switch (studyForm) {
    case 'FULL_TIME':
      return 'очная';
    case 'PART_TIME':
      return 'очно-заочная';
    case 'EXTRAMURAL':
      return 'заочная';
  }
}

export function formatRublesPerYear(amount: number | null | undefined): string | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount) || amount <= 0) {
    return null;
  }
  return `${new Intl.NumberFormat('ru-RU').format(Math.round(amount))} ₽ / год`;
}

export function formatPassingConditions(
  conditions: ParentPassingConditions | null | undefined,
): string | null {
  if (!conditions) return null;
  const gradeLabel = conditions.baseGrade === 'GRADE_9' ? '9 кл.' : '11 кл.';
  const fundingLabel = conditions.fundingType === 'BUDGET' ? 'бюджет' : 'платное';
  const formLabel = formatStudyForm(conditions.studyForm);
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
          description:
            'Пройти очную практику в кампусе Колледжа ГУАП и получить разбор преподавателя.',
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
          description:
            'Успешно выполнена практическая работа и получена оценка преподавателя ГУАП.',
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

function normalizeTuition(raw: number | string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const num = typeof raw === 'string' ? Number(raw) : raw;
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

function mapQuotaSlot(raw: z.infer<typeof rawReportQuotaSlotSchema>): ParentReportQuotaSlot {
  const available = raw.available && raw.placesCount > 0;
  return {
    year: raw.year,
    studyForm: raw.studyForm,
    passingGpa: available ? normalizeGpa(raw.passingGpa) : null,
    placesCount: raw.placesCount,
    available,
    tuitionPerYearRub: normalizeTuition(raw.tuitionPerYearRub),
  };
}

function mapChildReport(raw: z.infer<typeof rawChildReportSchema>): ParentChildReport {
  const gpa = normalizeGpa(raw.student.gpa ?? raw.student.gpaOrExamScore);
  const visibilityScope = mapVisibilityScope(raw.visibilityScope);

  const targetSpecialty: ParentReportTargetSpecialty | null = raw.targetSpecialty
    ? (() => {
        const activePassingGpa = normalizeGpa(raw.targetSpecialty.activePassingGpa);
        const admissionChance =
          gpa !== null && activePassingGpa !== null && raw.targetSpecialty.admissionChance
            ? {
                band: raw.targetSpecialty.admissionChance.band,
                delta: Number(raw.targetSpecialty.admissionChance.delta.toFixed(2)),
                readinessPercent: Math.min(
                  100,
                  Math.max(0, Math.round(raw.targetSpecialty.admissionChance.readinessPercent)),
                ),
                comparedAgainst: raw.targetSpecialty.admissionChance.comparedAgainst,
              }
            : null;
        return {
          id: raw.targetSpecialty.id,
          code: raw.targetSpecialty.code,
          title: raw.targetSpecialty.title,
          instituteName: raw.targetSpecialty.instituteName?.trim() || '',
          organizationName: raw.targetSpecialty.organizationName?.trim() || null,
          level: raw.targetSpecialty.level ?? null,
          campaignYear: raw.targetSpecialty.campaignYear ?? null,
          baseGrade: raw.targetSpecialty.baseGrade,
          activePassingGpa,
          activePassingConditions: raw.targetSpecialty.activePassingConditions ?? null,
          budget: raw.targetSpecialty.budget ? mapQuotaSlot(raw.targetSpecialty.budget) : null,
          paid: raw.targetSpecialty.paid ? mapQuotaSlot(raw.targetSpecialty.paid) : null,
          allConditions: (raw.targetSpecialty.allConditions ?? []).map((slot) => ({
            ...mapQuotaSlot(slot),
            baseGrade: slot.baseGrade,
            fundingType: slot.fundingType,
          })),
          admissionChance,
        };
      })()
    : null;

  const roadmapSummary: ParentReportRoadmapSummary | null =
    visibilityScope.canViewRoadmap && raw.roadmapSummary
      ? {
          id: raw.roadmapSummary.id,
          currentGoalTitle: raw.roadmapSummary.currentGoalTitle,
          completionPercent: Math.min(
            100,
            Math.max(0, Math.round(raw.roadmapSummary.completionPercent)),
          ),
          totalSteps: raw.roadmapSummary.totalSteps,
          completedSteps: raw.roadmapSummary.completedSteps,
          activeStepTitle: raw.roadmapSummary.activeStepTitle ?? null,
          steps: raw.roadmapSummary.steps
            .map((step) => ({
              id: step.id,
              order: step.order,
              title: step.title,
              status: mapStepStatus(step.status),
              completedAt: step.completedAt ?? null,
            }))
            .sort((a, b) => a.order - b.order),
        }
      : null;

  const trialsSummary: ParentReportTrialsSummary | null =
    visibilityScope.canViewTrials && raw.trialsSummary
      ? {
          totalCount: raw.trialsSummary.totalCount,
          completedCount: raw.trialsSummary.completedCount,
          inProgressCount: raw.trialsSummary.inProgressCount,
          onlineCount: raw.trialsSummary.onlineCount,
          offlineCount: raw.trialsSummary.offlineCount,
          certificatesCount: raw.trialsSummary.certificatesCount,
          items: raw.trialsSummary.items.map((item) => ({
            id: item.id,
            courseId: item.courseId,
            title: item.title,
            organizationName: item.organizationName?.trim() || 'Колледж ГУАП',
            format: item.format,
            status: mapTrialStatus(item.status),
            progressPercent: Math.min(100, Math.max(0, Math.round(item.progressPercent))),
            durationHours: item.durationHours ? Number(item.durationHours) : 6,
            lessonsCount: item.lessonsCount ?? 4,
          })),
        }
      : null;

  const diagnosticsSummary: ParentReportDiagnosticsSummary | null =
    visibilityScope.canViewDiagnostics && raw.diagnosticsSummary
      ? {
          calculatedAt: raw.diagnosticsSummary.calculatedAt,
          summary:
            raw.diagnosticsSummary.summary?.trim() ||
            'Результаты профориентационной диагностики сформированы и учтены в маршруте.',
          dominantTracks: parseStringArray(raw.diagnosticsSummary.dominantTracks),
          topHardSkills: parseSkills(raw.diagnosticsSummary.topHardSkills, 'hard'),
          topSoftSkills: parseSkills(raw.diagnosticsSummary.topSoftSkills, 'soft'),
          recommendedSpecialties: (raw.diagnosticsSummary.recommendedSpecialties ?? []).map(
            (spec) => ({
              ...mapSpecialty(spec),
              budgetPlaces: spec.budgetPlaces ?? null,
              paidPlaces: spec.paidPlaces ?? null,
            }),
          ),
        }
      : null;

  return {
    generatedAt: raw.generatedAt,
    student: {
      id: raw.student.id,
      fullName: raw.student.fullName,
      email: raw.student.email ?? '',
      educationStage: raw.student.educationStage ?? 'SCHOOL_9',
      gradeOrCourse: raw.student.gradeOrCourse ?? null,
      city: raw.student.city ?? null,
      baseGrade:
        raw.student.baseGrade ??
        (raw.student.educationStage === 'SCHOOL_10_11' ? 'GRADE_11' : 'GRADE_9'),
      gpa,
      enrollmentStatus: raw.student.enrollmentStatus ?? 'NOT_APPLIED',
      xp: raw.student.xp ?? 0,
      level: raw.student.level ?? 1,
      streakDays: raw.student.streakDays ?? 0,
    },
    visibilityScope,
    targetSpecialty,
    activeApplication: raw.activeApplication
      ? {
          id: raw.activeApplication.id,
          specialtyId: raw.activeApplication.specialtyId,
          specialtyCode: raw.activeApplication.specialtyCode?.trim() || null,
          specialtyTitle: raw.activeApplication.specialtyTitle?.trim() || null,
          specialtyLevel: raw.activeApplication.specialtyLevel ?? null,
          organizationName: raw.activeApplication.organizationName?.trim() || null,
          matchesTargetSpecialty:
            raw.activeApplication.matchesTargetSpecialty ??
            Boolean(targetSpecialty && raw.activeApplication.specialtyId === targetSpecialty.id),
          baseGrade: raw.activeApplication.baseGrade,
          fundingType: raw.activeApplication.fundingType,
          status: raw.activeApplication.status,
          submittedAt: raw.activeApplication.submittedAt ?? null,
        }
      : null,
    roadmapSummary,
    trialsSummary,
    diagnosticsSummary,
    consentsSummary: {
      pendingCount: raw.consentsSummary?.pendingCount ?? 0,
      signedCount: raw.consentsSummary?.signedCount ?? 0,
      revokedCount: raw.consentsSummary?.revokedCount ?? 0,
      pendingTitles: raw.consentsSummary?.pendingTitles ?? [],
    },
    recommendations: (raw.recommendations ?? []).map((rec) => ({
      id: rec.id,
      category: rec.category,
      priority: rec.priority,
      title: rec.title,
      description: rec.description,
      timeframe: rec.timeframe,
      actionRoute: rec.actionRoute ?? null,
    })),
  };
}

const LEGAL_CITATION_RE =
  /(?:\(\s*)?(?:№\s*)?(?:\d{3}-ФЗ|ФЗ-\d{3}|Федеральн[а-яё]+\s+закон[а-яё]*[^.,;)\n]*|Ст\.\s*\d+[^.,;)\n]*)(?:\s*\))?/gi;

function sanitizeConsentText(raw: string | null | undefined, multiline = false): string {
  if (!raw) return '';
  const cleaned = raw
    .replace(/\r\n/g, '\n')
    .replace(LEGAL_CITATION_RE, '')
    .replace(/[ \t]+([.,;:])/g, '$1');

  if (!multiline) {
    return cleaned.replace(/\s+/g, ' ').trim();
  }

  return cleaned
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s{0,3}#{1,6}\s+/, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/[ \t]{2,}/g, ' ')
        .trim(),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function mapConsentStatus(raw: string): ParentConsentStatus {
  if (raw === 'SIGNED') return 'SIGNED';
  if (raw === 'REVOKED' || raw === 'WITHDRAWN') return 'REVOKED';
  return 'PENDING';
}

function fallbackConsentMeta(documentType: string): {
  title: string;
  purpose: string;
  isRequired: boolean;
} {
  switch (documentType) {
    case 'MINOR_DATA_CONSENT':
      return {
        title: 'Участие в профпробах и сохранение прогресса',
        purpose:
          'Позволяет ребёнку участвовать в профориентационных профпробах Колледжа ГУАП и сохранять результаты в портфолио.',
        isRequired: true,
      };
    case 'PRIVACY_POLICY':
      return {
        title: 'Правила обработки данных профиля',
        purpose:
          'Определяет порядок хранения анкеты абитуриента, результатов диагностики и учебных достижений.',
        isRequired: true,
      };
    case 'TERMS_OF_USE':
      return {
        title: 'Правила пользования платформой',
        purpose:
          'Закрепляет условия доступа к личному кабинету, маршруту поступления и материалам ГУАП.',
        isRequired: true,
      };
    case 'AI_PROCESSING_NOTICE':
      return {
        title: 'Персональные рекомендации по специальностям',
        purpose:
          'Позволяет подбирать подходящие направления СПО и ВО на основе интересов и навыков школьника.',
        isRequired: false,
      };
    default:
      return {
        title: 'Согласие родителя',
        purpose: 'Подтверждение участия школьника в профориентационных сервисах платформы.',
        isRequired: false,
      };
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function mapConsentItem(item: z.infer<typeof rawEnrichedConsentSchema>): ParentConsentItem {
  const fallback = fallbackConsentMeta(item.documentType);
  const titleCandidate = sanitizeConsentText(item.friendlyTitle ?? item.document?.title);
  const purposeCandidate = sanitizeConsentText(item.purpose);
  const bodyCandidate = sanitizeConsentText(
    item.documentBody ?? item.document?.contentMarkdown,
    true,
  );
  const reasonCandidate = sanitizeConsentText(item.withdrawalReason);
  const revokedAt = item.revokedAt ?? item.withdrawnAt ?? null;

  const status = mapConsentStatus(item.status);
  const isOwnConsent = item.isOwnConsent ?? true;
  const isCurrentEdition = item.isCurrentEdition ?? true;
  const canSign =
    isCurrentEdition &&
    (item.canSign ?? (isOwnConsent && (status === 'PENDING' || status === 'REVOKED')));
  const canWithdraw = item.canWithdraw ?? (isOwnConsent && status === 'SIGNED');

  return {
    id: item.id,
    documentId: item.documentId,
    documentType: item.documentType,
    subjectUserId: item.subjectUserId,
    signerUserId: item.signerUserId ?? null,
    subjectName:
      item.subjectName?.trim() || item.subjectUser?.fullName?.trim() || 'Профиль ребёнка',
    status,
    isOwnConsent,
    isCurrentEdition,
    canSign,
    canWithdraw,
    friendlyTitle: titleCandidate || fallback.title,
    purpose: purposeCandidate || fallback.purpose,
    isRequired: item.isRequired ?? fallback.isRequired,
    documentVersion: item.documentVersion?.trim() || item.document?.version?.trim() || '1.0',
    documentBody: bodyCandidate || fallback.purpose,
    signedAt: item.signedAt ?? null,
    revokedAt,
    withdrawalReason: reasonCandidate || null,
    updatedAt: item.updatedAt ?? item.signedAt ?? revokedAt ?? new Date().toISOString(),
  };
}

export function formatParentApiError(cause: unknown, fallback: string): string {
  if (!(cause instanceof ApiError)) {
    return fallback;
  }

  const normalized = cause.message.toLowerCase();
  if (normalized.includes('outdated legal document edition')) {
    return 'Устаревшую редакцию документа подписать нельзя. Подпишите действующую редакцию.';
  }
  if (normalized.includes('only the original signer')) {
    return 'Изменить или отозвать документ может только представитель, который его подписал.';
  }
  if (normalized.includes('active parent-child link')) {
    return 'Для подписания документа нужна активная связь с профилем ребёнка.';
  }
  if (normalized.includes('already been withdrawn')) {
    return 'Это согласие уже отозвано. Обновите список, чтобы увидеть актуальный статус.';
  }
  if (normalized.includes('only signed consents can be withdrawn')) {
    return 'Отозвать можно только подписанное согласие.';
  }
  if (normalized.includes('consent record not found') || normalized.includes('not found')) {
    return 'Документ или запись не найдены. Обновите страницу и повторите попытку.';
  }

  if (cause.statusCode === 401) {
    return 'Сессия истекла. Войдите в кабинет повторно.';
  }
  if (cause.statusCode === 403) {
    return 'Недостаточно прав для выполнения этого действия.';
  }
  if (cause.statusCode === 404) {
    return 'Запрошенные данные не найдены.';
  }
  if (cause.statusCode === 409) {
    return 'Статус документа уже изменился. Обновите список и попробуйте снова.';
  }
  if (cause.statusCode === 400) {
    return 'Проверьте корректность данных и повторите попытку.';
  }
  if (cause.statusCode >= 500) {
    return 'Сервер временно недоступен. Попробуйте повторить через несколько секунд.';
  }
  return fallback;
}

function computeConsentsCounts(consents: readonly ParentConsentItem[]): ParentConsentsCounts {
  return {
    all: consents.length,
    pending: consents.filter((c) => c.status === 'PENDING').length,
    signed: consents.filter((c) => c.status === 'SIGNED').length,
    revoked: consents.filter((c) => c.status === 'REVOKED').length,
  };
}

function mapConsentsBundle(raw: z.infer<typeof rawConsentsBundleSchema>): ParentConsentsBundle {
  const consents: ParentConsentItem[] = (raw.consents ?? []).map(mapConsentItem);
  return {
    consents,
    counts: raw.counts ?? computeConsentsCounts(consents),
  };
}

export function applyConsentUpdateToBundle(
  bundle: ParentConsentsBundle | undefined,
  updated: ParentConsentItem,
  previousConsentId: string,
): ParentConsentsBundle | undefined {
  if (!bundle) return bundle;
  let replaced = false;
  const nextConsents = bundle.consents.map((item) => {
    if (item.id === previousConsentId || item.id === updated.id) {
      replaced = true;
      return {
        ...item,
        ...updated,
        subjectName: updated.subjectName || item.subjectName,
        friendlyTitle: updated.friendlyTitle || item.friendlyTitle,
        purpose: updated.purpose || item.purpose,
        documentBody: updated.documentBody || item.documentBody,
      };
    }
    return item;
  });
  const finalConsents = replaced ? nextConsents : [updated, ...nextConsents];
  return {
    consents: finalConsents,
    counts: computeConsentsCounts(finalConsents),
  };
}

let demoChildrenState: ParentChildSummary[] = [INITIAL_DEMO_CHILD_1];

export function resetDemoParentState(): void {
  demoChildrenState = [INITIAL_DEMO_CHILD_1];
  demoConsentsState = INITIAL_DEMO_CONSENTS.map((item) => ({ ...item }));
}

const DEMO_REPORTS: Record<string, ParentChildReport> = {
  'demo-student-alexey': {
    generatedAt: '2026-09-18T10:00:00.000Z',
    student: {
      ...INITIAL_DEMO_CHILD_1.student,
      baseGrade: 'GRADE_9',
      streakDays: 6,
    },
    visibilityScope: INITIAL_DEMO_CHILD_1.visibilityScope,
    targetSpecialty: {
      id: 'spec-09-02-07',
      code: '09.02.07',
      title: 'Информационные системы и программирование',
      instituteName: 'Колледж (ФПТИ) СПО ГУАП',
      organizationName: 'ГУАП',
      level: 'SPO',
      campaignYear: 2025,
      baseGrade: 'GRADE_9',
      activePassingGpa: 4.55,
      activePassingConditions: {
        year: 2025,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        placesCount: 75,
      },
      budget: {
        year: 2025,
        studyForm: 'FULL_TIME',
        passingGpa: 4.55,
        placesCount: 75,
        available: true,
        tuitionPerYearRub: null,
      },
      paid: {
        year: 2025,
        studyForm: 'FULL_TIME',
        passingGpa: 3.95,
        placesCount: 40,
        available: true,
        tuitionPerYearRub: 145000,
      },
      allConditions: [
        {
          year: 2025,
          baseGrade: 'GRADE_9',
          fundingType: 'BUDGET',
          studyForm: 'FULL_TIME',
          passingGpa: 4.55,
          placesCount: 75,
          available: true,
          tuitionPerYearRub: null,
        },
        {
          year: 2025,
          baseGrade: 'GRADE_9',
          fundingType: 'PAID',
          studyForm: 'FULL_TIME',
          passingGpa: 3.95,
          placesCount: 40,
          available: true,
          tuitionPerYearRub: 145000,
        },
      ],
      admissionChance: {
        band: 'HIGH',
        delta: 0.13,
        readinessPercent: 100,
        comparedAgainst: 'BUDGET',
      },
    },
    activeApplication: null,
    roadmapSummary: {
      id: 'roadmap-alexey',
      currentGoalTitle: 'Поступление в Колледж ГУАП на 09.02.07',
      completionPercent: 60,
      totalSteps: 5,
      completedSteps: 2,
      activeStepTitle: 'Завершить онлайн-профпробу по разработке интерфейсов',
      steps: [
        {
          id: 'step-1',
          order: 1,
          title: 'Пройти профориентационную диагностику ГУАП',
          status: 'COMPLETED',
          completedAt: '2026-09-05T14:20:00.000Z',
        },
        {
          id: 'step-2',
          order: 2,
          title: 'Рассчитать шансы по среднему баллу аттестата',
          status: 'COMPLETED',
          completedAt: '2026-09-08T16:10:00.000Z',
        },
        {
          id: 'step-3',
          order: 3,
          title: 'Завершить онлайн-профпробу по разработке интерфейсов',
          status: 'ACTIVE',
          completedAt: null,
        },
        {
          id: 'step-4',
          order: 4,
          title: 'Посетить очную лабораторию телеметрии ГУАП',
          status: 'LOCKED',
          completedAt: null,
        },
        {
          id: 'step-5',
          order: 5,
          title: 'Подать документы в приёмную комиссию Колледжа ГУАП',
          status: 'LOCKED',
          completedAt: null,
        },
      ],
    },
    trialsSummary: {
      totalCount: 2,
      completedCount: 1,
      inProgressCount: 1,
      onlineCount: 1,
      offlineCount: 1,
      certificatesCount: 1,
      items: [
        {
          id: 'trial-alexey-1',
          courseId: 'course-web-ui',
          title: 'Онлайн-профпроба: Разработка веб-интерфейсов',
          organizationName: 'Колледж ГУАП',
          format: 'ONLINE',
          status: 'IN_PROGRESS',
          progressPercent: 65,
          durationHours: 8,
          lessonsCount: 6,
        },
        {
          id: 'trial-alexey-2',
          courseId: 'course-telemetry-lab',
          title: 'Очная лаборатория: Телеметрия и бортовые сети БПЛА',
          organizationName: 'Колледж ГУАП',
          format: 'OFFLINE',
          status: 'COMPLETED',
          progressPercent: 100,
          durationHours: 6,
          lessonsCount: 4,
        },
      ],
    },
    diagnosticsSummary: {
      calculatedAt: '2026-09-05T14:20:00.000Z',
      summary:
        'Выраженный интерес к алгоритмам, разработке программных модулей и системному проектированию.',
      dominantTracks: ['Разработка ПО', 'Информационные системы', 'Системный анализ'],
      topHardSkills: [
        { id: 'hs-1', name: 'Алгоритмическое мышление', score: 86 },
        { id: 'hs-2', name: 'Веб-разработка и интерфейсы', score: 78 },
        { id: 'hs-3', name: 'Базы данных и SQL', score: 71 },
      ],
      topSoftSkills: [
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
          budgetPlaces: 75,
          paidPlaces: 40,
        },
        {
          id: 'spec-10-02-05',
          code: '10.02.05',
          title: 'Обеспечение информационной безопасности автоматизированных систем',
          instituteName: 'Колледж (ФПТИ) СПО ГУАП',
          organizationName: 'ГУАП',
          level: 'SPO',
          passingGpa: 4.62,
          budgetPlaces: 50,
          paidPlaces: 25,
        },
      ],
    },
    consentsSummary: {
      pendingCount: 1,
      signedCount: 2,
      revokedCount: 0,
      pendingTitles: ['Согласие на передачу анкеты абитуриента в приёмную комиссию'],
    },
    recommendations: [
      {
        id: 'rec-alexey-gpa',
        category: 'GPA',
        priority: 'MEDIUM',
        title: 'Удержать запас среднего балла аттестата для 09.02.07',
        description:
          'Текущий балл 4.68 превышает бюджетный ориентир 4.55 на +0.13. Стабильные итоговые оценки сохранят уверенную позицию в конкурсе аттестатов.',
        timeframe: 'До старта приёма',
        actionRoute: null,
      },
      {
        id: 'rec-alexey-trial',
        category: 'TRIALS',
        priority: 'HIGH',
        title: 'Поддержать завершение онлайн-профпробы по веб-интерфейсам',
        description:
          'Выполнено 65% программы. Финальное задание закрепит практический опыт и пополнит портфолио.',
        timeframe: 'На этой неделе',
        actionRoute: '/parent/progress?tab=trials',
      },
      {
        id: 'rec-alexey-consents',
        category: 'CONSENTS',
        priority: 'HIGH',
        title: 'Подтвердить ожидающее согласие родителя',
        description: 'Ожидает подписи согласие на передачу анкеты абитуриента в приёмную комиссию.',
        timeframe: 'Занимает 2 минуты',
        actionRoute: '/parent/consents',
      },
    ],
  },
  'demo-student-maria': {
    generatedAt: '2026-09-18T10:00:00.000Z',
    student: {
      ...DEMO_CHILD_2.student,
      baseGrade: 'GRADE_9',
      streakDays: 11,
    },
    visibilityScope: DEMO_CHILD_2.visibilityScope,
    targetSpecialty: {
      id: 'spec-10-02-05',
      code: '10.02.05',
      title: 'Обеспечение информационной безопасности автоматизированных систем',
      instituteName: 'Колледж (ФПТИ) СПО ГУАП',
      organizationName: 'ГУАП',
      level: 'SPO',
      campaignYear: 2025,
      baseGrade: 'GRADE_9',
      activePassingGpa: 4.62,
      activePassingConditions: {
        year: 2025,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        placesCount: 50,
      },
      budget: {
        year: 2025,
        studyForm: 'FULL_TIME',
        passingGpa: 4.62,
        placesCount: 50,
        available: true,
        tuitionPerYearRub: null,
      },
      paid: {
        year: 2025,
        studyForm: 'FULL_TIME',
        passingGpa: 4.1,
        placesCount: 25,
        available: true,
        tuitionPerYearRub: 152000,
      },
      allConditions: [
        {
          year: 2025,
          baseGrade: 'GRADE_9',
          fundingType: 'BUDGET',
          studyForm: 'FULL_TIME',
          passingGpa: 4.62,
          placesCount: 50,
          available: true,
          tuitionPerYearRub: null,
        },
        {
          year: 2025,
          baseGrade: 'GRADE_9',
          fundingType: 'PAID',
          studyForm: 'FULL_TIME',
          passingGpa: 4.1,
          placesCount: 25,
          available: true,
          tuitionPerYearRub: 152000,
        },
      ],
      admissionChance: {
        band: 'HIGH',
        delta: 0.23,
        readinessPercent: 100,
        comparedAgainst: 'BUDGET',
      },
    },
    activeApplication: {
      id: 'app-maria-1',
      specialtyId: 'spec-10-02-05',
      specialtyCode: '10.02.05',
      specialtyTitle: 'Обеспечение информационной безопасности автоматизированных систем',
      specialtyLevel: 'SPO',
      organizationName: 'Колледж ГУАП',
      matchesTargetSpecialty: true,
      baseGrade: 'GRADE_9',
      fundingType: 'BUDGET',
      status: 'PENDING',
      submittedAt: '2026-09-14T09:15:00.000Z',
    },
    roadmapSummary: {
      id: 'roadmap-maria',
      currentGoalTitle: 'Поступление в Колледж ГУАП на 10.02.05',
      completionPercent: 80,
      totalSteps: 3,
      completedSteps: 2,
      activeStepTitle: 'Подтвердить заявку на поступление в Колледж ГУАП',
      steps: [
        {
          id: 'm-step-1',
          order: 1,
          title: 'Пройти диагностику компетенций ГУАП',
          status: 'COMPLETED',
          completedAt: '2026-09-02T12:00:00.000Z',
        },
        {
          id: 'm-step-2',
          order: 2,
          title: 'Завершить профпробу по анализу сетевого трафика',
          status: 'COMPLETED',
          completedAt: '2026-09-10T15:40:00.000Z',
        },
        {
          id: 'm-step-3',
          order: 3,
          title: 'Подтвердить заявку на поступление в Колледж ГУАП',
          status: 'ACTIVE',
          completedAt: null,
        },
      ],
    },
    trialsSummary: {
      totalCount: 2,
      completedCount: 1,
      inProgressCount: 1,
      onlineCount: 1,
      offlineCount: 1,
      certificatesCount: 1,
      items: [
        {
          id: 'trial-maria-1',
          courseId: 'course-cybersec',
          title: 'Онлайн-профпроба: Защита сетей и анализ пакетов',
          organizationName: 'Колледж ГУАП',
          format: 'ONLINE',
          status: 'COMPLETED',
          progressPercent: 100,
          durationHours: 10,
          lessonsCount: 8,
        },
        {
          id: 'trial-maria-2',
          courseId: 'course-cyber-lab',
          title: 'Очная смена: Киберполигон Колледжа ГУАП',
          organizationName: 'Колледж ГУАП',
          format: 'OFFLINE',
          status: 'IN_PROGRESS',
          progressPercent: 50,
          durationHours: 6,
          lessonsCount: 4,
        },
      ],
    },
    diagnosticsSummary: {
      calculatedAt: '2026-09-02T12:00:00.000Z',
      summary: 'Сильная склонность к анализу защищённости систем, сетевым протоколам и аудиту.',
      dominantTracks: ['Кибербезопасность', 'Сетевая инженерия'],
      topHardSkills: [
        { id: 'm-hs-1', name: 'Анализ сетевого трафика', score: 92 },
        { id: 'm-hs-2', name: 'Основы криптографии', score: 85 },
        { id: 'm-hs-3', name: 'Администрирование Linux', score: 79 },
      ],
      topSoftSkills: [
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
          budgetPlaces: 50,
          paidPlaces: 25,
        },
      ],
    },
    consentsSummary: {
      pendingCount: 0,
      signedCount: 3,
      revokedCount: 0,
      pendingTitles: [],
    },
    recommendations: [
      {
        id: 'rec-maria-roadmap',
        category: 'ROADMAP',
        priority: 'MEDIUM',
        title: 'Сверить комплект документов к подаче оригинала аттестата',
        description:
          'Заявка на 10.02.05 уже создана и находится на рассмотрении. Все обязательные согласия родителя подписаны.',
        timeframe: 'До 20 июня',
        actionRoute: '/parent/progress',
      },
      {
        id: 'rec-maria-trial',
        category: 'TRIALS',
        priority: 'LOW',
        title: 'Завершить очную смену «Киберполигон Колледжа ГУАП»',
        description:
          'Осталось пройти вторую половину практикума, чтобы закрепить результат в портфолио.',
        timeframe: 'В течение двух недель',
        actionRoute: '/parent/progress?tab=trials',
      },
    ],
  },
};

const INITIAL_DEMO_CONSENTS: ParentConsentItem[] = [
  {
    id: 'demo-consent-alexey-minor',
    documentId: 'doc-minor-data-v2',
    documentType: 'MINOR_DATA_CONSENT',
    subjectUserId: 'demo-student-alexey',
    signerUserId: 'demo-parent',
    subjectName: 'Алексей Соколов',
    status: 'PENDING',
    isOwnConsent: true,
    isCurrentEdition: true,
    canSign: true,
    canWithdraw: false,
    friendlyTitle: 'Участие в профпробах и передача анкеты в приёмную комиссию',
    purpose:
      'Позволяет ребёнку участвовать в профориентационных профпробах Колледжа ГУАП и сохранять результаты в портфолио.',
    isRequired: true,
    documentVersion: '2.0',
    documentBody:
      'Настоящим подтверждаю согласие на участие ребёнка в онлайн- и очных профориентационных пробах, сохранение выполненных заданий и передачу анкеты абитуриента в приёмную комиссию при подаче заявки.',
    signedAt: null,
    revokedAt: null,
    withdrawalReason: null,
    updatedAt: '2026-09-16T09:00:00.000Z',
  },
  {
    id: 'demo-consent-alexey-privacy',
    documentId: 'doc-privacy-v1',
    documentType: 'PRIVACY_POLICY',
    subjectUserId: 'demo-student-alexey',
    signerUserId: 'demo-parent',
    subjectName: 'Алексей Соколов',
    status: 'SIGNED',
    isOwnConsent: true,
    isCurrentEdition: true,
    canSign: false,
    canWithdraw: true,
    friendlyTitle: 'Правила обработки данных профиля абитуриента',
    purpose:
      'Определяет порядок хранения анкеты школьника, среднего балла аттестата и этапов маршрута поступления.',
    isRequired: true,
    documentVersion: '1.2',
    documentBody:
      'Данные профиля используются исключительно для сопровождения профориентации, расчёта готовности к поступлению и отображения прогресса в кабинете родителя и школьника.',
    signedAt: '2026-09-01T10:15:00.000Z',
    revokedAt: null,
    withdrawalReason: null,
    updatedAt: '2026-09-01T10:15:00.000Z',
  },
  {
    id: 'demo-consent-maria-ai',
    documentId: 'doc-ai-notice-v1',
    documentType: 'AI_PROCESSING_NOTICE',
    subjectUserId: 'demo-student-maria',
    signerUserId: 'demo-parent',
    subjectName: 'Мария Соколова',
    status: 'REVOKED',
    isOwnConsent: true,
    isCurrentEdition: true,
    canSign: true,
    canWithdraw: false,
    friendlyTitle: 'Персональные рекомендации по специальностям',
    purpose:
      'Позволяет подбирать подходящие направления СПО и ВО на основе интересов и результатов диагностики.',
    isRequired: false,
    documentVersion: '1.0',
    documentBody:
      'Дополнительное согласие на автоматический подбор рекомендованных специальностей и образовательных маршрутов по результатам профориентационной диагностики.',
    signedAt: '2026-09-02T11:00:00.000Z',
    revokedAt: '2026-09-12T15:30:00.000Z',
    withdrawalReason: 'Временно отключено до завершения выбора основного направления',
    updatedAt: '2026-09-12T15:30:00.000Z',
  },
];

let demoConsentsState: ParentConsentItem[] = INITIAL_DEMO_CONSENTS.map((item) => ({ ...item }));

export const parentDemoData = {
  getChildren: (): ParentChildSummary[] => [...demoChildrenState],
  getOverview: (studentId: string): ParentChildOverview =>
    DEMO_OVERVIEWS[studentId] ?? DEMO_OVERVIEWS['demo-student-alexey']!,
  getReport: (studentId: string): ParentChildReport =>
    DEMO_REPORTS[studentId] ?? DEMO_REPORTS['demo-student-alexey']!,
  getConsents: (): ParentConsentsBundle => {
    const consents = demoConsentsState.map((item) => ({ ...item }));
    return {
      consents,
      counts: computeConsentsCounts(consents),
    };
  },
  signConsent: (consentId: string): ParentConsentItem => {
    const existing = demoConsentsState.find((item) => item.id === consentId);
    if (!existing) {
      throw new ApiError({
        code: 'NOT_FOUND',
        statusCode: 404,
        message: 'Согласие не найдено',
      });
    }
    if (!existing.isCurrentEdition) {
      throw new ApiError({
        code: 'CONFLICT',
        statusCode: 409,
        message:
          'Outdated legal document edition cannot be signed; sign the current edition instead',
      });
    }
    const nowIso = new Date().toISOString();
    const updated: ParentConsentItem = {
      ...existing,
      status: 'SIGNED',
      canSign: false,
      canWithdraw: existing.isOwnConsent,
      signedAt: nowIso,
      revokedAt: null,
      withdrawalReason: null,
      updatedAt: nowIso,
    };
    demoConsentsState = demoConsentsState.map((item) => (item.id === consentId ? updated : item));
    return updated;
  },
  withdrawConsent: (consentId: string, reason?: string): ParentConsentItem => {
    const existing = demoConsentsState.find((item) => item.id === consentId);
    if (!existing) {
      throw new ApiError({
        code: 'NOT_FOUND',
        statusCode: 404,
        message: 'Согласие не найдено',
      });
    }
    const nowIso = new Date().toISOString();
    const cleanedReason = sanitizeConsentText(reason);
    const updated: ParentConsentItem = {
      ...existing,
      status: 'REVOKED',
      canSign: existing.isOwnConsent && existing.isCurrentEdition,
      canWithdraw: false,
      revokedAt: nowIso,
      withdrawalReason: cleanedReason || 'Отозвано родителем в веб-кабинете',
      updatedAt: nowIso,
    };
    demoConsentsState = demoConsentsState.map((item) => (item.id === consentId ? updated : item));
    return updated;
  },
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
    const [overviewRaw, consentsRaw] = await Promise.all([
      apiClient.request(`/parent/children/${encodedId}/overview`, rawOverviewSchema, { signal }),
      apiClient.request('/parent/consents', rawConsentsSchema, { signal }).catch(() => ({
        consents: [],
      })),
    ]);

    const shouldFetchDiagnosticReport =
      overviewRaw.latestDiagnosticSummary != null &&
      overviewRaw.visibilityScope?.canViewDiagnostics !== false;

    const diagnosticRaw = shouldFetchDiagnosticReport
      ? await apiClient
          .request(`/parent/children/${encodedId}/diagnostic-report`, rawDiagnosticReportSchema, {
            signal,
          })
          .catch(() => null)
      : null;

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

  async getChildReport(studentId: string, signal?: AbortSignal): Promise<ParentChildReport> {
    const encodedId = encodeURIComponent(studentId);
    const raw = await apiClient.request(
      `/parent/children/${encodedId}/report`,
      rawChildReportSchema,
      { signal },
    );
    return mapChildReport(raw);
  },

  async listConsents(signal?: AbortSignal): Promise<ParentConsentsBundle> {
    const raw = await apiClient.request('/parent/consents', rawConsentsBundleSchema, { signal });
    return mapConsentsBundle(raw);
  },

  async signConsent(
    consent: Pick<ParentConsentItem, 'id' | 'subjectUserId'>,
    demo = false,
    signal?: AbortSignal,
  ): Promise<ParentConsentItem> {
    if (demo) {
      return parentDemoData.signConsent(consent.id);
    }
    const encodedId = encodeURIComponent(consent.id);
    const body = UUID_RE.test(consent.subjectUserId) ? { studentId: consent.subjectUserId } : {};
    const raw = await apiClient.request(
      `/parent/consents/${encodedId}/sign`,
      rawConsentMutationResponseSchema,
      {
        method: 'POST',
        body,
        signal,
      },
    );
    const item = 'consent' in raw ? raw.consent : raw;
    return mapConsentItem(item);
  },

  async withdrawConsent(
    consentId: string,
    reason?: string,
    demo = false,
    signal?: AbortSignal,
  ): Promise<ParentConsentItem> {
    if (demo) {
      return parentDemoData.withdrawConsent(consentId, reason);
    }
    const encodedId = encodeURIComponent(consentId);
    const trimmed = reason?.trim() ?? '';
    const body = trimmed.length > 0 ? { reason: trimmed } : {};
    const raw = await apiClient.request(
      `/parent/consents/${encodedId}/withdraw`,
      rawConsentMutationResponseSchema,
      {
        method: 'POST',
        body,
        signal,
      },
    );
    const item = 'consent' in raw ? raw.consent : raw;
    return mapConsentItem(item);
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
