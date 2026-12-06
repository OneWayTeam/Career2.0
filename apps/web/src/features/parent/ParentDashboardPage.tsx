import { getNextActiveRoadmapStep } from '@career-nav/domain';
import type { RoadmapStep } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  FileText,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  formatEducationStage,
  type ParentChildOverview,
  type ParentChildSummary,
  type ParentRoadmapStep,
  parentDemoData,
  parentRepository,
} from '@/services/parentRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, ProgressBar, Skeleton } from '@/ui';
import { ChildSwitcherBar } from './ChildSwitcherBar';
import { LinkChildModal } from './LinkChildModal';

function toDomainRoadmapSteps(
  roadmapId: string,
  steps: readonly ParentRoadmapStep[],
): RoadmapStep[] {
  return steps.map((step) => ({
    id: step.id,
    roadmapId,
    order: step.order,
    title: step.title,
    description: step.description,
    category: 'ADMISSION',
    status: step.status,
    targetRoute: '/parent/progress',
    xpReward: step.xpReward,
    completedAt: step.completedAt ?? undefined,
  }));
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" className="parent-skeleton-stack">
      <div className="parent-switcher-bar">
        <Skeleton variant="line" />
      </div>
      <div className="ui-card parent-hero-card">
        <Skeleton variant="block" />
        <div className="parent-hero-metrics">
          <Skeleton variant="block" />
          <Skeleton variant="block" />
        </div>
      </div>
      <div className="parent-quick-grid">
        <Skeleton variant="block" />
        <Skeleton variant="block" />
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
      <div className="parent-detail-grid">
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
    </div>
  );
}

export function ParentDashboardPage() {
  const session = useAuthStore((state) => state.session);
  const selectedChildId = useAppStore((state) => state.selectedChildId);
  const setSelectedChild = useAppStore((state) => state.setSelectedChild);
  const unreadNotificationsCount = useAppStore((state) => state.unreadNotificationsCount);
  const isOffline = useAppStore((state) => state.isOffline);

  const demo = session?.source === 'mock';
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [demoChildren, setDemoChildren] = useState<ParentChildSummary[]>(() =>
    demo ? parentDemoData.getChildren() : [],
  );

  useEffect(() => {
    if (demo) {
      setDemoChildren(parentDemoData.getChildren());
    }
  }, [demo]);

  const childrenQuery = useQuery({
    queryKey: ['parent-children'],
    queryFn: ({ signal }) => parentRepository.listChildren(signal),
    enabled: !demo,
    retry: false,
  });

  const childrenList = demo ? demoChildren : (childrenQuery.data ?? []);
  const hasSelectedInList =
    selectedChildId !== null && childrenList.some((child) => child.studentId === selectedChildId);
  const activeStudentId = hasSelectedInList
    ? selectedChildId
    : (childrenList[0]?.studentId ?? null);

  useEffect(() => {
    if (!demo && childrenQuery.isPending) return;
    if (activeStudentId !== selectedChildId) {
      setSelectedChild(activeStudentId);
    }
  }, [activeStudentId, childrenQuery.isPending, demo, selectedChildId, setSelectedChild]);

  const overviewQuery = useQuery({
    queryKey: ['parent-overview', activeStudentId],
    queryFn: ({ signal }) => {
      if (!activeStudentId) {
        throw new Error('Не выбран профиль ребёнка');
      }
      return parentRepository.getChildOverview(activeStudentId, signal);
    },
    enabled: !demo && Boolean(activeStudentId),
    retry: false,
  });

  const overview: ParentChildOverview | null = demo
    ? activeStudentId
      ? parentDemoData.getOverview(activeStudentId)
      : null
    : (overviewQuery.data ?? null);

  function handleSelectChild(studentId: string) {
    if (studentId === activeStudentId) return;
    setSelectedChild(studentId);
    if (!demo) {
      void parentRepository.setActiveChild(studentId).catch(() => undefined);
    }
  }

  function handleLinked(linked: ParentChildSummary) {
    if (demo) {
      setDemoChildren(parentDemoData.getChildren());
    }
    setSelectedChild(linked.studentId);
  }

  const isLoading =
    !demo && (childrenQuery.isPending || (Boolean(activeStudentId) && overviewQuery.isPending));
  const isError = !demo && (childrenQuery.isError || overviewQuery.isError);

  const nextRoadmapStep =
    overview?.roadmap && overview.roadmap.steps.length > 0
      ? getNextActiveRoadmapStep(toDomainRoadmapSteps(overview.roadmap.id, overview.roadmap.steps))
      : null;

  const activeTrials =
    overview?.trials.filter(
      (trial) => trial.status === 'IN_PROGRESS' || trial.status === 'COMPLETED',
    ) ?? [];

  const totalSteps = overview?.roadmap?.steps.length ?? 0;
  const completedSteps =
    overview?.roadmap?.steps.filter((step) => step.status === 'COMPLETED').length ?? 0;
  const roadmapPercent = overview?.roadmap?.completionPercent ?? 0;

  return (
    <div className="parent-workspace">
      <header className="parent-page-head">
        <div>
          <h1>Кабинет родителя</h1>
          <p>Прогресс поступления в Колледж ГУАП, профпробы и ключевые этапы ребёнка</p>
        </div>
      </header>

      {isOffline && (
        <Card variant="subtle" role="status">
          <div className="parent-step-meta">
            <WifiOff size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Нет подключения к сети. Отображаются последние доступные данные</span>
          </div>
        </Card>
      )}

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить данные кабинета"
            description="Проверьте подключение к сети и попробуйте повторить загрузку сводки"
            onRetry={() => {
              if (childrenQuery.isError) {
                void childrenQuery.refetch();
              } else {
                void overviewQuery.refetch();
              }
            }}
          />
        </Card>
      ) : childrenList.length === 0 ? (
        <Card>
          <EmptyState
            title="Профиль ребёнка ещё не привязан"
            description="Попросите ребёнка открыть свой профиль и продиктовать код доступа формата GUAP26. После привязки здесь появятся средний балл аттестата, маршрут поступления в Колледж ГУАП и профпробы."
            action={
              <Button onClick={() => setLinkModalOpen(true)}>
                <UserPlus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Привязать профиль ребёнка</span>
              </Button>
            }
          />
        </Card>
      ) : (
        overview && (
          <>
            <ChildSwitcherBar
              childrenList={childrenList}
              selectedStudentId={activeStudentId}
              onSelectChild={handleSelectChild}
              onOpenLinkModal={() => setLinkModalOpen(true)}
            />

            <section aria-label="Сводка по ребёнку" className="ui-card parent-hero-card">
              <div className="parent-hero-header">
                <div className="parent-hero-identity">
                  <Avatar name={overview.student.fullName} size="lg" />
                  <div>
                    <h2>{overview.student.fullName}</h2>
                    <p>
                      {[
                        formatEducationStage(
                          overview.student.educationStage,
                          overview.student.gradeOrCourse,
                        ),
                        overview.student.city,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="parent-hero-specialty">
                  <span>Целевая специальность СПО</span>
                  {overview.goalSpecialty ? (
                    <>
                      <strong>
                        {overview.goalSpecialty.code} · {overview.goalSpecialty.title}
                      </strong>
                      <span>{overview.goalSpecialty.instituteName}</span>
                    </>
                  ) : (
                    <>
                      <strong>Специальность ещё не выбрана</strong>
                      <span>Колледж (ФПТИ) СПО ГУАП</span>
                    </>
                  )}
                </div>
              </div>

              <div className="parent-hero-metrics">
                <div className="parent-metric-box">
                  <div className="parent-metric-head">
                    <span>Средний балл аттестата</span>
                    <span>Готовность: {overview.gpaReadinessPercent}%</span>
                  </div>
                  <div className="parent-metric-value">
                    {overview.student.gpa !== null ? overview.student.gpa.toFixed(2) : 'Не указан'}
                  </div>
                  <ProgressBar
                    label="Готовность по среднему баллу аттестата"
                    value={overview.gpaReadinessPercent}
                  />
                  <span className="parent-trial-org">
                    {overview.goalSpecialty
                      ? `Проходной ориентир: ${overview.goalSpecialty.passingGpa.toFixed(2)}`
                      : 'Ориентир появится после выбора специальности'}
                  </span>
                </div>

                <div className="parent-metric-box">
                  <div className="parent-metric-head">
                    <span>Прогресс маршрута</span>
                    <span>{roadmapPercent}%</span>
                  </div>
                  <div className="parent-metric-value">{roadmapPercent}%</div>
                  <ProgressBar label="Прогресс маршрута" value={roadmapPercent} />
                  <span className="parent-trial-org">
                    {totalSteps > 0
                      ? `Выполнено ${completedSteps} из ${totalSteps} этапов`
                      : 'Этапы маршрута сформируются после диагностики'}
                  </span>
                </div>
              </div>
            </section>

            <nav aria-label="Быстрые переходы" className="parent-quick-grid">
              <Link to="/parent/progress" className="parent-quick-tile">
                <div className="parent-quick-tile-head">
                  <TrendingUp size={20} strokeWidth={1.75} aria-hidden="true" />
                  <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <strong>Прогресс</strong>
                <span>Маршрут, диагностика и профпробы</span>
              </Link>

              <Link to="/parent/reports" className="parent-quick-tile">
                <div className="parent-quick-tile-head">
                  <FileText size={20} strokeWidth={1.75} aria-hidden="true" />
                  <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <strong>Отчёты</strong>
                <span>Навыки и рекомендации по специальностям</span>
              </Link>

              <Link to="/parent/consents" className="parent-quick-tile">
                <div className="parent-quick-tile-head">
                  <ShieldCheck size={20} strokeWidth={1.75} aria-hidden="true" />
                  {overview.pendingConsentsCount > 0 ? (
                    <span className="parent-quick-badge">{overview.pendingConsentsCount}</span>
                  ) : (
                    <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </div>
                <strong>Согласия</strong>
                <span>Подтверждение документов и доступов</span>
              </Link>

              <Link to="/parent/notifications" className="parent-quick-tile">
                <div className="parent-quick-tile-head">
                  <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
                  {unreadNotificationsCount > 0 ? (
                    <span className="parent-quick-badge">{unreadNotificationsCount}</span>
                  ) : (
                    <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </div>
                <strong>Уведомления</strong>
                <span>События по этапам и профпробам</span>
              </Link>
            </nav>

            <div className="parent-detail-grid">
              <section
                className="ui-card parent-section-card"
                aria-labelledby="parent-next-step-heading"
              >
                <div className="parent-section-head">
                  <h2 id="parent-next-step-heading">Ближайший этап маршрута</h2>
                  <Link to="/parent/progress" className="parent-section-link">
                    <span>Весь маршрут</span>
                    <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>

                {nextRoadmapStep ? (
                  <div className="parent-next-step">
                    <div className="parent-step-meta">
                      <Badge tone={nextRoadmapStep.status === 'ACTIVE' ? 'brand' : 'neutral'}>
                        Этап {nextRoadmapStep.order}
                      </Badge>
                      <span>+{nextRoadmapStep.xpReward} XP</span>
                    </div>
                    <h3>{nextRoadmapStep.title}</h3>
                    <p>{nextRoadmapStep.description}</p>
                  </div>
                ) : (
                  <div className="parent-next-step">
                    <p>
                      {totalSteps > 0
                        ? 'Все этапы текущего маршрута выполнены.'
                        : 'Этапы маршрута появятся после прохождения диагностики.'}
                    </p>
                  </div>
                )}
              </section>

              <section
                className="ui-card parent-section-card"
                aria-labelledby="parent-trials-heading"
              >
                <div className="parent-section-head">
                  <h2 id="parent-trials-heading">Активные профпробы</h2>
                  <Link to="/parent/progress?tab=trials" className="parent-section-link">
                    <span>Все профпробы</span>
                    <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>

                {activeTrials.length > 0 ? (
                  <ul className="parent-trial-list">
                    {activeTrials.map((trial) => (
                      <li key={trial.id} className="parent-trial-item">
                        <div className="parent-trial-head">
                          <h3>{trial.title}</h3>
                          <div className="parent-trial-badges">
                            <Badge tone={trial.format === 'ONLINE' ? 'info' : 'neutral'}>
                              {trial.format === 'ONLINE' ? 'Онлайн' : 'Офлайн'}
                            </Badge>
                            <Badge tone={trial.status === 'COMPLETED' ? 'success' : 'brand'}>
                              {trial.status === 'COMPLETED' ? 'Завершена' : 'В процессе'}
                            </Badge>
                          </div>
                        </div>
                        <div className="parent-trial-progress">
                          <div className="parent-trial-progress-head">
                            <span>Прогресс</span>
                            <span>{trial.progressPercent}%</span>
                          </div>
                          <ProgressBar
                            label={`Прогресс профпробы «${trial.title}»`}
                            value={trial.progressPercent}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="parent-trial-desc">
                    Пока нет активных или завершённых профпроб. Когда ребёнок запишется на курс,
                    прогресс появится здесь.
                  </p>
                )}
              </section>
            </div>
          </>
        )
      )}

      <LinkChildModal
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        demo={demo}
        onLinked={handleLinked}
      />
    </div>
  );
}
