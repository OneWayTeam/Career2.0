import { getVisibleWebNav, hasPermission } from '@career-nav/domain';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { demoDashboard, orgDashboardRepository } from '@/services/orgDashboardRepository';
import { useAuthStore } from '@/store/authStore';
import { Badge, Card, EmptyState, ErrorState, HeroBanner, Skeleton, StatTile } from '@/ui';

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

  return (
    <div className="org-dashboard">
      <HeroBanner
        image="college"
        heading="h1"
        title={data?.organization.fullName ?? 'Кабинет организации'}
      >
        <div className="org-dashboard-hero-actions">
          <Badge tone="success">Организация подтверждена</Badge>
          {demo && <span>Демо-данные</span>}
        </div>
      </HeroBanner>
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
