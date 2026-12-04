import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { OrgSubRole, UserRole } from '@career-nav/shared-types';

/**
 * Auth & Guest Stack
 */
export type AuthStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  Welcome: undefined;
  Login: { prefillEmail?: string } | undefined;
  OperatorLogin: undefined;
  RegisterRole: { inviteCode?: string } | undefined;
  RegisterForm: {
    role: Extract<UserRole, 'STUDENT' | 'PARENT' | 'ORGANIZATION'>;
    inviteCode?: string;
    accessCode?: string;
  };
  ForgotPassword: { email?: string } | undefined;
  ResetPasswordSent: { email: string };
  VerifyEmail: { token?: string } | undefined;
  AccountCreated: { email: string };
  GuestStart: undefined;
  LinkError: { reason?: string } | undefined;
  HelpAndDocs: undefined;
  ProfileSetup: undefined;
};

/**
 * Student Nested Stacks + 5 Bottom Tabs
 */
export type StudentRoadmapStackParamList = {
  Dashboard: undefined;
  Roadmap: undefined;
  RoadmapNodeDetail: { stepId: string };
  Reward: { stepId: string; xpEarned: number };
  Diagnostics: undefined;
  DiagnosticInstructions: { diagnosticId: string };
  DiagnosticRunner: { diagnosticId?: string; attemptId?: string } | undefined;
  DiagnosticResults: { resultId?: string } | undefined;
  Skills: undefined;
  SoftSkills: undefined;
  DiagnosticMethodology: undefined;
  Achievements: undefined;
  Notifications: undefined;
  Profile: undefined;
  Settings: undefined;
};

export type StudentTrialsStackParamList = {
  Trials: { skillTag?: string; onlyRecommended?: boolean } | undefined;
  TrialDetail: { trialId: string };
  Courses: undefined;
  CourseDetail: { courseId: string };
  Lesson: { trialId: string; lessonId: string };
  Assignment: { trialId: string; assignmentId: string; submissionId?: string };
  Diagnostics: undefined;
  DiagnosticRunner: { diagnosticId?: string; attemptId?: string } | undefined;
  DiagnosticResults: { resultId?: string } | undefined;
  Skills: undefined;
  AutoTest: { trialId: string; assignmentId: string };
  AiAppeal: { submissionId: string };
  SubmissionChat: { submissionId: string };
  Certificate: { achievementId: string };
};

export type StudentCatalogStackParamList = {
  Specialties: { compareIds?: string[] } | undefined;
  SpecialtyDetail: { specialtyId: string };
  SpecialtyCompare: { specialtyIds: string[] };
  SpecialtyMatching: { specialtyIds?: string[] } | undefined;
  AdmissionCalculator: { specialtyId?: string } | undefined;
  AdmissionAnalytics: { specialtyId?: string } | undefined;
  CareerAnalytics: undefined;
  Vacancies: { onlySaved?: boolean } | undefined;
  VacancyDetail: { vacancyId: string };
  EnrollmentFlow: { specialtyId?: string } | undefined;
};

export type StudentAssistantStackParamList = {
  AiAssistant: { threadId?: string; initialPrompt?: string } | undefined;
  AiHistory: undefined;
};

export type StudentMoreStackParamList = {
  MoreMenu: undefined;
  CareerAnalytics: undefined;
  Vacancies: { onlySaved?: boolean } | undefined;
  VacancyDetail: { vacancyId: string };
  SavedVacancies: undefined;
  Achievements: undefined;
  Notifications: undefined;
  NotificationChannels: undefined;
  Profile: undefined;
  Settings: undefined;
  AccessCode: undefined;
  LegalConsents: undefined;
  HelpAndDocs: undefined;
};

export type StudentTabParamList = {
  RoadmapTab: NavigatorScreenParams<StudentRoadmapStackParamList> | undefined;
  TrialsTab: NavigatorScreenParams<StudentTrialsStackParamList> | undefined;
  CatalogTab: NavigatorScreenParams<StudentCatalogStackParamList> | undefined;
  AssistantTab: NavigatorScreenParams<StudentAssistantStackParamList> | undefined;
  MoreTab: NavigatorScreenParams<StudentMoreStackParamList> | undefined;
};

/**
 * Parent Nested Stacks + 4 Bottom Tabs
 */
export type ParentHomeStackParamList = {
  Dashboard: undefined;
  ChildDetail: { childId: string };
  AddChild: { prefillCode?: string } | undefined;
  Recommendations: { childId?: string } | undefined;
  Notifications: undefined;
};

export type ParentProgressStackParamList = {
  Progress: { childId?: string } | undefined;
  Reports: { childId?: string } | undefined;
  Diagnostics: { childId?: string } | undefined;
  Trials: { childId?: string } | undefined;
};

export type ParentConsentsStackParamList = {
  Consents: undefined;
  SignConsent: { consentId: string };
  WithdrawConsent: { consentId: string };
};

export type ParentMoreStackParamList = {
  MoreMenu: undefined;
  Notifications: undefined;
  Settings: undefined;
  Profile: undefined;
};

export type ParentTabParamList = {
  ParentHomeTab: NavigatorScreenParams<ParentHomeStackParamList> | undefined;
  ParentProgressTab: NavigatorScreenParams<ParentProgressStackParamList> | undefined;
  ParentConsentsTab: NavigatorScreenParams<ParentConsentsStackParamList> | undefined;
  ParentMoreTab: NavigatorScreenParams<ParentMoreStackParamList> | undefined;
};

/**
 * Organization Nested Stacks (all 5 OrgSubRoles) + 4 Role-Scoped Bottom Tabs
 */
export type OrgDashboardStackParamList = {
  Dashboard: undefined;
  PendingVerification: undefined;
};

export type OrgWorkspaceStackParamList = {
  Groups: undefined;
  GroupDetail: { groupId: string };
  Students: { groupId?: string } | undefined;
  StudentDetail: { studentId: string; groupId?: string };
  GroupInviteCodes: { groupId?: string } | undefined;
  Courses: undefined;
  CourseEditor: { courseId?: string } | undefined;
  LessonEditor: { courseId: string; lessonId?: string };
  AssignmentEditor: { courseId: string; assignmentId?: string };
  CoursePublish: { courseId: string };
  SpecialtiesBinding: { courseId?: string } | undefined;
  Reviews: undefined;
  ReviewDetail: { submissionId: string };
  ReviewerMessages: { submissionId?: string } | undefined;
  Admissions: undefined;
  EnrollmentReview: { requestId: string };
  PassingScores: undefined;
  Staff: undefined;
  StaffRoleEditor: { memberId: string };
  InviteLink: { defaultSubRole?: OrgSubRole } | undefined;
};

export type OrgAnalyticsStackParamList = {
  OrgAnalytics: undefined;
  Reports: undefined;
  PassingScores: undefined;
  Admissions: undefined;
};

export type OrgMoreStackParamList = {
  Settings: undefined;
  Profile: undefined;
  Staff: undefined;
  Notifications: undefined;
};

export type OrgTabParamList = {
  OrgDashboardTab: NavigatorScreenParams<OrgDashboardStackParamList> | undefined;
  OrgWorkspaceTab: NavigatorScreenParams<OrgWorkspaceStackParamList> | undefined;
  OrgAnalyticsTab: NavigatorScreenParams<OrgAnalyticsStackParamList> | undefined;
  OrgMoreTab: NavigatorScreenParams<OrgMoreStackParamList> | undefined;
};

/**
 * Platform Admin Nested Stacks + 5 Bottom Tabs
 */
export type AdminOverviewStackParamList = {
  Overview: undefined;
  SystemAnalytics: undefined;
  Users: undefined;
  Settings: undefined;
  Profile: undefined;
  Notifications: undefined;
};

export type AdminOrgsStackParamList = {
  Organizations: undefined;
  OrganizationDetail: { organizationId: string };
  ApproveOrganization: { organizationId: string };
  Settings: undefined;
  Profile: undefined;
  Notifications: undefined;
};

export type AdminContentStackParamList = {
  DiagnosticsConfig: undefined;
  QuestionEditor: { questionId?: string } | undefined;
  ImportExport: undefined;
  LegalDocs: undefined;
  LegalVersionEditor: { documentType?: string } | undefined;
  ConsentRegistry: undefined;
  Settings: undefined;
  Profile: undefined;
  Notifications: undefined;
};

export type AdminAiStackParamList = {
  AiMonitor: undefined;
  AiRequestDetail: { messageId: string };
  Settings: undefined;
  Profile: undefined;
  Notifications: undefined;
};

export type AdminAuditStackParamList = {
  AuditLogs: undefined;
  Settings: undefined;
  Profile: undefined;
  Notifications: undefined;
};

export type AdminTabParamList = {
  AdminOverviewTab: NavigatorScreenParams<AdminOverviewStackParamList> | undefined;
  AdminOrgsTab: NavigatorScreenParams<AdminOrgsStackParamList> | undefined;
  AdminContentTab: NavigatorScreenParams<AdminContentStackParamList> | undefined;
  AdminAiTab: NavigatorScreenParams<AdminAiStackParamList> | undefined;
  AdminAuditTab: NavigatorScreenParams<AdminAuditStackParamList> | undefined;
};

/**
 * Root RBAC Switch Stack
 */
export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Student: NavigatorScreenParams<StudentTabParamList> | undefined;
  Parent: NavigatorScreenParams<ParentTabParamList> | undefined;
  Organization: NavigatorScreenParams<OrgTabParamList> | undefined;
  Admin: NavigatorScreenParams<AdminTabParamList> | undefined;
};

/**
 * Screen Props Helpers
 */
export type AuthScreenProps<T extends keyof AuthStackParamList> = NativeStackScreenProps<
  AuthStackParamList,
  T
>;

export type StudentTabScreenProps<T extends keyof StudentTabParamList> = BottomTabScreenProps<
  StudentTabParamList,
  T
>;

export type StudentRoadmapScreenProps<T extends keyof StudentRoadmapStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<StudentRoadmapStackParamList, T>,
    BottomTabScreenProps<StudentTabParamList>
  >;

export type StudentTrialsScreenProps<T extends keyof StudentTrialsStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<StudentTrialsStackParamList, T>,
    BottomTabScreenProps<StudentTabParamList>
  >;

export type StudentCatalogScreenProps<T extends keyof StudentCatalogStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<StudentCatalogStackParamList, T>,
    BottomTabScreenProps<StudentTabParamList>
  >;

export type StudentAssistantScreenProps<T extends keyof StudentAssistantStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<StudentAssistantStackParamList, T>,
    BottomTabScreenProps<StudentTabParamList>
  >;

export type StudentMoreScreenProps<T extends keyof StudentMoreStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<StudentMoreStackParamList, T>,
    BottomTabScreenProps<StudentTabParamList>
  >;

export type ParentTabScreenProps<T extends keyof ParentTabParamList> = BottomTabScreenProps<
  ParentTabParamList,
  T
>;

export type OrgTabScreenProps<T extends keyof OrgTabParamList> = BottomTabScreenProps<
  OrgTabParamList,
  T
>;

export type AdminTabScreenProps<T extends keyof AdminTabParamList> = BottomTabScreenProps<
  AdminTabParamList,
  T
>;
