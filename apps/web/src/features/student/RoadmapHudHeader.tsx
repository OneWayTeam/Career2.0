import type { RoadmapStep } from '@career-nav/shared-types';
import { Flame, Gauge, Trophy, Zap } from 'lucide-react';
import { Card, ProgressBar } from '@/ui';

export type RoadmapFilter = 'all' | 'active' | 'done';

export function filterRoadmapSteps(
  steps: readonly RoadmapStep[],
  filter: RoadmapFilter,
): RoadmapStep[] {
  const sorted = [...steps].sort((a, b) => a.order - b.order);
  if (filter === 'active') {
    return sorted.filter((step) => step.status === 'ACTIVE');
  }
  if (filter === 'done') {
    return sorted.filter((step) => step.status === 'COMPLETED');
  }
  return sorted;
}

interface RoadmapHudHeaderProps {
  streakDays: number;
  earnedXp: number;
  level: number;
  goalTitle: string;
  completedCount: number;
  activeCount: number;
  totalSteps: number;
  completionPercent: number;
  filter: RoadmapFilter;
  onFilterChange: (next: RoadmapFilter) => void;
}

export function RoadmapHudHeader({
  streakDays,
  earnedXp,
  level,
  goalTitle,
  completedCount,
  activeCount,
  totalSteps,
  completionPercent,
  filter,
  onFilterChange,
}: RoadmapHudHeaderProps) {
  const filterOptions: ReadonlyArray<{
    value: RoadmapFilter;
    label: string;
    count: number;
  }> = [
    { value: 'all', label: 'Все', count: totalSteps },
    { value: 'active', label: 'В работе', count: activeCount },
    { value: 'done', label: 'Завершено', count: completedCount },
  ];

  const altitudeKm = Math.round((completionPercent / 100) * 500);

  return (
    <>
      <section className="roadmap-hud" aria-label="Телеметрия маршрута" data-testid="roadmap-hud">
        <div className="roadmap-hud-cell">
          <span className="roadmap-hud-label">
            <Gauge size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Высота</span>
          </span>
          <span className="roadmap-hud-value">{altitudeKm} / 500 км</span>
        </div>

        <div className="roadmap-hud-cell">
          <span className="roadmap-hud-label">
            <Flame
              size={14}
              strokeWidth={1.5}
              className="roadmap-hud-icon--flame"
              aria-hidden="true"
            />
            <span>Серия</span>
          </span>
          <span className="roadmap-hud-value" data-testid="roadmap-streak-value">
            {streakDays} дн.
          </span>
        </div>

        <div className="roadmap-hud-cell">
          <span className="roadmap-hud-label">
            <Zap size={14} strokeWidth={1.5} className="roadmap-hud-icon--xp" aria-hidden="true" />
            <span>Опыт</span>
          </span>
          <span className="roadmap-hud-value" data-testid="roadmap-xp-value">
            {earnedXp} XP
          </span>
        </div>

        <div className="roadmap-hud-cell">
          <span className="roadmap-hud-label">
            <Trophy
              size={14}
              strokeWidth={1.5}
              className="roadmap-hud-icon--level"
              aria-hidden="true"
            />
            <span>Уровень</span>
          </span>
          <span className="roadmap-hud-value" data-testid="roadmap-level-value">
            Уровень {level}
          </span>
        </div>
      </section>

      <Card variant="goal" className="roadmap-chapter-card">
        <div className="roadmap-chapter-top">
          <div>
            <span className="roadmap-chapter-kicker">
              Этап 1 · Траектория поступления в Колледж ГУАП
            </span>
            <h2 className="roadmap-chapter-title">{goalTitle}</h2>
          </div>

          <div role="group" aria-label="Фильтр этапов маршрута" className="ui-filter-chips">
            {filterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => onFilterChange(option.value)}
              >
                {option.label} ({option.count})
              </button>
            ))}
          </div>
        </div>

        <div className="roadmap-chapter-progress">
          <div className="roadmap-chapter-progress-meta">
            <span>
              Пройдено этапов: {completedCount} из {totalSteps}
            </span>
            <span className="roadmap-chapter-percent" data-testid="roadmap-percent-value">
              {completionPercent}%
            </span>
          </div>
          <ProgressBar
            label={`Прогресс главы: выполнено ${completedCount} из ${totalSteps}`}
            value={completionPercent}
            max={100}
          />
        </div>
      </Card>
    </>
  );
}
