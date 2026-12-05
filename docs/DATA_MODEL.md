# Domain Data Model — Career Navigator 2.0

> **Назначение:** Единая TypeScript-выровненная доменная модель (`@career-nav/shared-types`), используемая в `apps/mobile`, будущем `apps/web`, Zod-схемах (`@career-nav/shared-validation`), мок-репозиториях и REST DTO (`@career-nav/api-contracts`).  
> **Принципы:** строгий TypeScript (`strict: true`), явные discriminated unions для состояний, ISO-8601 строки для дат (`IsoDateString`), брендированные идентификаторы для исключения перепутывания ID.

---

## 1. Общие базовые типы и роли

```ts
export type IsoDateString = string; // YYYY-MM-DD или YYYY-MM-DDTHH:mm:ss.sssZ

export type Role = 'GUEST' | 'STUDENT' | 'PARENT' | 'ORGANIZATION' | 'PLATFORM_ADMIN';

export type OrgSubRole =
  | 'ORG_ADMIN'
  | 'METHODIST'
  | 'TEACHER_REVIEWER'
  | 'CURATOR'
  | 'ADMISSIONS_CAREER';

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  role: Role;
  orgSubRoles: OrgSubRole[]; // непусто только при role === 'ORGANIZATION'
  activeOrgSubRole?: OrgSubRole;
  organizationId?: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt: IsoDateString;
  user: User;
  mfaVerified: boolean; // обязательно true для PLATFORM_ADMIN
  idleTimeoutMinutes: number; // 30 для PLATFORM_ADMIN, 10080 для остальных
}
```

---

## 2. Профили, привязка родителя и юридические согласия

```ts
export type EducationStage = 'SCHOOL' | 'SPO' | 'VO';
export type EnrollmentStatus = 'NOT_APPLIED' | 'PENDING' | 'CONFIRMED' | 'REJECTED';

export interface StudentProfile {
  userId: string;
  birthDate: IsoDateString;
  isMinor: boolean; // < 18 лет -> требуется согласие родителя на обработку ПДн
  educationStage: EducationStage;
  gradeOrCourse: string; // например: '9 класс', '10 класс', '2 курс СПО'
  city: string;
  region: string;
  gpaOrExamScore: number; // средний балл аттестата (2.00..5.00)
  baseGrade?: 9 | 11;
  interests: string[];
  onboardingCompleted: boolean;
  enrollmentStatus: EnrollmentStatus; // гейт доступа к витрине стажировок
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

export interface AccessCode {
  code: string; // формат: 6–8 латинских заглавных букв и цифр (^[A-Z0-9]{6,8}$, напр. GUAP26)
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
  visibilityScope: {
    canViewDiagnostics: boolean;
    canViewTrials: boolean;
    canViewRoadmap: boolean;
  };
  status: ChildLinkStatus;
  linkedAt: IsoDateString;
}

export type LegalDocumentType =
  | 'PRIVACY_POLICY'
  | 'TERMS_OF_USE'
  | 'MINOR_DATA_CONSENT'
  | 'AI_PROCESSING_NOTICE';

export interface LegalDocument {
  id: string;
  type: LegalDocumentType;
  version: string; // e.g. '2.1.0'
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
  subjectUserId: string; // студент (в т.ч. несовершеннолетний)
  signerUserId: string; // сам студент (>= 18) или родитель
  status: ConsentStatus;
  signedAt?: IsoDateString;
  withdrawnAt?: IsoDateString;
  withdrawalReason?: string;
}
```

---

## 3. Профориентационная диагностика и профиль навыков

```ts
export type DiagnosticQuestionType = 'SINGLE' | 'MULTI' | 'SCALE' | 'CASE' | 'SCENARIO';

export interface DiagnosticOption {
  id: string;
  label: string;
  description?: string;
  weightMap: Record<string, number>; // skillId -> вес
}

export interface DiagnosticQuestion {
  id: string;
  diagnosticId: string;
  order: number;
  type: DiagnosticQuestionType;
  prompt: string;
  caseContext?: string; // для CASE и SCENARIO
  options?: DiagnosticOption[]; // для SINGLE, MULTI, CASE, SCENARIO
  scaleMin?: number; // для SCALE (например, 1..5)
  scaleMax?: number;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
  skillDomain: string;
  isPublished: boolean;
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

export interface SoftSkill {
  id: string;
  name: string; // например: 'Системное мышление', 'Командная коммуникация'
  score: number; // 0..100
  levelLabel: 'Базовый' | 'Уверенный' | 'Высокий';
  description: string;
}

export interface SkillProfile {
  studentId: string;
  updatedAt: IsoDateString;
  hardSkills: Array<{ id: string; name: string; score: number; category: string }>;
  softSkills: SoftSkill[];
  dominantTracks: string[]; // например: ['Информатика и ВТ', 'Кибербезопасность']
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
```

---

## 4. Карьерный маршрут (Roadmap), профпробы, уроки и задания

```ts
export type RoadmapStepStatus = 'COMPLETED' | 'ACTIVE' | 'LOCKED';

export interface RoadmapStep {
  id: string;
  roadmapId: string;
  order: number;
  title: string;
  description: string;
  category: 'DIAGNOSTIC' | 'TRIAL' | 'SPECIALTY' | 'ADMISSION' | 'CAREER';
  status: RoadmapStepStatus;
  targetRoute: string; // deep link к целевому экрану
  xpReward: number;
  completedAt?: IsoDateString;
}

export interface CareerRoadmap {
  id: string;
  studentId: string;
  currentGoalTitle: string;
  currentGoalSpecialtyId?: string;
  completionPercent: number; // 0..100
  steps: RoadmapStep[];
  updatedAt: IsoDateString;
}

export type CourseStatus = 'DRAFT' | 'REVIEW' | 'PUBLISHED' | 'ARCHIVED';
export type TrialEnrollmentStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'LOCKED';

export interface Course {
  id: string;
  organizationId: string;
  organizationName: string;
  title: string;
  shortDescription: string;
  level: EducationStage;
  durationHours: number;
  specialtyIds: string[];
  skillTags: string[];
  status: CourseStatus;
  lessonsCount: number;
  hasCertificate: boolean;
  updatedAt: IsoDateString;
}

export interface ProfessionalTrial extends Course {
  studentStatus: TrialEnrollmentStatus;
  progressPercent: number; // 0..100
  certificateId?: string;
}

export type LessonType = 'THEORY' | 'VIDEO' | 'CHECKLIST' | 'ASSIGNMENT';

export interface LessonAttachment {
  id: string;
  name: string;
  url: string;
  kind: 'IMAGE' | 'FILE' | 'LINK';
}

export interface Lesson {
  id: string;
  courseId: string;
  order: number;
  title: string;
  type: LessonType;
  durationMinutes: number;
  description?: string;
  theoryMarkdown?: string;
  videoUrl?: string;
  videoTranscript?: string;
  imageUrls?: string[];
  attachments?: LessonAttachment[];
  checklistItems?: Array<{ id: string; text: string; checked: boolean }>;
  assignmentId?: string;
  isCompleted: boolean;
}

export type AssignmentCheckMode = 'AUTO_TEST' | 'AI_RUBRIC' | 'MANUAL_REVIEW';

export interface RubricCriterion {
  id: string;
  title: string;
  description: string;
  maxScore: number;
}

export interface Assignment {
  id: string;
  courseId: string;
  lessonId: string;
  title: string;
  instructions: string;
  checkMode: AssignmentCheckMode;
  maxScore: number;
  passingScore: number;
  rubric: RubricCriterion[];
  allowFileUpload: boolean;
}

export type SubmissionStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'AI_PENDING'
  | 'AI_SCORED'
  | 'APPEALED'
  | 'MANUAL_PENDING'
  | 'ACCEPTED'
  | 'REVISION_REQUIRED';

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  attemptNumber: number;
  textAnswer?: string;
  attachmentUrls: string[];
  status: SubmissionStatus;
  totalScore?: number;
  rubricScores: Array<{ criterionId: string; score: number; comment: string }>;
  feedbackComment?: string;
  reviewerId?: string;
  appealReason?: string;
  submittedAt: IsoDateString;
  reviewedAt?: IsoDateString;
}
```

---

## 5. Специальности СПО, калькулятор аттестата, аналитика и ИИ «Нави»

```ts
export interface Specialty {
  id: string;
  code: string; // ФГОС код, например: '09.02.07', '10.02.05', '09.02.06'
  title: string;
  level: 'SPO' | 'VO_BACHELOR' | 'VO_SPECIALIST';
  organizationId: string;
  organizationName: string;
  instituteName: string; // например: 'Факультет СПО — Колледж ГУАП'
  durationYears: number;
  budgetPlaces: number;
  cutoffScoreLastYear: number; // средний балл аттестата на бюджет (3.00..5.00)
  cutoffPaidGpa?: number; // ориентир на контракт (3.00..5.00)
  admissionScale?: 'COLLEGE_GPA' | 'EGE';
  baseGrades?: Array<9 | 11>;
  requiredExams: string[];
  keySkills: string[];
  averageJuniorSalaryRub: number;
}

export interface SpecialtyMatch {
  specialty: Specialty;
  matchPercent: number; // 0..100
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

export interface Vacancy {
  id: string;
  title: string;
  employerName: string;
  city: string;
  format: 'OFFICE' | 'HYBRID' | 'REMOTE';
  employmentType: 'INTERNSHIP' | 'PART_TIME' | 'FULL_TIME';
  salaryFromRub?: number;
  salaryToRub?: number;
  specialtyCodes: string[];
  requiredSkills: string[];
  isSaved: boolean;
  publishedAt: IsoDateString;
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

export interface AiChatMessage {
  id: string;
  threadId: string;
  sender: 'USER' | 'ASSISTANT';
  content: string;
  structuredPlan?: AiStructuredPlanItem[];
  status: 'SENT' | 'GENERATING' | 'ERROR';
  latencyMs?: number;
  createdAt: IsoDateString;
}
```

---

## 6. Достижения, уведомления, организации, группы и аудит

```ts
export interface Achievement {
  id: string;
  studentId: string;
  type: 'CERTIFICATE' | 'ROADMAP_BADGE' | 'DIAGNOSTIC_MILESTONE';
  title: string;
  subtitle: string;
  issuedBy: string;
  certificateDownloadUrl?: string;
  earnedAt?: IsoDateString;
  progressPercent: number; // 100 если получено
}

export type NotificationCategory = 'LEARNING' | 'ADMISSION' | 'PARENT_CONSENT' | 'SYSTEM';

export interface Notification {
  id: string;
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  status: 'UNREAD' | 'READ' | 'ACTION_REQUIRED';
  deepLink?: string;
  createdAt: IsoDateString;
}

export type OrganizationVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export interface Organization {
  id: string;
  shortName: string; // например: 'ГУАП'
  fullName: string;
  inn: string;
  ogrn?: string;
  city: string;
  authorityDocumentUrl?: string;
  verificationStatus: OrganizationVerificationStatus;
  verifiedAt?: IsoDateString;
  rejectionReason?: string;
}

export interface OrgMember {
  id: string;
  userId: string;
  organizationId: string;
  fullName: string;
  email: string;
  subRoles: OrgSubRole[];
  status: 'ACTIVE' | 'INVITED' | 'DEACTIVATED';
  invitedAt: IsoDateString;
}

export interface Group {
  id: string;
  organizationId: string;
  curatorId: string;
  name: string; // например: '4231к — Информационные системы'
  inviteCode: string;
  studentCount: number;
  averageProgressPercent: number;
  createdAt: IsoDateString;
}

export type AuditSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface AuditLog {
  id: string;
  actorUserId: string;
  actorRole: Role;
  action: string; // например: 'ORG_APPROVED', 'LEGAL_VERSION_PUBLISHED', 'CONSENT_WITHDRAWN'
  targetType: 'ORGANIZATION' | 'USER' | 'LEGAL_DOCUMENT' | 'CONSENT' | 'DIAGNOSTIC_QUESTION' | 'AI_REQUEST';
  targetId: string;
  severity: AuditSeverity;
  metadata: Record<string, string | number | boolean>;
  createdAt: IsoDateString;
}
```

---

## 7. Ключевые связи между сущностями (ER-диаграмма)

```mermaid
erDiagram
    User ||--o| StudentProfile : has
    User ||--o| ParentProfile : has
    User ||--o{ OrgMember : belongs_to
    Organization ||--o{ OrgMember : employs
    Organization ||--o{ Course : owns
    Organization ||--o{ Specialty : offers
    Organization ||--o{ Group : manages
    StudentProfile ||--o{ ChildLink : linked_via
    ParentProfile ||--o{ ChildLink : views
    StudentProfile ||--o{ Consent : subject_of
    LegalDocument ||--o{ Consent : governs
    StudentProfile ||--o{ DiagnosticAttempt : takes
    Diagnostic ||--o{ DiagnosticQuestion : contains
    DiagnosticAttempt ||--o| DiagnosticResult : produces
    StudentProfile ||--|| CareerRoadmap : follows
    CareerRoadmap ||--o{ RoadmapStep : consists_of
    Course ||--o{ Lesson : contains
    Lesson ||--o| Assignment : includes
    Assignment ||--o{ AssignmentSubmission : receives
    StudentProfile ||--o{ AiChatThread : chats_in
    AiChatThread ||--o{ AiChatMessage : contains
```
