import { getVisibleWebNav, hasPermission } from '@career-nav/domain';
import type { OrgSubRole } from '@career-nav/shared-types';
import {
  Bell,
  BookOpen,
  ChartNoAxesColumn,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LayoutGrid,
  PlusCircle,
  Settings,
  UserCog,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { env } from '@/config/env';
import { useAppStore } from '@/store/appStore';
import { isDemoMode, useAuthStore } from '@/store/authStore';
import {
  AerospaceAccountMenu,
  AerospaceCommandSearch,
  type AerospaceSearchItem,
  AppLayout,
  Badge,
  useToast,
} from '@/ui';
import '@/ui/aerospace-shell.css';
import { subRoleNames } from './roles';
import { StudioSelect } from './StudioSelect';
import './org-trial-studio.css';

const navIcons: Record<string, ReactNode> = {
  LayoutDashboard: <LayoutDashboard size={19} strokeWidth={1.75} aria-hidden="true" />,
  UserCog: <UserCog size={19} strokeWidth={1.75} aria-hidden="true" />,
  BookOpen: <BookOpen size={19} strokeWidth={1.75} aria-hidden="true" />,
  ClipboardCheck: <ClipboardCheck size={19} strokeWidth={1.75} aria-hidden="true" />,
  Users: <Users size={19} strokeWidth={1.75} aria-hidden="true" />,
  GraduationCap: <GraduationCap size={19} strokeWidth={1.75} aria-hidden="true" />,
  ChartNoAxesColumn: <ChartNoAxesColumn size={19} strokeWidth={1.75} aria-hidden="true" />,
  Settings: <Settings size={19} strokeWidth={1.75} aria-hidden="true" />,
  LayoutGrid: <LayoutGrid size={19} strokeWidth={1.75} aria-hidden="true" />,
  Bell: <Bell size={19} strokeWidth={1.75} aria-hidden="true" />,
  PlusCircle: <PlusCircle size={19} strokeWidth={1.75} aria-hidden="true" />,
};

const searchMetaById: Record<string, { description: string; group: string; keywords: string }> = {
  dashboard: {
    description: 'Сводка показателей и задачи организации',
    group: 'Навигация',
    keywords: 'главная дашборд обзор сводка кабинет home',
  },
  courses: {
    description: 'Каталог профпроб, черновики и конструктор программ',
    group: 'Обучение',
    keywords: 'профпробы курсы программы уроки конструктор редактор',
  },
  reviews: {
    description: 'Проверка работ школьников, оценки и апелляции',
    group: 'Обучение',
    keywords: 'проверка работы задания оценки апелляции ревью',
  },
  groups: {
    description: 'Учебные группы, коды доступа и активность учеников',
    group: 'Обучение',
    keywords: 'учебные группы классы школьники ученики коды',
  },
  admissions: {
    description: 'Заявки абитуриентов, квоты СПО и проходные баллы',
    group: 'Приём',
    keywords: 'приемная кампания поступление заявки спо квоты специальности',
  },
  reports: {
    description: 'Аналитика воронки поступления и отчёты',
    group: 'Приём',
    keywords: 'аналитика статистика отчеты графики воронка',
  },
  team: {
    description: 'Сотрудники, приглашения и роли команды',
    group: 'Команда',
    keywords: 'сотрудники команда персонал роли методист преподаватель приглашения',
  },
  settings: {
    description: 'Настройки организации, профиль и тема оформления',
    group: 'Аккаунт',
    keywords: 'настройки профиль параметры тема аккаунт',
  },
  profile: {
    description: 'Профиль сотрудника и настройки аккаунта',
    group: 'Аккаунт',
    keywords: 'профиль настройки аккаунт тема',
  },
};

// Role-specific primary topbar tabs (everything else lives inside "Сервисы" + Smart Search).
const ROLE_PRIMARY_TABS: Record<OrgSubRole, readonly string[]> = {
  ORG_ADMIN: ['dashboard', 'team', 'reports', 'admissions'],
  METHODIST: ['dashboard', 'courses'],
  TEACHER_REVIEWER: ['dashboard', 'reviews'],
  CURATOR: ['dashboard', 'groups'],
  ADMISSIONS_CAREER: ['dashboard', 'admissions', 'reports'],
};
const MAX_PRIMARY_TABS = 3;

function matchesPath(pathname: string, href: string): boolean {
  const normalized = pathname.replace(/\/$/, '') || '/';
  if (href === '/org/dashboard') {
    return normalized === '/org' || normalized === '/org/dashboard';
  }
  return normalized === href || normalized.startsWith(`${href}/`);
}

export function OrgLayout({ children }: { children: ReactNode }) {
  const { user, session, activeOrgSubRole, selectOrgSubRole, logout, isBusy } = useAuthStore();
  const { pathname } = useLocation();
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const { showToast } = useToast();
  const approved = session?.organizationVerification === 'APPROVED' && Boolean(activeOrgSubRole);
  const allNav = approved ? getVisibleWebNav('ORGANIZATION', activeOrgSubRole) : [];
  const canManageCourses =
    approved && hasPermission('ORGANIZATION', activeOrgSubRole, 'org:manage_courses');

  const priorityOrder = activeOrgSubRole ? ROLE_PRIMARY_TABS[activeOrgSubRole] : ['dashboard'];
  const primaryNav = approved
    ? priorityOrder
        .map((id) => allNav.find((item) => item.id === id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
        .slice(0, MAX_PRIMARY_TABS)
    : [];

  const isOnPrimaryRoute = primaryNav.some((item) => matchesPath(pathname, item.href));
  const normalizedPath = pathname.replace(/\/$/, '') || '/';
  const isOnServicesRoute =
    approved &&
    (normalizedPath === '/org/services' ||
      (normalizedPath.startsWith('/org/') && !isOnPrimaryRoute));

  const headerNavItems = approved
    ? [
        ...primaryNav.map(({ href, label, icon }) => ({
          href,
          label,
          icon: navIcons[icon],
          current: matchesPath(pathname, href) ? ('page' as const) : undefined,
        })),
        {
          href: '/org/services',
          label: 'Сервисы',
          icon: navIcons.LayoutGrid,
          badge: unread > 0 ? unread : undefined,
          current: isOnServicesRoute ? ('page' as const) : undefined,
        },
      ]
    : [];

  const searchItems: AerospaceSearchItem[] = approved
    ? [
        ...allNav.map((item) => {
          const meta = searchMetaById[item.id];
          return {
            id: item.id,
            title: item.label,
            description: meta?.description ?? `Раздел кабинета организации · ${item.label}`,
            href: item.href,
            group: meta?.group ?? 'Раздел',
            keywords: meta?.keywords ?? item.label,
            icon: navIcons[item.icon],
          };
        }),
        ...(canManageCourses
          ? [
              {
                id: 'new-trial',
                title: 'Создать профпробу',
                description: 'Открыть конструктор новой онлайн-профпробы',
                href: '/org/courses/new',
                group: 'Действие',
                keywords: 'создать новая профпроба конструктор редактор урок курс',
                icon: navIcons.PlusCircle,
              },
            ]
          : []),
        {
          id: 'services',
          title: 'Все сервисы',
          description: 'Каталог всех разделов и инструментов организации',
          href: '/org/services',
          group: 'Навигация',
          keywords: 'сервисы все разделы меню навигация',
          icon: navIcons.LayoutGrid,
        },
        {
          id: 'notifications',
          title: 'Уведомления',
          description: 'Центр уведомлений по работам и заявкам',
          href: '/org/notifications',
          group: 'Аккаунт',
          keywords: 'уведомления оповещения события',
          icon: navIcons.Bell,
        },
        ...(allNav.some((item) => item.id === 'settings')
          ? []
          : [
              {
                id: 'profile',
                title: 'Настройки',
                description:
                  searchMetaById.profile?.description ?? 'Профиль сотрудника и настройки аккаунта',
                href: '/org/profile',
                group: searchMetaById.profile?.group ?? 'Аккаунт',
                keywords: searchMetaById.profile?.keywords ?? 'профиль настройки аккаунт тема',
                icon: navIcons.Settings,
              },
            ]),
      ]
    : [];

  const choices =
    isDemoMode && session?.source === 'mock'
      ? (Object.keys(subRoleNames) as (keyof typeof subRoleNames)[])
      : (user?.orgSubRoles ?? []);

  return (
    <div className="org-shell aero-shell" data-org-subrole={activeOrgSubRole ?? 'pending'}>
      <AppLayout
        appName={env.appName}
        roleLabel={activeOrgSubRole ? subRoleNames[activeOrgSubRole] : 'Организация'}
        variant="topbar"
        navItems={headerNavItems}
        actions={
          <div className="org-layout-actions">
            {approved && searchItems.length > 0 && (
              <AerospaceCommandSearch
                items={searchItems}
                placeholder="Поиск по разделам и задачам…"
              />
            )}
            {approved && activeOrgSubRole && (
              <>
                {choices.length > 1 ? (
                  <StudioSelect
                    compact
                    className="org-subrole-studio-select"
                    ariaLabel="Активная подроль"
                    value={activeOrgSubRole}
                    disabled={isBusy}
                    options={choices.map((role) => ({
                      value: role,
                      label: subRoleNames[role],
                    }))}
                    onChange={(nextValue) => {
                      const role = choices.find((item) => item === nextValue);
                      if (role) selectOrgSubRole(role);
                    }}
                  />
                ) : (
                  <span className="org-subrole-badge">
                    <Badge>{subRoleNames[activeOrgSubRole]}</Badge>
                  </span>
                )}
                <Link
                  className="session-bell-link"
                  to="/org/notifications"
                  aria-label={`Уведомления, непрочитанных: ${unread}`}
                >
                  <Bell size={18} strokeWidth={1.75} aria-hidden="true" />
                  {unread > 0 && (
                    <span className="session-bell-badge" aria-hidden="true">
                      {unread}
                    </span>
                  )}
                </Link>
              </>
            )}
            <AerospaceAccountMenu
              fullName={user?.fullName ?? 'Организация'}
              email={user?.email}
              avatarUrl={user?.avatarUrl}
              roleCaption={activeOrgSubRole ? subRoleNames[activeOrgSubRole] : 'Организация'}
              settingsHref="/org/profile"
              settingsLabel="Настройки"
              notificationsHref={approved ? '/org/notifications' : undefined}
              unreadCount={unread}
              isBusy={isBusy}
              onLogout={() => {
                void logout().catch(() =>
                  showToast({ tone: 'error', message: 'Не удалось выйти. Попробуйте ещё раз' }),
                );
              }}
            />
          </div>
        }
      >
        {children}
      </AppLayout>
    </div>
  );
}
