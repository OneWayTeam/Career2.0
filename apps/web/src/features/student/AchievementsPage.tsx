import type { AchievementType } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import { Award, BadgeCheck, FileCheck2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatShortDate,
  type StudentAchievementItem,
  studentQueryKeys,
  studentRepository,
} from '@/services/studentRepository';
import { Badge, Button, Card, EmptyState, ErrorState, ProgressBar, Skeleton } from '@/ui';
import './student.css';

export type AchievementFilter = 'all' | 'unlocked' | 'progress';

export function filterAchievements(
  items: readonly StudentAchievementItem[],
  filter: AchievementFilter,
): StudentAchievementItem[] {
  if (filter === 'unlocked') {
    return items.filter((item) => item.progressPercent >= 100);
  }
  if (filter === 'progress') {
    return items.filter((item) => item.progressPercent < 100);
  }
  return [...items];
}

const TYPE_LABELS: Record<AchievementType, string> = {
  CERTIFICATE: 'Сертификат',
  ROADMAP_BADGE: 'Маршрут',
  DIAGNOSTIC_MILESTONE: 'Диагностика',
};

function AchievementIcon({ type }: { type: AchievementType }) {
  switch (type) {
    case 'CERTIFICATE':
      return <FileCheck2 size={20} strokeWidth={1.75} aria-hidden="true" />;
    case 'ROADMAP_BADGE':
      return <BadgeCheck size={20} strokeWidth={1.75} aria-hidden="true" />;
    case 'DIAGNOSTIC_MILESTONE':
      return <Award size={20} strokeWidth={1.75} aria-hidden="true" />;
  }
}

function AchievementsSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <Skeleton variant="line" />
      <Skeleton variant="block" />
      <Skeleton variant="block" />
    </div>
  );
}

export function AchievementsPage() {
  const [filter, setFilter] = useState<AchievementFilter>('all');

  const achievementsQuery = useQuery({
    queryKey: studentQueryKeys.achievements,
    queryFn: ({ signal }) => studentRepository.getAchievements(signal),
    retry: false,
  });

  const items = useMemo(
    () => achievementsQuery.data?.achievements ?? [],
    [achievementsQuery.data?.achievements],
  );
  const certificates = useMemo(
    () => achievementsQuery.data?.certificates ?? [],
    [achievementsQuery.data?.certificates],
  );
  const unlockedCount = useMemo(
    () => items.filter((item) => item.progressPercent >= 100).length,
    [items],
  );
  const inProgressCount = items.length - unlockedCount;
  const visibleItems = useMemo(() => filterAchievements(items, filter), [filter, items]);

  if (achievementsQuery.isPending) {
    return <AchievementsSkeleton />;
  }

  if (achievementsQuery.isError || !achievementsQuery.data) {
    return (
      <div className="student-workspace">
        <Card>
          <ErrorState
            title="Не удалось загрузить достижения"
            description="Повторите попытку, чтобы увидеть открытые награды и сертификаты профпроб"
            onRetry={() => void achievementsQuery.refetch()}
          />
        </Card>
      </div>
    );
  }

  const totalCount = items.length;
  const summaryPercent = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  const filterOptions: ReadonlyArray<{
    value: AchievementFilter;
    label: string;
    count: number;
  }> = [
    { value: 'all', label: 'Все', count: totalCount },
    { value: 'unlocked', label: 'Получены', count: unlockedCount },
    { value: 'progress', label: 'В процессе', count: inProgressCount },
  ];

  return (
    <div className="student-workspace">
      <header className="student-page-head">
        <div>
          <h1>Достижения и сертификаты</h1>
          <p className="student-page-subtitle">
            Награды за этапы маршрута и сертификаты пройденных профпроб Колледжа ГУАП
          </p>
        </div>
      </header>

      <Card className="student-achievements-summary">
        <div className="student-achievements-summary-row">
          <strong className="student-achievements-summary-count">
            Открыто {unlockedCount} из {totalCount}
          </strong>
          <span className="student-achievements-summary-xp">
            {achievementsQuery.data.xp} XP · Уровень {achievementsQuery.data.level}
          </span>
        </div>
        <ProgressBar label="Прогресс открытых достижений" value={summaryPercent} max={100} />
      </Card>

      <section className="student-section" aria-labelledby="student-achievements-list-heading">
        <div className="student-section-head">
          <h2 id="student-achievements-list-heading">Награды траектории</h2>
          <div role="group" aria-label="Фильтр достижений" className="ui-filter-chips">
            {filterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => setFilter(option.value)}
              >
                {option.label} ({option.count})
              </button>
            ))}
          </div>
        </div>

        {visibleItems.length === 0 ? (
          <Card>
            <EmptyState
              title="Достижений в этой категории нет"
              description="Завершайте этапы маршрута и профессиональные пробы, чтобы открывать новые награды"
              action={
                <Button variant="secondary" onClick={() => setFilter('all')}>
                  Показать все
                </Button>
              }
            />
          </Card>
        ) : (
          <ul className="student-achievement-list" aria-label="Список достижений">
            {visibleItems.map((item) => {
              const unlocked = item.progressPercent >= 100;
              return (
                <li key={item.id} className="student-achievement-row">
                  <span
                    className={`student-achievement-icon ${unlocked ? 'student-achievement-icon--unlocked' : ''}`}
                  >
                    <AchievementIcon type={item.type} />
                  </span>

                  <div className="student-achievement-body">
                    <div className="student-achievement-head">
                      <strong>{item.title}</strong>
                      {item.xpBonus > 0 && (
                        <span className="student-achievement-xp">+{item.xpBonus} XP</span>
                      )}
                    </div>
                    <p className="student-achievement-subtitle">{item.subtitle}</p>

                    {unlocked ? (
                      <div className="student-achievement-meta">
                        <Badge tone="success">Получено</Badge>
                        {item.earnedAt && (
                          <span className="student-tabular">{formatShortDate(item.earnedAt)}</span>
                        )}
                        <span>
                          {TYPE_LABELS[item.type]} · {item.issuedBy}
                        </span>
                      </div>
                    ) : (
                      <div className="student-achievement-progress">
                        <div className="student-achievement-progress-head">
                          <span>{TYPE_LABELS[item.type]}</span>
                          <span>{item.progressPercent}%</span>
                        </div>
                        <ProgressBar
                          label={`Прогресс достижения «${item.title}»`}
                          value={item.progressPercent}
                          max={100}
                        />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="student-section" aria-labelledby="student-certificates-heading">
        <div className="student-section-head">
          <h2 id="student-certificates-heading">Сертификаты за пройденные профпробы</h2>
        </div>

        {certificates.length === 0 ? (
          <Card variant="subtle">
            <EmptyState
              title="Сертификатов пока нет"
              description="Завершите онлайн-профпробу Колледжа ГУАП, чтобы получить подтверждённый сертификат"
            />
          </Card>
        ) : (
          <div className="student-certificates-grid">
            {certificates.map((certificate) => (
              <Card key={certificate.id} className="student-certificate-card">
                <div className="student-certificate-top">
                  <h3 className="student-certificate-title">{certificate.trialTitle}</h3>
                  <Badge tone="brand">
                    <span className="student-tabular">{certificate.certificateNumber}</span>
                  </Badge>
                </div>
                <div className="student-certificate-meta">
                  <span>{certificate.organizationName}</span>
                  <span>Выдан {formatShortDate(certificate.issuedAt)}</span>
                  {certificate.scorePercent !== undefined && (
                    <span>Результат: {certificate.scorePercent}%</span>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
