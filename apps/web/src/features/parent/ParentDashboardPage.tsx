import { getNextActiveRoadmapStep } from '@career-nav/domain';
import type { RoadmapStep } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Compass,
  FileText,
  GraduationCap,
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
import { Avatar, Badge, Button, Card, ErrorState, Skeleton } from '@/ui';
import collegeHero from '../../../../mobile/assets/images/hero-college.jpg';
import { ChildSwitcherBar } from './ChildSwitcherBar';
import { LinkChildModal } from './LinkChildModal';
import { ParentGpaScale, ParentProgressRing, ParentProgressTrack } from './ParentVisuals';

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
      <div className="parent-hero-stage">
        <div className="parent-panel">
          <Skeleton variant="block" />
          <Skeleton variant="line" />
        </div>
        <div className="parent-panel">
          <Skeleton variant="block" />
          <Skeleton variant="line" />
        </div>
      </div>
      <div className="parent-quick-grid">
        <Skeleton variant="block" />
        <Skeleton variant="block" />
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

  const roadmapSteps = overview?.roadmap?.steps ?? [];
  const totalSteps = roadmapSteps.length;
  const completedSteps = roadmapSteps.filter((step) => step.status === 'COMPLETED').length;
  const roadmapPercent = overview?.roadmap?.completionPercent ?? 0;

  const nextDomainStep = overview?.roadmap
    ? getNextActiveRoadmapStep(toDomainRoadmapSteps(overview.roadmap.id, roadmapSteps))
    : undefined;
  const nextRoadmapStep = nextDomainStep
    ? (roadmapSteps.find((step) => step.id === nextDomainStep.id) ?? null)
    : null;

  const activeTrials = overview
    ? overview.trials.filter(
        (trial) => trial.status === 'IN_PROGRESS' || trial.status === 'COMPLETED',
      )
    : [];

  const gpaAboveCutoff =
    overview?.student.gpa !== null &&
    overview?.student.gpa !== undefined &&
    overview?.goalSpecialty !== null &&
    overview?.goalSpecialty !== undefined &&
    overview.student.gpa >= overview.goalSpecialty.passingGpa;

  return (
    <div className="parent-page">
      <header className="parent-page-header">
        <div>
          <h1>Кабинет родителя</h1>
          <p>Траектория поступления в Колледж ГУАП, профпробы и ключевые ориентиры</p>
        </div>
      </header>

      {isOffline && (
        <div className="parent-offline-banner" role="status">
          <WifiOff size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Нет подключения к сети. Показаны последние загруженные данные</span>
        </div>
      )}

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить кабинет родителя"
            description="Проверьте подключение к серверу и повторите попытку"
            onRetry={() => {
              void childrenQuery.refetch();
              if (activeStudentId) {
                void overviewQuery.refetch();
              }
            }}
          />
        </Card>
      ) : childrenList.length === 0 ? (
        <section className="parent-empty-stage" aria-labelledby="parent-empty-heading">
          <div className="parent-empty-visual" aria-hidden="true">
            <img src={collegeHero} alt="" decoding="async" />
            <div className="parent-empty-visual-caption">
              <GraduationCap size={20} strokeWidth={1.75} />
              <span>Колледж СПО ГУАП</span>
            </div>
          </div>
          <div className="parent-empty-body">
            <h2 id="parent-empty-heading">Профиль ребёнка ещё не привязан</h2>
            <p>
              Попросите ребёнка открыть свой профиль и продиктовать код доступа формата GUAP26.
              После привязки здесь появятся средний балл аттестата, маршрут поступления в Колледж
              ГУАП и профпробы.
            </p>
            <ol className="parent-link-steps">
              <li>
                <span>1</span>
                <span>Откройте профиль школьника</span>
              </li>
              <li>
                <span>2</span>
                <span>Скопируйте код 6–8 символов</span>
              </li>
              <li>
                <span>3</span>
                <span>Подключите профиль в один клик</span>
              </li>
            </ol>
            <div className="parent-empty-actions">
              <Button onClick={() => setLinkModalOpen(true)}>
                <UserPlus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Привязать профиль ребёнка</span>
              </Button>
            </div>
          </div>
        </section>
      ) : (
        overview && (
          <>
            <ChildSwitcherBar
              childrenList={childrenList}
              selectedStudentId={activeStudentId}
              onSelectChild={handleSelectChild}
              onOpenLinkModal={() => setLinkModalOpen(true)}
            />

            <section aria-label="Сводка по ребёнку" className="parent-hero-stage">
              <div className="parent-hero-media">
                <img
                  className="parent-hero-photo"
                  src={collegeHero}
                  alt=""
                  width={1372}
                  height={764}
                  decoding="async"
                />
                <div className="parent-hero-media-inner">
                  <div className="parent-hero-identity">
                    <Avatar name={overview.student.fullName} size="lg" />
                    <div className="parent-hero-identity-copy">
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

                  <div className="parent-hero-goal">
                    <span className="parent-hero-goal-label">Целевая специальность СПО</span>
                    {overview.goalSpecialty ? (
                      <>
                        <strong>
                          {overview.goalSpecialty.code} · {overview.goalSpecialty.title}
                        </strong>
                        <span className="parent-hero-goal-inst">
                          {overview.goalSpecialty.instituteName}
                        </span>
                      </>
                    ) : (
                      <>
                        <strong>Специальность ещё не выбрана</strong>
                        <span className="parent-hero-goal-inst">Колледж (ФПТИ) СПО ГУАП</span>
                      </>
                    )}
                  </div>

                  <div className="parent-hero-cta-row">
                    <Link to="/parent/progress" className="parent-hero-cta-primary">
                      <span>Детали прогресса</span>
                      <ArrowUpRight size={16} strokeWidth={1.8} aria-hidden="true" />
                    </Link>
                    <Link to="/parent/reports" className="parent-hero-cta-ghost">
                      <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span>Сводный отчёт</span>
                    </Link>
                  </div>
                </div>
              </div>

              <div className="parent-hero-telemetry">
                <div className="parent-telemetry-block">
                  <div className="parent-telemetry-head">
                    <span className="parent-telemetry-label">Средний балл аттестата</span>
                    <Badge tone={gpaAboveCutoff ? 'success' : 'brand'}>
                      Готовность: {overview.gpaReadinessPercent}%
                    </Badge>
                  </div>
                  <div className="parent-telemetry-score-row">
                    <span className="parent-telemetry-figure">
                      {overview.student.gpa !== null
                        ? overview.student.gpa.toFixed(2)
                        : 'Не указан'}
                    </span>
                    <span className="parent-telemetry-caption">
                      {overview.goalSpecialty
                        ? `Проходной ориентир: ${overview.goalSpecialty.passingGpa.toFixed(2)}`
                        : 'Ориентир появится после выбора специальности'}
                    </span>
                  </div>
                  <ParentGpaScale
                    gpa={overview.student.gpa}
                    passingGpa={overview.goalSpecialty?.passingGpa ?? null}
                  />
                </div>

                <div className="parent-telemetry-divider" />

                <div className="parent-telemetry-roadmap">
                  <ParentProgressRing
                    value={roadmapPercent}
                    size={76}
                    strokeWidth={6}
                    label="Прогресс маршрута"
                    tone={roadmapPercent >= 100 ? 'success' : 'brand'}
                  />
                  <div className="parent-telemetry-roadmap-copy">
                    <span className="parent-telemetry-label">Прогресс маршрута</span>
                    <strong>
                      {totalSteps > 0
                        ? `Выполнено ${completedSteps} из ${totalSteps} этапов`
                        : 'Этапы сформируются после диагностики'}
                    </strong>
                    <span className="parent-telemetry-caption">
                      {overview.roadmap?.currentGoalTitle ?? 'Индивидуальный план подготовки ГУАП'}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <nav aria-label="Быстрые переходы" className="parent-quick-grid">
              <Link to="/parent/progress" className="parent-quick-tile">
                <div className="parent-quick-tile-head">
                  <span className="parent-quick-icon" data-tone="brand">
                    <TrendingUp size={18} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <ArrowRight
                    className="parent-quick-arrow"
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
                <strong>Прогресс</strong>
                <span>Маршрут, диагностика и профпробы</span>
              </Link>

              <Link to="/parent/reports" className="parent-quick-tile">
                <div className="parent-quick-tile-head">
                  <span className="parent-quick-icon" data-tone="info">
                    <FileText size={18} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <ArrowRight
                    className="parent-quick-arrow"
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
                <strong>Отчёты</strong>
                <span>Навыки и рекомендации по специальностям</span>
              </Link>

              <Link to="/parent/consents" className="parent-quick-tile">
                <div className="parent-quick-tile-head">
                  <span className="parent-quick-icon" data-tone="success">
                    <ShieldCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  {overview.pendingConsentsCount > 0 ? (
                    <span className="parent-quick-badge">{overview.pendingConsentsCount}</span>
                  ) : (
                    <ArrowRight
                      className="parent-quick-arrow"
                      size={16}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <strong>Согласия</strong>
                <span>Подтверждение документов и доступов</span>
              </Link>

              <Link to="/parent/notifications" className="parent-quick-tile">
                <div className="parent-quick-tile-head">
                  <span className="parent-quick-icon" data-tone="warning">
                    <Bell size={18} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  {unreadNotificationsCount > 0 ? (
                    <span className="parent-quick-badge">{unreadNotificationsCount}</span>
                  ) : (
                    <ArrowRight
                      className="parent-quick-arrow"
                      size={16}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <strong>Уведомления</strong>
                <span>События по этапам и профпробам</span>
              </Link>
            </nav>

            <div className="parent-detail-grid">
              <section
                className="parent-panel parent-section-panel"
                aria-labelledby="parent-next-step-heading"
              >
                <div className="parent-section-head">
                  <h2 id="parent-next-step-heading">Ближайший этап маршрута</h2>
                  <Link to="/parent/progress" className="parent-section-link">
                    <span>Весь маршрут</span>
                    <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>

                {nextRoadmapStep ? (
                  <div className="parent-next-step-spotlight">
                    <div className="parent-step-meta">
                      <Badge tone={nextRoadmapStep.status === 'ACTIVE' ? 'brand' : 'neutral'}>
                        Этап {nextRoadmapStep.order}
                      </Badge>
                      <span className="parent-xp-pill">+{nextRoadmapStep.xpReward} XP</span>
                    </div>
                    <h3>{nextRoadmapStep.title}</h3>
                    <p>{nextRoadmapStep.description}</p>
                  </div>
                ) : (
                  <div className="parent-inline-empty">
                    <span className="parent-inline-empty-icon" aria-hidden="true">
                      <Compass size={18} strokeWidth={1.75} />
                    </span>
                    <p>
                      {totalSteps > 0
                        ? 'Все этапы текущего маршрута выполнены.'
                        : 'Этапы маршрута появятся после прохождения диагностики.'}
                    </p>
                  </div>
                )}
              </section>

              <section
                className="parent-panel parent-section-panel"
                aria-labelledby="parent-trials-heading"
              >
                <div className="parent-section-head">
                  <h2 id="parent-trials-heading">Активные профпробы</h2>
                  <Link to="/parent/progress?tab=trials" className="parent-section-link">
                    <span>Все профпробы</span>
                    <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>

                {activeTrials.length > 0 ? (
                  <ul className="parent-trial-feed">
                    {activeTrials.map((trial) => (
                      <li key={trial.id} className="parent-trial-row">
                        <div className="parent-trial-row-top">
                          <h3>{trial.title}</h3>
                          <div className="parent-trial-badges">
                            <Badge tone={trial.format === 'ONLINE' ? 'info' : 'warning'}>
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
                            <span className="parent-skill-score">{trial.progressPercent}%</span>
                          </div>
                          <ParentProgressTrack
                            label={`Прогресс профпробы «${trial.title}»`}
                            value={trial.progressPercent}
                            tone={trial.status === 'COMPLETED' ? 'success' : 'brand'}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="parent-inline-empty">
                    <span className="parent-inline-empty-icon" aria-hidden="true">
                      <GraduationCap size={18} strokeWidth={1.75} />
                    </span>
                    <p>
                      Пока нет активных или завершённых профпроб. Когда ребёнок запишется на курс,
                      прогресс появится здесь.
                    </p>
                  </div>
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
