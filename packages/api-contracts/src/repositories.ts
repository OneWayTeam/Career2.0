import type {
  AccessCode,
  Achievement,
  AdmissionCalculation,
  AiChatMessage,
  AiChatThread,
  AppNotification,
  Assignment,
  AssignmentCheckMode,
  AssignmentSubmission,
  AuditLogEntry,
  CareerMarketOverview,
  CareerRoadmap,
  ChildLink,
  ChildVisibilityScope,
  Consent,
  Course,
  CourseStatus,
  Diagnostic,
  DiagnosticAttempt,
  DiagnosticQuestion,
  DiagnosticResult,
  EducationStage,
  EnrollmentRequest,
  LegalDocument,
  Lesson,
  LessonAttachment,
  LessonType,
  NotificationChannelPreferences,
  Organization,
  OrganizationVerificationStatus,
  OrgMember,
  OrgSubRole,
  ProfessionalTrial,
  RubricCriterion,
  Session,
  SkillProfile,
  Specialty,
  SpecialtyLevel,
  SpecialtyMatch,
  StudentGroup,
  StudentProfile,
  SubmissionMessage,
} from '@career-nav/shared-types';
import type {
  AdmissionCalculatorInput,
  AiPromptInput,
  AssignmentSubmissionInput,
  LoginInput,
  OnboardingInput,
  OperatorLoginInput,
  OrganizationRegisterInput,
  OrgReviewInput,
  ParentRegisterInput,
  ProfileUpdateInput,
  StudentRegisterInput,
} from '@career-nav/shared-validation';
import type { PaginatedResult, PaginationParams } from './common';

export interface AuthRepository {
  login(input: LoginInput): Promise<Session>;
  operatorLogin(input: OperatorLoginInput): Promise<Session>;
  registerStudent(input: StudentRegisterInput): Promise<Session>;
  registerParent(input: ParentRegisterInput): Promise<Session>;
  registerOrganization(input: OrganizationRegisterInput): Promise<Session>;
  refreshSession(refreshToken: string): Promise<Session>;
  extendOperatorSession?(): Promise<Session>;
  requestPasswordReset(email: string): Promise<{ sent: boolean }>;
  verifyEmail(token: string): Promise<{ verified: boolean }>;
  logout(): Promise<void>;
}

export interface StudentRepository {
  getProfile(): Promise<StudentProfile>;
  completeOnboarding(input: OnboardingInput): Promise<StudentProfile>;
  updateProfile(input: ProfileUpdateInput): Promise<StudentProfile>;
  getRoadmap(): Promise<CareerRoadmap>;
  completeRoadmapStep?(stepId: string): Promise<CareerRoadmap>;
  reopenRoadmapStep?(stepId: string): Promise<CareerRoadmap>;
  getAchievements(): Promise<Achievement[]>;
  generateParentAccessCode(scope: ChildVisibilityScope): Promise<AccessCode>;
  revokeParentAccessCode(code: string): Promise<void>;
  listConsents(): Promise<Consent[]>;
  signConsent(consentId: string): Promise<Consent>;
}

export interface DiagnosticsRepository {
  getActiveDiagnostic(): Promise<{
    diagnostic: Diagnostic;
    questions: DiagnosticQuestion[];
  }>;
  getCurrentAttempt(): Promise<DiagnosticAttempt | null>;
  startAttempt(diagnosticId: string): Promise<DiagnosticAttempt>;
  saveAttemptProgress(attempt: DiagnosticAttempt): Promise<DiagnosticAttempt>;
  submitAttempt(attemptId: string): Promise<DiagnosticResult>;
  getLatestResult(): Promise<DiagnosticResult | null>;
}

export interface TrialsFilterParams extends PaginationParams {
  level?: EducationStage;
  organizationId?: string;
  skillTag?: string;
  onlyRecommended?: boolean;
}

export interface EducationRepository {
  listTrials(params: TrialsFilterParams): Promise<PaginatedResult<ProfessionalTrial>>;
  getTrialDetail(trialId: string): Promise<{
    trial: ProfessionalTrial;
    lessons: Lesson[];
  }>;
  enrollTrial?(trialId: string): Promise<ProfessionalTrial>;
  completeLesson(trialId: string, lessonId: string): Promise<Lesson>;
  getAssignment(assignmentId: string): Promise<Assignment>;
  getSubmission?(submissionId: string): Promise<AssignmentSubmission | null>;
  submitAutoTest(
    assignmentId: string,
    answers: Record<string, string[]>,
  ): Promise<AssignmentSubmission>;
  submitAssignment(
    assignmentId: string,
    input: AssignmentSubmissionInput,
  ): Promise<AssignmentSubmission>;
  appealAiResult(submissionId: string, reason: string): Promise<AssignmentSubmission>;
  getSubmissionMessages(submissionId: string): Promise<SubmissionMessage[]>;
  sendSubmissionMessage(submissionId: string, body: string): Promise<SubmissionMessage>;
}

export interface SpecialtiesFilterParams extends PaginationParams {
  level?: SpecialtyLevel;
  organizationId?: string;
  maxCutoffScore?: number;
}

export interface SubmitEnrollmentRequestInput {
  organizationId: string;
  specialtyId: string;
  examScore: number;
  certificateGpa?: number;
  baseGrade?: 9 | 11;
  fundingType?: 'BUDGET' | 'PAID';
  documentUrl?: string;
}

export interface CareerRepository {
  listSpecialties(params: SpecialtiesFilterParams): Promise<PaginatedResult<SpecialtyMatch>>;
  getSpecialtyDetail(specialtyId: string): Promise<Specialty>;
  calculateAdmission(input: AdmissionCalculatorInput): Promise<AdmissionCalculation>;
  submitEnrollmentRequest(input: SubmitEnrollmentRequestInput): Promise<EnrollmentRequest>;
  getEnrollmentStatus(): Promise<EnrollmentRequest | null>;
  getCareerMarketOverview(): Promise<CareerMarketOverview>;
}

export interface ParentRepository {
  listChildren(): Promise<ChildLink[]>;
  linkChildByCode(childAccessCode: string): Promise<ChildLink>;
  getChildReport(childId: string): Promise<{
    profile: StudentProfile;
    skillProfile: SkillProfile | null;
    roadmap: CareerRoadmap;
  }>;
  listChildTrials(
    childId: string,
    params: PaginationParams,
  ): Promise<PaginatedResult<ProfessionalTrial>>;
  listConsents(): Promise<Consent[]>;
  signConsent(consentId: string): Promise<Consent>;
  withdrawConsent(consentId: string, reason: string): Promise<Consent>;
}

export type CourseTargetGrades = '8-9' | '10-11';
export type CourseDeliveryFormat = 'ONLINE' | 'OFFLINE';

export interface CourseConstructorLessonInput {
  id?: string;
  title: string;
  type: LessonType;
  durationMinutes?: number;
  description?: string;
  theoryMarkdown?: string;
  videoUrl?: string;
  imageUrls?: string[];
  attachments?: LessonAttachment[];
}

export interface CourseConstructorAssignmentInput {
  id?: string;
  title: string;
  instructions?: string;
  checkMode: AssignmentCheckMode;
  passingScore: number;
  rubric: RubricCriterion[];
}

export interface CourseConstructorInput {
  courseId?: string;
  title: string;
  shortDescription: string;
  specialtyId: string;
  targetGrades: CourseTargetGrades;
  deliveryFormat?: CourseDeliveryFormat;
  durationHours: number;
  status?: CourseStatus;
  lessons: CourseConstructorLessonInput[];
  assignments: CourseConstructorAssignmentInput[];
}

export interface CourseEditorBundle {
  course: Course;
  targetGrades: CourseTargetGrades;
  deliveryFormat: CourseDeliveryFormat;
  lessons: Lesson[];
  assignments: Assignment[];
}

export interface SpecialtyAdmissionQuotaInput {
  specialtyId: string;
  cutoffBudgetGpa: number;
  cutoffPaidGpa: number;
  budgetSeats: number;
  paidSeats: number;
}

export interface SpecialtyQuotaUpdateResult {
  specialty: Specialty;
  paidSeats: number;
}

export interface OrgDashboardMetrics {
  organization: Organization;
  activeStaffCount: number;
  publishedCoursesCount: number;
  pendingReviewsCount: number;
  pendingEnrollmentsCount: number;
  activeStudentsCount: number;
}

export interface OrganizationRepository {
  getDashboard(): Promise<OrgDashboardMetrics>;
  listStaff(params: PaginationParams): Promise<PaginatedResult<OrgMember>>;
  updateStaffRoles(memberId: string, subRoles: OrgSubRole[]): Promise<OrgMember>;
  createInviteLink(subRoles: OrgSubRole[]): Promise<{ inviteUrl: string; expiresAt: string }>;
  listCourses(params: PaginationParams): Promise<PaginatedResult<Course>>;
  upsertCourse(course: Partial<Course> & { title: string }): Promise<Course>;
  getCourseEditorBundle?(courseId: string): Promise<CourseEditorBundle | null>;
  saveCourseConstructor?(input: CourseConstructorInput): Promise<Course>;
  publishCourse(courseId: string): Promise<Course>;
  listReviewQueue(params: PaginationParams): Promise<PaginatedResult<AssignmentSubmission>>;
  submitReviewDecision(input: OrgReviewInput): Promise<AssignmentSubmission>;
  listGroups(params: PaginationParams): Promise<PaginatedResult<StudentGroup>>;
  regenerateGroupInviteCode(groupId: string): Promise<StudentGroup>;
  listEnrollmentRequests(params: PaginationParams): Promise<PaginatedResult<EnrollmentRequest>>;
  getOrgAdmissions?(params: PaginationParams): Promise<PaginatedResult<EnrollmentRequest>>;
  decideEnrollmentRequest(
    requestId: string,
    decision: 'CONFIRMED' | 'REJECTED',
    comment?: string,
  ): Promise<EnrollmentRequest>;
  updateSpecialtyCutoff(specialtyId: string, cutoffScoreLastYear: number): Promise<Specialty>;
  updateSpecialtyQuota?(input: SpecialtyAdmissionQuotaInput): Promise<SpecialtyQuotaUpdateResult>;
  setActiveSubRole?(subRole: OrgSubRole): Promise<void>;
  getSchoolAnalytics?(period: 'MONTH' | 'QUARTER' | 'YEAR'): Promise<Record<string, unknown>>;
  listGroupStudents?(groupId: string): Promise<Record<string, unknown>[]>;
  updateStudentNote?(studentId: string, curatorNote: string): Promise<void>;
}

export interface PlatformDashboardMetrics {
  totalUsers: number;
  activeStudentsCount: number;
  verifiedOrganizationsCount: number;
  pendingOrganizationsCount: number;
  aiRequestsLast24h: number;
  avgAiLatencyMs: number;
}

export interface AdminRepository {
  getPlatformDashboard(): Promise<PlatformDashboardMetrics>;
  listOrganizations(
    params: PaginationParams & { status?: OrganizationVerificationStatus },
  ): Promise<PaginatedResult<Organization>>;
  decideOrganizationVerification(
    organizationId: string,
    decision: 'APPROVED' | 'REJECTED',
    reason?: string,
  ): Promise<Organization>;
  listDiagnosticQuestions(params: PaginationParams): Promise<PaginatedResult<DiagnosticQuestion>>;
  upsertDiagnosticQuestion(
    question: Partial<DiagnosticQuestion> & { prompt: string },
  ): Promise<DiagnosticQuestion>;
  listLegalDocuments(): Promise<LegalDocument[]>;
  publishLegalVersion(
    doc: Pick<LegalDocument, 'type' | 'version' | 'title' | 'contentMarkdown'>,
  ): Promise<LegalDocument>;
  listConsentRegistry(params: PaginationParams): Promise<PaginatedResult<Consent>>;
  listAuditLogs(params: PaginationParams): Promise<PaginatedResult<AuditLogEntry>>;
  listUsers?(
    params: PaginationParams & { role?: string; status?: string },
  ): Promise<PaginatedResult<Record<string, unknown>>>;
  getAiMonitor?(period?: string): Promise<Record<string, unknown>>;
}

export interface NotificationsRepository {
  listNotifications(params: PaginationParams): Promise<PaginatedResult<AppNotification>>;
  markAsRead(notificationId: string): Promise<AppNotification>;
  markAllAsRead(): Promise<void>;
  getChannelPreferences(): Promise<NotificationChannelPreferences>;
  updateChannelPreferences(
    prefs: NotificationChannelPreferences,
  ): Promise<NotificationChannelPreferences>;
  registerDeviceToken(token: string, platform: 'ios' | 'android'): Promise<void>;
}

export interface AiAssistantRepository {
  listThreads(): Promise<AiChatThread[]>;
  getThreadMessages(threadId: string): Promise<AiChatMessage[]>;
  sendMessage(input: AiPromptInput): Promise<{
    thread: AiChatThread;
    userMessage: AiChatMessage;
    assistantMessage: AiChatMessage;
  }>;
  deleteThread?(threadId: string): Promise<void>;
}

export interface Repositories {
  auth: AuthRepository;
  student: StudentRepository;
  diagnostics: DiagnosticsRepository;
  education: EducationRepository;
  career: CareerRepository;
  parent: ParentRepository;
  organization: OrganizationRepository;
  admin: AdminRepository;
  notifications: NotificationsRepository;
  aiAssistant: AiAssistantRepository;
}
