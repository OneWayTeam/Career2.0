export type IsoDateString = string;

export type UserRole = 'GUEST' | 'STUDENT' | 'PARENT' | 'ORGANIZATION' | 'PLATFORM_ADMIN';
export type Role = UserRole;

export type OrgSubRole =
  'ORG_ADMIN' | 'METHODIST' | 'TEACHER_REVIEWER' | 'CURATOR' | 'ADMISSIONS_CAREER';

export type Permission =
  // Public / Catalog
  | 'catalog:read'
  // Student
  | 'diagnostic:demo'
  | 'diagnostic:take'
  | 'diagnostic:read_own'
  | 'roadmap:read_own'
  | 'trials:participate'
  | 'submissions:appeal'
  | 'admission:calculate_basic'
  | 'admission:calculate_full'
  | 'admission:apply'
  | 'vacancies:read'
  | 'ai_navigator:use'
  | 'parent_code:manage'
  | 'consents:sign_own'
  // Parent
  | 'parent:link_child'
  | 'parent:view_child_diagnostics'
  | 'parent:view_child_roadmap'
  | 'parent:view_child_trials'
  | 'parent:manage_consents'
  // Organization — ORG_ADMIN
  | 'org:manage_settings'
  | 'org:manage_staff'
  | 'org:manage_invites'
  | 'org:read_courses'
  | 'org:read_groups'
  | 'org:read_admissions'
  // Organization — METHODIST
  | 'org:manage_courses'
  | 'org:manage_lessons'
  | 'org:publish_courses'
  // Organization — TEACHER_REVIEWER
  | 'org:review_submissions'
  | 'org:message_students'
  // Organization — CURATOR
  | 'org:manage_groups'
  | 'org:view_group_students'
  // Organization — ADMISSIONS_CAREER
  | 'org:manage_admissions'
  | 'org:manage_cutoffs'
  // Platform Admin
  | 'admin:verify_organizations'
  | 'admin:manage_diagnostics'
  | 'admin:manage_legal_docs'
  | 'admin:read_consents_registry'
  | 'admin:read_ai_logs'
  | 'admin:read_audit_logs'
  | 'admin:read_system_analytics';

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  role: UserRole;
  orgSubRoles: OrgSubRole[];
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
  mfaVerified: boolean;
  idleTimeoutMinutes: number;
}
