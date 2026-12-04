import type { IsoDateString, OrgSubRole, UserRole } from './auth';
import type { EnrollmentStatus } from './profiles';

export type AchievementType = 'CERTIFICATE' | 'ROADMAP_BADGE' | 'DIAGNOSTIC_MILESTONE';

export interface Achievement {
  id: string;
  studentId: string;
  type: AchievementType;
  title: string;
  subtitle: string;
  issuedBy: string;
  certificateDownloadUrl?: string;
  earnedAt?: IsoDateString;
  progressPercent: number;
}

export type NotificationCategory = 'LEARNING' | 'ADMISSION' | 'PARENT_CONSENT' | 'SYSTEM';
export type NotificationStatus = 'UNREAD' | 'READ' | 'ACTION_REQUIRED';

export interface AppNotification {
  id: string;
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  status: NotificationStatus;
  deepLink?: string;
  createdAt: IsoDateString;
}

export type Notification = AppNotification;

export interface NotificationChannelPreferences {
  learning: boolean;
  admission: boolean;
  parentConsent: boolean;
  system: boolean;
  pushEnabled: boolean;
  emailEnabled: boolean;
}

export type OrganizationVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export interface Organization {
  id: string;
  shortName: string;
  fullName: string;
  inn: string;
  ogrn?: string;
  city: string;
  authorityDocumentUrl?: string;
  verificationStatus: OrganizationVerificationStatus;
  verifiedAt?: IsoDateString;
  rejectionReason?: string;
}

export type OrgMemberStatus = 'ACTIVE' | 'INVITED' | 'DEACTIVATED';

export interface OrgMember {
  id: string;
  userId: string;
  organizationId: string;
  fullName: string;
  email: string;
  subRoles: OrgSubRole[];
  status: OrgMemberStatus;
  invitedAt: IsoDateString;
}

export interface StudentGroup {
  id: string;
  organizationId: string;
  curatorId: string;
  name: string;
  inviteCode: string;
  studentCount: number;
  averageProgressPercent: number;
  createdAt: IsoDateString;
}

export type Group = StudentGroup;

export interface EnrollmentRequest {
  id: string;
  studentId: string;
  studentName: string;
  organizationId: string;
  specialtyId: string;
  specialtyCode: string;
  specialtyTitle: string;
  examScore: number;
  status: EnrollmentStatus;
  documentUrl?: string;
  reviewerComment?: string;
  submittedAt: IsoDateString;
  decidedAt?: IsoDateString;
}

export type AuditSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type AuditTargetType =
  'ORGANIZATION' | 'USER' | 'LEGAL_DOCUMENT' | 'CONSENT' | 'DIAGNOSTIC_QUESTION' | 'AI_REQUEST';

export interface AuditLogEntry {
  id: string;
  actorUserId: string;
  actorRole: UserRole;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  severity: AuditSeverity;
  metadata: Record<string, string | number | boolean>;
  createdAt: IsoDateString;
}

export type AuditLog = AuditLogEntry;
