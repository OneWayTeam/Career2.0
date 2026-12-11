import { getVisibleWebNav, hasPermission } from '@career-nav/domain';
import type { OrgSubRole } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { demoDashboard, orgDashboardRepository } from '@/services/orgDashboardRepository';
import { useAuthStore } from '@/store/authStore';
import {
  AerospaceBannerArt,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
  StatTile,
} from '@/ui';
import { subRoleNames } from './roles';

const subRoleDescriptions: Record<OrgSubRole, string> = {
  ORG_ADMIN: 'Управление организацией, сотрудниками, профпробами, заявками и аналитикой',
  METHODIST: 'Конструктор курсов, практических заданий, критериев оценки и учебных групп',
  TEACHER_REVIEWER: 'Проверка работ школьников, обратная связь по критериям и сопровождение групп',
  CURATOR: 'Сопровождение учебных групп, контроль прогресса школьников и заметки куратора',
  ADMISSIONS_CAREER: 'Справочник специальностей СПО, приём заявок на поступление и аналитика набора',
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
  const { session, activeOrgSubRole } = useAuthStore();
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
  const nav = getVisibleWebNav('ORGANIZATION', activeOrgSubRole).filter(
    ({ id }) => id !== 'dashboard' && id !== 'settings',
  );

  const priorities = data
    ? [
        {
          href: '/org/reviews',
          label: 'Проверить работы',
          count: data.pendingReviews,
          allowed: hasPermission('ORGANIZATION', activeOrgSubRole, 'org:review_submissions'),
        },
        {
          href: '/org/admissions',
          label: 'Рассмотреть заявки на поступление',
          count: data.admissionApplications,
          allowed: hasPermission('ORGANIZATION', activeOrgSubRole, 'org:manage_admissions'),
        },
      ].filter(({ count, allowed }) => allowed && count > 0)
    : [];

  const subRoleTitle = activeOrgSubRole ? subRoleNames[activeOrgSubRole] : 'Кабинет организации';
  const subRoleDescription = activeOrgSubRole
    ? subRoleDescriptions[activeOrgSubRole]
    : 'Единое рабочее пространство образовательной организации ГУАП';

  return (
    <div className="org-dashboard">
      <header className="org-showcase" data-subrole={activeOrgSubRole ?? 'pending'}>
        <AerospaceBannerArt variant="org" subRole={activeOrgSubRole} />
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
        </div>
      </header>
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
          <StatTile label="Активные школьники в профпробах" value={data.activeStudents} />
          <StatTile label="Работы на проверке" value={data.pendingReviews} />
          <StatTile label="Опубликованные профпробы" value={data.publishedTrials} />
          <StatTile
            label="Заявки на поступление"
            value={data.admissionApplications}
            detail="Ожидают решения"
          />
        </section>
      )}
      <Card>
        <h2 className="org-section-title">Быстрые переходы</h2>
        <ul className="org-dashboard-links">
          {nav.map(({ href, label }) => (
            <li key={href}>
              <Link to={href}>
                <span>{label}</span>
                <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      {data && (
        <Card>
          <h2 className="org-section-title">Приоритетные действия</h2>
          {priorities.length ? (
            <ul className="org-dashboard-links">
              {priorities.map(({ href, label, count }) => (
                <li key={href}>
                  <Link to={href}>
                    <span>
                      {label} · {count}
                    </span>
                    <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="org-section-muted">Для вашей подроли сейчас нет срочных действий</p>
          )}
        </Card>
      )}
    </div>
  );
}
