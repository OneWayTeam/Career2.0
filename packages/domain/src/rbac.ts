import type { EnrollmentStatus, OrgSubRole, Permission, UserRole } from '@career-nav/shared-types';

const BASE_ROLE_PERMISSIONS: Record<Exclude<UserRole, 'ORGANIZATION'>, readonly Permission[]> = {
  GUEST: ['catalog:read', 'diagnostic:demo', 'admission:calculate_basic'],
  STUDENT: [
    'catalog:read',
    'diagnostic:demo',
    'diagnostic:take',
    'diagnostic:read_own',
    'roadmap:read_own',
    'trials:participate',
    'submissions:appeal',
    'admission:calculate_basic',
    'admission:calculate_full',
    'admission:apply',
    'vacancies:read',
    'ai_navigator:use',
    'parent_code:manage',
    'consents:sign_own',
  ],
  PARENT: [
    'catalog:read',
    'parent:link_child',
    'parent:view_child_diagnostics',
    'parent:view_child_roadmap',
    'parent:view_child_trials',
    'parent:manage_consents',
  ],
  PLATFORM_ADMIN: [
    'catalog:read',
    'admin:verify_organizations',
    'admin:manage_diagnostics',
    'admin:manage_legal_docs',
    'admin:read_consents_registry',
    'admin:read_ai_logs',
    'admin:read_audit_logs',
    'admin:read_system_analytics',
  ],
};

const ORG_SUBROLE_PERMISSIONS: Record<OrgSubRole, readonly Permission[]> = {
  ORG_ADMIN: [
    'catalog:read',
    'org:manage_settings',
    'org:manage_staff',
    'org:manage_invites',
    'org:read_courses',
    'org:read_groups',
    'org:read_admissions',
  ],
  METHODIST: [
    'catalog:read',
    'org:read_courses',
    'org:manage_courses',
    'org:manage_lessons',
    'org:publish_courses',
  ],
  TEACHER_REVIEWER: ['catalog:read', 'org:review_submissions', 'org:message_students'],
  CURATOR: ['catalog:read', 'org:read_groups', 'org:manage_groups', 'org:view_group_students'],
  ADMISSIONS_CAREER: [
    'catalog:read',
    'org:read_admissions',
    'org:manage_admissions',
    'org:manage_cutoffs',
  ],
};

export function getRolePermissions(role: UserRole, subRole?: OrgSubRole): readonly Permission[] {
  if (role === 'ORGANIZATION') {
    if (!subRole) {
      return ['catalog:read'];
    }
    return ORG_SUBROLE_PERMISSIONS[subRole];
  }
  return BASE_ROLE_PERMISSIONS[role];
}

export function hasPermission(
  role: UserRole,
  subRole: OrgSubRole | undefined,
  permission: Permission,
): boolean {
  const permissions = getRolePermissions(role, subRole);
  return permissions.includes(permission);
}

export function canAccessVacancies(enrollmentStatus: EnrollmentStatus): boolean {
  return enrollmentStatus === 'CONFIRMED';
}

export function isMinorAtDate(birthDateIso: string, referenceDate: Date = new Date()): boolean {
  const parts = birthDateIso.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];

  if (!year || !month || !day) {
    return false;
  }

  let age = referenceDate.getUTCFullYear() - year;
  const monthDiff = referenceDate.getUTCMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < day)) {
    age -= 1;
  }
  return age < 18;
}
