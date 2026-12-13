import { getVisibleWebNav, hasPermission } from '@career-nav/domain';
import type { OrgSubRole } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChartNoAxesColumn,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { demoDashboard, orgDashboardRepository } from '@/services/orgDashboardRepository';
import { useAuthStore } from '@/store/authStore';
import { AerospaceBannerArt, Badge, Card, EmptyState, ErrorState, Skeleton } from '@/ui';
import { subRoleNames } from './roles';

const subRoleDescriptions: Record<OrgSubRole, string> = {
  ORG_ADMIN: 'Управление организацией, сотрудниками, профпробами, заявками и аналитикой',
  METHODIST: 'Конструктор курсов, практических заданий, критериев оценки и учебных групп',
  TEACHER_REVIEWER: 'Проверка работ школьников, обратная связь по критериям и сопровождение групп',
  CURATOR: 'Сопровождение учебных групп, контроль прогресса школьников и заметки куратора',
  ADMISSIONS_CAREER:
    'Справочник специальностей СПО, приём заявок на поступление и аналитика набора',
};

const subRolePrimaryCta: Record<OrgSubRole, { href: string; label: string }> = {
  ORG_ADMIN: { href: '/org/analytics', label: 'Открыть аналитику' },
  METHODIST: { href: '/org/courses', label: 'Открыть профпробы' },
  TEACHER_REVIEWER: { href: '/org/reviews', label: 'Перейти к проверке' },
  CURATOR: { href: '/org/groups', label: 'Открыть учебные группы' },
  ADMISSIONS_CAREER: { href: '/org/admissions', label: 'Заявки на поступление' },
};

const moduleMeta: Record<string, { description: string; icon: ReactNode; tone: string }> = {
  team: {
    description: 'Роли сотрудников, приглашения и права доступа в кабинете',
    icon: <UserCog size={20} strokeWidth={1.75} aria-hidden="true" />,
    tone: 'blue',
  },
  staff: {
    description: 'Роли сотрудников, приглашения и права доступа в кабинете',
    icon: <UserCog size={20} strokeWidth={1.75} aria-hidden="true" />,
    tone: 'blue',
  },
  courses: {
    description: 'Конструктор профпроб, уроки, практические задания и критерии',
    icon: <BookOpen size={20} strokeWidth={1.75} aria-hidden="true" />,
    tone: 'teal',
  },
  reviews: {
    description: 'Очередь работ школьников, проверка по рубрикам и апелляции',
    icon: <ClipboardCheck size={20} strokeWidth={1.75} aria-hidden="true" />,
    tone: 'indigo',
  },
  groups: {
    description: 'Учебные классы, успеваемость школьников и заметки кураторов',
    icon: <Users size={20} strokeWidth={1.75} aria-hidden="true" />,
    tone: 'sky',
  },
  admissions: {
    description: 'Специальности СПО, конкурсные заявки и решения приёмной комиссии',
    icon: <GraduationCap size={20} strokeWidth={1.75} aria-hidden="true" />,
    tone: 'amber',
  },
  analytics: {
    description: 'Воронка профпроб, активность школьников и динамика набора',
    icon: <ChartNoAxesColumn size={20} strokeWidth={1.75} aria-hidden="true" />,
    tone: 'blue',
  },
};

export function PendingVerification() {
  return (
    <Card>
      <EmptyState
        title="Организация на проверке"
        description="Заявка отправлена. Кабинет откроется после одобрения организации оператором платформы."
      />
    </Card>
  );
}

export function OrgDashboardPage() {
  const session = useAuthStore((state) => state.session);
  const subRoles = session?.user.orgSubRoles ?? [];
  const displaySubRole = subRoles.length === 1 ? subRoles[0] : undefined;
  const orgId = session?.user.organizationId;
  const demo = session?.source === 'mock';
  const query = useQuery({
    queryKey: ['org-dashboard', orgId, session?.user.id],
    queryFn: ({ signal }) => {
      if (!orgId) throw new Error('В профиле отсутствует организация');
      return orgDashboardRepository.get(orgId, signal);
    },
    enabled: !demo && Boolean(orgId),
    retry: false,
  });
  const data = demo ? demoDashboard : query.data;
  const nav = getVisibleWebNav('ORGANIZATION', subRoles).filter(
    ({ id }) => id !== 'dashboard' && id !== 'settings',
  );

  const priorities = data
    ? [
        {
          href: '/org/reviews',
          label: 'Проверить работы',
          hint: 'Ожидают оценки по критериям',
          count: data.pendingReviews,
          tone: 'indigo' as const,
          icon: <ClipboardCheck size={18} strokeWidth={1.8} aria-hidden="true" />,
          allowed: hasPermission('ORGANIZATION', subRoles, 'org:review_submissions'),
        },
        {
          href: '/org/admissions',
          label: 'Рассмотреть заявки на поступление',
          hint: 'Новые обращения абитуриентов СПО',
          count: data.admissionApplications,
          tone: 'amber' as const,
          icon: <GraduationCap size={18} strokeWidth={1.8} aria-hidden="true" />,
          allowed: hasPermission('ORGANIZATION', subRoles, 'org:manage_admissions'),
        },
      ].filter(({ count, allowed }) => allowed && count > 0)
    : [];

  const subRoleTitle = displaySubRole ? subRoleNames[displaySubRole] : 'Кабинет организации';
  const subRoleDescription = displaySubRole
    ? subRoleDescriptions[displaySubRole]
    : 'Единое рабочее пространство образовательной организации ГУАП';
  const primaryCta = displaySubRole ? subRolePrimaryCta[displaySubRole] : null;
  const totalPriorityCount = priorities.reduce((sum, item) => sum + item.count, 0);

  function getModuleBadge(id: string): string | null {
    if (!data) return null;
    if (id === 'reviews' && data.pendingReviews > 0) return `${data.pendingReviews} в очереди`;
    if (id === 'courses' && data.publishedTrials > 0) return `${data.publishedTrials} активны`;
    if (id === 'admissions' && data.admissionApplications > 0)
      return `${data.admissionApplications} заявок`;
    if (id === 'groups' && data.activeStudents > 0) return `${data.activeStudents} уч.`;
    return null;
  }

  return (
    <div className="org-dashboard">
      <div className="org-bento-hero">
        <header
          className="org-showcase"
          data-subrole={displaySubRole ?? (subRoles.length === 0 ? 'pending' : undefined)}
        >
          <AerospaceBannerArt variant="org" subRole={displaySubRole} />
          <div className="org-showcase-inner">
            <div className="org-showcase-top">
              <span className="org-showcase-role">
                <span className="org-showcase-role-dot" aria-hidden="true" />
                <span>{subRoleTitle}</span>
              </span>
              <div className="org-dashboard-hero-actions">
                <Badge tone="success">
                  <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Организация подтверждена</span>
                </Badge>
                {demo && <span className="org-showcase-demo-tag">Демо-данные</span>}
              </div>
            </div>

            <div className="org-showcase-copy">
              <h1>{data?.organization.fullName ?? 'Кабинет организации'}</h1>
              <p>{subRoleDescription}</p>
            </div>

            <div className="org-showcase-cta-row">
              {primaryCta && (
                <Link to={primaryCta.href} className="org-showcase-primary-btn">
                  <span>{primaryCta.label}</span>
                  <ArrowUpRight size={17} strokeWidth={2} aria-hidden="true" />
                </Link>
              )}
              <Link to="/org/profile" className="org-showcase-ghost-btn">
                <span>Настройки кабинета</span>
                <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </header>

        {data && (
          <aside className="org-priority-wing" aria-label="Приоритетные действия">
            <div className="org-priority-head">
              <h2 className="org-section-title">Приоритетные действия</h2>
              <span
                className="org-priority-pill"
                data-empty={totalPriorityCount === 0 ? 'true' : undefined}
              >
                {totalPriorityCount > 0 ? `${totalPriorityCount} в работе` : 'Всё разобрано'}
              </span>
            </div>

            {priorities.length ? (
              <ul className="org-priority-list">
                {priorities.map(({ href, label, hint, count, tone, icon }) => (
                  <li key={href}>
                    <Link to={href} className="org-priority-item" data-tone={tone}>
                      <span className="org-priority-icon">{icon}</span>
                      <span className="org-priority-copy">
                        <strong>
                          {label} · {count}
                        </strong>
                        <span>{hint}</span>
                      </span>
                      <ArrowRight
                        size={16}
                        strokeWidth={1.8}
                        className="org-priority-arrow"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="org-priority-empty">
                <CheckCircle2 size={22} strokeWidth={1.75} aria-hidden="true" />
                <p className="org-section-muted">Для вашей подроли сейчас нет срочных действий</p>
              </div>
            )}

            <div className="org-priority-footer">
              <div>
                <span>Активные школьники</span>
                <strong>{data.activeStudents}</strong>
              </div>
              <div>
                <span>Профпроб открыто</span>
                <strong>{data.publishedTrials}</strong>
              </div>
            </div>
          </aside>
        )}
      </div>

      {(!orgId || query.isError) && !demo && (
        <ErrorState
          title="Сводка недоступна"
          description={
            orgId
              ? 'Не удалось получить показатели организации'
              : 'В профиле отсутствует организация'
          }
          onRetry={orgId ? () => void query.refetch() : undefined}
        />
      )}
      {!demo && orgId && query.isPending && !query.isError && <Skeleton />}

      {data && (
        <section aria-label="Показатели организации" className="org-dashboard-kpi">
          <article className="org-kpi-card" data-tone="blue">
            <div className="org-kpi-top">
              <span className="org-kpi-icon">
                <Users size={18} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="org-kpi-tag">Активность</span>
            </div>
            <dl className="org-kpi-dl">
              <dd className="org-kpi-value">{data.activeStudents}</dd>
              <dt className="org-kpi-label">Активные школьники в профпробах</dt>
              <dd className="org-kpi-detail">Проходят задания на платформе</dd>
            </dl>
          </article>

          <article className="org-kpi-card" data-tone="indigo">
            <div className="org-kpi-top">
              <span className="org-kpi-icon">
                <ClipboardCheck size={18} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="org-kpi-tag">Проверка</span>
            </div>
            <dl className="org-kpi-dl">
              <dd className="org-kpi-value">{data.pendingReviews}</dd>
              <dt className="org-kpi-label">Работы на проверке</dt>
              <dd className="org-kpi-detail">
                {data.pendingReviews > 0 ? 'Ожидают оценки преподавателя' : 'Все работы проверены'}
              </dd>
            </dl>
          </article>

          <article className="org-kpi-card" data-tone="teal">
            <div className="org-kpi-top">
              <span className="org-kpi-icon">
                <BookOpen size={18} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="org-kpi-tag">Каталог</span>
            </div>
            <dl className="org-kpi-dl">
              <dd className="org-kpi-value">{data.publishedTrials}</dd>
              <dt className="org-kpi-label">Опубликованные профпробы</dt>
              <dd className="org-kpi-detail">Доступны школьникам 8–11 классов</dd>
            </dl>
          </article>

          <article className="org-kpi-card" data-tone="amber">
            <div className="org-kpi-top">
              <span className="org-kpi-icon">
                <GraduationCap size={18} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="org-kpi-tag">Приём 2026</span>
            </div>
            <dl className="org-kpi-dl">
              <dd className="org-kpi-value">{data.admissionApplications}</dd>
              <dt className="org-kpi-label">Заявки на поступление</dt>
              <dd className="org-kpi-detail">Ожидают решения</dd>
            </dl>
          </article>
        </section>
      )}

      <section className="org-modules-section" aria-labelledby="org-modules-heading">
        <div className="org-modules-head">
          <div>
            <h2 id="org-modules-heading" className="org-section-title">
              Быстрые переходы
            </h2>
            <p className="org-modules-subtitle">Разделы, доступные для роли «{subRoleTitle}»</p>
          </div>
          <span className="org-modules-count">{nav.length} разделов</span>
        </div>

        <ul className="org-modules-grid">
          {nav.map(({ id, href, label }) => {
            const meta = moduleMeta[id] ?? {
              description: 'Перейти в рабочий раздел организации',
              icon: <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />,
              tone: 'blue',
            };
            const liveBadge = getModuleBadge(id);
            return (
              <li key={href}>
                <Link to={href} className="org-module-card" data-tone={meta.tone}>
                  <div className="org-module-top">
                    <span className="org-module-icon">{meta.icon}</span>
                    {liveBadge ? (
                      <span className="org-module-badge">{liveBadge}</span>
                    ) : (
                      <ArrowUpRight
                        size={17}
                        strokeWidth={1.8}
                        className="org-module-arrow"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="org-module-body">
                    <strong>{label}</strong>
                    <p>{meta.description}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
