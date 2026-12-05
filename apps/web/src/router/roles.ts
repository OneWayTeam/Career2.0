import type { OrgSubRole, UserRole } from '@career-nav/shared-types';

export const roleHomes = {
  STUDENT: '/student',
  ORGANIZATION: '/org',
  PARENT: '/parent',
  PLATFORM_ADMIN: '/admin',
} satisfies Record<Exclude<UserRole, 'GUEST'>, string>;

export function homeFor(role: UserRole) {
  return role === 'GUEST' ? '/' : roleHomes[role];
}

export const subRoleNames: Record<OrgSubRole, string> = {
  ORG_ADMIN: 'Администратор организации',
  METHODIST: 'Методист',
  TEACHER_REVIEWER: 'Преподаватель-рецензент',
  CURATOR: 'Куратор',
  ADMISSIONS_CAREER: 'Специалист приёмной кампании',
};
