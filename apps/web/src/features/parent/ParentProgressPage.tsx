import { ApiError } from '@career-nav/api-contracts';
import { useQuery } from '@tanstack/react-query';
import { Award, BookOpen, Calendar, CheckCircle2, Clock, Lock, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  formatParentDate,
  type ParentChildOverview,
  type ParentChildSummary,
  type ParentRoadmapStep,
  type ParentTrialItem,
  parentDemoData,
  parentRepository,
} from '@/services/parentRepository';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FilterChips,
  ProgressBar,
  SegmentedTabs,
  Skeleton,
  StatTile,
} from '@/ui';
import { ChildSwitcherBar } from './ChildSwitcherBar';
import { LinkChildModal } from './LinkChildModal';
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
  if (cause instanceof ApiError && cause.message.trim().length > 0) {
    return cause.message;
  }
  return fallback;
}

function StepStatusIcon({ status }: { status: ParentRoadmapStep['status'] }) {
  if (status === 'COMPLETED') {
    return <CheckCircle2 size={20} strokeWidth={1.75} aria-hidden="true" />;
  }
  if (status === 'ACTIVE') {
    return <Clock size={20} strokeWidth={1.75} aria-hidden="true" />;
  }
  return <Lock size={20} strokeWidth={1.75} aria-hidden="true" />;
}

function StepStatusBadge({ status }: { status: ParentRoadmapStep['status'] }) {
  if (status === 'COMPLETED') {
    return <Badge tone="success">Выполнено</Badge>;
  }
  if (status === 'ACTIVE') {
    return <Badge tone="brand">В работе</Badge>;
  }
  return <Badge tone="neutral">Следующий этап</Badge>;
}

function TrialStatusBadge({ status }: { status: ParentTrialItem['status'] }) {
  if (status === 'COMPLETED') {
    return <Badge tone="success">Завершена</Badge>;
  }
  if (status === 'IN_PROGRESS') {
    return <Badge tone="brand">В процессе</Badge>;
  }
  return <Badge tone="neutral">Доступна</Badge>;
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
    <div className="parent-diagnostics-stack">
      <Card className="parent-roadmap-summary">
        <div className="parent-roadmap-summary-head">
          <div>
            <h2>{roadmap.currentGoalTitle}</h2>
            <div className="parent-roadmap-summary-meta">
              <span>
                Выполнено {completedSteps} из {totalSteps} этапов
              </span>
              <span className="parent-step-meta">
                <Award size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Набрано {earnedXp} XP</span>
              </span>
            </div>
          </div>
          <span className="parent-roadmap-percent">{roadmap.completionPercent}%</span>
        </div>
        <ProgressBar
          label={`Выполнение маршрута: ${roadmap.completionPercent}%`}
          value={roadmap.completionPercent}
          max={100}
        />
      </Card>

      {roadmap.steps.length === 0 ? (
        <Card>
          <EmptyState
            title="Этапы маршрута пока не добавлены"
            description="Этапы подготовки до подачи документов в Колледж ГУАП появятся после активации плана."
          />
        </Card>
      ) : (
        <ol className="parent-roadmap-list">
          {roadmap.steps.map((step) => (
            <li key={step.id} className="parent-roadmap-step" data-status={step.status}>
              <span className="parent-roadmap-step-icon" data-status={step.status}>
                <StepStatusIcon status={step.status} />
              </span>
              <div className="parent-roadmap-step-body">
                <div className="parent-roadmap-step-head">
                  <span className="parent-roadmap-step-order">Этап {step.order}</span>
                  <StepStatusBadge status={step.status} />
                </div>
                <h3>{step.title}</h3>
                {step.description && <p>{step.description}</p>}
                <div className="parent-step-meta">
                  <span>+{step.xpReward} XP</span>
                  {step.completedAt && <span>Завершено {formatParentDate(step.completedAt)}</span>}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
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
      <Card className="parent-section-card">
        <div className="parent-section-head">
          <h2>Итоги диагностики</h2>
          <span className="parent-step-meta">
            <Calendar size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{formatParentDate(diagnostics.calculatedAt)}</span>
          </span>
        </div>
        <p className="parent-diagnostics-summary">{diagnostics.summary}</p>
        {diagnostics.dominantTracks.length > 0 && (
          <div className="parent-tracks-block">
            <span className="parent-tracks-label">Ведущие направления</span>
            <div className="parent-tracks-list">
              {diagnostics.dominantTracks.map((track) => (
                <Badge key={track} tone="brand">
                  {track}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </Card>

      {diagnostics.hardSkills.length > 0 && (
        <Card className="parent-section-card">
          <div className="parent-section-head">
            <h3>Профильные навыки</h3>
          </div>
          <div className="parent-skill-bars">
            {diagnostics.hardSkills.map((skill) => (
              <div key={skill.id} className="parent-skill-row">
                <div className="parent-skill-head">
                  <span>{skill.name}</span>
                  <span className="parent-skill-score">{skill.score}%</span>
                </div>
                <div
                  className="parent-skill-track"
                  role="progressbar"
                  aria-label={skill.name}
                  aria-valuenow={skill.score}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="parent-skill-fill" style={{ width: `${skill.score}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {diagnostics.softSkills.length > 0 && (
        <Card className="parent-section-card">
          <div className="parent-section-head">
            <h3>Гибкие компетенции</h3>
          </div>
          <div className="parent-soft-grid">
            {diagnostics.softSkills.map((skill) => (
              <div key={skill.id} className="parent-soft-card">
                <div className="parent-soft-head">
                  <strong>{skill.name}</strong>
                  <span className="parent-skill-score">{skill.score}%</span>
                </div>
                {skill.levelLabel && <Badge tone="info">{skill.levelLabel}</Badge>}
                {skill.description && <p>{skill.description}</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {diagnostics.recommendedSpecialties.length > 0 && (
        <Card className="parent-section-card">
          <div className="parent-section-head">
            <h3>Рекомендованные специальности СПО ГУАП</h3>
          </div>
          <ul className="parent-specialty-list">
            {diagnostics.recommendedSpecialties.map((specialty) => (
              <li key={specialty.id} className="parent-specialty-item">
                <div className="parent-specialty-info">
                  <div className="parent-specialty-title">
                    <span className="parent-specialty-code">{specialty.code}</span>
                    <span aria-hidden="true"> · </span>
                    <strong>{specialty.title}</strong>
                  </div>
                  <span className="parent-specialty-inst">{specialty.instituteName}</span>
                </div>
                <span className="parent-specialty-gpa">
                  Проходной балл {specialty.passingGpa.toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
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
      <div className="parent-trials-stats">
        <StatTile
          label="Завершено проб"
          value={completedCount}
          detail="Практические занятия с итоговой проверкой"
        />
        <StatTile
          label="В процессе"
          value={inProgressCount}
          detail="Текущие онлайн-модули и очные лаборатории"
        />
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

      {visibleTrials.length === 0 ? (
        <Card>
          <EmptyState
            title="Профпроб по выбранному фильтру нет"
            description={
              filter === 'enrolled' && trials.length > 0
                ? 'У ребёнка пока нет начатых или завершённых профпроб. Переключите фильтр, чтобы увидеть все доступные программы.'
                : 'Школьник ещё не приступил к профессиональным пробам Колледжа ГУАП.'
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
            <Card key={trial.id} className="parent-trial-item">
              <div className="parent-trial-head">
                <span className="parent-trial-org">{trial.organizationName}</span>
                <div className="parent-trial-badges">
                  <Badge tone={trial.format === 'ONLINE' ? 'info' : 'warning'}>
                    {trial.format === 'ONLINE' ? 'Онлайн' : 'Офлайн'}
                  </Badge>
                  <TrialStatusBadge status={trial.status} />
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
                <ProgressBar
                  label={`Прогресс профпробы «${trial.title}»`}
                  value={trial.progressPercent}
                  max={100}
                />
              </div>

              <div className="parent-step-meta">
                <span>
                  <Clock size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>{trial.durationHours} ч</span>
                </span>
                <span>
                  <BookOpen size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>{formatLessonsCount(trial.lessonsCount)}</span>
                </span>
              </div>

              {trial.skillTags.length > 0 && (
                <div className="parent-trial-tags">
                  {trial.skillTags.map((tag) => (
                    <span key={tag} className="parent-trial-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </Card>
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
    queryKey: ['parent-children', isDemo],
    queryFn: ({ signal }) =>
      isDemo
        ? Promise.resolve(parentDemoData.getChildren())
        : parentRepository.listChildren(signal),
  });

  const childrenList = childrenQuery.data ?? [];
  const activeChild: ParentChildSummary | null =
    childrenList.find((child) => child.studentId === selectedChildId) ?? childrenList[0] ?? null;
  const activeStudentId = activeChild?.studentId ?? null;

  useEffect(() => {
    if (activeStudentId && selectedChildId !== activeStudentId) {
      setSelectedChild(activeStudentId);
    }
  }, [activeStudentId, selectedChildId, setSelectedChild]);

  const overviewQuery = useQuery({
    queryKey: ['parent-overview', activeStudentId, isDemo],
    enabled: Boolean(activeStudentId),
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

  function handleChildLinked(linked: ParentChildSummary) {
    setSelectedChild(linked.studentId);
    if (!isDemo) {
      void parentRepository.setActiveChild(linked.studentId).catch(() => undefined);
    }
    void queryClient.invalidateQueries({ queryKey: ['parent-children'] });
    void queryClient.invalidateQueries({ queryKey: ['parent-overview'] });
    void childrenQuery.refetch();
  }

  return (
    <div className="parent-workspace">
      <header className="parent-page-head">
        <div>
          <h1>Прогресс ребёнка</h1>
          <p>Маршрут подготовки к поступлению в Колледж ГУАП, диагностика и профпробы</p>
        </div>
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
            title="Профиль ребёнка ещё не привязан"
            description="Подключите профиль школьника по одноразовому коду, чтобы отслеживать его маршрут подготовки, диагностику и профпробы."
            action={
              <Button onClick={() => setLinkOpen(true)}>
                <UserPlus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Привязать ребёнка</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <ChildSwitcherBar
            childrenList={childrenList}
            selectedStudentId={activeStudentId}
            onSelectChild={handleSelectChild}
            onOpenLinkModal={() => setLinkOpen(true)}
          />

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

      <LinkChildModal
        open={linkOpen}
        demo={isDemo}
        onClose={() => setLinkOpen(false)}
        onLinked={handleChildLinked}
      />
    </div>
  );
}
