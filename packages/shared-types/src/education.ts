import type { IsoDateString } from './auth';
import type { EducationStage } from './profiles';

export type RoadmapStepStatus = 'COMPLETED' | 'ACTIVE' | 'LOCKED';
export type RoadmapStepCategory = 'DIAGNOSTIC' | 'TRIAL' | 'SPECIALTY' | 'ADMISSION' | 'CAREER';

export interface RoadmapStep {
  id: string;
  roadmapId: string;
  order: number;
  title: string;
  description: string;
  category: RoadmapStepCategory;
  status: RoadmapStepStatus;
  targetRoute: string;
  xpReward: number;
  completedAt?: IsoDateString;
}

export interface CareerRoadmap {
  id: string;
  studentId: string;
  currentGoalTitle: string;
  currentGoalSpecialtyId?: string;
  completionPercent: number;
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
  progressPercent: number;
  certificateId?: string;
}

export type LessonType = 'THEORY' | 'VIDEO' | 'CHECKLIST' | 'ASSIGNMENT';

export interface LessonChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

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
  checklistItems?: LessonChecklistItem[];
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

export interface RubricScore {
  criterionId: string;
  score: number;
  comment: string;
}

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
  rubricScores: RubricScore[];
  feedbackComment?: string;
  reviewerId?: string;
  appealReason?: string;
  submittedAt: IsoDateString;
  reviewedAt?: IsoDateString;
}

export interface SubmissionMessage {
  id: string;
  submissionId: string;
  senderId: string;
  senderName: string;
  senderRole: 'STUDENT' | 'TEACHER_REVIEWER';
  body: string;
  createdAt: IsoDateString;
}
