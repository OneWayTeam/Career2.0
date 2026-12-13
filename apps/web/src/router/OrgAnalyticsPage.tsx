import { hasPermission } from '@career-nav/domain';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Compass, TrendingUp, Users } from 'lucide-react';
import { useState } from 'react';
import { orgAnalyticsRepository, type AnalyticsPeriod } from '@/services/orgAnalyticsRepository';
import { useAuthStore } from '@/store/authStore';
import { Card, EmptyState, ErrorState, SegmentedTabs, Skeleton } from '@/ui';
import { OrgPageBanner } from './OrgPageBanner';
import './org-analytics.css';

const periods = [
  { value: 'MONTH', label: 'Месяц' },
  { value: 'QUARTER', label: 'Квартал' },
  { value: 'YEAR', label: 'Учебный год' },
] as const;
const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeZone: 'Europe/Moscow' });
const percent = (value: number) => `${number.format(value)} %`;

export function OrgAnalyticsPage() {
  const session = useAuthStore((state) => state.session);
  const orgId = session?.user.organizationId;
  const allowed = hasPermission('ORGANIZATION', session?.user.orgSubRoles, 'org:read_admissions');
  const enabled = Boolean(orgId) && allowed && session?.source === 'api';
  const [period, setPeriod] = useState<AnalyticsPeriod>('MONTH');
  const query = useQuery({
    queryKey: ['org-school-analytics', orgId, session?.user.id, period],
    queryFn: ({ signal }) => orgAnalyticsRepository.get(orgId ?? '', period, signal),
    enabled,
    retry: false,
  });
  const data = query.data;
  const maxInterest = Math.max(1, ...(data?.specialties.map(({ count }) => count) ?? []));

  const funnelTotal = Math.max(1, data?.kpi.totalStudents ?? 0);
  const funnelSteps = data
    ? [
        {
          label: 'Этап 1 · Охват',
          value: number.format(data.kpi.totalStudents),
          pct: data.kpi.totalStudents > 0 ? 100 : 0,
        },
        {
          label: 'Этап 2 · Выбор СПО',
          value: number.format(data.kpi.selectedSpecialty),
          pct: Math.min(100, Math.round((data.kpi.selectedSpecialty / funnelTotal) * 100)),
        },
        {
          label: 'Этап 3 · Профпробы',
          value: number.format(data.kpi.completedStudents),
          pct: Math.min(100, Math.round((data.kpi.completedStudents / funnelTotal) * 100)),
        },
        {
          label: 'Этап 4 · Заявки',
          value: data.kpi.totalStudents ? percent(data.kpi.conversionPercent) : '—',
          pct: data.kpi.totalStudents ? Math.min(100, Math.round(data.kpi.conversionPercent)) : 0,
        },
      ]
    : [];

  return (
    <section className="org-analytics-stack">
      <OrgPageBanner
        kicker="Сводные показатели · Воронка профориентации"
        title="Аналитика профориентации школьников"
        description="Динамика прохождения профпроб, интерес к специальностям СПО и конверсия в заявки на поступление"
      />

      {!enabled ? (
        <Card>
          <EmptyState
            title="Аналитика недоступна"
            description="Войдите под аккаунтом приёмной комиссии или администратора организации."
          />
        </Card>
      ) : (
        <>
          <div className="org-analytics-toolbar">
            <SegmentedTabs
              label="Период аналитики"
              value={period}
              tabs={periods}
              onChange={(value) => {
                const next = periods.find((item) => item.value === value);
                if (next) setPeriod(next.value);
              }}
            />
            {data && (
              <p className="org-analytics-range">
                {date.format(new Date(data.range.from))} — {date.format(new Date(data.range.to))}
              </p>
            )}
          </div>

          {query.isPending && (
            <div aria-busy="true" aria-label="Загрузка аналитики">
              <Skeleton variant="block" />
            </div>
          )}
          {query.isError && (
            <Card>
              <ErrorState
                title="Не удалось загрузить аналитику"
                description="Проверьте соединение и попробуйте ещё раз."
                onRetry={() => void query.refetch()}
              />
            </Card>
          )}

          {data && (
            <>
              <div className="org-analytics-kpi">
                <article className="org-kpi-card">
                  <div className="org-kpi-top">
                    <span className="org-kpi-icon">
                      <Users size={18} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="org-kpi-tag">Охват</span>
                  </div>
                  <dl className="org-kpi-dl">
                    <dd className="org-kpi-value">{number.format(data.kpi.totalStudents)}</dd>
                    <dt className="org-kpi-label">Школьники в профориентации</dt>
                  </dl>
                </article>

                <article className="org-kpi-card">
                  <div className="org-kpi-top">
                    <span className="org-kpi-icon">
                      <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="org-kpi-tag">Практика</span>
                  </div>
                  <dl className="org-kpi-dl">
                    <dd className="org-kpi-value">{number.format(data.kpi.completedStudents)}</dd>
                    <dt className="org-kpi-label">Завершили профпробы</dt>
                  </dl>
                </article>

                <article className="org-kpi-card">
                  <div className="org-kpi-top">
                    <span className="org-kpi-icon">
                      <Compass size={18} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="org-kpi-tag">Выбор СПО</span>
                  </div>
                  <dl className="org-kpi-dl">
                    <dd className="org-kpi-value">{number.format(data.kpi.selectedSpecialty)}</dd>
                    <dt className="org-kpi-label">Выбрали специальность СПО</dt>
                  </dl>
                </article>

                <article className="org-kpi-card">
                  <div className="org-kpi-top">
                    <span className="org-kpi-icon">
                      <TrendingUp size={18} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="org-kpi-tag">Воронка</span>
                  </div>
                  <dl className="org-kpi-dl">
                    <dd className="org-kpi-value">
                      {data.kpi.totalStudents ? percent(data.kpi.conversionPercent) : '—'}
                    </dd>
                    <dt className="org-kpi-label">Конверсия в заявку</dt>
                  </dl>
                </article>
              </div>

              <Card className="org-analytics-funnel-card">
                <div className="org-analytics-panel-head">
                  <h2>Воронка профориентации</h2>
                  <span className="org-analytics-panel-meta">Этапы пути абитуриента</span>
                </div>
                <div className="org-funnel-grid">
                  {funnelSteps.map((step) => (
                    <div key={step.label} className="org-funnel-step">
                      <div className="org-funnel-head">
                        <span>{step.label}</span>
                        <strong>{step.value}</strong>
                      </div>
                      <div className="org-aero-bar-track" aria-hidden="true">
                        <div
                          className="org-aero-bar-fill"
                          style={{ inlineSize: `${step.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="org-analytics-bento">
                <Card className="org-analytics-panel">
                  <div className="org-analytics-panel-head">
                    <h2>Интерес к специальностям СПО</h2>
                    <span className="org-analytics-panel-meta">
                      {data.specialties.length} направлений
                    </span>
                  </div>
                  {data.specialties.length ? (
                    <ul className="org-analytics-bars">
                      {data.specialties.map(({ id, code, title, count }) => {
                        const width = Math.round((count / maxInterest) * 100);
                        return (
                          <li key={id}>
                            <span className="org-analytics-spec-title">
                              <span className="org-analytics-spec-code">{code}</span>
                              <span>{title}</span>
                            </span>
                            <strong>{number.format(count)}</strong>
                            <div className="org-aero-bar-track" aria-hidden="true">
                              <div
                                className="org-aero-bar-fill"
                                style={{ inlineSize: `${width}%` }}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="org-student-empty">Нет активных специальностей СПО.</p>
                  )}
                </Card>

                <Card className="org-analytics-panel">
                  <div className="org-analytics-panel-head">
                    <h2>Результаты профпроб</h2>
                    <span className="org-analytics-panel-meta">
                      {data.trials.length} программ
                    </span>
                  </div>
                  {data.trials.length ? (
                    <div
                      className="org-analytics-table"
                      tabIndex={0}
                      role="region"
                      aria-label="Таблица результатов профпроб"
                    >
                      <table>
                        <thead>
                          <tr>
                            <th scope="col">Профпроба</th>
                            <th scope="col">Формат</th>
                            <th scope="col">Участники</th>
                            <th scope="col">Завершили</th>
                            <th scope="col">Средний балл</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.trials.map((trial) => (
                            <tr key={trial.id}>
                              <th scope="row">{trial.title}</th>
                              <td>{trial.deliveryFormat === 'ONLINE' ? 'Онлайн' : 'Офлайн'}</td>
                              <td>{number.format(trial.participants)}</td>
                              <td>{trial.participants ? percent(trial.completionPercent) : '—'}</td>
                              <td>
                                {trial.averageScorePercent === null
                                  ? '—'
                                  : percent(trial.averageScorePercent)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="org-student-empty">Нет профпроб для отчёта.</p>
                  )}
                </Card>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
