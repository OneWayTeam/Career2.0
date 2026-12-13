import { useQuery } from '@tanstack/react-query';
import { BarChart3, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { diagnosticsRepository } from '@/services/diagnosticsRepository';
import { Card } from '@/ui';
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
  const selected = items.find((item) => item.code === selectedCode) ?? items[0];
  if (!selected) return <p>Данные аналитики загружаются…</p>;
  const history = getSpecialtyPresentation(selected).cutoffHistory;
  const points = history.map((point, index) => ({
    ...point,
    x: 45 + index * 105,
    budgetY: point.budget === null ? null : 185 - (point.budget - 3) * 90,
    paidY: point.paid === null ? null : 185 - (point.paid - 3) * 90,
  }));
  const budgetLine = points
    .filter((p) => p.budgetY !== null)
    .map((p) => `${p.x},${p.budgetY}`)
    .join(' ');
  const paidLine = points
    .filter((p) => p.paidY !== null)
    .map((p) => `${p.x},${p.paidY}`)
    .join(' ');
  const competition = history.map((point, index) => ({
    year: point.year,
    value: 4.8 + index * 0.7 + selected.budgetPlaces / 60,
  }));

  return (
    <div className="analytics-page">
      <div className="career-section-heading">
        <div>
          <p className="career-kicker">Приёмные кампании 2023–2026</p>
          <h2>Аналитика приёма</h2>
          <p>Сравнивайте динамику проходных баллов аттестата и конкурс на место.</p>
        </div>
        <TrendingUp size={30} />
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
        <Card>
          <h3>Проходной балл аттестата</h3>
          <div className="chart-legend">
            <span data-series="budget">Бюджет</span>
            <span data-series="paid">Контракт</span>
          </div>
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
                  <circle data-series="paid" cx={point.x} cy={point.paidY} r="5" />
                )}
              </g>
            ))}
          </svg>
        </Card>
        <Card>
          <h3>
            <BarChart3 size={19} /> Средний конкурс
          </h3>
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
        </Card>
      </div>
      <p className="analytics-disclaimer">
        Данные прошлых лет помогают оценить тенденцию, но проходной балл текущей кампании
        формируется после завершения приёма оригиналов.
      </p>
    </div>
  );
}
