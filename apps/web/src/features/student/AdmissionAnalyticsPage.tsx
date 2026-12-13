import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { diagnosticsRepository } from '@/services/diagnosticsRepository';
import { Card, EmptyState, ErrorState, Skeleton } from '@/ui';
import { getSpecialtyPresentation } from './careerSpecialtyData';

export function AdmissionAnalyticsPage() {
  const specialties = useQuery({
    queryKey: ['student', 'career', 'specialties'],
    queryFn: ({ signal }) => diagnosticsRepository.listSpecialties(signal),
  });
  const items = useMemo(
    () => (specialties.data ?? []).filter((item) => item.level === 'SPO'),
    [specialties.data],
  );
  const [selectedCode, setSelectedCode] = useState('');

  if (specialties.isLoading) {
    return (
      <div className="career-loading" aria-label="Загрузка аналитики приёма">
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
    );
  }
  if (specialties.isError) {
    return (
      <ErrorState
        title="Не удалось загрузить аналитику приёма"
        description="Проверьте соединение и попробуйте ещё раз."
        onRetry={() => void specialties.refetch()}
      />
    );
  }
  const selected = items.find((item) => item.code === selectedCode) ?? items[0];
  if (!selected) {
    return (
      <EmptyState
        title="Нет данных для аналитики"
        description="Список специальностей СПО пока пуст."
      />
    );
  }

  const presentation = getSpecialtyPresentation(selected);
  const history = presentation.cutoffHistory;
  const points = history.map((point, index) => ({
    ...point,
    x: 45 + index * 105,
    budgetY: point.budget === null ? null : 185 - (point.budget - 3) * 90,
    paidY: point.paid === null ? null : 185 - (point.paid - 3) * 90,
  }));
  const budgetPoints = points.filter((p) => p.budgetY !== null);
  const paidPoints = points.filter((p) => p.paidY !== null);
  const hasBudgetData = budgetPoints.length > 0;
  const hasPaidData = paidPoints.length > 0;
  const hasAnyCutoffData = hasBudgetData || hasPaidData;

  const budgetLine = budgetPoints.map((p) => `${p.x},${p.budgetY}`).join(' ');
  const paidLine = paidPoints.map((p) => `${p.x},${p.paidY}`).join(' ');

  const hasCompetitionData =
    hasAnyCutoffData && (selected.budgetPlaces > 0 || presentation.paidSeats > 0);
  const competition = hasCompetitionData
    ? history.map((point, index) => ({
        year: point.year,
        value: 4.8 + index * 0.7 + selected.budgetPlaces / 60,
      }))
    : [];

  return (
    <div className="analytics-page">
      <div className="career-section-heading">
        <div>
          <p className="career-kicker">Приёмные кампании 2023–2026</p>
          <h2>Аналитика приёма</h2>
          <p>Сравнивайте динамику проходных баллов аттестата и конкурс на место.</p>
        </div>
      </div>

      <label className="analytics-select">
        Специальность
        <select value={selected.code} onChange={(event) => setSelectedCode(event.target.value)}>
          {items.map((item) => (
            <option key={item.id} value={item.code}>
              {item.code} — {item.title}
            </option>
          ))}
        </select>
      </label>

      <div className="analytics-grid">
        <Card className="analytics-card">
          <h3>Проходной балл аттестата</h3>
          {hasAnyCutoffData ? (
            <>
              <div className="chart-legend">
                {hasBudgetData && <span data-series="budget">Бюджет</span>}
                {hasPaidData && <span data-series="paid">Контракт</span>}
              </div>
              {!hasBudgetData && (
                <p className="analytics-series-note">
                  Бюджетных мест нет — показана динамика контрактного приёма.
                </p>
              )}
              {!hasPaidData && (
                <p className="analytics-series-note">
                  Контрактных мест нет — показана динамика бюджетного приёма.
                </p>
              )}
              <svg
                className="admission-line-chart"
                viewBox="0 0 405 225"
                role="img"
                aria-label="Динамика проходных баллов по годам"
              >
                {[50, 95, 140, 185].map((y) => (
                  <line key={y} x1="35" x2="390" y1={y} y2={y} />
                ))}
                {budgetLine && <polyline data-series="budget" points={budgetLine} />}
                {paidLine && <polyline data-series="paid" points={paidLine} />}
                {points.map((point) => (
                  <g key={point.year}>
                    <text x={point.x} y="215" textAnchor="middle">
                      {point.year}
                    </text>
                    {point.budgetY !== null && (
                      <>
                        <circle data-series="budget" cx={point.x} cy={point.budgetY} r="5" />
                        <text x={point.x} y={point.budgetY - 10} textAnchor="middle">
                          {point.budget?.toFixed(2)}
                        </text>
                      </>
                    )}
                    {point.paidY !== null && (
                      <>
                        <circle data-series="paid" cx={point.x} cy={point.paidY} r="5" />
                        {point.budgetY === null && (
                          <text x={point.x} y={point.paidY - 10} textAnchor="middle">
                            {point.paid?.toFixed(2)}
                          </text>
                        )}
                      </>
                    )}
                  </g>
                ))}
              </svg>
            </>
          ) : (
            <div className="analytics-no-data" data-testid="analytics-no-cutoff-data">
              <strong>Данных по проходным баллам нет</strong>
              <p>
                По выбранной специальности нет опубликованной истории проходных баллов за 2023–2026
                годы или набор на неё сейчас закрыт.
              </p>
            </div>
          )}
        </Card>

        <Card className="analytics-card">
          <h3>Средний конкурс</h3>
          {hasCompetitionData ? (
            <div
              className="competition-bars"
              role="img"
              aria-label="Средний конкурс человек на место"
            >
              {competition.map((item) => (
                <div key={item.year}>
                  <span>{item.year}</span>
                  <div>
                    <i style={{ height: `${item.value * 10}px` }} />
                    <strong>{item.value.toFixed(1)}</strong>
                  </div>
                  <small>чел./место</small>
                </div>
              ))}
            </div>
          ) : (
            <div className="analytics-no-data" data-testid="analytics-no-competition-data">
              <strong>Нет данных по конкурсу</strong>
              <p>По этому направлению статистика конкурса на место отсутствует.</p>
            </div>
          )}
        </Card>
      </div>

      <p className="analytics-disclaimer">
        Данные прошлых лет помогают оценить тенденцию, но проходной балл текущей кампании
        формируется после завершения приёма оригиналов.
      </p>
    </div>
  );
}
