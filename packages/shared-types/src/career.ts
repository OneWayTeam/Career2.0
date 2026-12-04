import type { IsoDateString } from './auth';

export type SpecialtyLevel = 'SPO' | 'VO_BACHELOR' | 'VO_SPECIALIST';

export interface Specialty {
  id: string;
  code: string;
  title: string;
  level: SpecialtyLevel;
  organizationId: string;
  organizationName: string;
  instituteName: string;
  durationYears: number;
  budgetPlaces: number;
  cutoffScoreLastYear: number;
  cutoffPaidGpa?: number;
  admissionScale?: 'COLLEGE_GPA' | 'EGE';
  baseGrades?: Array<9 | 11>;
  requiredExams: string[];
  keySkills: string[];
  averageJuniorSalaryRub: number;
}

export interface SpecialtyMatch {
  specialty: Specialty;
  matchPercent: number;
  matchingSkills: string[];
  gapSkills: string[];
}

export type AdmissionChanceBand = 'HIGH' | 'BORDERLINE' | 'BELOW';

export interface AdmissionCalculation {
  specialtyId: string;
  studentScore: number;
  cutoffScore: number;
  delta: number;
  band: AdmissionChanceBand;
  recommendations: string[];
  calculatedAt: IsoDateString;
}

export type VacancyFormat = 'OFFICE' | 'HYBRID' | 'REMOTE';
export type VacancyEmploymentType = 'INTERNSHIP' | 'PART_TIME' | 'FULL_TIME';

export interface Vacancy {
  id: string;
  title: string;
  employerName: string;
  city: string;
  format: VacancyFormat;
  employmentType: VacancyEmploymentType;
  salaryFromRub?: number;
  salaryToRub?: number;
  specialtyCodes: string[];
  requiredSkills: string[];
  isSaved: boolean;
  publishedAt: IsoDateString;
}

export interface CareerMarketOverview {
  updatedAt: IsoDateString;
  topDemandTracks: Array<{
    trackName: string;
    openVacanciesCount: number;
    juniorSalaryRub: number;
    middleSalaryRub: number;
    seniorSalaryRub: number;
    yoyGrowthPercent: number;
  }>;
}

export interface AiChatThread {
  id: string;
  studentId: string;
  title: string;
  lastMessagePreview: string;
  updatedAt: IsoDateString;
}

export interface AiStructuredPlanItem {
  order: number;
  title: string;
  timeframe: string;
  actionRoute?: string;
}

export type AiMessageSender = 'USER' | 'ASSISTANT';
export type AiMessageStatus = 'SENT' | 'GENERATING' | 'ERROR';

export interface AiChatMessage {
  id: string;
  threadId: string;
  sender: AiMessageSender;
  content: string;
  structuredPlan?: AiStructuredPlanItem[];
  status: AiMessageStatus;
  latencyMs?: number;
  createdAt: IsoDateString;
}
