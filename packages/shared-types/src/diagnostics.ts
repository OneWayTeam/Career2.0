import type { IsoDateString } from './auth';

export type DiagnosticQuestionType = 'SINGLE' | 'MULTI' | 'SCALE' | 'CASE' | 'SCENARIO';

export type AdaptiveQuestionStage = 'CORE' | 'CLARIFYING' | 'SPECIALTY_DEEP' | 'SOFT_SKILL';

export interface DiagnosticOption {
  id: string;
  label: string;
  description?: string;
  weightMap: Record<string, number>;
}

export interface DiagnosticQuestion {
  id: string;
  diagnosticId: string;
  order: number;
  type: DiagnosticQuestionType;
  prompt: string;
  caseContext?: string;
  options?: DiagnosticOption[];
  scaleMin?: number;
  scaleMax?: number;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
  skillDomain: string;
  isPublished: boolean;
  adaptiveStage?: AdaptiveQuestionStage;
  targetDirections?: string[];
}

export interface Diagnostic {
  id: string;
  title: string;
  description: string;
  methodologySummary: string;
  estimatedMinutes: number;
  questionCount: number;
  version: string;
}

export type DiagnosticAttemptStatus = 'IN_PROGRESS' | 'PAUSED' | 'PROCESSING' | 'COMPLETED';

export interface DiagnosticAnswer {
  questionId: string;
  selectedOptionIds?: string[];
  scaleValue?: number;
  answeredAt: IsoDateString;
}

export interface DiagnosticAttempt {
  id: string;
  diagnosticId: string;
  studentId: string;
  status: DiagnosticAttemptStatus;
  currentQuestionIndex: number;
  answers: DiagnosticAnswer[];
  startedAt: IsoDateString;
  pausedAt?: IsoDateString;
  completedAt?: IsoDateString;
}

export type SoftSkillLevelLabel = 'Базовый' | 'Уверенный' | 'Высокий';

export interface SoftSkill {
  id: string;
  name: string;
  score: number;
  levelLabel: SoftSkillLevelLabel;
  description: string;
}

export interface HardSkill {
  id: string;
  name: string;
  score: number;
  category: string;
}

export interface SkillProfile {
  studentId: string;
  updatedAt: IsoDateString;
  hardSkills: HardSkill[];
  softSkills: SoftSkill[];
  dominantTracks: string[];
}

export interface DiagnosticResult {
  id: string;
  attemptId: string;
  studentId: string;
  summary: string;
  skillProfile: SkillProfile;
  recommendedSpecialtyIds: string[];
  recommendedTrialIds: string[];
  calculatedAt: IsoDateString;
}
