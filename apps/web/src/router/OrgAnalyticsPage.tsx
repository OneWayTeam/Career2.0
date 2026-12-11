import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { orgAnalyticsRepository, type AnalyticsPeriod } from '@/services/orgAnalyticsRepository';
import { useAuthStore } from '@/store/authStore';
import { Card, EmptyState, ErrorState, ProgressBar, SegmentedTabs, Skeleton, StatTile } from '@/ui';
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
  const { session, activeOrgSubRole } = useAuthStore();
  const orgId = session?.user.organizationId;
  const allowed = activeOrgSubRole === 'ORG_ADMIN' || activeOrgSubRole === 'ADMISSIONS_CAREER';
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

  return (
    <section className="org-analytics-stack">
      <OrgPageBanner
        art="analytics"
        kicker="Сводные показатели · Воронка профориентации"
        title="Аналитика профориентации школьников"
        description="Динамика прохождения профпроб, интерес к специальностям СПО и конверсия в заявки на поступление"
      />
      {!enabled ? (
        <EmptyState
          title="Аналитика недоступна"
          description="Войдите под аккаунтом приёмной комиссии или администратора организации."
        />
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
            <ErrorState
              title="Не удалось загрузить аналитику"
              description="Проверьте соединение и попробуйте ещё раз."
              onRetry={() => void query.refetch()}
            />
          )}
          {data && (
            <>
              <div className="org-analytics-kpi">
                <StatTile
                  label="Школьники в профориентации"
                  value={number.format(data.kpi.totalStudents)}
                />
                <StatTile
                  label="Завершили профпробы"
                  value={number.format(data.kpi.completedStudents)}
                />
                <StatTile
                  label="Выбрали специальность СПО"
                  value={number.format(data.kpi.selectedSpecialty)}
                />
                <StatTile
                  label="Конверсия в заявку"
                  value={data.kpi.totalStudents ? percent(data.kpi.conversionPercent) : '—'}
                />
              </div>
              <div className="org-analytics-bento">
                <Card className="org-analytics-panel">
                  <h2>Интерес к специальностям СПО</h2>
                  {data.specialties.length ? (
                    <ul className="org-analytics-bars">
                      {data.specialties.map(({ id, code, title, count }) => (
                        <li key={id}>
                          <span>
                            {code} · {title}
                          </span>
                          <strong>{number.format(count)}</strong>
                          <div aria-hidden="true">
                            <ProgressBar
                              label={`${code} · ${title}`}
                              max={maxInterest}
                              value={count}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>Нет активных специальностей СПО.</p>
                  )}
                </Card>
                <Card className="org-analytics-panel">
                  <h2>Результаты профпроб</h2>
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
                          <th scope="col">Средний балл практики, % от максимума</th>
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
                  <p>Нет профпроб для отчёта.</p>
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
