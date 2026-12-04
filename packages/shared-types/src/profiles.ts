import type { IsoDateString } from './auth';

export type EducationStage = 'SCHOOL' | 'SPO' | 'VO';
export type EnrollmentStatus = 'NOT_APPLIED' | 'PENDING' | 'CONFIRMED' | 'REJECTED';

export interface StudentProfile {
  userId: string;
  birthDate: IsoDateString;
  isMinor: boolean;
  educationStage: EducationStage;
  gradeOrCourse: string;
  city: string;
  region: string;
  gpaOrExamScore: number;
  baseGrade?: 9 | 11;
  interests: string[];
  onboardingCompleted: boolean;
  enrollmentStatus: EnrollmentStatus;
  enrolledOrganizationId?: string;
  enrolledSpecialtyId?: string;
  xp: number;
  level: number;
}

export interface ParentProfile {
  userId: string;
  linkedChildIds: string[];
  activeChildId?: string;
}

export type ChildLinkStatus = 'ACTIVE' | 'REVOKED' | 'EXPIRED';

export interface ChildVisibilityScope {
  canViewDiagnostics: boolean;
  canViewTrials: boolean;
  canViewRoadmap: boolean;
}

export interface AccessCode {
  code: string;
  studentId: string;
  expiresAt: IsoDateString;
  usedAt?: IsoDateString;
  revokedAt?: IsoDateString;
}

export interface ChildLink {
  id: string;
  parentId: string;
  studentId: string;
  studentName: string;
  studentStage: EducationStage;
  visibilityScope: ChildVisibilityScope;
  status: ChildLinkStatus;
  linkedAt: IsoDateString;
}

export type LegalDocumentType =
  'PRIVACY_POLICY' | 'TERMS_OF_USE' | 'MINOR_DATA_CONSENT' | 'AI_PROCESSING_NOTICE';

export interface LegalDocument {
  id: string;
  type: LegalDocumentType;
  version: string;
  title: string;
  contentMarkdown: string;
  effectiveFrom: IsoDateString;
  isCurrent: boolean;
  publishedByAdminId: string;
}

export type ConsentStatus = 'PENDING' | 'SIGNED' | 'WITHDRAWN';

export interface Consent {
  id: string;
  documentId: string;
  documentType: LegalDocumentType;
  documentVersion: string;
  subjectUserId: string;
  signerUserId: string;
  status: ConsentStatus;
  signedAt?: IsoDateString;
  withdrawnAt?: IsoDateString;
  withdrawalReason?: string;
}
