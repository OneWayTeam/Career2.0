import { ApiError } from '@career-nav/api-contracts';
import { useQuery } from '@tanstack/react-query';
import { Award, BookOpen, Calendar, Clock, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  formatParentDate,
  formatPassingConditions,
  formatSpecialtyAffiliation,
  formatSpecialtyLevel,
  type ParentChildOverview,
  type ParentRoadmapStep,
  type ParentTrialItem,
  parentDemoData,
  parentQueryKeys,
  parentRepository,
} from '@/services/parentRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { Button, Card, EmptyState, ErrorState, FilterChips, SegmentedTabs, Skeleton } from '@/ui';
import { ChildSwitcherBar } from './ChildSwitcherBar';
import { LinkChildModal } from './LinkChildModal';
import {
  ParentGpaScale,
  ParentProgressTrack,
  ParentStatusText,
} from './ParentVisuals';
import './parent.css';

type ProgressTab = 'roadmap' | 'diagnostics' | 'trials';
type TrialFilter = 'all' | 'enrolled';

const TRIAL_FILTER_OPTIONS = [
  { value: 'all', label: 'Все профпробы' },
  { value: 'enrolled', label: 'Начатые и завершённые' },
] as const;

function parseProgressTab(raw: string | null): ProgressTab {
  if (raw === 'diagnostics' || raw === 'trials') return raw;
  return 'roadmap';
}

function formatLessonsCount(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${count} уроков`;
  if (mod10 === 1) return `${count} урок`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} урока`;
  return `${count} уроков`;
}

function formatErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof ApiError) {
    if (cause.statusCode === 403 || cause.code === 'FORBIDDEN') {
      return 'Доступ к профилю ученика ограничен. Проверьте подключение профиля ребёнка в кабинете.';
    }
    if (cause.statusCode === 404 || cause.code === 'NOT_FOUND') {
      return 'Профиль ученика не найден или связь с ним была отозвана.';
    }
    if (cause.message.trim().length > 0) {
      return cause.message;
    }
  }
  return fallback;
}

function StepStatusLabel({ status }: { status: ParentRoadmapStep['status'] }) {
  if (status === 'COMPLETED') {
    return <ParentStatusText tone="success">Выполнено</ParentStatusText>;
  }
  if (status === 'ACTIVE') {
    return <ParentStatusText tone="brand">В работе</ParentStatusText>;
  }
  return <ParentStatusText tone="neutral">Следующий этап</ParentStatusText>;
}

function TrialStatusLabel({ status }: { status: ParentTrialItem['status'] }) {
  if (status === 'COMPLETED') {
    return <ParentStatusText tone="success">Завершена</ParentStatusText>;
  }
  if (status === 'IN_PROGRESS') {
    return <ParentStatusText tone="brand">В процессе</ParentStatusText>;
  }
  return <ParentStatusText tone="neutral">Доступна</ParentStatusText>;
}

function RoadmapTabPanel({ overview }: { overview: ParentChildOverview }) {
  if (!overview.visibilityScope.canViewRoadmap) {
    return (
      <Card>
        <EmptyState
          title="Доступ к маршруту ограничен"
          description="Школьник скрыл просмотр маршрута подготовки в настройках видимости."
        />
      </Card>
    );
  }

  const { roadmap } = overview;
  if (!roadmap) {
    return (
      <Card>
        <EmptyState
          title="Маршрут подготовки ещё не сформирован"
          description="После выбора целевой специальности Колледжа ГУАП здесь появятся этапы до подачи документов."
        />
      </Card>
    );
  }

  const totalSteps = roadmap.steps.length;
  const completedSteps = roadmap.steps.filter((step) => step.status === 'COMPLETED').length;
  const earnedXp = roadmap.steps.reduce(
    (sum, step) => (step.status === 'COMPLETED' ? sum + Math.max(0, step.xpReward) : sum),
    0,
  );

  return (
    <div className="parent-roadmap-layout">
      <div className="parent-roadmap-main">
        {roadmap.steps.length === 0 ? (
          <Card>
            <EmptyState
              title="Этапы маршрута пока не добавлены"
              description="Этапы подготовки до подачи документов в Колледж ГУАП появятся после активации плана."
            />
          </Card>
        ) : (
          <div className="parent-roadmap-stage-wrap">
            <section className="parent-roadmap-hero" aria-label="Сводка маршрута">
              <div className="parent-roadmap-hero-main">
                <div className="parent-roadmap-hero-head">
                  <div>
                    <span className="parent-instrument-label">Траектория поступления</span>
                    <h2>{roadmap.currentGoalTitle}</h2>
                    <p className="parent-roadmap-hero-sub">
                      Выполнено {completedSteps} из {totalSteps} этапов
                    </p>
                  </div>
                  <span
                    className="parent-flightpath-pct"
                    role="progressbar"
                    aria-label={`Выполнение маршрута: ${roadmap.completionPercent}%`}
                    aria-valuenow={roadmap.completionPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    {roadmap.completionPercent}%
                  </span>
                </div>

                <div className="parent-flightpath-track" aria-hidden="true">
                  <div className="parent-flightpath-line">
                    <div
                      className="parent-flightpath-fill"
                      style={{ inlineSize: `${roadmap.completionPercent}%` }}
                    />
                  </div>
                  <ol className="parent-flightpath-nodes">
                    {roadmap.steps.map((step, index) => {
                      const firstActiveId = roadmap.steps.find((s) => s.status === 'ACTIVE')?.id;
                      const state =
                        step.status === 'COMPLETED'
                          ? 'completed'
                          : step.id === firstActiveId
                            ? 'current'
                            : 'upcoming';
                      return (
                        <li
                          key={step.id}
                          className="parent-flightpath-node"
                          data-state={state}
                          title={`${index + 1}. ${step.title}`}
                        >
                          <span>{index + 1}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>

              <div className="parent-roadmap-hero-telemetry">
                <div className="parent-roadmap-kpi-row">
                  <span>Накоплено опыта</span>
                  <strong>
                    <Award size={14} strokeWidth={1.65} aria-hidden="true" />
                    <span>Набрано {earnedXp} XP</span>
                  </strong>
                </div>
                {overview.goalSpecialty && (
                  <div className="parent-roadmap-kpi-row">
                    <span>Ориентир СПО</span>
                    <strong className="parent-mono">{overview.goalSpecialty.code}</strong>
                  </div>
                )}
                {overview.student.gpa !== null && (
                  <div className="parent-roadmap-gpa">
                    <div className="parent-instrument-head">
                      <span className="parent-instrument-label">Средний балл аттестата</span>
                      <strong className="parent-skill-score">
                        {overview.student.gpa.toFixed(2)}
                      </strong>
                    </div>
                    <ParentGpaScale
                      gpa={overview.student.gpa}
                      passingGpa={overview.goalSpecialty?.passingGpa ?? null}
                    />
                  </div>
                )}
              </div>
            </section>

            <ol className="parent-roadmap-cards">
              {roadmap.steps.map((step) => {
                const firstActiveId = roadmap.steps.find((s) => s.status === 'ACTIVE')?.id;
                const visualState =
                  step.status === 'COMPLETED'
                    ? 'completed'
                    : step.id === firstActiveId
                      ? 'current'
                      : 'upcoming';
                return (
                  <li
                    key={step.id}
                    className="parent-roadmap-card"
                    data-status={step.status}
                    data-visual={visualState}
                  >
                    <div className="parent-roadmap-card-head">
                      <span className="parent-roadmap-step-order">Этап {step.order}</span>
                      <StepStatusLabel
                        status={
                          visualState === 'upcoming' && step.status === 'ACTIVE'
                            ? 'LOCKED'
                            : step.status
                        }
                      />
                    </div>
                    <h3>{step.title}</h3>
                    {step.description && <p>{step.description}</p>}
                    <div className="parent-step-meta">
                      <span className="parent-xp-text">+{step.xpReward} XP</span>
                      {step.completedAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Завершено {formatParentDate(step.completedAt)}</span>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

function DiagnosticsTabPanel({
  overview,
  onOpenRoadmap,
}: {
  overview: ParentChildOverview;
  onOpenRoadmap: () => void;
}) {
  if (!overview.visibilityScope.canViewDiagnostics) {
    return (
      <Card>
        <EmptyState
          title="Доступ к диагностике ограничен"
          description="Школьник скрыл результаты профориентационной диагностики в настройках видимости."
        />
      </Card>
    );
  }

  const { diagnostics } = overview;
  if (!diagnostics) {
    return (
      <Card>
        <EmptyState
          title="Диагностика ещё не пройдена"
          description="После прохождения профориентационной диагностики ГУАП здесь появятся профиль навыков и подходящие специальности СПО."
          action={
            <Button variant="secondary" onClick={onOpenRoadmap}>
              Перейти к маршруту
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <div className="parent-diagnostics-stack">
      <div className="parent-diagnostics-lead">
        <div className="parent-section-head">
          <h2>Итоги диагностики</h2>
          <span className="parent-step-meta">
            <Calendar size={14} strokeWidth={1.65} aria-hidden="true" />
            <span>{formatParentDate(diagnostics.calculatedAt)}</span>
          </span>
        </div>
        <p className="parent-diagnostics-summary">{diagnostics.summary}</p>
        {diagnostics.dominantTracks.length > 0 && (
          <div className="parent-tracks-inline">
            <span className="parent-instrument-label">Ведущие направления:</span>
            <span className="parent-tracks-values">
              {diagnostics.dominantTracks.map((track, idx) => (
                <span key={track}>
                  {idx > 0 && <span aria-hidden="true"> · </span>}
                  <strong>{track}</strong>
                </span>
              ))}
            </span>
          </div>
        )}
      </div>

      <div className="parent-diagnostics-split">
        <div className="parent-diagnostics-col">
          {diagnostics.hardSkills.length > 0 && (
            <section className="parent-ledger-block">
              <h3>Профильные навыки</h3>
              <div className="parent-skill-bars">
                {diagnostics.hardSkills.map((skill) => (
                  <div key={skill.id} className="parent-skill-row">
                    <div className="parent-skill-head">
                      <span>{skill.name}</span>
                      <span className="parent-skill-score">{skill.score}%</span>
                    </div>
                    <ParentProgressTrack
                      label={skill.name}
                      value={skill.score}
                      tone={skill.score >= 80 ? 'success' : 'brand'}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          {diagnostics.softSkills.length > 0 && (
            <section className="parent-ledger-block">
              <h3>Гибкие компетенции</h3>
              <ul className="parent-soft-list">
                {diagnostics.softSkills.map((skill) => (
                  <li key={skill.id} className="parent-soft-row">
                    <div className="parent-soft-head">
                      <strong>{skill.name}</strong>
                      <div className="parent-soft-trailing">
                        {skill.levelLabel && (
                          <ParentStatusText tone="info">{skill.levelLabel}</ParentStatusText>
                        )}
                        <span className="parent-skill-score">{skill.score}%</span>
                      </div>
                    </div>
                    <ParentProgressTrack label={skill.name} value={skill.score} tone="brand" />
                    {skill.description && <p>{skill.description}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {diagnostics.recommendedSpecialties.length > 0 && (
          <aside className="parent-diagnostics-col">
            <section className="parent-ledger-block">
              <h3>Рекомендованные специальности</h3>
              <ul className="parent-specialty-list">
                {diagnostics.recommendedSpecialties.map((specialty) => {
                  const metaLine = [
                    formatSpecialtyLevel(specialty.level),
                    formatSpecialtyAffiliation(specialty.organizationName, specialty.instituteName),
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <li key={specialty.id} className="parent-specialty-item">
                      <div className="parent-specialty-top">
                        <span className="parent-specialty-code">{specialty.code}</span>
                        <span className="parent-specialty-gpa">
                          {specialty.passingGpa !== null
                            ? (() => {
                                const conditionsText = formatPassingConditions(
                                  specialty.passingConditions,
                                );
                                return conditionsText
                                  ? `Проходной балл ${specialty.passingGpa.toFixed(2)} · ${conditionsText}`
                                  : `Проходной балл ${specialty.passingGpa.toFixed(2)}`;
                              })()
                            : 'Проходной балл не указан'}
                        </span>
                      </div>
                      <strong className="parent-specialty-name">{specialty.title}</strong>
                      {metaLine && <span className="parent-specialty-inst">{metaLine}</span>}
                    </li>
                  );
                })}
              </ul>
            </section>
          </aside>
        )}
      </div>
    </div>
  );
}

function TrialsTabPanel({
  overview,
  filter,
  onFilterChange,
}: {
  overview: ParentChildOverview;
  filter: TrialFilter;
  onFilterChange: (next: TrialFilter) => void;
}) {
  if (!overview.visibilityScope.canViewTrials) {
    return (
      <Card>
        <EmptyState
          title="Доступ к профпробам ограничен"
          description="Школьник скрыл участие в профессиональных пробах в настройках видимости."
        />
      </Card>
    );
  }

  const { trials } = overview;
  const completedCount = trials.filter((trial) => trial.status === 'COMPLETED').length;
  const inProgressCount = trials.filter((trial) => trial.status === 'IN_PROGRESS').length;
  const visibleTrials =
    filter === 'enrolled'
      ? trials.filter((trial) => trial.status === 'IN_PROGRESS' || trial.status === 'COMPLETED')
      : trials;

  return (
    <div className="parent-trials-stack">
      <div className="parent-trials-toolbar">
        <div className="parent-kpi-ledger">
          <div className="parent-kpi-item">
            <strong>{completedCount}</strong>
            <span>Завершено проб</span>
          </div>
          <div className="parent-kpi-item">
            <strong>{inProgressCount}</strong>
            <span>В процессе</span>
          </div>
          <div className="parent-kpi-item">
            <strong>{trials.length}</strong>
            <span>Всего программ</span>
          </div>
        </div>

        <FilterChips
          label="Фильтр профессиональных проб"
          options={TRIAL_FILTER_OPTIONS}
          value={[filter]}
          onChange={(nextValues) => {
            const added = nextValues.find((item) => item !== filter);
            if (added === 'all' || added === 'enrolled') {
              onFilterChange(added);
            } else if (nextValues.length === 0 && filter === 'enrolled') {
              onFilterChange('all');
            }
          }}
        />
      </div>

      {visibleTrials.length === 0 ? (
        <Card>
          <EmptyState
            title="Профпроб по выбранному фильтру нет"
            description={
              filter === 'enrolled' && trials.length > 0
                ? 'У ребёнка пока нет начатых или завершённых профпроб. Переключите фильтр, чтобы увидеть все записанные профпробы.'
                : 'Школьник ещё не записан на профессиональные пробы Колледжа ГУАП.'
            }
            action={
              filter === 'enrolled' && trials.length > 0 ? (
                <Button variant="secondary" onClick={() => onFilterChange('all')}>
                  Показать все профпробы
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="parent-trials-grid">
          {visibleTrials.map((trial) => (
            <article key={trial.id} className="parent-trial-card">
              <div className="parent-trial-head">
                <span className="parent-trial-org">{trial.organizationName}</span>
                <div className="parent-trial-inline-meta">
                  <ParentStatusText tone={trial.format === 'ONLINE' ? 'info' : 'warning'}>
                    {trial.format === 'ONLINE' ? 'Онлайн' : 'Офлайн'}
                  </ParentStatusText>
                  <span aria-hidden="true">·</span>
                  <TrialStatusLabel status={trial.status} />
                </div>
              </div>

              <h3>{trial.title}</h3>
              {trial.shortDescription && (
                <p className="parent-trial-desc">{trial.shortDescription}</p>
              )}

              <div className="parent-trial-progress">
                <div className="parent-trial-progress-head">
                  <span>Прогресс прохождения</span>
                  <span className="parent-skill-score">{trial.progressPercent}%</span>
                </div>
                <ParentProgressTrack
                  label={`Прогресс профпробы «${trial.title}»`}
                  value={trial.progressPercent}
                  tone={trial.status === 'COMPLETED' ? 'success' : 'brand'}
                />
              </div>

              <div className="parent-trial-footer">
                <div className="parent-step-meta">
                  <span>
                    <Clock size={14} strokeWidth={1.65} aria-hidden="true" />
                    <span>{trial.durationHours} ч</span>
                  </span>
                  <span>
                    <BookOpen size={14} strokeWidth={1.65} aria-hidden="true" />
                    <span>{formatLessonsCount(trial.lessonsCount)}</span>
                  </span>
                </div>

                {trial.skillTags.length > 0 && (
                  <span className="parent-trial-tags-inline">{trial.skillTags.join(' · ')}</span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function ParentProgressPage() {
  const session = useAuthStore((state) => state.session);
  const selectedChildId = useAppStore((state) => state.selectedChildId);
  const setSelectedChild = useAppStore((state) => state.setSelectedChild);
  const [searchParams, setSearchParams] = useSearchParams();
  const [trialFilter, setTrialFilter] = useState<TrialFilter>('all');
  const [linkOpen, setLinkOpen] = useState(false);

  const isDemo = session?.source === 'mock';
  const activeTab = parseProgressTab(searchParams.get('tab'));

  const childrenQuery = useQuery({
    queryKey: parentQueryKeys.children,
    queryFn: ({ signal }) =>
      isDemo
        ? Promise.resolve(parentDemoData.getChildren())
        : parentRepository.listChildren(signal),
    retry: false,
  });

  const childrenList = childrenQuery.data ?? [];
  const hasSelectedInList =
    selectedChildId !== null && childrenList.some((child) => child.studentId === selectedChildId);
  const activeStudentId = hasSelectedInList
    ? selectedChildId
    : selectedChildId !== null && (childrenQuery.isPending || childrenQuery.isFetching)
      ? selectedChildId
      : (childrenList[0]?.studentId ?? null);

  useEffect(() => {
    if (childrenQuery.isPending || childrenQuery.isFetching) return;
    if (activeStudentId !== selectedChildId) {
      setSelectedChild(activeStudentId);
    }
  }, [
    activeStudentId,
    childrenQuery.isFetching,
    childrenQuery.isPending,
    selectedChildId,
    setSelectedChild,
  ]);

  const overviewQuery = useQuery({
    queryKey: parentQueryKeys.overview(activeStudentId),
    enabled: Boolean(activeStudentId),
    retry: false,
    queryFn: ({ signal }) => {
      if (!activeStudentId) {
        throw new Error('Ребёнок не выбран');
      }
      return isDemo
        ? Promise.resolve(parentDemoData.getOverview(activeStudentId))
        : parentRepository.getChildOverview(activeStudentId, signal);
    },
  });

  function handleTabChange(nextValue: string) {
    const nextTab = parseProgressTab(nextValue);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', nextTab);
        return next;
      },
      { replace: true },
    );
  }

  function handleSelectChild(studentId: string) {
    setSelectedChild(studentId);
    if (!isDemo) {
      void parentRepository.setActiveChild(studentId).catch(() => undefined);
    }
  }

  return (
    <div className="parent-workspace">
      <header className="parent-page-head parent-top-bar">
        <div>
          <span className="parent-masthead-kicker">Подготовка к СПО ГУАП</span>
          <h1>Прогресс ребёнка</h1>
        </div>
        {!childrenQuery.isPending && !childrenQuery.isError && childrenList.length > 0 && (
          <ChildSwitcherBar
            childrenList={childrenList}
            selectedStudentId={activeStudentId}
            onSelectChild={handleSelectChild}
            onOpenLinkModal={() => setLinkOpen(true)}
          />
        )}
      </header>

      {childrenQuery.isPending ? (
        <div className="parent-skeleton-stack" aria-busy="true">
          <Skeleton />
          <Skeleton variant="block" />
          <Skeleton variant="block" />
        </div>
      ) : childrenQuery.isError ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить список детей"
            description={formatErrorMessage(
              childrenQuery.error,
              'Проверьте подключение к сети и попробуйте обновить данные.',
            )}
            onRetry={() => void childrenQuery.refetch()}
          />
        </Card>
      ) : childrenList.length === 0 ? (
        <Card>
          <EmptyState
            title="Профиль ребёнка ещё не добавлен"
            description="Подключите профиль школьника по одноразовому коду, чтобы отслеживать его маршрут подготовки, диагностику и профпробы."
            action={
              <Button onClick={() => setLinkOpen(true)}>
                <UserPlus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Добавить ребёнка</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {overviewQuery.isPending ? (
            <div className="parent-skeleton-stack" aria-busy="true">
              <Skeleton />
              <Skeleton variant="block" />
              <Skeleton variant="block" />
            </div>
          ) : overviewQuery.isError ? (
            <Card>
              <ErrorState
                title="Не удалось загрузить прогресс ребёнка"
                description={formatErrorMessage(
                  overviewQuery.error,
                  'Попробуйте повторить запрос через несколько секунд.',
                )}
                onRetry={() => void overviewQuery.refetch()}
              />
            </Card>
          ) : overviewQuery.data ? (
            <SegmentedTabs
              label="Разделы прогресса ребёнка"
              value={activeTab}
              onChange={handleTabChange}
              tabs={[
                {
                  value: 'roadmap',
                  label: 'Маршрут',
                  content: <RoadmapTabPanel overview={overviewQuery.data} />,
                },
                {
                  value: 'diagnostics',
                  label: 'Диагностика',
                  content: (
                    <DiagnosticsTabPanel
                      overview={overviewQuery.data}
                      onOpenRoadmap={() => handleTabChange('roadmap')}
                    />
                  ),
                },
                {
                  value: 'trials',
                  label: 'Профпробы',
                  content: (
                    <TrialsTabPanel
                      overview={overviewQuery.data}
                      filter={trialFilter}
                      onFilterChange={setTrialFilter}
                    />
                  ),
                },
              ]}
            />
          ) : null}
        </>
      )}

      <LinkChildModal open={linkOpen} demo={isDemo} onClose={() => setLinkOpen(false)} />
    </div>
  );
}
