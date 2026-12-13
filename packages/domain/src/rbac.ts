import type { OrgSubRole, Permission, UserRole } from '@career-nav/shared-types';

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
    'org:review_submissions',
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

type OrgSubRoles = OrgSubRole | readonly OrgSubRole[];

function toOrgSubRoles(subRole?: OrgSubRoles): readonly OrgSubRole[] {
  return typeof subRole === 'string' ? [subRole] : (subRole ?? []);
}

export function getRolePermissions(role: UserRole, subRole?: OrgSubRoles): readonly Permission[] {
  if (role !== 'ORGANIZATION') return BASE_ROLE_PERMISSIONS[role];
  const subRoles = toOrgSubRoles(subRole);
  if (subRoles.length === 0) return ['catalog:read'];
  return [...new Set(subRoles.flatMap((assigned) => ORG_SUBROLE_PERMISSIONS[assigned]))];
}

export function hasPermission(
  role: UserRole,
  subRole: OrgSubRoles | undefined,
  permission: Permission,
): boolean {
  const permissions = getRolePermissions(role, subRole);
  return permissions.includes(permission);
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

export interface WebNavItem {
  id: string;
  label: string;
  href: string;
  icon: string;
  permission?: Permission;
}

const PUBLIC_EXACT_ROUTES = new Set(['/']);
const PUBLIC_PREFIX_ROUTES = ['/help', '/guest', '/pwa-install'];
const AUTH_PREFIX_ROUTES = [
  '/login',
  '/register',
  '/reset-password',
  '/verify-email',
  '/operator/login',
];
const STUDENT_PREFIX_ROUTES = [
  '/trajectory',
  '/diagnostic',
  '/trials',
  '/catalog',
  '/navi',
  '/career',
  '/profile',
  '/student',
];

function normalizePathname(pathname: string): string {
  const withoutQuery = (pathname.split('?')[0] ?? '/').split('#')[0] ?? '/';
  if (withoutQuery.length > 1 && withoutQuery.endsWith('/')) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery || '/';
}

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * Checks whether a user with the given role and assigned organization sub-roles
 * is allowed to access a Next.js App Router pathname.
 */
export function canAccessRoute(
  role: UserRole,
  subRole: OrgSubRoles | undefined,
  pathname: string,
): boolean {
  const normalized = normalizePathname(pathname);

  if (
    PUBLIC_EXACT_ROUTES.has(normalized) ||
    matchesPrefix(normalized, PUBLIC_PREFIX_ROUTES) ||
    matchesPrefix(normalized, AUTH_PREFIX_ROUTES)
  ) {
    return true;
  }

  if (matchesPrefix(normalized, ['/career/vacancies', '/student/vacancies'])) {
    return false;
  }

  if (matchesPrefix(normalized, STUDENT_PREFIX_ROUTES)) {
    return role === 'STUDENT';
  }

  if (matchesPrefix(normalized, ['/parent', '/children', '/consents', '/notifications'])) {
    return role === 'PARENT';
  }

  if (matchesPrefix(normalized, ['/org'])) {
    if (role !== 'ORGANIZATION' || toOrgSubRoles(subRole).length === 0) {
      return false;
    }
    if (
      normalized === '/org' ||
      matchesPrefix(normalized, ['/org/dashboard', '/org/profile', '/org/notifications'])
    ) {
      return true;
    }
    if (matchesPrefix(normalized, ['/org/team'])) {
      return hasPermission(role, subRole, 'org:manage_staff');
    }
    if (matchesPrefix(normalized, ['/org/settings'])) {
      return hasPermission(role, subRole, 'org:manage_settings');
    }
    if (matchesPrefix(normalized, ['/org/courses'])) {
      if (normalized === '/org/courses/new' || /^\/org\/courses\/[^/]+\/edit$/.test(normalized)) {
        return hasPermission(role, subRole, 'org:manage_courses');
      }
      if (/^\/org\/courses\/[^/]+\/lessons\/[^/]+$/.test(normalized)) {
        return (
          hasPermission(role, subRole, 'org:manage_courses') ||
          hasPermission(role, subRole, 'org:manage_lessons')
        );
      }
      return (
        hasPermission(role, subRole, 'org:read_courses') ||
        hasPermission(role, subRole, 'org:manage_courses')
      );
    }
    if (matchesPrefix(normalized, ['/org/reviews'])) {
      return hasPermission(role, subRole, 'org:review_submissions');
    }
    if (matchesPrefix(normalized, ['/org/groups'])) {
      return (
        hasPermission(role, subRole, 'org:read_groups') ||
        hasPermission(role, subRole, 'org:manage_groups')
      );
    }
    if (matchesPrefix(normalized, ['/org/admissions'])) {
      return (
        hasPermission(role, subRole, 'org:read_admissions') ||
        hasPermission(role, subRole, 'org:manage_admissions')
      );
    }
    if (matchesPrefix(normalized, ['/org/analytics', '/org/reports'])) {
      return hasPermission(role, subRole, 'org:read_admissions');
    }
    return false;
  }

  if (matchesPrefix(normalized, ['/admin'])) {
    return role === 'PLATFORM_ADMIN';
  }

  return false;
}

const STUDENT_WEB_NAV: readonly WebNavItem[] = [
  {
    id: 'trajectory',
    label: 'Траектория',
    href: '/trajectory',
    icon: 'Compass',
    permission: 'roadmap:read_own',
  },
  {
    id: 'diagnostic',
    label: 'Диагностика',
    href: '/diagnostic',
    icon: 'Sparkles',
    permission: 'diagnostic:take',
  },
  {
    id: 'trials',
    label: 'Профпробы',
    href: '/trials',
    icon: 'BookOpen',
    permission: 'trials:participate',
  },
  {
    id: 'catalog',
    label: 'Специальности и поступление',
    href: '/catalog',
    icon: 'GraduationCap',
    permission: 'catalog:read',
  },
  { id: 'navi', label: 'Нави (ИИ)', href: '/navi', icon: 'Bot', permission: 'ai_navigator:use' },
  { id: 'profile', label: 'Профиль', href: '/profile', icon: 'User' },
];

const PARENT_WEB_NAV: readonly WebNavItem[] = [
  {
    id: 'home',
    label: 'Главная',
    href: '/parent',
    icon: 'LayoutDashboard',
    permission: 'parent:view_child_roadmap',
  },
  {
    id: 'progress',
    label: 'Прогресс',
    href: '/parent/progress',
    icon: 'TrendingUp',
    permission: 'parent:view_child_roadmap',
  },
  {
    id: 'consents',
    label: 'Согласия',
    href: '/parent/consents',
    icon: 'ShieldCheck',
    permission: 'parent:manage_consents',
  },
  { id: 'more', label: 'Ещё', href: '/parent/more', icon: 'SlidersHorizontal' },
];

const ADMIN_WEB_NAV: readonly WebNavItem[] = [
  {
    id: 'overview',
    label: 'Обзор',
    href: '/admin/overview',
    icon: 'LayoutDashboard',
    permission: 'admin:read_system_analytics',
  },
  {
    id: 'organizations',
    label: 'Организации',
    href: '/admin/organizations',
    icon: 'Building2',
    permission: 'admin:verify_organizations',
  },
  {
    id: 'content',
    label: 'Контент и документы',
    href: '/admin/content',
    icon: 'FileText',
    permission: 'admin:manage_diagnostics',
  },
  {
    id: 'ai',
    label: 'ИИ-монитор',
    href: '/admin/ai',
    icon: 'Bot',
    permission: 'admin:read_ai_logs',
  },
  {
    id: 'audit',
    label: 'Журнал аудита',
    href: '/admin/audit',
    icon: 'ClipboardList',
    permission: 'admin:read_audit_logs',
  },
];

const ORG_WEB_NAV_CANDIDATES: readonly WebNavItem[] = [
  { id: 'dashboard', label: 'Обзор', href: '/org/dashboard', icon: 'LayoutDashboard' },
  {
    id: 'team',
    label: 'Сотрудники',
    href: '/org/team',
    icon: 'UserCog',
    permission: 'org:manage_staff',
  },
  {
    id: 'courses',
    label: 'Профпробы',
    href: '/org/courses',
    icon: 'BookOpen',
    permission: 'org:read_courses',
  },
  {
    id: 'reviews',
    label: 'Проверка работ',
    href: '/org/reviews',
    icon: 'ClipboardCheck',
    permission: 'org:review_submissions',
  },
  {
    id: 'groups',
    label: 'Учебные группы',
    href: '/org/groups',
    icon: 'Users',
    permission: 'org:read_groups',
  },
  {
    id: 'admissions',
    label: 'Приёмная кампания',
    href: '/org/admissions',
    icon: 'GraduationCap',
    permission: 'org:read_admissions',
  },
  {
    id: 'reports',
    label: 'Аналитика',
    href: '/org/analytics',
    icon: 'ChartNoAxesColumn',
    permission: 'org:read_admissions',
  },
  {
    id: 'settings',
    label: 'Настройки',
    href: '/org/settings',
    icon: 'Settings',
    permission: 'org:manage_settings',
  },
];

/**
 * Returns the ordered sidebar navigation items visible for the given role and organization sub-role.
 */
export function getVisibleWebNav(role: UserRole, subRole?: OrgSubRoles): WebNavItem[] {
  if (role === 'GUEST') {
    return [
      { id: 'home', label: 'Главная', href: '/', icon: 'Home' },
      {
        id: 'guest',
        label: 'Гостевой старт',
        href: '/guest',
        icon: 'Sparkles',
        permission: 'diagnostic:demo',
      },
      { id: 'help', label: 'Помощь', href: '/help', icon: 'HelpCircle' },
    ];
  }

  if (role === 'STUDENT') {
    return [...STUDENT_WEB_NAV];
  }

  if (role === 'PARENT') {
    return [...PARENT_WEB_NAV];
  }

  if (role === 'PLATFORM_ADMIN') {
    return [...ADMIN_WEB_NAV];
  }

  if (role === 'ORGANIZATION') {
    if (toOrgSubRoles(subRole).length === 0) {
      return [];
    }
    const permissions = getRolePermissions(role, subRole);
    return ORG_WEB_NAV_CANDIDATES.filter((item) => {
      if (item.id === 'courses') {
        return (
          permissions.includes('org:read_courses') || permissions.includes('org:manage_courses')
        );
      }
      if (item.id === 'groups') {
        return permissions.includes('org:read_groups') || permissions.includes('org:manage_groups');
      }
      if (item.id === 'admissions') {
        return (
          permissions.includes('org:read_admissions') ||
          permissions.includes('org:manage_admissions')
        );
      }
      return item.permission ? permissions.includes(item.permission) : true;
    });
  }

  return [];
}
