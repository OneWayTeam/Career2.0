import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  Prisma,
  type AdmissionBaseGrade,
  type AiJobStatus,
  type AiMessageSender,
  type AiMessageStatus,
  type AiPromptPurpose,
  type AssignmentEvaluationMode,
  type AuditSeverity,
  type ChildLinkStatus,
  type ConsentStatus,
  type CourseStatus,
  type DiagnosticAttemptStatus,
  type DiagnosticQuestionCategory,
  type DiagnosticQuestionType,
  type EducationStage,
  type EnrollmentRequestStatus,
  type FileAssetStatus,
  type FundingType,
  type LegalDocType,
  type LessonType,
  type OrgMemberStatus,
  type OrgSubRole,
  type OrgVerificationStatus,
  type RoadmapStepCategory,
  type RoadmapStepStatus,
  type SkillKind,
  type SpecialtyLevel,
  type StudentEnrollmentStatus,
  type StudyForm,
  type SubmissionStatus,
  type TrialEnrollmentStatus,
  type UserRole,
  type UserStatus,
  type VerificationTokenType,
  type XpSourceType,
} from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { getEnvConfig } from '../../src/config/env.config';
import { PrismaService } from '../../src/database/prisma.service';
import { configureApp } from '../../src/main';
import type { OpenAPIObject } from '@nestjs/swagger';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string | null;
  avatarFileId: string | null;
  role: UserRole;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenFamilyId: string;
  refreshTokenHash: string;
  parentSessionId: string | null;
  replacedBySessionId: string | null;
  mfaVerified: boolean;
  deviceInfo: string | null;
  ipHash: string | null;
  userAgent: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  revokeReason: string | null;
  createdAt: Date;
}

export interface VerificationTokenRecord {
  id: string;
  userId: string;
  type: VerificationTokenType;
  tokenHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}

export interface StudentProfileRecord {
  userId: string;
  birthDate: Date | null;
  isMinor: boolean;
  educationStage: EducationStage;
  gradeOrCourse: string | null;
  city: string | null;
  region: string | null;
  gpaOrExamScore: Prisma.Decimal;
  interests: Prisma.JsonValue;
  onboardingCompleted: boolean;
  enrollmentStatus: StudentEnrollmentStatus;
  enrolledOrganizationId: string | null;
  enrolledSpecialtyId: string | null;
  xp: number;
  level: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ParentProfileRecord {
  userId: string;
  activeChildId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ParentAccessCodeRecord {
  id: string;
  code: string;
  studentId: string;
  visibilityScope: Prisma.JsonValue;
  expiresAt: Date;
  usedAt: Date | null;
  usedByParentId: string | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface ParentChildLinkRecord {
  id: string;
  parentId: string;
  studentId: string;
  canViewDiagnostics: boolean;
  canViewTrials: boolean;
  canViewRoadmap: boolean;
  status: ChildLinkStatus;
  linkedAt: Date;
  revokedAt: Date | null;
}

export interface OrganizationRecord {
  id: string;
  shortName: string;
  fullName: string;
  inn: string;
  ogrn: string | null;
  city: string;
  authorityFileId: string | null;
  verificationStatus: OrgVerificationStatus;
  verifiedAt: Date | null;
  rejectionReason?: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrgVerificationRecord {
  id: string;
  organizationId: string;
  submittedByUserId: string;
  authorityFileId: string | null;
  status: OrgVerificationStatus;
  decidedByAdminId: string | null;
  comment: string | null;
  submittedAt: Date;
  decidedAt: Date | null;
}

export interface OrgMemberRecord {
  id: string;
  userId: string;
  organizationId: string;
  subRoles: OrgSubRole[];
  activeSubRole: OrgSubRole | null;
  status: OrgMemberStatus;
  invitedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrgInviteRecord {
  id: string;
  organizationId: string;
  createdByUserId: string;
  tokenHash: string;
  subRoles: OrgSubRole[];
  recipientEmail: string | null;
  recipientName: string | null;
  expiresAt: Date;
  acceptedAt: Date | null;
  acceptedByUserId: string | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface SpecialtyRecord {
  id: string;
  organizationId: string;
  code: string;
  title: string;
  level: SpecialtyLevel;
  directionName: string | null;
  instituteName: string | null;
  durationYears: Prisma.Decimal;
  description: string;
  requiredExams: Prisma.JsonValue;
  keySkills: Prisma.JsonValue;
  averageJuniorSalaryRub: number | null;
  isActive: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SpecialtyPassingScoreRecord {
  id: string;
  specialtyId: string;
  year: number;
  baseGrade: AdmissionBaseGrade;
  fundingType: FundingType;
  studyForm: StudyForm;
  passingScore: Prisma.Decimal;
  placesCount: number;
  tuitionPerYearRub: number | null;
}

export interface EnrollmentRequestRecord {
  id: string;
  studentId: string;
  organizationId: string;
  specialtyId: string;
  baseGrade: AdmissionBaseGrade;
  fundingType: FundingType;
  examScore: Prisma.Decimal;
  documentFileId: string | null;
  status: EnrollmentRequestStatus;
  reviewerUserId: string | null;
  reviewerComment: string | null;
  submittedAt: Date;
  decidedAt: Date | null;
}

export interface SkillRecord {
  id: string;
  code: string;
  name: string;
  kind: SkillKind;
  category: string;
  description: string | null;
  createdAt: Date;
}

export interface DiagnosticRecord {
  id: string;
  slug: string;
  title: string;
  version: number | string;
  estimatedMinutes: number;
  isActive: boolean;
  updatedAt: Date;
}

export interface DiagnosticQuestionRecord {
  id: string;
  diagnosticId: string;
  orderIndex: number;
  category: DiagnosticQuestionCategory;
  type: DiagnosticQuestionType;
  prompt: string;
  caseContext: string | null;
  scaleMin: number | null;
  scaleMax: number | null;
  scaleMinLabel: string | null;
  scaleMaxLabel: string | null;
  primarySkillId: string | null;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DiagnosticOptionRecord {
  id: string;
  questionId: string;
  orderIndex: number;
  label: string;
  description: string | null;
}

export interface DiagnosticWeightMatrixRecord {
  id: string;
  optionId: string;
  skillId: string;
  weight: Prisma.Decimal;
}

export interface DiagnosticAnswerRecord {
  id: string;
  attemptId: string;
  questionId: string;
  selectedOptionIds: Prisma.JsonValue | null;
  scaleValue: number | null;
  answeredAt: Date;
}

export interface LegalDocumentRecord {
  id: string;
  type: LegalDocType;
  version: string;
  title: string;
  contentMarkdown: string;
  effectiveFrom: Date;
  isCurrent: boolean;
  publishedByAdminId: string;
  createdAt: Date;
}

export interface ConsentRecord {
  id: string;
  documentId: string;
  documentType: LegalDocType;
  documentVersion: string;
  subjectUserId: string;
  signerUserId: string;
  status: ConsentStatus;
  ipHash: string | null;
  userAgent: string | null;
  signedAt: Date | null;
  withdrawnAt: Date | null;
  withdrawalReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DiagnosticAttemptRecord {
  id: string;
  diagnosticId: string;
  studentId: string;
  status: DiagnosticAttemptStatus;
  currentQuestionIndex: number;
  startedAt: Date;
  pausedAt: Date | null;
  completedAt: Date | null;
}

export interface DiagnosticResultRecord {
  id: string;
  attemptId: string;
  studentId: string;
  summary: string;
  scoresSnapshot: Prisma.JsonValue;
  dominantTracks: Prisma.JsonValue;
  recommendedSpecialtyIds: Prisma.JsonValue;
  recommendedTrialIds: Prisma.JsonValue;
  calculatedAt: Date;
}

export interface StudentSkillProfileRecord {
  studentId: string;
  hardSkills: Prisma.JsonValue;
  softSkills: Prisma.JsonValue;
  dominantTracks: Prisma.JsonValue;
  lastResultId: string | null;
  updatedAt: Date;
}

export interface CareerRoadmapRecord {
  id: string;
  studentId: string;
  currentGoalTitle: string;
  currentGoalSpecialtyId: string | null;
  completionPercent: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface RoadmapStepRecord {
  id: string;
  roadmapId: string;
  unitOrder: number;
  unitTitle: string | null;
  orderIndex: number;
  title: string;
  description: string;
  category: RoadmapStepCategory;
  status: RoadmapStepStatus;
  targetRoute: string;
  xpReward: number;
  completedAt: Date | null;
}

export interface XpTransactionRecord {
  id: string;
  studentId: string;
  amount: number;
  sourceType: XpSourceType;
  sourceId: string;
  description: string | null;
  createdAt: Date;
}

export interface StudentStreakRecord {
  id: string;
  studentId: string;
  currentStreakDays: number;
  longestStreakDays: number;
  lastActivityDate: Date | null;
}

export interface CourseRecord {
  id: string;
  organizationId: string;
  createdByUserId: string | null;
  title: string;
  shortDescription: string;
  level: EducationStage;
  durationHours: Prisma.Decimal;
  skillTags: Prisma.JsonValue;
  status: CourseStatus;
  hasCertificate: boolean;
  deliveryFormat?: 'ONLINE' | 'OFFLINE';
  isProTrial: boolean;
  publishedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface LessonRecord {
  id: string;
  courseId: string;
  moduleOrder: number;
  moduleTitle: string | null;
  orderIndex: number;
  title: string;
  type: LessonType;
  durationMinutes: number;
  theoryMarkdown: string | null;
  description?: string | null;
  videoUrl: string | null;
  videoTranscript: string | null;
  checklistItems: Prisma.JsonValue;
  imageUrls?: string[];
  attachmentsJson?: Prisma.JsonValue;
  deletedAt: Date | null;
}

export interface AssignmentRecord {
  id: string;
  courseId: string;
  lessonId: string;
  title: string;
  instructions: string;
  evaluationMode: AssignmentEvaluationMode;
  maxScore: Prisma.Decimal;
  passingScore: Prisma.Decimal;
  allowFileUpload: boolean;
  autoTestSchema: Prisma.JsonValue;
  deletedAt: Date | null;
}

export interface CourseEnrollmentRecord {
  id: string;
  studentId: string;
  courseId: string;
  status: TrialEnrollmentStatus;
  progressPercent: number;
  startedAt: Date;
  completedAt: Date | null;
  updatedAt: Date;
}

export interface LessonCompletionRecord {
  id: string;
  enrollmentId: string;
  lessonId: string;
  studentId: string;
  checklistState: Prisma.JsonValue;
  completedAt: Date;
}

export interface AssignmentSubmissionRecord {
  id: string;
  assignmentId: string;
  studentId: string;
  organizationId: string;
  attemptNumber: number;
  idempotencyKey: string | null;
  textAnswer: string | null;
  autoTestAnswers: Prisma.JsonValue;
  attachmentFileIds: Prisma.JsonValue;
  status: SubmissionStatus;
  totalScore: Prisma.Decimal | null;
  feedbackComment: string | null;
  appealReason: string | null;
  reviewerUserId: string | null;
  submittedAt: Date;
  reviewedAt: Date | null;
}

export interface CertificateRecord {
  id: string;
  enrollmentId: string;
  studentId: string;
  courseId: string;
  organizationId: string;
  certificateNumber: string;
  fileAssetId: string | null;
  issuedAt: Date;
}

export interface FileAssetRecord {
  id: string;
  ownerUserId: string;
  organizationId: string | null;
  bucket: string;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: bigint;
  sha256: string | null;
  status: FileAssetStatus;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketSnapshotRecord {
  id: string;
  region: string;
  snapshotDate: Date;
  topDemandTracks: Prisma.JsonValue;
  source: string;
  createdAt: Date;
}

export interface AiConversationRecord {
  id: string;
  studentId: string;
  title: string;
  lastMessagePreview: string | null;
  messageCount: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AiMessageRecord {
  id: string;
  conversationId: string;
  sender: AiMessageSender;
  content: string;
  structuredPlan: Prisma.JsonValue | null;
  status: AiMessageStatus;
  provider: string | null;
  model: string | null;
  latencyMs: number | null;
  createdAt: Date;
}

export interface AiToolCallRecord {
  id: string;
  messageId: string;
  toolName: string;
  argumentsJson: Prisma.JsonValue;
  resultSummary: Prisma.JsonValue;
  durationMs: number;
  isError: boolean;
  createdAt: Date;
}

export interface AiUsageLogRecord {
  id: string;
  userId: string | null;
  purpose: AiPromptPurpose;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  status: string;
  correlationId: string | null;
  errorMessage?: string | null;
  metadata?: Prisma.JsonValue | null;
  createdAt: Date;
}

export interface AiSafetyEventRecord {
  id: string;
  userId: string | null;
  conversationId: string | null;
  category: string;
  severity: AuditSeverity;
  actionTaken: string;
  detailsRedacted: Prisma.JsonValue;
  createdAt: Date;
}

export interface AiUserMemoryRecord {
  id: string;
  studentId: string;
  memoryKey: string;
  memoryValue: string;
  confidence: Prisma.Decimal;
  sourceConversationId: string | null;
  updatedAt: Date;
}

export interface AuditLogRecord {
  id: string;
  actorUserId: string | null;
  actorRole: UserRole | null;
  organizationId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  severity: AuditSeverity;
  ipHash: string | null;
  correlationId: string | null;
  metadata: Prisma.JsonValue;
  createdAt: Date;
}

function isObjectRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function matchesDateFilter(value: Date, filter: unknown): boolean {
  if (filter instanceof Date) {
    return value.getTime() === filter.getTime();
  }
  if (!isObjectRecord(filter)) return true;
  if (filter.gte instanceof Date && value < filter.gte) return false;
  if (filter.gt instanceof Date && value <= filter.gt) return false;
  if (filter.lte instanceof Date && value > filter.lte) return false;
  if (filter.lt instanceof Date && value >= filter.lt) return false;
  return true;
}

function matchesStringFilter(value: string, filter: unknown): boolean {
  if (typeof filter === 'string') {
    return value === filter;
  }
  if (!isObjectRecord(filter)) return true;
  if (Array.isArray(filter.in) && !filter.in.includes(value)) return false;
  if (Array.isArray(filter.notIn) && filter.notIn.includes(value)) return false;
  if (typeof filter.equals === 'string' && value !== filter.equals) return false;
  if (typeof filter.not === 'string' && value === filter.not) return false;
  if (typeof filter.contains === 'string') {
    const insensitive = filter.mode === 'insensitive';
    const haystack = insensitive ? value.toLowerCase() : value;
    const needle = insensitive ? filter.contains.toLowerCase() : filter.contains;
    if (!haystack.includes(needle)) return false;
  }
  return true;
}

function matchesUserWhere(user: UserRecord, where: Record<string, unknown>): boolean {
  if (where.id !== undefined && !matchesStringFilter(user.id, where.id)) return false;
  if (where.email !== undefined && !matchesStringFilter(user.email, where.email)) return false;
  if (where.fullName !== undefined && !matchesStringFilter(user.fullName, where.fullName)) {
    return false;
  }
  if (where.role !== undefined && !matchesStringFilter(user.role, where.role)) return false;
  if (where.status !== undefined && !matchesStringFilter(user.status, where.status)) return false;
  if (where.deletedAt === null && user.deletedAt !== null) return false;
  if (Array.isArray(where.OR)) {
    const matched = where.OR.some(
      (clause) => isObjectRecord(clause) && matchesUserWhere(user, clause),
    );
    if (!matched) return false;
  }
  return true;
}

function matchesOrganizationWhere(
  org: OrganizationRecord,
  where: Record<string, unknown>,
): boolean {
  if (where.id !== undefined && !matchesStringFilter(org.id, where.id)) return false;
  if (where.deletedAt === null && org.deletedAt !== null) return false;
  if (
    where.verificationStatus !== undefined &&
    !matchesStringFilter(org.verificationStatus, where.verificationStatus)
  ) {
    return false;
  }
  if (where.shortName !== undefined && !matchesStringFilter(org.shortName, where.shortName)) {
    return false;
  }
  if (where.fullName !== undefined && !matchesStringFilter(org.fullName, where.fullName)) {
    return false;
  }
  if (where.inn !== undefined && !matchesStringFilter(org.inn, where.inn)) return false;
  if (where.city !== undefined && !matchesStringFilter(org.city, where.city)) return false;
  if (Array.isArray(where.OR)) {
    const matched = where.OR.some(
      (clause) => isObjectRecord(clause) && matchesOrganizationWhere(org, clause),
    );
    if (!matched) return false;
  }
  return true;
}

function matchesAiUsageLogWhere(log: AiUsageLogRecord, where: Record<string, unknown>): boolean {
  if (where.userId !== undefined && log.userId !== where.userId) return false;
  if (where.provider !== undefined && !matchesStringFilter(log.provider, where.provider)) {
    return false;
  }
  if (where.status !== undefined && !matchesStringFilter(log.status, where.status)) {
    return false;
  }
  if (where.createdAt !== undefined && !matchesDateFilter(log.createdAt, where.createdAt)) {
    return false;
  }
  if (Array.isArray(where.OR)) {
    const matched = where.OR.some(
      (clause) => isObjectRecord(clause) && matchesAiUsageLogWhere(log, clause),
    );
    if (!matched) return false;
  }
  return true;
}

/**
 * Stateful in-memory PrismaService test double for running full NestJS E2E and
 * security suites deterministically when Docker PostgreSQL is offline.
 */
export class InMemoryPrismaService {
  readonly users = new Map<string, UserRecord>();
  readonly sessions = new Map<string, SessionRecord>();
  readonly userMfaSecrets = new Map<
    string,
    {
      id: string;
      userId: string;
      secretEncrypted: string;
      iv: string;
      authTag: string;
      backupCodeHashes: Prisma.JsonValue;
      isEnabled: boolean;
      enabledAt: Date | null;
      updatedAt: Date;
    }
  >();
  readonly featureFlags = new Map<
    string,
    {
      id: string;
      key: string;
      description: string;
      isEnabled: boolean;
      rolloutJson: Prisma.JsonValue | null;
      updatedByAdminId: string | null;
      updatedAt: Date;
    }
  >();
  readonly verificationTokens = new Map<string, VerificationTokenRecord>();
  readonly studentProfiles = new Map<string, StudentProfileRecord>();
  readonly parentProfiles = new Map<string, ParentProfileRecord>();
  readonly parentAccessCodes = new Map<string, ParentAccessCodeRecord>();
  readonly parentChildLinks = new Map<string, ParentChildLinkRecord>();
  readonly organizations = new Map<string, OrganizationRecord>();
  readonly orgVerifications = new Map<string, OrgVerificationRecord>();
  readonly orgMembers = new Map<string, OrgMemberRecord>();
  readonly orgInvites = new Map<string, OrgInviteRecord>();
  readonly specialties = new Map<string, SpecialtyRecord>();
  readonly specialtyPassingScores = new Map<string, SpecialtyPassingScoreRecord>();
  readonly enrollmentRequests = new Map<string, EnrollmentRequestRecord>();
  readonly skills = new Map<string, SkillRecord>();
  readonly diagnostics = new Map<string, DiagnosticRecord>();
  readonly diagnosticQuestions = new Map<string, DiagnosticQuestionRecord>();
  readonly diagnosticOptions = new Map<string, DiagnosticOptionRecord>();
  readonly diagnosticWeights = new Map<string, DiagnosticWeightMatrixRecord>();
  readonly diagnosticAnswers = new Map<string, DiagnosticAnswerRecord>();
  readonly legalDocuments = new Map<string, LegalDocumentRecord>();
  readonly consents = new Map<string, ConsentRecord>();
  readonly diagnosticAttempts = new Map<string, DiagnosticAttemptRecord>();
  readonly diagnosticResults = new Map<string, DiagnosticResultRecord>();
  readonly studentSkillProfiles = new Map<string, StudentSkillProfileRecord>();
  readonly careerRoadmaps = new Map<string, CareerRoadmapRecord>();
  readonly roadmapSteps = new Map<string, RoadmapStepRecord>();
  readonly xpTransactions = new Map<string, XpTransactionRecord>();
  readonly studentStreaks = new Map<string, StudentStreakRecord>();
  readonly courses = new Map<string, CourseRecord>();
  readonly lessons = new Map<string, LessonRecord>();
  readonly assignments = new Map<string, AssignmentRecord>();
  readonly courseEnrollments = new Map<string, CourseEnrollmentRecord>();
  readonly lessonCompletions = new Map<string, LessonCompletionRecord>();
  readonly assignmentSubmissions = new Map<string, AssignmentSubmissionRecord>();
  readonly certificates = new Map<string, CertificateRecord>();
  readonly fileAssets = new Map<string, FileAssetRecord>();
  readonly marketSnapshots = new Map<string, MarketSnapshotRecord>();
  readonly aiConversations = new Map<string, AiConversationRecord>();
  readonly aiMessages = new Map<string, AiMessageRecord>();
  readonly aiToolCalls = new Map<string, AiToolCallRecord>();
  readonly aiUsageLogs = new Map<string, AiUsageLogRecord>();
  readonly aiSafetyEvents = new Map<string, AiSafetyEventRecord>();
  readonly aiMemories = new Map<string, AiUserMemoryRecord>();
  readonly auditLogs: AuditLogRecord[] = [];

  async $connect(): Promise<void> {
    return;
  }

  async $disconnect(): Promise<void> {
    return;
  }

  async $queryRaw(_strings: TemplateStringsArray, ..._values: unknown[]): Promise<unknown[]> {
    return [{ ok: 1 }];
  }

  async $transaction<T>(
    arg: ((tx: InMemoryPrismaService) => Promise<T>) | Array<Promise<unknown>>,
  ): Promise<T> {
    if (typeof arg === 'function') {
      return arg(this);
    }
    return (await Promise.all(arg)) as unknown as T;
  }

  private hydrateUser(u: UserRecord) {
    const studentProfile = this.studentProfiles.get(u.id) ?? null;
    const parentProfile = this.parentProfiles.get(u.id) ?? null;
    const orgMemberships = [...this.orgMembers.values()]
      .filter((m) => {
        if (m.userId !== u.id || m.status !== 'ACTIVE') return false;
        const org = this.organizations.get(m.organizationId) ?? null;
        return org !== null && org.deletedAt === null;
      })
      .sort((a, b) => a.invitedAt.getTime() - b.invitedAt.getTime())
      .map((m) => ({
        ...m,
        organization: this.organizations.get(m.organizationId) ?? null,
      }));
    return {
      ...u,
      studentProfile,
      parentProfile,
      orgMemberships,
    };
  }

  private hydrateStudentProfile(profile: StudentProfileRecord) {
    const user = this.users.get(profile.userId) ?? null;
    const streak = this.studentStreaks.get(profile.userId) ?? null;
    const enrolledOrganization = profile.enrolledOrganizationId
      ? (this.organizations.get(profile.enrolledOrganizationId) ?? null)
      : null;
    const enrolledSpecialtyRaw = profile.enrolledSpecialtyId
      ? (this.specialties.get(profile.enrolledSpecialtyId) ?? null)
      : null;
    const enrolledSpecialty = enrolledSpecialtyRaw
      ? {
          ...enrolledSpecialtyRaw,
          organization: this.organizations.get(enrolledSpecialtyRaw.organizationId) ?? null,
        }
      : null;
    const parentChildLinks = [...this.parentChildLinks.values()]
      .filter((l) => l.studentId === profile.userId && l.status === 'ACTIVE')
      .map((l) => {
        const parentProf = this.parentProfiles.get(l.parentId) ?? null;
        const parentUser = this.users.get(l.parentId) ?? null;
        return {
          ...l,
          parent: parentProf ? { ...parentProf, user: parentUser } : { user: parentUser },
        };
      });

    return {
      ...profile,
      user,
      streak,
      enrolledOrganization,
      enrolledSpecialty,
      parentChildLinks,
    };
  }

  readonly user = {
    findFirst: async (args: { where?: Record<string, unknown> }) => {
      const where = args.where ?? {};
      for (const u of this.users.values()) {
        if (!matchesUserWhere(u, where)) continue;
        return this.hydrateUser(u);
      }
      return null;
    },
    findUnique: async (args: { where: { id?: string; email?: string } }) => {
      if (args.where.id) {
        const u = this.users.get(args.where.id);
        return u ? this.hydrateUser(u) : null;
      }
      if (args.where.email) {
        for (const u of this.users.values()) {
          if (u.email === args.where.email) return this.hydrateUser(u);
        }
      }
      return null;
    },
    findUniqueOrThrow: async (args: { where: { id?: string; email?: string } }) => {
      const found = await this.user.findUnique(args);
      if (!found) throw new Error('User not found');
      return found;
    },
    findMany: async (args?: {
      where?: Record<string, unknown>;
      orderBy?: Record<string, 'asc' | 'desc'> | Array<Record<string, 'asc' | 'desc'>>;
      skip?: number;
      take?: number;
    }) => {
      const where = args?.where ?? {};
      const matched = [...this.users.values()].filter((u) => matchesUserWhere(u, where));

      if (args?.orderBy) {
        const orderEntries = Array.isArray(args.orderBy) ? args.orderBy : [args.orderBy];
        matched.sort((a, b) => {
          for (const entry of orderEntries) {
            if (entry.createdAt) {
              const diff = a.createdAt.getTime() - b.createdAt.getTime();
              if (diff !== 0) return entry.createdAt === 'desc' ? -diff : diff;
            }
            if (entry.id) {
              const diff = a.id.localeCompare(b.id);
              if (diff !== 0) return entry.id === 'desc' ? -diff : diff;
            }
            if (entry.fullName) {
              const diff = a.fullName.localeCompare(b.fullName);
              if (diff !== 0) return entry.fullName === 'desc' ? -diff : diff;
            }
          }
          return 0;
        });
      }

      const start = args?.skip ?? 0;
      const end = args?.take !== undefined ? start + args.take : undefined;
      return matched.slice(start, end).map((u) => this.hydrateUser(u));
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const createdAt = (args.data.createdAt as Date | undefined) ?? now;
      const record: UserRecord = {
        id,
        email: String(args.data.email),
        passwordHash: String(args.data.passwordHash),
        fullName: String(args.data.fullName),
        phone: (args.data.phone as string | null | undefined) ?? null,
        avatarFileId: (args.data.avatarFileId as string | null | undefined) ?? null,
        role: (args.data.role as UserRole | undefined) ?? 'STUDENT',
        status: (args.data.status as UserStatus | undefined) ?? 'ACTIVE',
        emailVerifiedAt: (args.data.emailVerifiedAt as Date | null | undefined) ?? null,
        failedLoginAttempts: Number(args.data.failedLoginAttempts ?? 0),
        lockedUntil: (args.data.lockedUntil as Date | null | undefined) ?? null,
        lastLoginAt: (args.data.lastLoginAt as Date | null | undefined) ?? null,
        deletedAt: (args.data.deletedAt as Date | null | undefined) ?? null,
        createdAt,
        updatedAt: (args.data.updatedAt as Date | undefined) ?? createdAt,
      };
      this.users.set(id, record);
      return this.hydrateUser(record);
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      let count = 0;
      for (const u of this.users.values()) {
        if (!matchesUserWhere(u, where)) continue;
        count += 1;
      }
      return count;
    },
    groupBy: async (args: {
      by: string[];
      where?: Record<string, unknown>;
      _count?: { _all?: boolean };
    }) => {
      const where = args.where ?? {};
      const grouped = new Map<UserRole, number>();
      for (const u of this.users.values()) {
        if (!matchesUserWhere(u, where)) continue;
        grouped.set(u.role, (grouped.get(u.role) ?? 0) + 1);
      }
      return [...grouped.entries()].map(([role, total]) => ({
        role,
        _count: { _all: total },
      }));
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.users.get(args.where.id);
      if (!existing) {
        throw new Error(`User ${args.where.id} not found`);
      }
      const updated: UserRecord = {
        ...existing,
        ...(args.data.fullName !== undefined ? { fullName: String(args.data.fullName) } : {}),
        ...(args.data.phone !== undefined
          ? { phone: (args.data.phone as string | null) ?? null }
          : {}),
        ...(args.data.avatarFileId !== undefined
          ? { avatarFileId: (args.data.avatarFileId as string | null) ?? null }
          : {}),
        ...(args.data.passwordHash !== undefined
          ? { passwordHash: String(args.data.passwordHash) }
          : {}),
        ...(args.data.role !== undefined ? { role: args.data.role as UserRole } : {}),
        ...(args.data.status !== undefined ? { status: args.data.status as UserStatus } : {}),
        ...(args.data.failedLoginAttempts !== undefined
          ? { failedLoginAttempts: Number(args.data.failedLoginAttempts) }
          : {}),
        ...(args.data.lockedUntil !== undefined
          ? { lockedUntil: (args.data.lockedUntil as Date | null) ?? null }
          : {}),
        ...(args.data.lastLoginAt !== undefined
          ? { lastLoginAt: (args.data.lastLoginAt as Date | null) ?? null }
          : {}),
        ...(args.data.emailVerifiedAt !== undefined
          ? { emailVerifiedAt: (args.data.emailVerifiedAt as Date | null) ?? null }
          : {}),
        ...(args.data.deletedAt !== undefined
          ? { deletedAt: (args.data.deletedAt as Date | null) ?? null }
          : {}),
        updatedAt: new Date(),
      };
      this.users.set(updated.id, updated);
      return this.hydrateUser(updated);
    },
  };

  readonly session = {
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: SessionRecord = {
        id,
        userId: String(args.data.userId),
        tokenFamilyId: String(args.data.tokenFamilyId),
        refreshTokenHash: String(args.data.refreshTokenHash),
        parentSessionId: (args.data.parentSessionId as string | null | undefined) ?? null,
        replacedBySessionId: (args.data.replacedBySessionId as string | null | undefined) ?? null,
        mfaVerified: Boolean(args.data.mfaVerified ?? false),
        deviceInfo: (args.data.deviceInfo as string | null | undefined) ?? null,
        ipHash: (args.data.ipHash as string | null | undefined) ?? null,
        userAgent: (args.data.userAgent as string | null | undefined) ?? null,
        expiresAt: args.data.expiresAt as Date,
        revokedAt: (args.data.revokedAt as Date | null | undefined) ?? null,
        revokeReason: (args.data.revokeReason as string | null | undefined) ?? null,
        createdAt: new Date(),
      };
      this.sessions.set(id, record);
      return record;
    },
    findUnique: async (args: { where: { id?: string; refreshTokenHash?: string } }) => {
      let found: SessionRecord | undefined;
      if (args.where.id) {
        found = this.sessions.get(args.where.id);
      } else if (args.where.refreshTokenHash) {
        for (const s of this.sessions.values()) {
          if (s.refreshTokenHash === args.where.refreshTokenHash) {
            found = s;
            break;
          }
        }
      }
      if (!found) return null;
      const user = this.users.get(found.userId) ?? null;
      return { ...found, user };
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const s of this.sessions.values()) {
        if (where.id !== undefined && s.id !== where.id) continue;
        if (where.userId !== undefined && s.userId !== where.userId) continue;
        if (where.tokenFamilyId !== undefined && s.tokenFamilyId !== where.tokenFamilyId) continue;
        if (where.revokedAt === null && s.revokedAt !== null) continue;
        if (
          where.expiresAt &&
          typeof where.expiresAt === 'object' &&
          'gt' in where.expiresAt &&
          where.expiresAt.gt instanceof Date &&
          !(s.expiresAt > where.expiresAt.gt)
        ) {
          continue;
        }
        return s;
      }
      return null;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.sessions.get(args.where.id);
      if (!existing) throw new Error(`Session ${args.where.id} not found`);
      const updated: SessionRecord = {
        ...existing,
        ...(args.data.replacedBySessionId !== undefined
          ? { replacedBySessionId: (args.data.replacedBySessionId as string | null) ?? null }
          : {}),
        ...(args.data.revokedAt !== undefined
          ? { revokedAt: (args.data.revokedAt as Date | null) ?? null }
          : {}),
        ...(args.data.revokeReason !== undefined
          ? { revokeReason: (args.data.revokeReason as string | null) ?? null }
          : {}),
        ...(args.data.expiresAt !== undefined ? { expiresAt: args.data.expiresAt as Date } : {}),
      };
      this.sessions.set(updated.id, updated);
      return updated;
    },
    updateMany: async (args: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      let count = 0;
      for (const s of this.sessions.values()) {
        if (args.where.id !== undefined && s.id !== args.where.id) continue;
        if (args.where.userId !== undefined && s.userId !== args.where.userId) continue;
        if (args.where.tokenFamilyId !== undefined && s.tokenFamilyId !== args.where.tokenFamilyId)
          continue;
        if (
          args.where.refreshTokenHash !== undefined &&
          s.refreshTokenHash !== args.where.refreshTokenHash
        )
          continue;
        if (args.where.revokedAt === null && s.revokedAt !== null) continue;

        const updated: SessionRecord = {
          ...s,
          ...(args.data.revokedAt !== undefined
            ? { revokedAt: (args.data.revokedAt as Date | null) ?? null }
            : {}),
          ...(args.data.revokeReason !== undefined
            ? { revokeReason: (args.data.revokeReason as string | null) ?? null }
            : {}),
        };
        this.sessions.set(updated.id, updated);
        count += 1;
      }
      return { count };
    },
  };

  readonly userMfaSecret = {
    findUnique: async (args: { where: { userId?: string; id?: string } }) => {
      if (args.where.userId) {
        return this.userMfaSecrets.get(args.where.userId) ?? null;
      }
      for (const item of this.userMfaSecrets.values()) {
        if (item.id === args.where.id) return item;
      }
      return null;
    },
    upsert: async (args: {
      where: { userId: string };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => {
      const existing = this.userMfaSecrets.get(args.where.userId);
      const record = {
        id: existing?.id ?? randomUUID(),
        userId: args.where.userId,
        secretEncrypted: String(
          (existing ? args.update.secretEncrypted : args.create.secretEncrypted) ??
            existing?.secretEncrypted ??
            '',
        ),
        iv: String((existing ? args.update.iv : args.create.iv) ?? existing?.iv ?? ''),
        authTag: String(
          (existing ? args.update.authTag : args.create.authTag) ?? existing?.authTag ?? '',
        ),
        backupCodeHashes:
          (args.create.backupCodeHashes as Prisma.JsonValue | undefined) ??
          existing?.backupCodeHashes ??
          [],
        isEnabled: Boolean((existing ? args.update.isEnabled : args.create.isEnabled) ?? true),
        enabledAt: existing?.enabledAt ?? new Date(),
        updatedAt: new Date(),
      };
      this.userMfaSecrets.set(args.where.userId, record);
      return record;
    },
  };

  readonly verificationToken = {
    create: async (args: { data: Record<string, unknown> }) => {
      const id = randomUUID();
      const record: VerificationTokenRecord = {
        id,
        userId: String(args.data.userId),
        type: args.data.type as VerificationTokenType,
        tokenHash: String(args.data.tokenHash),
        expiresAt: args.data.expiresAt as Date,
        consumedAt: null,
        createdAt: new Date(),
      };
      this.verificationTokens.set(id, record);
      return record;
    },
    findUnique: async (args: { where: { id?: string; tokenHash?: string } }) => {
      if (args.where.id) return this.verificationTokens.get(args.where.id) ?? null;
      for (const vt of this.verificationTokens.values()) {
        if (vt.tokenHash === args.where.tokenHash) return vt;
      }
      return null;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.verificationTokens.get(args.where.id);
      if (!existing) throw new Error('VerificationToken not found');
      const updated: VerificationTokenRecord = {
        ...existing,
        consumedAt: (args.data.consumedAt as Date | null | undefined) ?? existing.consumedAt,
      };
      this.verificationTokens.set(updated.id, updated);
      return updated;
    },
    updateMany: async (args: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      let count = 0;
      for (const [id, vt] of this.verificationTokens.entries()) {
        if (args.where.userId && vt.userId !== args.where.userId) continue;
        if (args.where.type && vt.type !== args.where.type) continue;
        if (args.where.consumedAt === null && vt.consumedAt !== null) continue;
        this.verificationTokens.set(id, {
          ...vt,
          consumedAt: (args.data.consumedAt as Date | null | undefined) ?? vt.consumedAt,
        });
        count += 1;
      }
      return { count };
    },
  };

  readonly studentProfile = {
    findUnique: async (args: { where: { userId: string } }) => {
      const profile = this.studentProfiles.get(args.where.userId);
      return profile ? this.hydrateStudentProfile(profile) : null;
    },
    findUniqueOrThrow: async (args: { where: { userId: string } }) => {
      const profile = this.studentProfiles.get(args.where.userId);
      if (!profile) throw new Error('StudentProfile not found');
      return this.hydrateStudentProfile(profile);
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const userId = String(args.data.userId);
      const record: StudentProfileRecord = {
        userId,
        birthDate: (args.data.birthDate as Date | null | undefined) ?? null,
        isMinor: Boolean(args.data.isMinor ?? false),
        educationStage: (args.data.educationStage as EducationStage | undefined) ?? 'SCHOOL_10_11',
        gradeOrCourse: (args.data.gradeOrCourse as string | null | undefined) ?? null,
        city: (args.data.city as string | null | undefined) ?? 'Санкт-Петербург',
        region: (args.data.region as string | null | undefined) ?? 'Санкт-Петербург',
        gpaOrExamScore:
          (args.data.gpaOrExamScore as Prisma.Decimal | undefined) ?? new Prisma.Decimal('245.00'),
        interests: (args.data.interests as Prisma.JsonValue | undefined) ?? [],
        onboardingCompleted: Boolean(args.data.onboardingCompleted ?? false),
        enrollmentStatus:
          (args.data.enrollmentStatus as StudentEnrollmentStatus | undefined) ?? 'NOT_APPLIED',
        enrolledOrganizationId:
          (args.data.enrolledOrganizationId as string | null | undefined) ?? null,
        enrolledSpecialtyId: (args.data.enrolledSpecialtyId as string | null | undefined) ?? null,
        xp: Number(args.data.xp ?? 0),
        level: Number(args.data.level ?? 1),
        createdAt: now,
        updatedAt: now,
      };
      this.studentProfiles.set(userId, record);
      return this.hydrateStudentProfile(record);
    },
    update: async (args: { where: { userId: string }; data: Record<string, unknown> }) => {
      const existing = this.studentProfiles.get(args.where.userId);
      if (!existing) throw new Error(`StudentProfile ${args.where.userId} not found`);
      const updated: StudentProfileRecord = {
        ...existing,
        ...(args.data.birthDate !== undefined
          ? { birthDate: (args.data.birthDate as Date | null) ?? null }
          : {}),
        ...(args.data.isMinor !== undefined ? { isMinor: Boolean(args.data.isMinor) } : {}),
        ...(args.data.educationStage !== undefined
          ? { educationStage: args.data.educationStage as EducationStage }
          : {}),
        ...(args.data.gradeOrCourse !== undefined
          ? { gradeOrCourse: (args.data.gradeOrCourse as string | null) ?? null }
          : {}),
        ...(args.data.city !== undefined
          ? { city: (args.data.city as string | null) ?? null }
          : {}),
        ...(args.data.region !== undefined
          ? { region: (args.data.region as string | null) ?? null }
          : {}),
        ...(args.data.gpaOrExamScore !== undefined
          ? { gpaOrExamScore: args.data.gpaOrExamScore as Prisma.Decimal }
          : {}),
        ...(args.data.interests !== undefined
          ? { interests: args.data.interests as Prisma.JsonValue }
          : {}),
        ...(args.data.onboardingCompleted !== undefined
          ? { onboardingCompleted: Boolean(args.data.onboardingCompleted) }
          : {}),
        ...(args.data.enrollmentStatus !== undefined
          ? { enrollmentStatus: args.data.enrollmentStatus as StudentEnrollmentStatus }
          : {}),
        ...(args.data.enrolledOrganizationId !== undefined
          ? { enrolledOrganizationId: (args.data.enrolledOrganizationId as string | null) ?? null }
          : {}),
        ...(args.data.enrolledSpecialtyId !== undefined
          ? { enrolledSpecialtyId: (args.data.enrolledSpecialtyId as string | null) ?? null }
          : {}),
        ...(args.data.xp !== undefined ? { xp: Number(args.data.xp) } : {}),
        ...(args.data.level !== undefined ? { level: Number(args.data.level) } : {}),
        updatedAt: new Date(),
      };
      this.studentProfiles.set(updated.userId, updated);
      return this.hydrateStudentProfile(updated);
    },
    upsert: async (args: {
      where: { userId: string };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => {
      if (this.studentProfiles.has(args.where.userId)) {
        return this.studentProfile.update({ where: args.where, data: args.update });
      }
      return this.studentProfile.create({ data: args.create });
    },
  };

  readonly parentProfile = {
    findUnique: async (args: { where: { userId: string } }) => {
      return this.parentProfiles.get(args.where.userId) ?? null;
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const userId = String(args.data.userId);
      const record: ParentProfileRecord = {
        userId,
        activeChildId: (args.data.activeChildId as string | null | undefined) ?? null,
        createdAt: now,
        updatedAt: now,
      };
      this.parentProfiles.set(userId, record);
      return record;
    },
    upsert: async (args: {
      where: { userId: string };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => {
      const existing = this.parentProfiles.get(args.where.userId);
      if (existing) {
        const updated: ParentProfileRecord = {
          ...existing,
          ...(args.update.activeChildId !== undefined
            ? { activeChildId: (args.update.activeChildId as string | null) ?? null }
            : {}),
          updatedAt: new Date(),
        };
        this.parentProfiles.set(updated.userId, updated);
        return updated;
      }
      return this.parentProfile.create({ data: args.create });
    },
  };

  readonly parentAccessCode = {
    findUnique: async (args: { where: { id?: string; code?: string } }) => {
      if (args.where.id) return this.parentAccessCodes.get(args.where.id) ?? null;
      for (const c of this.parentAccessCodes.values()) {
        if (c.code === args.where.code) return c;
      }
      return null;
    },
    findFirst: async (args: {
      where?: Record<string, unknown>;
      orderBy?: { createdAt?: 'asc' | 'desc' };
    }) => {
      const where = args.where ?? {};
      const matches = [...this.parentAccessCodes.values()].filter((c) => {
        if (where.studentId !== undefined && c.studentId !== where.studentId) return false;
        if (where.usedAt === null && c.usedAt !== null) return false;
        if (where.revokedAt === null && c.revokedAt !== null) return false;
        if (isObjectRecord(where.expiresAt) && where.expiresAt.gt instanceof Date) {
          if (!(c.expiresAt > where.expiresAt.gt)) return false;
        }
        return true;
      });
      if (args.orderBy?.createdAt === 'desc') {
        matches.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      } else if (args.orderBy?.createdAt === 'asc') {
        matches.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      }
      return matches[0] ?? null;
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: ParentAccessCodeRecord = {
        id,
        code: String(args.data.code),
        studentId: String(args.data.studentId),
        visibilityScope: (args.data.visibilityScope as Prisma.JsonValue | undefined) ?? {},
        expiresAt: args.data.expiresAt as Date,
        usedAt: null,
        usedByParentId: null,
        revokedAt: null,
        createdAt: new Date(),
      };
      this.parentAccessCodes.set(id, record);
      return record;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.parentAccessCodes.get(args.where.id);
      if (!existing) throw new Error('ParentAccessCode not found');
      const updated: ParentAccessCodeRecord = {
        ...existing,
        usedAt: (args.data.usedAt as Date | null | undefined) ?? existing.usedAt,
        usedByParentId:
          (args.data.usedByParentId as string | null | undefined) ?? existing.usedByParentId,
        revokedAt: (args.data.revokedAt as Date | null | undefined) ?? existing.revokedAt,
      };
      this.parentAccessCodes.set(updated.id, updated);
      return updated;
    },
    updateMany: async (args: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      let count = 0;
      for (const c of this.parentAccessCodes.values()) {
        if (args.where.id !== undefined && c.id !== args.where.id) continue;
        if (args.where.studentId !== undefined && c.studentId !== args.where.studentId) continue;
        if (args.where.usedAt === null && c.usedAt !== null) continue;
        if (args.where.revokedAt === null && c.revokedAt !== null) continue;
        if (isObjectRecord(args.where.expiresAt) && args.where.expiresAt.gt instanceof Date) {
          if (!(c.expiresAt > args.where.expiresAt.gt)) continue;
        }
        const updated: ParentAccessCodeRecord = {
          ...c,
          usedAt: (args.data.usedAt as Date | null | undefined) ?? c.usedAt,
          usedByParentId:
            (args.data.usedByParentId as string | null | undefined) ?? c.usedByParentId,
          revokedAt: (args.data.revokedAt as Date | null | undefined) ?? c.revokedAt,
        };
        this.parentAccessCodes.set(updated.id, updated);
        count += 1;
      }
      return { count };
    },
  };

  readonly parentChildLink = {
    findUnique: async (args: {
      where: { id?: string; parentId_studentId?: { parentId: string; studentId: string } };
    }) => {
      let found: ParentChildLinkRecord | undefined;
      if (args.where.id) {
        found = this.parentChildLinks.get(args.where.id);
      } else if (args.where.parentId_studentId) {
        const { parentId, studentId } = args.where.parentId_studentId;
        for (const l of this.parentChildLinks.values()) {
          if (l.parentId === parentId && l.studentId === studentId) {
            found = l;
            break;
          }
        }
      }
      if (!found) return null;
      const studentProf = this.studentProfiles.get(found.studentId);
      return {
        ...found,
        student: studentProf ? this.hydrateStudentProfile(studentProf) : null,
      };
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const l of this.parentChildLinks.values()) {
        if (where.id !== undefined && l.id !== where.id) continue;
        if (where.parentId !== undefined && l.parentId !== where.parentId) continue;
        if (where.studentId !== undefined && l.studentId !== where.studentId) continue;
        if (where.status !== undefined && l.status !== where.status) continue;
        const studentProf = this.studentProfiles.get(l.studentId);
        return {
          ...l,
          student: studentProf ? this.hydrateStudentProfile(studentProf) : null,
        };
      }
      return null;
    },
    findMany: async (args: { where?: Record<string, unknown> }) => {
      const where = args.where ?? {};
      const items: Array<Record<string, unknown>> = [];
      for (const l of this.parentChildLinks.values()) {
        if (where.parentId !== undefined && l.parentId !== where.parentId) continue;
        if (where.status !== undefined && l.status !== where.status) continue;
        const studentProf = this.studentProfiles.get(l.studentId);
        items.push({
          ...l,
          student: studentProf ? this.hydrateStudentProfile(studentProf) : null,
        });
      }
      return items;
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: ParentChildLinkRecord = {
        id,
        parentId: String(args.data.parentId),
        studentId: String(args.data.studentId),
        canViewDiagnostics: Boolean(args.data.canViewDiagnostics ?? true),
        canViewTrials: Boolean(args.data.canViewTrials ?? true),
        canViewRoadmap: Boolean(args.data.canViewRoadmap ?? true),
        status: (args.data.status as ChildLinkStatus | undefined) ?? 'ACTIVE',
        linkedAt: (args.data.linkedAt as Date | undefined) ?? new Date(),
        revokedAt: (args.data.revokedAt as Date | null | undefined) ?? null,
      };
      this.parentChildLinks.set(id, record);
      const studentProf = this.studentProfiles.get(record.studentId);
      return {
        ...record,
        student: studentProf ? this.hydrateStudentProfile(studentProf) : null,
      };
    },
    upsert: async (args: {
      where: { parentId_studentId: { parentId: string; studentId: string } };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => {
      const existing = await this.parentChildLink.findUnique({ where: args.where });
      if (existing) {
        const updated: ParentChildLinkRecord = {
          id: existing.id,
          parentId: existing.parentId,
          studentId: existing.studentId,
          canViewDiagnostics: Boolean(
            args.update.canViewDiagnostics ?? existing.canViewDiagnostics,
          ),
          canViewTrials: Boolean(args.update.canViewTrials ?? existing.canViewTrials),
          canViewRoadmap: Boolean(args.update.canViewRoadmap ?? existing.canViewRoadmap),
          status: (args.update.status as ChildLinkStatus | undefined) ?? existing.status,
          linkedAt: (args.update.linkedAt as Date | undefined) ?? existing.linkedAt,
          revokedAt:
            args.update.revokedAt !== undefined
              ? ((args.update.revokedAt as Date | null) ?? null)
              : existing.revokedAt,
        };
        this.parentChildLinks.set(updated.id, updated);
        const studentProf = this.studentProfiles.get(updated.studentId);
        return {
          ...updated,
          student: studentProf ? this.hydrateStudentProfile(studentProf) : null,
        };
      }
      return this.parentChildLink.create({ data: args.create });
    },
  };

  private hydrateOrganization(org: OrganizationRecord) {
    const verifications = [...this.orgVerifications.values()]
      .filter((v) => v.organizationId === org.id)
      .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
    const activeMembers = [...this.orgMembers.values()]
      .filter((m) => {
        if (m.organizationId !== org.id || m.status !== 'ACTIVE') return false;
        const memberUser = this.users.get(m.userId);
        return memberUser !== undefined && memberUser.deletedAt === null;
      })
      .sort((a, b) => a.invitedAt.getTime() - b.invitedAt.getTime())
      .map((m) => {
        const memberUser = this.users.get(m.userId)!;
        return {
          ...m,
          user: {
            id: memberUser.id,
            email: memberUser.email,
            phone: memberUser.phone,
            fullName: memberUser.fullName,
          },
        };
      });
    const specialtiesCount = [...this.specialties.values()].filter(
      (s) => s.organizationId === org.id && s.deletedAt === null && s.isActive,
    ).length;
    const coursesCount = [...this.courses.values()].filter(
      (c) => c.organizationId === org.id && c.deletedAt === null,
    ).length;

    return {
      ...org,
      rejectionReason: org.rejectionReason ?? null,
      verifications,
      members: activeMembers,
      _count: {
        members: activeMembers.length,
        specialties: specialtiesCount,
        courses: coursesCount,
        studentGroups: 0,
      },
    };
  }

  readonly organization = {
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: OrganizationRecord = {
        id,
        shortName: String(args.data.shortName),
        fullName: String(args.data.fullName),
        inn: String(args.data.inn),
        ogrn: (args.data.ogrn as string | null | undefined) ?? null,
        city: String(args.data.city),
        authorityFileId: (args.data.authorityFileId as string | null | undefined) ?? null,
        verificationStatus:
          (args.data.verificationStatus as OrgVerificationStatus | undefined) ?? 'PENDING',
        verifiedAt: (args.data.verifiedAt as Date | null | undefined) ?? null,
        rejectionReason: (args.data.rejectionReason as string | null | undefined) ?? null,
        deletedAt: (args.data.deletedAt as Date | null | undefined) ?? null,
        createdAt: now,
        updatedAt: now,
      };
      this.organizations.set(id, record);
      return record;
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      let count = 0;
      for (const org of this.organizations.values()) {
        if (!matchesOrganizationWhere(org, where)) continue;
        count += 1;
      }
      return count;
    },
    findFirst: async (args: { where?: Record<string, unknown>; include?: unknown }) => {
      const where = args.where ?? {};
      for (const org of this.organizations.values()) {
        if (!matchesOrganizationWhere(org, where)) continue;
        return args.include ? this.hydrateOrganization(org) : org;
      }
      return null;
    },
    findUnique: async (args: { where: { id: string }; include?: unknown }) => {
      const org = this.organizations.get(args.where.id);
      if (!org) return null;
      return args.include ? this.hydrateOrganization(org) : org;
    },
    findMany: async (args?: {
      where?: Record<string, unknown>;
      orderBy?: { createdAt?: 'asc' | 'desc' };
      skip?: number;
      take?: number;
    }) => {
      const where = args?.where ?? {};
      const matched = [...this.organizations.values()].filter((org) =>
        matchesOrganizationWhere(org, where),
      );
      if (args?.orderBy?.createdAt === 'desc') {
        matched.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      } else if (args?.orderBy?.createdAt === 'asc') {
        matched.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      }
      const skip = args?.skip ?? 0;
      const sliced =
        args?.take !== undefined ? matched.slice(skip, skip + args.take) : matched.slice(skip);

      return sliced.map((org) => this.hydrateOrganization(org));
    },
    update: async (args: {
      where: { id: string };
      data: Record<string, unknown>;
      include?: unknown;
    }) => {
      const existing = this.organizations.get(args.where.id);
      if (!existing) throw new Error('Organization not found');
      const updated: OrganizationRecord = {
        ...existing,
        ...(args.data.verificationStatus !== undefined
          ? { verificationStatus: args.data.verificationStatus as OrgVerificationStatus }
          : {}),
        ...(args.data.verifiedAt !== undefined
          ? { verifiedAt: (args.data.verifiedAt as Date | null) ?? null }
          : {}),
        ...(args.data.rejectionReason !== undefined
          ? { rejectionReason: (args.data.rejectionReason as string | null) ?? null }
          : {}),
        updatedAt: new Date(),
      };
      this.organizations.set(updated.id, updated);
      return args.include ? this.hydrateOrganization(updated) : updated;
    },
  };

  readonly orgVerification = {
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: OrgVerificationRecord = {
        id,
        organizationId: String(args.data.organizationId),
        submittedByUserId: String(args.data.submittedByUserId),
        authorityFileId: (args.data.authorityFileId as string | null | undefined) ?? null,
        status: (args.data.status as OrgVerificationStatus | undefined) ?? 'PENDING',
        decidedByAdminId: (args.data.decidedByAdminId as string | null | undefined) ?? null,
        comment: (args.data.comment as string | null | undefined) ?? null,
        submittedAt: (args.data.submittedAt as Date | undefined) ?? new Date(),
        decidedAt: (args.data.decidedAt as Date | null | undefined) ?? null,
      };
      this.orgVerifications.set(id, record);
      return record;
    },
    findFirst: async (args?: {
      where?: Record<string, unknown>;
      orderBy?: { submittedAt?: 'asc' | 'desc' };
    }) => {
      const where = args?.where ?? {};
      const matched = [...this.orgVerifications.values()].filter((v) => {
        if (where.id !== undefined && v.id !== where.id) return false;
        if (where.organizationId !== undefined && v.organizationId !== where.organizationId) {
          return false;
        }
        if (where.status !== undefined && v.status !== where.status) return false;
        return true;
      });
      if (args?.orderBy?.submittedAt === 'desc') {
        matched.sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
      } else if (args?.orderBy?.submittedAt === 'asc') {
        matched.sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
      }
      return matched[0] ?? null;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.orgVerifications.get(args.where.id);
      if (!existing) throw new Error('OrgVerification not found');
      const updated: OrgVerificationRecord = {
        ...existing,
        ...(args.data.status !== undefined
          ? { status: args.data.status as OrgVerificationStatus }
          : {}),
        ...(args.data.decidedByAdminId !== undefined
          ? { decidedByAdminId: (args.data.decidedByAdminId as string | null) ?? null }
          : {}),
        ...(args.data.comment !== undefined
          ? { comment: (args.data.comment as string | null) ?? null }
          : {}),
        ...(args.data.decidedAt !== undefined
          ? { decidedAt: (args.data.decidedAt as Date | null) ?? null }
          : {}),
      };
      this.orgVerifications.set(updated.id, updated);
      return updated;
    },
  };

  readonly orgMember = {
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: OrgMemberRecord = {
        id,
        userId: String(args.data.userId),
        organizationId: String(args.data.organizationId),
        subRoles: (args.data.subRoles as OrgSubRole[]) ?? [],
        activeSubRole: (args.data.activeSubRole as OrgSubRole | null | undefined) ?? null,
        status: (args.data.status as OrgMemberStatus | undefined) ?? 'ACTIVE',
        invitedAt: (args.data.invitedAt as Date | undefined) ?? now,
        createdAt: now,
        updatedAt: now,
      };
      this.orgMembers.set(id, record);
      return record;
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.orgMembers.values()]
        .filter((m) => {
          if (where.userId !== undefined && m.userId !== where.userId) return false;
          if (where.organizationId !== undefined && m.organizationId !== where.organizationId)
            return false;
          if (where.status !== undefined && m.status !== where.status) return false;
          return true;
        })
        .map((m) => ({
          ...m,
          organization: this.organizations.get(m.organizationId) ?? null,
          user: this.users.get(m.userId) ?? null,
        }));
    },
    findUnique: async (args: {
      where: {
        id?: string;
        userId_organizationId?: { userId: string; organizationId: string };
      };
    }) => {
      let found: OrgMemberRecord | undefined;
      if (args.where.id) {
        found = this.orgMembers.get(args.where.id);
      } else if (args.where.userId_organizationId) {
        const { userId, organizationId } = args.where.userId_organizationId;
        for (const m of this.orgMembers.values()) {
          if (m.userId === userId && m.organizationId === organizationId) {
            found = m;
            break;
          }
        }
      }
      if (!found) return null;
      return {
        ...found,
        organization: this.organizations.get(found.organizationId) ?? null,
        user: this.users.get(found.userId) ?? null,
      };
    },
    findFirst: async (args: { where?: Record<string, unknown> }) => {
      const where = args.where ?? {};
      for (const m of this.orgMembers.values()) {
        if (where.id !== undefined && m.id !== where.id) continue;
        if (where.organizationId !== undefined && m.organizationId !== where.organizationId)
          continue;
        if (where.userId !== undefined && m.userId !== where.userId) continue;
        return {
          ...m,
          organization: this.organizations.get(m.organizationId) ?? null,
          user: this.users.get(m.userId) ?? null,
        };
      }
      return null;
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      let count = 0;
      for (const m of this.orgMembers.values()) {
        if (where.organizationId !== undefined && m.organizationId !== where.organizationId)
          continue;
        if (where.status !== undefined && m.status !== where.status) continue;
        if (isObjectRecord(where.subRoles) && typeof where.subRoles.has === 'string') {
          if (!m.subRoles.includes(where.subRoles.has as OrgSubRole)) continue;
        }
        count += 1;
      }
      return count;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.orgMembers.get(args.where.id);
      if (!existing) throw new Error('OrgMember not found');
      const updated: OrgMemberRecord = {
        ...existing,
        ...(args.data.subRoles !== undefined
          ? { subRoles: args.data.subRoles as OrgSubRole[] }
          : {}),
        ...(args.data.activeSubRole !== undefined
          ? { activeSubRole: args.data.activeSubRole as OrgSubRole | null }
          : {}),
        ...(args.data.status !== undefined ? { status: args.data.status as OrgMemberStatus } : {}),
        updatedAt: new Date(),
      };
      this.orgMembers.set(updated.id, updated);
      return {
        ...updated,
        organization: this.organizations.get(updated.organizationId) ?? null,
        user: this.users.get(updated.userId) ?? null,
      };
    },
    upsert: async (args: {
      where: { userId_organizationId: { userId: string; organizationId: string } };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => {
      const { userId, organizationId } = args.where.userId_organizationId;
      let existing: OrgMemberRecord | undefined;
      for (const m of this.orgMembers.values()) {
        if (m.userId === userId && m.organizationId === organizationId) {
          existing = m;
          break;
        }
      }
      if (existing) {
        return this.orgMember.update({ where: { id: existing.id }, data: args.update });
      }
      const created = await this.orgMember.create({ data: args.create });
      return {
        ...created,
        organization: this.organizations.get(created.organizationId) ?? null,
        user: this.users.get(created.userId) ?? null,
      };
    },
  };

  readonly orgInvite = {
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: OrgInviteRecord = {
        id,
        organizationId: String(args.data.organizationId),
        createdByUserId: String(args.data.createdByUserId),
        tokenHash: String(args.data.tokenHash),
        subRoles: (args.data.subRoles as OrgSubRole[]) ?? [],
        recipientEmail: (args.data.recipientEmail as string | null | undefined) ?? null,
        recipientName: (args.data.recipientName as string | null | undefined) ?? null,
        expiresAt: (args.data.expiresAt as Date) ?? new Date(Date.now() + 72 * 3600 * 1000),
        acceptedAt: (args.data.acceptedAt as Date | null | undefined) ?? null,
        acceptedByUserId: (args.data.acceptedByUserId as string | null | undefined) ?? null,
        revokedAt: (args.data.revokedAt as Date | null | undefined) ?? null,
        createdAt: now,
      };
      this.orgInvites.set(id, record);
      return record;
    },
    findUnique: async (args: { where: { id?: string; tokenHash?: string } }) => {
      let found: OrgInviteRecord | undefined;
      if (args.where.id) {
        found = this.orgInvites.get(args.where.id);
      } else if (args.where.tokenHash) {
        for (const inv of this.orgInvites.values()) {
          if (inv.tokenHash === args.where.tokenHash) {
            found = inv;
            break;
          }
        }
      }
      if (!found) return null;
      return {
        ...found,
        organization: this.organizations.get(found.organizationId) ?? null,
      };
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const matches = await this.orgInvite.findMany(args);
      return matches[0] ?? null;
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.orgInvites.values()]
        .filter((inv) => {
          if (where.id !== undefined && inv.id !== where.id) return false;
          if (where.organizationId !== undefined && inv.organizationId !== where.organizationId)
            return false;
          if (where.recipientEmail !== undefined && inv.recipientEmail !== where.recipientEmail)
            return false;
          if (where.acceptedAt === null && inv.acceptedAt !== null) return false;
          if (where.revokedAt === null && inv.revokedAt !== null) return false;
          if (isObjectRecord(where.expiresAt) && where.expiresAt.gt instanceof Date) {
            if (!(inv.expiresAt > where.expiresAt.gt)) return false;
          }
          return true;
        })
        .map((inv) => ({
          ...inv,
          organization: this.organizations.get(inv.organizationId) ?? null,
        }));
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.orgInvites.get(args.where.id);
      if (!existing) throw new Error('OrgInvite not found');
      const updated: OrgInviteRecord = {
        ...existing,
        ...(args.data.subRoles !== undefined
          ? { subRoles: args.data.subRoles as OrgSubRole[] }
          : {}),
        ...(args.data.acceptedAt !== undefined
          ? { acceptedAt: args.data.acceptedAt as Date | null }
          : {}),
        ...(args.data.acceptedByUserId !== undefined
          ? { acceptedByUserId: args.data.acceptedByUserId as string | null }
          : {}),
        ...(args.data.revokedAt !== undefined
          ? { revokedAt: args.data.revokedAt as Date | null }
          : {}),
      };
      this.orgInvites.set(updated.id, updated);
      return updated;
    },
    updateMany: async (args: {
      where?: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => {
      const matches = await this.orgInvite.findMany({ where: args.where });
      for (const inv of matches) {
        await this.orgInvite.update({ where: { id: inv.id }, data: args.data });
      }
      return { count: matches.length };
    },
  };

  readonly specialty = {
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const s of this.specialties.values()) {
        if (where.deletedAt === null && s.deletedAt !== null) continue;
        if (where.isActive !== undefined && s.isActive !== where.isActive) continue;
        if (where.id !== undefined && s.id !== where.id) continue;
        if (where.level !== undefined && s.level !== where.level) continue;
        if (where.organizationId !== undefined && s.organizationId !== where.organizationId)
          continue;
        if (typeof where.code === 'string' && s.code !== where.code) continue;
        if (Array.isArray(where.OR)) {
          const matchesAny = where.OR.some((clause: unknown) => {
            if (!isObjectRecord(clause)) return false;
            if (typeof clause.id === 'string' && s.id === clause.id) return true;
            if (typeof clause.code === 'string' && s.code === clause.code) return true;
            return false;
          });
          if (!matchesAny) continue;
        }
        const passingScores = [...this.specialtyPassingScores.values()]
          .filter((ps) => ps.specialtyId === s.id)
          .sort((a, b) => b.year - a.year);
        return {
          ...s,
          organization: this.organizations.get(s.organizationId) ?? null,
          passingScores,
        };
      }
      return null;
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where;
      return [...this.specialties.values()]
        .filter((s) => {
          if (!where) return s.isActive && s.deletedAt === null;
          if (where.deletedAt === null && s.deletedAt !== null) return false;
          if (where.isActive !== undefined && s.isActive !== where.isActive) return false;
          if (typeof where.id === 'string' && s.id !== where.id) return false;
          if (
            isObjectRecord(where.id) &&
            Array.isArray(where.id.in) &&
            !where.id.in.includes(s.id)
          ) {
            return false;
          }
          if (where.level !== undefined && s.level !== where.level) return false;
          if (where.organizationId !== undefined && s.organizationId !== where.organizationId) {
            return false;
          }
          return true;
        })
        .map((s) => ({
          ...s,
          organization: this.organizations.get(s.organizationId) ?? null,
          passingScores: [...this.specialtyPassingScores.values()].filter(
            (ps) => ps.specialtyId === s.id,
          ),
        }));
    },
  };

  readonly specialtyPassingScore = {
    findFirst: async (args?: {
      where?: Record<string, unknown>;
      orderBy?: { year?: 'asc' | 'desc' };
    }) => {
      const where = args?.where ?? {};
      const matches = [...this.specialtyPassingScores.values()].filter((ps) => {
        if (where.baseGrade !== undefined && ps.baseGrade !== where.baseGrade) return false;
        if (where.specialtyId !== undefined && ps.specialtyId !== where.specialtyId) return false;
        if (where.fundingType !== undefined && ps.fundingType !== where.fundingType) return false;
        if (where.studyForm !== undefined && ps.studyForm !== where.studyForm) return false;
        return true;
      });
      if (args?.orderBy?.year === 'desc') {
        matches.sort((a, b) => b.year - a.year);
      } else if (args?.orderBy?.year === 'asc') {
        matches.sort((a, b) => a.year - b.year);
      }
      const chosen = matches[0];
      if (!chosen) return null;
      return {
        ...chosen,
        specialty: this.specialties.get(chosen.specialtyId) ?? null,
      };
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.specialtyPassingScores.values()]
        .filter((ps) => {
          if (where.baseGrade !== undefined && ps.baseGrade !== where.baseGrade) return false;
          if (where.specialtyId !== undefined && ps.specialtyId !== where.specialtyId) return false;
          return true;
        })
        .map((ps) => ({
          ...ps,
          specialty: this.specialties.get(ps.specialtyId) ?? null,
        }));
    },
  };

  private matchesStatusFilter(status: EnrollmentRequestStatus, filter: unknown): boolean {
    if (filter === undefined) return true;
    if (typeof filter === 'string') return status === filter;
    if (isObjectRecord(filter) && Array.isArray(filter.in)) {
      return filter.in.includes(status);
    }
    return false;
  }

  readonly enrollmentRequest = {
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const er of this.enrollmentRequests.values()) {
        if (typeof where.id === 'string' && er.id !== where.id) continue;
        if (isObjectRecord(where.id) && er.id === where.id.not) continue;
        if (where.studentId !== undefined && er.studentId !== where.studentId) continue;
        if (where.organizationId !== undefined && er.organizationId !== where.organizationId)
          continue;
        if (where.specialtyId !== undefined && er.specialtyId !== where.specialtyId) continue;
        if (!this.matchesStatusFilter(er.status, where.status)) continue;
        return {
          ...er,
          specialty: this.specialties.get(er.specialtyId) ?? null,
        };
      }
      return null;
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.enrollmentRequests.values()]
        .filter((er) => {
          if (where.studentId !== undefined && er.studentId !== where.studentId) return false;
          if (where.organizationId !== undefined && er.organizationId !== where.organizationId)
            return false;
          if (!this.matchesStatusFilter(er.status, where.status)) return false;
          return true;
        })
        .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime())
        .map((er) => {
          const spec = this.specialties.get(er.specialtyId);
          const org = spec ? this.organizations.get(spec.organizationId) : undefined;
          return {
            ...er,
            specialty: spec
              ? {
                  ...spec,
                  organization: org ? { shortName: org.shortName } : null,
                }
              : {
                  id: er.specialtyId,
                  code: '09.03.04',
                  title: 'Программная инженерия',
                  level: 'VO_BACHELOR',
                  instituteName: null,
                  organization: null,
                },
          };
        });
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: EnrollmentRequestRecord = {
        id,
        studentId: String(args.data.studentId),
        organizationId: String(args.data.organizationId),
        specialtyId: String(args.data.specialtyId),
        baseGrade: (args.data.baseGrade as AdmissionBaseGrade | undefined) ?? 'GRADE_11',
        fundingType: (args.data.fundingType as FundingType | undefined) ?? 'BUDGET',
        examScore:
          (args.data.examScore as Prisma.Decimal | undefined) ?? new Prisma.Decimal('255.00'),
        documentFileId: (args.data.documentFileId as string | null | undefined) ?? null,
        status: (args.data.status as EnrollmentRequestStatus | undefined) ?? 'CONFIRMED',
        reviewerUserId: (args.data.reviewerUserId as string | null | undefined) ?? null,
        reviewerComment: (args.data.reviewerComment as string | null | undefined) ?? null,
        submittedAt: (args.data.submittedAt as Date | undefined) ?? new Date(),
        decidedAt: (args.data.decidedAt as Date | null | undefined) ?? null,
      };
      this.enrollmentRequests.set(id, record);
      return record;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.enrollmentRequests.get(args.where.id);
      if (!existing) throw new Error('EnrollmentRequest not found');
      const updated: EnrollmentRequestRecord = {
        ...existing,
        ...(args.data.status !== undefined
          ? { status: args.data.status as EnrollmentRequestStatus }
          : {}),
        ...(args.data.reviewerUserId !== undefined
          ? { reviewerUserId: (args.data.reviewerUserId as string | null) ?? null }
          : {}),
        ...(args.data.reviewerComment !== undefined
          ? { reviewerComment: (args.data.reviewerComment as string | null) ?? null }
          : {}),
        ...(args.data.decidedAt !== undefined
          ? { decidedAt: (args.data.decidedAt as Date | null) ?? null }
          : {}),
      };
      this.enrollmentRequests.set(updated.id, updated);
      return updated;
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      let count = 0;
      for (const er of this.enrollmentRequests.values()) {
        if (where.organizationId !== undefined && er.organizationId !== where.organizationId)
          continue;
        if (!this.matchesStatusFilter(er.status, where.status)) continue;
        count += 1;
      }
      return count;
    },
  };

  private matchesSkillWhere(skill: SkillRecord, where: Record<string, unknown>): boolean {
    if (where.id !== undefined && !matchesStringFilter(skill.id, where.id)) return false;
    if (where.code !== undefined && !matchesStringFilter(skill.code, where.code)) return false;
    if (where.name !== undefined && !matchesStringFilter(skill.name, where.name)) return false;
    if (where.category !== undefined && !matchesStringFilter(skill.category, where.category)) {
      return false;
    }
    if (where.kind !== undefined && !matchesStringFilter(skill.kind, where.kind)) return false;
    if (Array.isArray(where.OR)) {
      const matched = where.OR.some(
        (clause) => isObjectRecord(clause) && this.matchesSkillWhere(skill, clause),
      );
      if (!matched) return false;
    }
    return true;
  }

  private matchesDiagnosticQuestionWhere(
    q: DiagnosticQuestionRecord,
    where: Record<string, unknown>,
  ): boolean {
    if (where.id !== undefined && !matchesStringFilter(q.id, where.id)) return false;
    if (
      where.diagnosticId !== undefined &&
      !matchesStringFilter(q.diagnosticId, where.diagnosticId)
    ) {
      return false;
    }
    if (where.category !== undefined && !matchesStringFilter(q.category, where.category)) {
      return false;
    }
    if (where.type !== undefined && !matchesStringFilter(q.type, where.type)) {
      return false;
    }
    if (where.isPublished !== undefined && q.isPublished !== where.isPublished) return false;
    if (where.orderIndex !== undefined && q.orderIndex !== where.orderIndex) return false;
    if (where.primarySkillId !== undefined) {
      if (where.primarySkillId === null && q.primarySkillId !== null) return false;
      if (typeof where.primarySkillId === 'string' && q.primarySkillId !== where.primarySkillId) {
        return false;
      }
    }
    if (where.prompt !== undefined && !matchesStringFilter(q.prompt, where.prompt)) return false;
    if (where.caseContext !== undefined) {
      if (q.caseContext === null || !matchesStringFilter(q.caseContext, where.caseContext)) {
        return false;
      }
    }
    if (isObjectRecord(where.primarySkill)) {
      const skill = q.primarySkillId ? (this.skills.get(q.primarySkillId) ?? null) : null;
      if (!skill || !this.matchesSkillWhere(skill, where.primarySkill)) return false;
    }
    if (Array.isArray(where.OR)) {
      const matched = where.OR.some(
        (clause) => isObjectRecord(clause) && this.matchesDiagnosticQuestionWhere(q, clause),
      );
      if (!matched) return false;
    }
    if (Array.isArray(where.AND)) {
      const matched = where.AND.every(
        (clause) => isObjectRecord(clause) && this.matchesDiagnosticQuestionWhere(q, clause),
      );
      if (!matched) return false;
    }
    return true;
  }

  private hydrateDiagnosticQuestion(q: DiagnosticQuestionRecord) {
    const primarySkill = q.primarySkillId ? (this.skills.get(q.primarySkillId) ?? null) : null;
    const options = [...this.diagnosticOptions.values()]
      .filter((opt) => opt.questionId === q.id)
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((opt) => ({
        ...opt,
        weights: [...this.diagnosticWeights.values()]
          .filter((w) => w.optionId === opt.id)
          .map((w) => ({
            ...w,
            skill: this.skills.get(w.skillId) ?? null,
          })),
      }));

    return {
      ...q,
      primarySkill,
      options,
    };
  }

  private createNestedDiagnosticOptions(questionId: string, optionsArg: unknown): void {
    if (!isObjectRecord(optionsArg) || !Array.isArray(optionsArg.create)) {
      return;
    }
    for (const rawOpt of optionsArg.create) {
      if (!isObjectRecord(rawOpt)) continue;
      const optionId = (rawOpt.id as string | undefined) ?? randomUUID();
      const optionRecord: DiagnosticOptionRecord = {
        id: optionId,
        questionId,
        orderIndex: Number(rawOpt.orderIndex ?? 0),
        label: String(rawOpt.label ?? ''),
        description: (rawOpt.description as string | null | undefined) ?? null,
      };
      this.diagnosticOptions.set(optionId, optionRecord);

      if (isObjectRecord(rawOpt.weights) && Array.isArray(rawOpt.weights.create)) {
        for (const rawWeight of rawOpt.weights.create) {
          if (!isObjectRecord(rawWeight)) continue;
          const weightId = (rawWeight.id as string | undefined) ?? randomUUID();
          this.diagnosticWeights.set(weightId, {
            id: weightId,
            optionId,
            skillId: String(rawWeight.skillId),
            weight: new Prisma.Decimal(Number(rawWeight.weight ?? 0)),
          });
        }
      }
    }
  }

  readonly skill = {
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: SkillRecord = {
        id,
        code: String(args.data.code),
        name: String(args.data.name),
        kind: (args.data.kind as SkillKind | undefined) ?? 'HARD',
        category: String(args.data.category),
        description: (args.data.description as string | null | undefined) ?? null,
        createdAt: new Date(),
      };
      this.skills.set(id, record);
      return record;
    },
    findUnique: async (args: { where: { id?: string; code?: string } }) => {
      if (args.where.id) return this.skills.get(args.where.id) ?? null;
      if (args.where.code) {
        return [...this.skills.values()].find((s) => s.code === args.where.code) ?? null;
      }
      return null;
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.skills.values()]
        .filter((s) => this.matchesSkillWhere(s, where))
        .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    },
  };

  readonly diagnostic = {
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: DiagnosticRecord = {
        id,
        slug: String(args.data.slug ?? `diag-${id.slice(0, 8)}`),
        title: String(args.data.title ?? 'Диагностика ГУАП'),
        version: (args.data.version as number | string | undefined) ?? '2.2.0',
        estimatedMinutes: Number(args.data.estimatedMinutes ?? 30),
        isActive: Boolean(args.data.isActive ?? true),
        updatedAt: new Date(),
      };
      this.diagnostics.set(id, record);
      return record;
    },
    findUnique: async (args: { where: { id: string } }) => {
      return this.diagnostics.get(args.where.id) ?? null;
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const d of this.diagnostics.values()) {
        if (where.isActive !== undefined && d.isActive !== where.isActive) continue;
        return d;
      }
      return null;
    },
    findMany: async () => [...this.diagnostics.values()],
  };

  readonly diagnosticOption = {
    deleteMany: async (args?: {
      where?: { questionId?: string; id?: string | { in?: string[]; notIn?: string[] } };
    }) => {
      const questionId = args?.where?.questionId;
      const idFilter = args?.where?.id;
      let count = 0;
      for (const [optId, opt] of this.diagnosticOptions.entries()) {
        if (questionId !== undefined && opt.questionId !== questionId) continue;
        if (idFilter !== undefined && !matchesStringFilter(optId, idFilter)) continue;
        this.diagnosticOptions.delete(optId);
        for (const [wId, w] of this.diagnosticWeights.entries()) {
          if (w.optionId === optId) {
            this.diagnosticWeights.delete(wId);
          }
        }
        count += 1;
      }
      return { count };
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: DiagnosticOptionRecord = {
        id,
        questionId: String(args.data.questionId),
        orderIndex: Number(args.data.orderIndex ?? 0),
        label: String(args.data.label),
        description: (args.data.description as string | null | undefined) ?? null,
      };
      this.diagnosticOptions.set(id, record);
      const nestedWeights = args.data.weights;
      if (isObjectRecord(nestedWeights) && Array.isArray(nestedWeights.create)) {
        for (const w of nestedWeights.create) {
          if (!isObjectRecord(w)) continue;
          const wId = (w.id as string | undefined) ?? randomUUID();
          this.diagnosticWeights.set(wId, {
            id: wId,
            optionId: id,
            skillId: String(w.skillId),
            weight: new Prisma.Decimal(Number(w.weight ?? 0).toFixed(2)),
          });
        }
      }
      return record;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.diagnosticOptions.get(args.where.id);
      if (!existing) {
        throw new Error(`DiagnosticOption '${args.where.id}' not found`);
      }
      const updated: DiagnosticOptionRecord = {
        ...existing,
        ...(args.data.orderIndex !== undefined ? { orderIndex: Number(args.data.orderIndex) } : {}),
        ...(args.data.label !== undefined ? { label: String(args.data.label) } : {}),
        ...(args.data.description !== undefined
          ? { description: args.data.description as string | null }
          : {}),
      };
      this.diagnosticOptions.set(updated.id, updated);
      return updated;
    },
    findMany: async (args?: { where?: { questionId?: string } }) => {
      const questionId = args?.where?.questionId;
      return [...this.diagnosticOptions.values()]
        .filter((opt) => (questionId !== undefined ? opt.questionId === questionId : true))
        .sort((a, b) => a.orderIndex - b.orderIndex);
    },
  };

  readonly diagnosticWeightMatrix = {
    deleteMany: async (args?: { where?: { optionId?: string } }) => {
      const optionId = args?.where?.optionId;
      let count = 0;
      for (const [wId, w] of this.diagnosticWeights.entries()) {
        if (optionId !== undefined && w.optionId !== optionId) continue;
        this.diagnosticWeights.delete(wId);
        count += 1;
      }
      return { count };
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: DiagnosticWeightMatrixRecord = {
        id,
        optionId: String(args.data.optionId),
        skillId: String(args.data.skillId),
        weight: new Prisma.Decimal(Number(args.data.weight ?? 0).toFixed(2)),
      };
      this.diagnosticWeights.set(id, record);
      return record;
    },
  };

  readonly diagnosticAnswer = {
    count: async (args?: { where?: { questionId?: string; attemptId?: string } }) => {
      const where = args?.where ?? {};
      let count = 0;
      for (const ans of this.diagnosticAnswers.values()) {
        if (where.questionId !== undefined && ans.questionId !== where.questionId) continue;
        if (where.attemptId !== undefined && ans.attemptId !== where.attemptId) continue;
        count += 1;
      }
      return count;
    },
  };

  readonly diagnosticQuestion = {
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: DiagnosticQuestionRecord = {
        id,
        diagnosticId: String(args.data.diagnosticId),
        orderIndex: Number(args.data.orderIndex ?? 0),
        category: (args.data.category as DiagnosticQuestionCategory | undefined) ?? 'CORE',
        type: (args.data.type as DiagnosticQuestionType | undefined) ?? 'SINGLE',
        prompt: String(args.data.prompt),
        caseContext: (args.data.caseContext as string | null | undefined) ?? null,
        scaleMin: (args.data.scaleMin as number | null | undefined) ?? null,
        scaleMax: (args.data.scaleMax as number | null | undefined) ?? null,
        scaleMinLabel: (args.data.scaleMinLabel as string | null | undefined) ?? null,
        scaleMaxLabel: (args.data.scaleMaxLabel as string | null | undefined) ?? null,
        primarySkillId: (args.data.primarySkillId as string | null | undefined) ?? null,
        isPublished: Boolean(args.data.isPublished ?? true),
        createdAt: now,
        updatedAt: now,
      };
      this.diagnosticQuestions.set(id, record);
      this.createNestedDiagnosticOptions(id, args.data.options);
      return this.hydrateDiagnosticQuestion(record);
    },
    findUnique: async (args: { where: { id: string } }) => {
      const record = this.diagnosticQuestions.get(args.where.id);
      return record ? this.hydrateDiagnosticQuestion(record) : null;
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      const found = [...this.diagnosticQuestions.values()].find((q) =>
        this.matchesDiagnosticQuestionWhere(q, where),
      );
      return found ? this.hydrateDiagnosticQuestion(found) : null;
    },
    findMany: async (args?: { where?: Record<string, unknown>; skip?: number; take?: number }) => {
      const where = args?.where ?? {};
      let list = [...this.diagnosticQuestions.values()]
        .filter((q) => this.matchesDiagnosticQuestionWhere(q, where))
        .sort(
          (a, b) => a.orderIndex - b.orderIndex || a.createdAt.getTime() - b.createdAt.getTime(),
        );
      if (typeof args?.skip === 'number') {
        list = list.slice(args.skip);
      }
      if (typeof args?.take === 'number') {
        list = list.slice(0, args.take);
      }
      return list.map((q) => this.hydrateDiagnosticQuestion(q));
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.diagnosticQuestions.values()].filter((q) =>
        this.matchesDiagnosticQuestionWhere(q, where),
      ).length;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.diagnosticQuestions.get(args.where.id);
      if (!existing) {
        throw new Error(`DiagnosticQuestion '${args.where.id}' not found`);
      }
      const d = args.data;
      const updated: DiagnosticQuestionRecord = {
        ...existing,
        orderIndex: d.orderIndex !== undefined ? Number(d.orderIndex) : existing.orderIndex,
        category:
          d.category !== undefined ? (d.category as DiagnosticQuestionCategory) : existing.category,
        type: d.type !== undefined ? (d.type as DiagnosticQuestionType) : existing.type,
        prompt: d.prompt !== undefined ? String(d.prompt) : existing.prompt,
        caseContext:
          d.caseContext !== undefined ? (d.caseContext as string | null) : existing.caseContext,
        scaleMin: d.scaleMin !== undefined ? (d.scaleMin as number | null) : existing.scaleMin,
        scaleMax: d.scaleMax !== undefined ? (d.scaleMax as number | null) : existing.scaleMax,
        scaleMinLabel:
          d.scaleMinLabel !== undefined
            ? (d.scaleMinLabel as string | null)
            : existing.scaleMinLabel,
        scaleMaxLabel:
          d.scaleMaxLabel !== undefined
            ? (d.scaleMaxLabel as string | null)
            : existing.scaleMaxLabel,
        primarySkillId:
          d.primarySkillId !== undefined
            ? (d.primarySkillId as string | null)
            : existing.primarySkillId,
        isPublished: d.isPublished !== undefined ? Boolean(d.isPublished) : existing.isPublished,
        updatedAt: new Date(),
      };
      this.diagnosticQuestions.set(existing.id, updated);
      this.createNestedDiagnosticOptions(existing.id, d.options);
      return this.hydrateDiagnosticQuestion(updated);
    },
    delete: async (args: { where: { id: string } }) => {
      const existing = this.diagnosticQuestions.get(args.where.id);
      if (!existing) {
        throw new Error(`DiagnosticQuestion '${args.where.id}' not found`);
      }
      await this.diagnosticOption.deleteMany({ where: { questionId: existing.id } });
      this.diagnosticQuestions.delete(existing.id);
      return existing;
    },
  };

  private hydrateLegalDocument(
    doc: LegalDocumentRecord,
    include?: Record<string, unknown>,
  ): LegalDocumentRecord & { _count?: { consents: number } } {
    if (!include || !('_count' in include)) {
      return doc;
    }
    const countConfig = isObjectRecord(include._count) ? include._count : {};
    const selectConfig = isObjectRecord(countConfig.select) ? countConfig.select : {};
    const consentsConfig = selectConfig.consents;
    let statusFilter: ConsentStatus | undefined;
    if (isObjectRecord(consentsConfig) && isObjectRecord(consentsConfig.where)) {
      const rawStatus = consentsConfig.where.status;
      if (typeof rawStatus === 'string') {
        statusFilter = rawStatus as ConsentStatus;
      }
    }
    let consentsCount = 0;
    for (const consent of this.consents.values()) {
      if (consent.documentId !== doc.id) continue;
      if (statusFilter && consent.status !== statusFilter) continue;
      consentsCount += 1;
    }
    return {
      ...doc,
      _count: { consents: consentsCount },
    };
  }

  private matchesLegalDocumentWhere(
    doc: LegalDocumentRecord,
    where: Record<string, unknown>,
  ): boolean {
    if (where.id !== undefined && !matchesStringFilter(doc.id, where.id)) return false;
    if (where.type !== undefined && !matchesStringFilter(doc.type, where.type)) return false;
    if (where.version !== undefined && !matchesStringFilter(doc.version, where.version))
      return false;
    if (where.isCurrent !== undefined && doc.isCurrent !== where.isCurrent) return false;
    return true;
  }

  readonly legalDocument = {
    create: async (args: { data: Record<string, unknown>; include?: Record<string, unknown> }) => {
      const now = new Date();
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const type = args.data.type as LegalDocType;
      const version = String(args.data.version);
      for (const existing of this.legalDocuments.values()) {
        if (existing.type === type && existing.version === version) {
          const err = new Error(`Unique constraint failed on (type, version)`) as Error & {
            code: string;
          };
          err.code = 'P2002';
          throw err;
        }
      }
      const record: LegalDocumentRecord = {
        id,
        type,
        version,
        title: String(args.data.title),
        contentMarkdown: String(args.data.contentMarkdown ?? ''),
        effectiveFrom: (args.data.effectiveFrom as Date | undefined) ?? now,
        isCurrent: Boolean(args.data.isCurrent ?? false),
        publishedByAdminId: String(args.data.publishedByAdminId ?? randomUUID()),
        createdAt: (args.data.createdAt as Date | undefined) ?? now,
      };
      this.legalDocuments.set(id, record);
      return this.hydrateLegalDocument(record, args.include);
    },
    findUnique: async (args: {
      where: { id?: string; type_version?: { type: LegalDocType; version: string } };
      include?: Record<string, unknown>;
    }) => {
      let found: LegalDocumentRecord | undefined;
      if (args.where.id) {
        found = this.legalDocuments.get(args.where.id);
      } else if (args.where.type_version) {
        const { type, version } = args.where.type_version;
        for (const doc of this.legalDocuments.values()) {
          if (doc.type === type && doc.version === version) {
            found = doc;
            break;
          }
        }
      }
      if (!found) return null;
      return this.hydrateLegalDocument(found, args.include);
    },
    findFirst: async (args?: {
      where?: Record<string, unknown>;
      include?: Record<string, unknown>;
    }) => {
      const where = args?.where ?? {};
      for (const doc of this.legalDocuments.values()) {
        if (!this.matchesLegalDocumentWhere(doc, where)) continue;
        return this.hydrateLegalDocument(doc, args?.include);
      }
      return null;
    },
    findMany: async (args?: {
      where?: Record<string, unknown>;
      orderBy?: Record<string, 'asc' | 'desc'> | Array<Record<string, 'asc' | 'desc'>>;
      include?: Record<string, unknown>;
    }) => {
      const where = args?.where ?? {};
      const matched = [...this.legalDocuments.values()].filter((doc) =>
        this.matchesLegalDocumentWhere(doc, where),
      );
      const orderRules = Array.isArray(args?.orderBy)
        ? args.orderBy
        : args?.orderBy
          ? [args.orderBy]
          : [];
      if (orderRules.length > 0) {
        matched.sort((a, b) => {
          for (const rule of orderRules) {
            if (rule.isCurrent) {
              const cmp = Number(a.isCurrent) - Number(b.isCurrent);
              if (cmp !== 0) return rule.isCurrent === 'desc' ? -cmp : cmp;
            }
            if (rule.effectiveFrom) {
              const cmp = a.effectiveFrom.getTime() - b.effectiveFrom.getTime();
              if (cmp !== 0) return rule.effectiveFrom === 'desc' ? -cmp : cmp;
            }
            if (rule.createdAt) {
              const cmp = a.createdAt.getTime() - b.createdAt.getTime();
              if (cmp !== 0) return rule.createdAt === 'desc' ? -cmp : cmp;
            }
            if (rule.type) {
              const cmp = a.type.localeCompare(b.type);
              if (cmp !== 0) return rule.type === 'desc' ? -cmp : cmp;
            }
          }
          return 0;
        });
      } else {
        matched.sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime());
      }
      return matched.map((doc) => this.hydrateLegalDocument(doc, args?.include));
    },
    update: async (args: {
      where: { id: string };
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
    }) => {
      const existing = this.legalDocuments.get(args.where.id);
      if (!existing) {
        throw new Error(`LegalDocument '${args.where.id}' not found`);
      }
      const updated: LegalDocumentRecord = {
        ...existing,
        ...(args.data.title !== undefined ? { title: String(args.data.title) } : {}),
        ...(args.data.contentMarkdown !== undefined
          ? { contentMarkdown: String(args.data.contentMarkdown) }
          : {}),
        ...(args.data.effectiveFrom !== undefined
          ? { effectiveFrom: args.data.effectiveFrom as Date }
          : {}),
        ...(args.data.isCurrent !== undefined ? { isCurrent: Boolean(args.data.isCurrent) } : {}),
      };
      this.legalDocuments.set(updated.id, updated);
      return this.hydrateLegalDocument(updated, args.include);
    },
    updateMany: async (args: {
      where?: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => {
      const where = args.where ?? {};
      let count = 0;
      for (const doc of this.legalDocuments.values()) {
        if (!this.matchesLegalDocumentWhere(doc, where)) continue;
        const updated: LegalDocumentRecord = {
          ...doc,
          ...(args.data.isCurrent !== undefined ? { isCurrent: Boolean(args.data.isCurrent) } : {}),
        };
        this.legalDocuments.set(updated.id, updated);
        count += 1;
      }
      return { count };
    },
    delete: async (args: { where: { id: string } }) => {
      const existing = this.legalDocuments.get(args.where.id);
      if (!existing) {
        throw new Error(`LegalDocument '${args.where.id}' not found`);
      }
      this.legalDocuments.delete(existing.id);
      return existing;
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const list = await this.legalDocument.findMany(args);
      return list.length;
    },
  };

  readonly diagnosticAttempt = {
    findUnique: async (args: { where: { id: string } }) => {
      const attempt = this.diagnosticAttempts.get(args.where.id);
      if (!attempt) return null;
      const diagnostic = this.diagnostics.get(attempt.diagnosticId) ?? null;
      const result =
        [...this.diagnosticResults.values()].find((r) => r.attemptId === attempt.id) ?? null;
      return {
        ...attempt,
        diagnostic,
        answers: [],
        result,
      };
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const attempt of this.diagnosticAttempts.values()) {
        if (where.studentId !== undefined && attempt.studentId !== where.studentId) continue;
        if (where.diagnosticId !== undefined && attempt.diagnosticId !== where.diagnosticId)
          continue;
        return { ...attempt, answers: [] };
      }
      return null;
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: DiagnosticAttemptRecord = {
        id,
        diagnosticId: String(args.data.diagnosticId),
        studentId: String(args.data.studentId),
        status: (args.data.status as DiagnosticAttemptStatus | undefined) ?? 'IN_PROGRESS',
        currentQuestionIndex: Number(args.data.currentQuestionIndex ?? 0),
        startedAt: new Date(),
        pausedAt: null,
        completedAt: null,
      };
      this.diagnosticAttempts.set(id, record);
      return { ...record, answers: [] };
    },
  };

  readonly diagnosticResult = {
    findUnique: async (args: { where: { id?: string; attemptId?: string } }) => {
      if (args.where.id) return this.diagnosticResults.get(args.where.id) ?? null;
      for (const r of this.diagnosticResults.values()) {
        if (r.attemptId === args.where.attemptId) return r;
      }
      return null;
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const r of this.diagnosticResults.values()) {
        if (where.studentId !== undefined && r.studentId !== where.studentId) continue;
        return r;
      }
      return null;
    },
  };

  readonly studentSkillProfile = {
    findUnique: async (args?: { where?: { studentId?: string } }) => {
      const studentId = args?.where?.studentId;
      if (!studentId) return null;
      return this.studentSkillProfiles.get(studentId) ?? null;
    },
  };

  readonly careerRoadmap = {
    findUnique: async (args: { where: { id?: string; studentId?: string } }) => {
      let found: CareerRoadmapRecord | undefined;
      if (args.where.id) {
        found = this.careerRoadmaps.get(args.where.id);
      } else if (args.where.studentId) {
        for (const rm of this.careerRoadmaps.values()) {
          if (rm.studentId === args.where.studentId) {
            found = rm;
            break;
          }
        }
      }
      if (!found) return null;
      const steps = [...this.roadmapSteps.values()]
        .filter((s) => s.roadmapId === found.id)
        .sort((a, b) => a.orderIndex - b.orderIndex);
      const currentGoalSpecialtyRaw = found.currentGoalSpecialtyId
        ? (this.specialties.get(found.currentGoalSpecialtyId) ?? null)
        : null;
      const currentGoalSpecialty = currentGoalSpecialtyRaw
        ? {
            ...currentGoalSpecialtyRaw,
            organization: this.organizations.get(currentGoalSpecialtyRaw.organizationId) ?? null,
          }
        : null;
      return {
        ...found,
        currentGoalSpecialty,
        steps,
      };
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: CareerRoadmapRecord = {
        id,
        studentId: String(args.data.studentId),
        currentGoalTitle: String(args.data.currentGoalTitle),
        currentGoalSpecialtyId:
          (args.data.currentGoalSpecialtyId as string | null | undefined) ?? null,
        completionPercent: Number(args.data.completionPercent ?? 0),
        createdAt: now,
        updatedAt: now,
      };
      this.careerRoadmaps.set(id, record);

      const stepsInput = args.data.steps as { create?: Array<Record<string, unknown>> } | undefined;
      const createdSteps: RoadmapStepRecord[] = [];
      if (stepsInput?.create) {
        for (const item of stepsInput.create) {
          const stepId = (item.id as string | undefined) ?? randomUUID();
          const step: RoadmapStepRecord = {
            id: stepId,
            roadmapId: id,
            unitOrder: Number(item.unitOrder),
            unitTitle: (item.unitTitle as string | null | undefined) ?? null,
            orderIndex: Number(item.orderIndex),
            title: String(item.title),
            description: String(item.description),
            category: item.category as RoadmapStepCategory,
            status: item.status as RoadmapStepStatus,
            targetRoute: String(item.targetRoute),
            xpReward: Number(item.xpReward),
            completedAt: null,
          };
          this.roadmapSteps.set(stepId, step);
          createdSteps.push(step);
        }
      }
      createdSteps.sort((a, b) => a.orderIndex - b.orderIndex);
      const currentGoalSpecialtyRaw = record.currentGoalSpecialtyId
        ? (this.specialties.get(record.currentGoalSpecialtyId) ?? null)
        : null;
      const currentGoalSpecialty = currentGoalSpecialtyRaw
        ? {
            ...currentGoalSpecialtyRaw,
            organization: this.organizations.get(currentGoalSpecialtyRaw.organizationId) ?? null,
          }
        : null;
      return {
        ...record,
        currentGoalSpecialty,
        steps: createdSteps,
      };
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.careerRoadmaps.get(args.where.id);
      if (!existing) throw new Error('CareerRoadmap not found');
      const updated: CareerRoadmapRecord = {
        ...existing,
        ...(args.data.completionPercent !== undefined
          ? { completionPercent: Number(args.data.completionPercent) }
          : {}),
        updatedAt: new Date(),
      };
      this.careerRoadmaps.set(updated.id, updated);
      return updated;
    },
  };

  readonly roadmapStep = {
    findUnique: async (args: { where: { id: string } }) => {
      const step = this.roadmapSteps.get(args.where.id);
      if (!step) return null;
      const roadmap = this.careerRoadmaps.get(step.roadmapId);
      if (!roadmap) return null;
      const steps = [...this.roadmapSteps.values()]
        .filter((s) => s.roadmapId === roadmap.id)
        .sort((a, b) => a.orderIndex - b.orderIndex);
      return {
        ...step,
        roadmap: {
          ...roadmap,
          steps,
        },
      };
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.roadmapSteps.get(args.where.id);
      if (!existing) throw new Error('RoadmapStep not found');
      const updated: RoadmapStepRecord = {
        ...existing,
        ...(args.data.status !== undefined
          ? { status: args.data.status as RoadmapStepStatus }
          : {}),
        ...(args.data.completedAt !== undefined
          ? { completedAt: (args.data.completedAt as Date | null) ?? null }
          : {}),
      };
      this.roadmapSteps.set(updated.id, updated);
      const roadmap = this.careerRoadmaps.get(updated.roadmapId)!;
      const steps = [...this.roadmapSteps.values()]
        .filter((s) => s.roadmapId === roadmap.id)
        .sort((a, b) => a.orderIndex - b.orderIndex);
      return {
        ...updated,
        roadmap: {
          ...roadmap,
          steps,
        },
      };
    },
  };

  readonly xpTransaction = {
    findUnique: async (args: {
      where: {
        id?: string;
        studentId_sourceType_sourceId?: {
          studentId: string;
          sourceType: XpSourceType;
          sourceId: string;
        };
      };
    }) => {
      if (args.where.id) return this.xpTransactions.get(args.where.id) ?? null;
      const compound = args.where.studentId_sourceType_sourceId;
      if (compound) {
        for (const tx of this.xpTransactions.values()) {
          if (
            tx.studentId === compound.studentId &&
            tx.sourceType === compound.sourceType &&
            tx.sourceId === compound.sourceId
          ) {
            return tx;
          }
        }
      }
      return null;
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = randomUUID();
      const record: XpTransactionRecord = {
        id,
        studentId: String(args.data.studentId),
        amount: Number(args.data.amount),
        sourceType: args.data.sourceType as XpSourceType,
        sourceId: String(args.data.sourceId),
        description: (args.data.description as string | null | undefined) ?? null,
        createdAt: new Date(),
      };
      this.xpTransactions.set(id, record);
      return record;
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.xpTransactions.values()].filter((tx) => {
        if (where.studentId !== undefined && tx.studentId !== where.studentId) return false;
        return true;
      });
    },
  };

  readonly studentStreak = {
    findUnique: async (args: { where: { studentId: string } }) => {
      return this.studentStreaks.get(args.where.studentId) ?? null;
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const studentId = String(args.data.studentId);
      const record: StudentStreakRecord = {
        id: randomUUID(),
        studentId,
        currentStreakDays: Number(args.data.currentStreakDays ?? 1),
        longestStreakDays: Number(args.data.longestStreakDays ?? 1),
        lastActivityDate: (args.data.lastActivityDate as Date | null | undefined) ?? null,
      };
      this.studentStreaks.set(studentId, record);
      return record;
    },
    update: async (args: { where: { studentId: string }; data: Record<string, unknown> }) => {
      const existing = this.studentStreaks.get(args.where.studentId);
      if (!existing) throw new Error('StudentStreak not found');
      const updated: StudentStreakRecord = {
        ...existing,
        currentStreakDays: Number(args.data.currentStreakDays ?? existing.currentStreakDays),
        longestStreakDays: Number(args.data.longestStreakDays ?? existing.longestStreakDays),
        lastActivityDate:
          (args.data.lastActivityDate as Date | null | undefined) ?? existing.lastActivityDate,
      };
      this.studentStreaks.set(updated.studentId, updated);
      return updated;
    },
  };

  readonly achievement = {
    findMany: async () => [],
  };

  readonly studentAchievement = {
    findMany: async () => [],
    create: async () => ({}),
  };

  readonly course = {
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const c of this.courses.values()) {
        if (where.id !== undefined && c.id !== where.id) continue;
        if (where.status !== undefined && c.status !== where.status) continue;
        if (where.deletedAt === null && c.deletedAt !== null) continue;
        return {
          ...c,
          organization: this.organizations.get(c.organizationId) ?? null,
          courseSpecialties: [],
          lessons: [...this.lessons.values()].filter(
            (l) => l.courseId === c.id && l.deletedAt === null,
          ),
        };
      }
      return null;
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.courses.values()]
        .filter((c) => {
          if (where.organizationId !== undefined && c.organizationId !== where.organizationId)
            return false;
          if (where.isProTrial !== undefined && c.isProTrial !== where.isProTrial) return false;
          if (where.status !== undefined && c.status !== where.status) return false;
          if (where.deletedAt === null && c.deletedAt !== null) return false;
          return true;
        })
        .map((c) => ({
          ...c,
          organization: this.organizations.get(c.organizationId) ?? null,
          courseSpecialties: [],
          _count: {
            lessons: [...this.lessons.values()].filter(
              (l) => l.courseId === c.id && l.deletedAt === null,
            ).length,
          },
        }));
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const list = await this.course.findMany(args);
      return list.length;
    },
  };

  readonly lesson = {
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.lessons.values()]
        .filter((l) => {
          if (where.courseId !== undefined && l.courseId !== where.courseId) return false;
          if (where.deletedAt === null && l.deletedAt !== null) return false;
          return true;
        })
        .map((l) => ({
          ...l,
          description: l.description ?? null,
          imageUrls: l.imageUrls ?? [],
          attachmentsJson: l.attachmentsJson ?? null,
          assignment:
            [...this.assignments.values()].find(
              (a) => a.lessonId === l.id && a.deletedAt === null,
            ) ?? null,
        }));
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const l of this.lessons.values()) {
        if (where.id !== undefined && l.id !== where.id) continue;
        if (where.deletedAt === null && l.deletedAt !== null) continue;
        const course = this.courses.get(l.courseId);
        if (!course) continue;
        return {
          ...l,
          description: l.description ?? null,
          imageUrls: l.imageUrls ?? [],
          attachmentsJson: l.attachmentsJson ?? null,
          course,
          assignment:
            [...this.assignments.values()].find(
              (a) => a.lessonId === l.id && a.deletedAt === null,
            ) ?? null,
        };
      }
      return null;
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: LessonRecord = {
        id,
        courseId: String(args.data.courseId),
        moduleOrder: Number(args.data.moduleOrder ?? 1),
        moduleTitle: (args.data.moduleTitle as string | null | undefined) ?? null,
        orderIndex: Number(args.data.orderIndex ?? 1),
        title: String(args.data.title),
        type: (args.data.type as LessonType | undefined) ?? 'THEORY',
        durationMinutes: Number(args.data.durationMinutes ?? 15),
        description: (args.data.description as string | null | undefined) ?? null,
        theoryMarkdown: (args.data.theoryMarkdown as string | null | undefined) ?? null,
        videoUrl: (args.data.videoUrl as string | null | undefined) ?? null,
        videoTranscript: (args.data.videoTranscript as string | null | undefined) ?? null,
        checklistItems: (args.data.checklistItems as Prisma.JsonValue | undefined) ?? null,
        imageUrls: (args.data.imageUrls as string[] | undefined) ?? [],
        attachmentsJson: (args.data.attachmentsJson as Prisma.JsonValue | undefined) ?? null,
        deletedAt: null,
      };
      this.lessons.set(id, record);
      return record;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.lessons.get(args.where.id);
      if (!existing) throw new Error('Lesson not found');
      const updated: LessonRecord = {
        ...existing,
        ...(args.data.title !== undefined ? { title: String(args.data.title) } : {}),
        ...(args.data.description !== undefined
          ? { description: (args.data.description as string | null) ?? null }
          : {}),
        ...(args.data.imageUrls !== undefined
          ? { imageUrls: args.data.imageUrls as string[] }
          : {}),
        ...(args.data.attachmentsJson !== undefined
          ? { attachmentsJson: args.data.attachmentsJson as Prisma.JsonValue }
          : {}),
      };
      this.lessons.set(updated.id, updated);
      return updated;
    },
  };

  readonly assignment = {
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const a of this.assignments.values()) {
        if (where.id !== undefined && a.id !== where.id) continue;
        if (where.deletedAt === null && a.deletedAt !== null) continue;
        const course = this.courses.get(a.courseId);
        if (!course) continue;
        return {
          ...a,
          course,
          rubrics: [],
        };
      }
      return null;
    },
  };

  readonly courseEnrollment = {
    findUnique: async (args: {
      where: { id?: string; studentId_courseId?: { studentId: string; courseId: string } };
    }) => {
      if (args.where.id) return this.courseEnrollments.get(args.where.id) ?? null;
      if (args.where.studentId_courseId) {
        const { studentId, courseId } = args.where.studentId_courseId;
        for (const ce of this.courseEnrollments.values()) {
          if (ce.studentId === studentId && ce.courseId === courseId) return ce;
        }
      }
      return null;
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.courseEnrollments.values()]
        .filter((ce) => {
          if (where.studentId !== undefined && ce.studentId !== where.studentId) return false;
          if (where.status !== undefined && ce.status !== where.status) return false;
          return true;
        })
        .map((ce) => {
          const existingCourse = this.courses.get(ce.courseId);
          return {
            ...ce,
            course: existingCourse
              ? {
                  ...existingCourse,
                  deliveryFormat: existingCourse.deliveryFormat ?? 'ONLINE',
                  organization: this.organizations.get(existingCourse.organizationId) ?? null,
                  _count: {
                    lessons: [...this.lessons.values()].filter(
                      (l) => l.courseId === existingCourse.id && l.deletedAt === null,
                    ).length,
                  },
                }
              : {
                  id: ce.courseId,
                  title: 'Профпроба ГУАП',
                  shortDescription: '',
                  deliveryFormat: 'ONLINE' as const,
                  isProTrial: true,
                  deletedAt: null,
                  durationHours: new Prisma.Decimal('4.0'),
                  hasCertificate: true,
                  skillTags: [],
                  organization: null,
                  _count: { lessons: 0 },
                },
          };
        });
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const id = randomUUID();
      const record: CourseEnrollmentRecord = {
        id,
        studentId: String(args.data.studentId),
        courseId: String(args.data.courseId),
        status: (args.data.status as TrialEnrollmentStatus | undefined) ?? 'IN_PROGRESS',
        progressPercent: Number(args.data.progressPercent ?? 0),
        startedAt: now,
        completedAt: null,
        updatedAt: now,
      };
      this.courseEnrollments.set(id, record);
      return record;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.courseEnrollments.get(args.where.id);
      if (!existing) throw new Error('CourseEnrollment not found');
      const updated: CourseEnrollmentRecord = {
        ...existing,
        ...(args.data.progressPercent !== undefined
          ? { progressPercent: Number(args.data.progressPercent) }
          : {}),
        ...(args.data.status !== undefined
          ? { status: args.data.status as TrialEnrollmentStatus }
          : {}),
        ...(args.data.completedAt !== undefined
          ? { completedAt: (args.data.completedAt as Date | null) ?? null }
          : {}),
        updatedAt: new Date(),
      };
      this.courseEnrollments.set(updated.id, updated);
      return updated;
    },
    upsert: async (args: {
      where: { studentId_courseId: { studentId: string; courseId: string } };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => {
      const existing = await this.courseEnrollment.findUnique({ where: args.where });
      if (existing) {
        return this.courseEnrollment.update({ where: { id: existing.id }, data: args.update });
      }
      return this.courseEnrollment.create({ data: args.create });
    },
    count: async () => this.courseEnrollments.size,
  };

  readonly lessonCompletion = {
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.lessonCompletions.values()].filter((lc) => {
        if (where.enrollmentId !== undefined && lc.enrollmentId !== where.enrollmentId)
          return false;
        return true;
      });
    },
    upsert: async (args: {
      where: { enrollmentId_lessonId: { enrollmentId: string; lessonId: string } };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => {
      const { enrollmentId, lessonId } = args.where.enrollmentId_lessonId;
      for (const lc of this.lessonCompletions.values()) {
        if (lc.enrollmentId === enrollmentId && lc.lessonId === lessonId) {
          return lc;
        }
      }
      const record: LessonCompletionRecord = {
        id: randomUUID(),
        enrollmentId: String(args.create.enrollmentId),
        lessonId: String(args.create.lessonId),
        studentId: String(args.create.studentId),
        checklistState: (args.create.checklistState as Prisma.JsonValue | undefined) ?? null,
        completedAt: (args.create.completedAt as Date | undefined) ?? new Date(),
      };
      this.lessonCompletions.set(record.id, record);
      return record;
    },
  };

  readonly assignmentSubmission = {
    findUnique: async (args: { where: { id: string } }) => {
      const sub = this.assignmentSubmissions.get(args.where.id);
      if (!sub) return null;
      const assignment = this.assignments.get(sub.assignmentId);
      const course = assignment ? (this.courses.get(assignment.courseId) ?? null) : null;
      return {
        ...sub,
        assignment: assignment ? { ...assignment, course, rubrics: [] } : null,
        rubricScores: [],
        aiGradingJob: null,
      };
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      const candidates = [...this.assignmentSubmissions.values()].filter((sub) => {
        if (where.id !== undefined && sub.id !== where.id) return false;
        if (where.studentId !== undefined && sub.studentId !== where.studentId) return false;
        if (where.assignmentId !== undefined && sub.assignmentId !== where.assignmentId)
          return false;
        if (where.organizationId !== undefined && sub.organizationId !== where.organizationId)
          return false;
        if (where.idempotencyKey !== undefined && sub.idempotencyKey !== where.idempotencyKey)
          return false;
        if (where.status !== undefined && sub.status !== where.status) return false;
        return true;
      });
      if (candidates.length === 0) return null;
      candidates.sort((a, b) => b.attemptNumber - a.attemptNumber);
      const chosen = candidates[0]!;
      const assignment = this.assignments.get(chosen.assignmentId);
      const course = assignment ? (this.courses.get(assignment.courseId) ?? null) : null;
      return {
        ...chosen,
        assignment: assignment ? { ...assignment, course, rubrics: [] } : null,
        rubricScores: [],
      };
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.assignmentSubmissions.values()]
        .filter((sub) => {
          if (where.studentId !== undefined && sub.studentId !== where.studentId) return false;
          if (where.status !== undefined && sub.status !== where.status) return false;
          if (isObjectRecord(where.assignment) && typeof where.assignment.courseId === 'string') {
            const a = this.assignments.get(sub.assignmentId);
            if (!a || a.courseId !== where.assignment.courseId) return false;
          }
          return true;
        })
        .map((sub) => {
          const assignment = this.assignments.get(sub.assignmentId);
          return {
            ...sub,
            assignment: assignment ?? {
              title: 'Практическое задание',
              maxScore: new Prisma.Decimal('100.00'),
            },
          };
        });
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: AssignmentSubmissionRecord = {
        id,
        assignmentId: String(args.data.assignmentId),
        studentId: String(args.data.studentId),
        organizationId: String(args.data.organizationId),
        attemptNumber: Number(args.data.attemptNumber ?? 1),
        idempotencyKey: (args.data.idempotencyKey as string | null | undefined) ?? null,
        textAnswer: (args.data.textAnswer as string | null | undefined) ?? null,
        autoTestAnswers: (args.data.autoTestAnswers as Prisma.JsonValue | undefined) ?? null,
        attachmentFileIds: (args.data.attachmentFileIds as Prisma.JsonValue | undefined) ?? [],
        status: (args.data.status as SubmissionStatus | undefined) ?? 'SUBMITTED',
        totalScore: (args.data.totalScore as Prisma.Decimal | null | undefined) ?? null,
        feedbackComment: (args.data.feedbackComment as string | null | undefined) ?? null,
        appealReason: null,
        reviewerUserId: null,
        submittedAt: (args.data.submittedAt as Date | undefined) ?? new Date(),
        reviewedAt: (args.data.reviewedAt as Date | null | undefined) ?? null,
      };
      this.assignmentSubmissions.set(id, record);
      return record;
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      let count = 0;
      for (const sub of this.assignmentSubmissions.values()) {
        if (where.organizationId !== undefined && sub.organizationId !== where.organizationId)
          continue;
        if (typeof where.status === 'string' && sub.status !== where.status) continue;
        if (isObjectRecord(where.status) && Array.isArray(where.status.in)) {
          if (!where.status.in.includes(sub.status)) continue;
        }
        count += 1;
      }
      return count;
    },
  };

  readonly aiGradingJob = {
    create: async (args: { data: Record<string, unknown> }) => ({
      id: randomUUID(),
      submissionId: String(args.data.submissionId),
      status: (args.data.status as AiJobStatus | undefined) ?? 'QUEUED',
    }),
  };

  readonly certificate = {
    findUnique: async (args: { where: { id?: string; enrollmentId?: string } }) => {
      if (args.where.id) return this.certificates.get(args.where.id) ?? null;
      for (const cert of this.certificates.values()) {
        if (cert.enrollmentId === args.where.enrollmentId) return cert;
      }
      return null;
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.certificates.values()].filter((c) => {
        if (where.studentId !== undefined && c.studentId !== where.studentId) return false;
        return true;
      });
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = randomUUID();
      const record: CertificateRecord = {
        id,
        enrollmentId: String(args.data.enrollmentId),
        studentId: String(args.data.studentId),
        courseId: String(args.data.courseId),
        organizationId: String(args.data.organizationId),
        certificateNumber: String(args.data.certificateNumber),
        fileAssetId: null,
        issuedAt: (args.data.issuedAt as Date | undefined) ?? new Date(),
      };
      this.certificates.set(id, record);
      return record;
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      let count = 0;
      for (const c of this.certificates.values()) {
        if (where.organizationId !== undefined && c.organizationId !== where.organizationId)
          continue;
        if (where.studentId !== undefined && c.studentId !== where.studentId) continue;
        count += 1;
      }
      return count;
    },
  };

  readonly studentGroup = {
    count: async () => 0,
  };

  readonly groupMembership = {
    count: async () => 0,
  };

  readonly fileAsset = {
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: FileAssetRecord = {
        id,
        ownerUserId: String(args.data.ownerUserId),
        organizationId: (args.data.organizationId as string | null | undefined) ?? null,
        bucket: String(args.data.bucket),
        storageKey: String(args.data.storageKey),
        originalFilename: String(args.data.originalFilename),
        mimeType: String(args.data.mimeType),
        sizeBytes: BigInt(args.data.sizeBytes as bigint | number | string),
        sha256: (args.data.sha256 as string | null | undefined) ?? null,
        status: (args.data.status as FileAssetStatus | undefined) ?? 'PENDING',
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      this.fileAssets.set(id, record);
      return record;
    },
    findUnique: async (args: { where: { id: string } }) => {
      return this.fileAssets.get(args.where.id) ?? null;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.fileAssets.get(args.where.id);
      if (!existing) throw new Error('FileAsset not found');
      const updated: FileAssetRecord = {
        ...existing,
        ...(args.data.status !== undefined ? { status: args.data.status as FileAssetStatus } : {}),
        ...(args.data.deletedAt !== undefined
          ? { deletedAt: (args.data.deletedAt as Date | null) ?? null }
          : {}),
        updatedAt: new Date(),
      };
      this.fileAssets.set(updated.id, updated);
      return updated;
    },
  };

  readonly marketAnalyticsSnapshot = {
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const snap of this.marketSnapshots.values()) {
        if (where.region !== undefined && snap.region !== where.region) continue;
        return snap;
      }
      return null;
    },
  };

  readonly aiConversation = {
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.aiConversations.values()].filter((c) => {
        if (where.studentId !== undefined && c.studentId !== where.studentId) return false;
        if (where.deletedAt === null && c.deletedAt !== null) return false;
        return true;
      });
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      for (const c of this.aiConversations.values()) {
        if (where.id !== undefined && c.id !== where.id) continue;
        if (where.deletedAt === null && c.deletedAt !== null) continue;
        const messages = [...this.aiMessages.values()]
          .filter((m) => m.conversationId === c.id)
          .map((m) => ({
            ...m,
            toolCalls: [...this.aiToolCalls.values()].filter((tc) => tc.messageId === m.id),
          }));
        return { ...c, messages };
      }
      return null;
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: AiConversationRecord = {
        id,
        studentId: String(args.data.studentId),
        title: String(args.data.title),
        lastMessagePreview: null,
        messageCount: 0,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      this.aiConversations.set(id, record);
      return record;
    },
    update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = this.aiConversations.get(args.where.id);
      if (!existing) throw new Error('AiConversation not found');
      const incObj = isObjectRecord(args.data.messageCount) ? args.data.messageCount : null;
      const nextCount =
        incObj && typeof incObj.increment === 'number'
          ? existing.messageCount + incObj.increment
          : typeof args.data.messageCount === 'number'
            ? args.data.messageCount
            : existing.messageCount;
      const updated: AiConversationRecord = {
        ...existing,
        messageCount: nextCount,
        ...(args.data.lastMessagePreview !== undefined
          ? { lastMessagePreview: (args.data.lastMessagePreview as string | null) ?? null }
          : {}),
        ...(args.data.deletedAt !== undefined
          ? { deletedAt: (args.data.deletedAt as Date | null) ?? null }
          : {}),
        updatedAt: new Date(),
      };
      this.aiConversations.set(updated.id, updated);
      return updated;
    },
  };

  readonly aiMessage = {
    create: async (args: { data: Record<string, unknown> }) => {
      const id = randomUUID();
      const record: AiMessageRecord = {
        id,
        conversationId: String(args.data.conversationId),
        sender: args.data.sender as AiMessageSender,
        content: String(args.data.content),
        structuredPlan: (args.data.structuredPlan as Prisma.JsonValue | undefined) ?? null,
        status: (args.data.status as AiMessageStatus | undefined) ?? 'SENT',
        provider: (args.data.provider as string | null | undefined) ?? null,
        model: (args.data.model as string | null | undefined) ?? null,
        latencyMs: (args.data.latencyMs as number | null | undefined) ?? null,
        createdAt: new Date(),
      };
      this.aiMessages.set(id, record);
      return record;
    },
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.aiMessages.values()].filter((m) => {
        if (where.conversationId !== undefined && m.conversationId !== where.conversationId)
          return false;
        return true;
      });
    },
    deleteMany: async (args: { where: { conversationId: string } }) => {
      let count = 0;
      for (const [key, m] of this.aiMessages.entries()) {
        if (m.conversationId === args.where.conversationId) {
          this.aiMessages.delete(key);
          count += 1;
        }
      }
      return { count };
    },
  };

  readonly aiToolCall = {
    create: async (args: { data: Record<string, unknown> }) => {
      const id = randomUUID();
      const record: AiToolCallRecord = {
        id,
        messageId: String(args.data.messageId),
        toolName: String(args.data.toolName),
        argumentsJson: (args.data.argumentsJson as Prisma.JsonValue | undefined) ?? {},
        resultSummary: (args.data.resultSummary as Prisma.JsonValue | undefined) ?? {},
        durationMs: Number(args.data.durationMs ?? 1),
        isError: Boolean(args.data.isError ?? false),
        createdAt: new Date(),
      };
      this.aiToolCalls.set(id, record);
      return record;
    },
    createMany: async (args: { data: Array<Record<string, unknown>> }) => {
      for (const item of args.data) {
        await this.aiToolCall.create({ data: item });
      }
      return { count: args.data.length };
    },
  };

  readonly aiUsageLog = {
    create: async (args: { data: Record<string, unknown> }) => {
      const id = (args.data.id as string | undefined) ?? randomUUID();
      const record: AiUsageLogRecord = {
        id,
        userId: (args.data.userId as string | null | undefined) ?? null,
        purpose: args.data.purpose as AiPromptPurpose,
        provider: String(args.data.provider),
        model: String(args.data.model),
        promptTokens: Number(args.data.promptTokens ?? 0),
        completionTokens: Number(args.data.completionTokens ?? 0),
        totalTokens: Number(args.data.totalTokens ?? 0),
        estimatedCostUsd: Number(args.data.estimatedCostUsd ?? 0),
        latencyMs: Number(args.data.latencyMs ?? 0),
        status: String(args.data.status ?? 'SUCCESS'),
        correlationId: (args.data.correlationId as string | null | undefined) ?? null,
        ...(args.data.errorMessage !== undefined
          ? { errorMessage: (args.data.errorMessage as string | null) ?? null }
          : {}),
        ...(args.data.metadata !== undefined
          ? { metadata: (args.data.metadata as Prisma.JsonValue | null) ?? null }
          : {}),
        createdAt: (args.data.createdAt as Date | undefined) ?? new Date(),
      };
      this.aiUsageLogs.set(id, record);
      return record;
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.aiUsageLogs.values()].filter((l) => matchesAiUsageLogWhere(l, where)).length;
    },
    aggregate: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      const logs = [...this.aiUsageLogs.values()].filter((l) => matchesAiUsageLogWhere(l, where));
      const totalLatency = logs.reduce((acc, l) => acc + l.latencyMs, 0);
      return {
        _count: { id: logs.length },
        _sum: {
          promptTokens: logs.reduce((acc, l) => acc + l.promptTokens, 0),
          completionTokens: logs.reduce((acc, l) => acc + l.completionTokens, 0),
          totalTokens: logs.reduce((acc, l) => acc + l.totalTokens, 0),
        },
        _avg: {
          latencyMs: logs.length > 0 ? totalLatency / logs.length : null,
        },
      };
    },
    findMany: async (args?: {
      where?: Record<string, unknown>;
      orderBy?: { createdAt?: 'asc' | 'desc' };
      skip?: number;
      take?: number;
      include?: { user?: unknown };
    }) => {
      const where = args?.where ?? {};
      const matched = [...this.aiUsageLogs.values()].filter((l) =>
        matchesAiUsageLogWhere(l, where),
      );
      if (args?.orderBy?.createdAt === 'desc') {
        matched.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      } else if (args?.orderBy?.createdAt === 'asc') {
        matched.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      }
      const skip = args?.skip ?? 0;
      const sliced =
        args?.take !== undefined ? matched.slice(skip, skip + args.take) : matched.slice(skip);
      if (args?.include?.user) {
        return sliced.map((entry) => {
          const user = entry.userId ? (this.users.get(entry.userId) ?? null) : null;
          return {
            ...entry,
            user: user
              ? {
                  id: user.id,
                  email: user.email,
                  fullName: user.fullName,
                  role: user.role,
                }
              : null,
          };
        });
      }
      return sliced;
    },
  };

  readonly aiSafetyEvent = {
    create: async (args: { data: Record<string, unknown> }) => {
      const id = randomUUID();
      const record: AiSafetyEventRecord = {
        id,
        userId: (args.data.userId as string | null | undefined) ?? null,
        conversationId: (args.data.conversationId as string | null | undefined) ?? null,
        category: String(args.data.category),
        severity: args.data.severity as AuditSeverity,
        actionTaken: String(args.data.actionTaken),
        detailsRedacted: (args.data.detailsRedacted as Prisma.JsonValue | undefined) ?? {},
        createdAt: new Date(),
      };
      this.aiSafetyEvents.set(id, record);
      return record;
    },
    findMany: async (args?: {
      orderBy?: { createdAt?: 'asc' | 'desc' };
      take?: number;
      skip?: number;
    }) => {
      const items = [...this.aiSafetyEvents.values()];
      if (args?.orderBy?.createdAt === 'desc') {
        items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      } else if (args?.orderBy?.createdAt === 'asc') {
        items.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      }
      const skip = args?.skip ?? 0;
      return args?.take !== undefined ? items.slice(skip, skip + args.take) : items.slice(skip);
    },
  };

  readonly aiPromptTemplate = {
    findFirst: async () => null,
  };

  readonly aiUserMemory = {
    findMany: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return [...this.aiMemories.values()].filter((m) => {
        if (where.studentId !== undefined && m.studentId !== where.studentId) return false;
        return true;
      });
    },
    findUnique: async (args: {
      where: { id?: string; studentId_memoryKey?: { studentId: string; memoryKey: string } };
    }) => {
      if (args.where.id) return this.aiMemories.get(args.where.id) ?? null;
      if (args.where.studentId_memoryKey) {
        const { studentId, memoryKey } = args.where.studentId_memoryKey;
        for (const m of this.aiMemories.values()) {
          if (m.studentId === studentId && m.memoryKey === memoryKey) return m;
        }
      }
      return null;
    },
    upsert: async (args: {
      where: { studentId_memoryKey: { studentId: string; memoryKey: string } };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => {
      const existing = await this.aiUserMemory.findUnique({ where: args.where });
      if (existing) {
        const updated: AiUserMemoryRecord = {
          ...existing,
          memoryValue: String(args.update.memoryValue ?? existing.memoryValue),
          updatedAt: new Date(),
        };
        this.aiMemories.set(updated.id, updated);
        return updated;
      }
      const id = randomUUID();
      const created: AiUserMemoryRecord = {
        id,
        studentId: String(args.create.studentId),
        memoryKey: String(args.create.memoryKey),
        memoryValue: String(args.create.memoryValue),
        confidence: new Prisma.Decimal('1.00'),
        sourceConversationId: null,
        updatedAt: new Date(),
      };
      this.aiMemories.set(id, created);
      return created;
    },
    delete: async (args: { where: { id: string } }) => {
      const existing = this.aiMemories.get(args.where.id);
      this.aiMemories.delete(args.where.id);
      return existing;
    },
  };

  readonly featureFlag = {
    findMany: async () => [...this.featureFlags.values()],
    findUnique: async (args: { where: { key?: string } }) =>
      args.where.key ? (this.featureFlags.get(args.where.key) ?? null) : null,
    update: async (args: { where: { key: string }; data: Record<string, unknown> }) => {
      const existing = this.featureFlags.get(args.where.key);
      if (!existing) throw new Error('FeatureFlag not found');
      const updated = {
        ...existing,
        ...(args.data.isEnabled !== undefined ? { isEnabled: Boolean(args.data.isEnabled) } : {}),
        ...(args.data.description !== undefined
          ? { description: String(args.data.description) }
          : {}),
        updatedAt: new Date(),
      };
      this.featureFlags.set(updated.key, updated);
      return updated;
    },
  };

  private matchesAuditLogWhere(entry: AuditLogRecord, where: Record<string, unknown>): boolean {
    if (Array.isArray(where.AND)) {
      for (const clause of where.AND) {
        if (isObjectRecord(clause) && !this.matchesAuditLogWhere(entry, clause)) return false;
      }
    } else if (isObjectRecord(where.AND)) {
      if (!this.matchesAuditLogWhere(entry, where.AND)) return false;
    }
    if (Array.isArray(where.OR)) {
      const matched = where.OR.some(
        (clause) => isObjectRecord(clause) && this.matchesAuditLogWhere(entry, clause),
      );
      if (!matched) return false;
    }
    if (Array.isArray(where.NOT)) {
      for (const clause of where.NOT) {
        if (isObjectRecord(clause) && this.matchesAuditLogWhere(entry, clause)) return false;
      }
    } else if (isObjectRecord(where.NOT)) {
      if (this.matchesAuditLogWhere(entry, where.NOT)) return false;
    }

    if (where.action !== undefined && !matchesStringFilter(entry.action, where.action)) {
      return false;
    }
    if (where.severity !== undefined && !matchesStringFilter(entry.severity, where.severity)) {
      return false;
    }
    if (where.actorUserId !== undefined && entry.actorUserId !== where.actorUserId) {
      return false;
    }
    if (
      where.targetType !== undefined &&
      !matchesStringFilter(entry.targetType, where.targetType)
    ) {
      return false;
    }
    if (where.targetId !== undefined && !matchesStringFilter(entry.targetId, where.targetId)) {
      return false;
    }
    if (where.organizationId !== undefined && entry.organizationId !== where.organizationId) {
      return false;
    }
    if (where.ipHash !== undefined) {
      if (entry.ipHash === null) return false;
      if (!matchesStringFilter(entry.ipHash, where.ipHash)) return false;
    }
    if (where.correlationId !== undefined) {
      if (entry.correlationId === null) return false;
      if (!matchesStringFilter(entry.correlationId, where.correlationId)) {
        return false;
      }
    }
    if (where.createdAt !== undefined && !matchesDateFilter(entry.createdAt, where.createdAt)) {
      return false;
    }
    if (isObjectRecord(where.actor)) {
      const actorFilter = isObjectRecord(where.actor.is) ? where.actor.is : where.actor;
      const actor = entry.actorUserId ? (this.users.get(entry.actorUserId) ?? null) : null;
      if (!actor) return false;
      if (actorFilter.email !== undefined && !matchesStringFilter(actor.email, actorFilter.email)) {
        return false;
      }
      if (
        actorFilter.fullName !== undefined &&
        !matchesStringFilter(actor.fullName, actorFilter.fullName)
      ) {
        return false;
      }
    }
    return true;
  }

  readonly auditLog = {
    create: async (args: { data: Record<string, unknown> }) => {
      const record: AuditLogRecord = {
        id: (args.data.id as string | undefined) ?? randomUUID(),
        actorUserId: (args.data.actorUserId as string | null | undefined) ?? null,
        actorRole: (args.data.actorRole as UserRole | null | undefined) ?? null,
        organizationId: (args.data.organizationId as string | null | undefined) ?? null,
        action: String(args.data.action),
        targetType: String(args.data.targetType),
        targetId: String(args.data.targetId),
        severity: (args.data.severity as AuditSeverity | undefined) ?? 'INFO',
        ipHash: (args.data.ipHash as string | null | undefined) ?? null,
        correlationId: (args.data.correlationId as string | null | undefined) ?? null,
        metadata: (args.data.metadata as Prisma.JsonValue | undefined) ?? {},
        createdAt: (args.data.createdAt as Date | undefined) ?? new Date(),
      };
      this.auditLogs.push(record);
      return record;
    },
    findMany: async (args?: {
      where?: Record<string, unknown>;
      orderBy?:
        | { createdAt?: 'asc' | 'desc'; id?: 'asc' | 'desc' }
        | Array<{ createdAt?: 'asc' | 'desc'; id?: 'asc' | 'desc' }>;
      skip?: number;
      take?: number;
      include?: unknown;
    }) => {
      const where = args?.where ?? {};
      const matched = this.auditLogs.filter((entry) => this.matchesAuditLogWhere(entry, where));
      const orderRules = Array.isArray(args?.orderBy)
        ? args.orderBy
        : args?.orderBy
          ? [args.orderBy]
          : [];
      if (orderRules.length > 0) {
        matched.sort((a, b) => {
          for (const rule of orderRules) {
            if (rule.createdAt) {
              const cmp = a.createdAt.getTime() - b.createdAt.getTime();
              if (cmp !== 0) return rule.createdAt === 'desc' ? -cmp : cmp;
            }
            if (rule.id) {
              const cmp = a.id.localeCompare(b.id);
              if (cmp !== 0) return rule.id === 'desc' ? -cmp : cmp;
            }
          }
          return 0;
        });
      }
      const skip = args?.skip ?? 0;
      const sliced =
        args?.take !== undefined ? matched.slice(skip, skip + args.take) : matched.slice(skip);
      return sliced.map((entry) => {
        const actor = entry.actorUserId ? (this.users.get(entry.actorUserId) ?? null) : null;
        return {
          ...entry,
          actor: actor
            ? {
                id: actor.id,
                email: actor.email,
                fullName: actor.fullName,
                role: actor.role,
              }
            : null,
        };
      });
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      return this.auditLogs.filter((entry) => this.matchesAuditLogWhere(entry, where)).length;
    },
  };

  private hydrateConsent(
    row: ConsentRecord,
    include?: { document?: unknown; subjectUser?: unknown; signerUser?: unknown },
  ) {
    const doc = this.legalDocuments.get(row.documentId) ?? null;
    const subjectUser = this.users.get(row.subjectUserId) ?? null;
    const signerUser = this.users.get(row.signerUserId) ?? null;
    return {
      ...row,
      ...(include?.document
        ? {
            document: doc
              ? {
                  id: doc.id,
                  type: doc.type,
                  version: doc.version,
                  title: doc.title,
                  contentMarkdown: doc.contentMarkdown,
                  effectiveFrom: doc.effectiveFrom,
                  isCurrent: doc.isCurrent,
                }
              : null,
          }
        : {}),
      ...(include?.subjectUser
        ? {
            subjectUser: subjectUser
              ? {
                  id: subjectUser.id,
                  email: subjectUser.email,
                  fullName: subjectUser.fullName,
                  role: subjectUser.role,
                }
              : null,
          }
        : {}),
      ...(include?.signerUser
        ? {
            signerUser: signerUser
              ? {
                  id: signerUser.id,
                  email: signerUser.email,
                  fullName: signerUser.fullName,
                  role: signerUser.role,
                }
              : null,
          }
        : {}),
    };
  }

  private matchesConsentWhere(row: ConsentRecord, where: Record<string, unknown>): boolean {
    if (where.OR && Array.isArray(where.OR)) {
      const orMatched = where.OR.some(
        (clause) => isObjectRecord(clause) && this.matchesConsentWhere(row, clause),
      );
      if (!orMatched) return false;
    }
    if (where.status !== undefined && row.status !== where.status) return false;
    if (where.documentType !== undefined && row.documentType !== where.documentType) return false;
    if (where.documentId !== undefined && row.documentId !== where.documentId) return false;
    if (where.signerUserId !== undefined && row.signerUserId !== where.signerUserId) return false;
    if (where.subjectUserId !== undefined) {
      if (typeof where.subjectUserId === 'string') {
        if (row.subjectUserId !== where.subjectUserId) return false;
      } else if (isObjectRecord(where.subjectUserId) && Array.isArray(where.subjectUserId.in)) {
        if (!where.subjectUserId.in.includes(row.subjectUserId)) return false;
      }
    }
    return true;
  }

  readonly consent = {
    findMany: async (args?: {
      where?: Record<string, unknown>;
      include?: { document?: unknown; subjectUser?: unknown; signerUser?: unknown };
      orderBy?: unknown;
      skip?: number;
      take?: number;
    }) => {
      const where = args?.where;
      const rows = where
        ? [...this.consents.values()].filter((row) => this.matchesConsentWhere(row, where))
        : [...this.consents.values()];
      rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      const skip = args?.skip ?? 0;
      const sliced =
        args?.take !== undefined ? rows.slice(skip, skip + args.take) : rows.slice(skip);
      return sliced.map((row) => this.hydrateConsent(row, args?.include));
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const where = args?.where;
      if (!where) return this.consents.size;
      let count = 0;
      for (const row of this.consents.values()) {
        if (this.matchesConsentWhere(row, where)) count += 1;
      }
      return count;
    },
    findUnique: async (args: {
      where: { id?: string };
      include?: { document?: unknown; subjectUser?: unknown; signerUser?: unknown };
    }) => {
      const found = args.where.id ? (this.consents.get(args.where.id) ?? null) : null;
      return found ? this.hydrateConsent(found, args.include) : null;
    },
    create: async (args: {
      data: Record<string, unknown>;
      include?: { document?: unknown; subjectUser?: unknown; signerUser?: unknown };
    }) => {
      const now = new Date();
      const record: ConsentRecord = {
        id: (args.data.id as string | undefined) ?? randomUUID(),
        documentId: String(args.data.documentId),
        documentType: args.data.documentType as LegalDocType,
        documentVersion: String(args.data.documentVersion ?? '1.0.0'),
        subjectUserId: String(args.data.subjectUserId),
        signerUserId: String(args.data.signerUserId),
        status: (args.data.status as ConsentStatus | undefined) ?? 'PENDING',
        ipHash: (args.data.ipHash as string | null | undefined) ?? null,
        userAgent: (args.data.userAgent as string | null | undefined) ?? null,
        signedAt: (args.data.signedAt as Date | null | undefined) ?? null,
        withdrawnAt: (args.data.withdrawnAt as Date | null | undefined) ?? null,
        withdrawalReason: (args.data.withdrawalReason as string | null | undefined) ?? null,
        createdAt: now,
        updatedAt: now,
      };
      this.consents.set(record.id, record);
      return this.hydrateConsent(record, args.include);
    },
    update: async (args: {
      where: { id: string };
      data: Record<string, unknown>;
      include?: { document?: unknown; subjectUser?: unknown; signerUser?: unknown };
    }) => {
      const existing = this.consents.get(args.where.id);
      if (!existing) throw new Error('Consent not found');
      const updated: ConsentRecord = {
        ...existing,
        ...(args.data as Partial<ConsentRecord>),
        updatedAt: new Date(),
      };
      this.consents.set(updated.id, updated);
      return this.hydrateConsent(updated, args.include);
    },
    upsert: async (args: {
      where: {
        id?: string;
        documentId_subjectUserId_signerUserId?: {
          documentId: string;
          subjectUserId: string;
          signerUserId: string;
        };
      };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
      include?: { document?: unknown; subjectUser?: unknown; signerUser?: unknown };
    }) => {
      let existing: ConsentRecord | undefined;
      if (args.where.id) {
        existing = this.consents.get(args.where.id);
      } else if (args.where.documentId_subjectUserId_signerUserId) {
        const key = args.where.documentId_subjectUserId_signerUserId;
        existing = [...this.consents.values()].find(
          (c) =>
            c.documentId === key.documentId &&
            c.subjectUserId === key.subjectUserId &&
            c.signerUserId === key.signerUserId,
        );
      }
      if (existing) {
        const updated: ConsentRecord = {
          ...existing,
          ...(args.update as Partial<ConsentRecord>),
          updatedAt: new Date(),
        };
        this.consents.set(updated.id, updated);
        return this.hydrateConsent(updated, args.include);
      }
      return this.consent.create({ data: args.create, include: args.include });
    },
  };
}

export interface BootstrappedE2eContext {
  app: INestApplication;
  moduleRef: TestingModule;
  prisma: InMemoryPrismaService;
  jwtService: JwtService;
  swaggerDocument: OpenAPIObject;
  signAccessToken: (user: {
    id: string;
    email: string;
    role: UserRole;
    sessionId?: string;
  }) => Promise<string>;
}

/**
 * Boots the real NestJS AppModule + configureApp() HTTP pipeline (Helmet, CORS,
 * ValidationPipe, Swagger OpenAPI, ThrottlerGuard, JwtAuthGuard, RolesGuard,
 * OrgMembershipGuard, ParentChildGuard,
 * CorrelationIdInterceptor, TransformResponseInterceptor, GlobalExceptionFilter)
 * backed by a deterministic stateful Prisma test double when Docker PostgreSQL is offline.
 */
export async function createE2eTestApp(): Promise<BootstrappedE2eContext> {
  process.env.NODE_ENV = 'test';
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GIGACHAT_API_KEY;

  const prisma = new InMemoryPrismaService();

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .compile();

  const app = moduleRef.createNestApplication();
  const { swaggerDocument } = configureApp(app);
  await app.init();

  const jwtService = moduleRef.get(JwtService);
  const env = getEnvConfig();

  const signAccessToken = async (user: {
    id: string;
    email: string;
    role: UserRole;
    sessionId?: string;
  }): Promise<string> => {
    const sid = user.sessionId ?? randomUUID();
    if (!prisma.sessions.has(sid)) {
      const ttlMs = user.role === 'PLATFORM_ADMIN' ? 30 * 60 * 1000 : 14 * 24 * 60 * 60 * 1000;
      prisma.sessions.set(sid, {
        id: sid,
        userId: user.id,
        tokenFamilyId: randomUUID(),
        refreshTokenHash: `test-session-${sid}`,
        parentSessionId: null,
        replacedBySessionId: null,
        mfaVerified: user.role === 'PLATFORM_ADMIN',
        deviceInfo: 'e2e-test',
        ipHash: null,
        userAgent: null,
        expiresAt: new Date(Date.now() + ttlMs),
        revokedAt: null,
        revokeReason: null,
        createdAt: new Date(),
      });
    }
    return jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        sid,
      },
      {
        secret: env.JWT_ACCESS_SECRET,
        expiresIn: env.JWT_ACCESS_TTL_SECONDS,
      },
    );
  };

  return {
    app,
    moduleRef,
    prisma,
    jwtService,
    swaggerDocument,
    signAccessToken,
  };
}
