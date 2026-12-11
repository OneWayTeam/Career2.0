import { ApiError } from '@career-nav/api-contracts';
import { getNextActiveRoadmapStep } from '@career-nav/domain';
import type { RoadmapStep } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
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
  formatPassingConditions,
  formatSpecialtyAffiliation,
  formatSpecialtyLevel,
  type ParentChildOverview,
  type ParentRoadmapStep,
  parentDemoData,
  parentQueryKeys,
  parentRepository,
} from '@/services/parentRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { AerospaceBannerArt, Button, Card, ErrorState, Skeleton } from '@/ui';
import { ChildSwitcherBar } from './ChildSwitcherBar';
import { LinkChildModal } from './LinkChildModal';
import {
  ParentGpaScale,
  ParentProgressTrack,
  ParentStatusText,
} from './ParentVisuals';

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
      <Skeleton variant="line" />
      <div className="parent-showcase">
        <div className="parent-showcase-metrics">
          <Skeleton variant="block" />
          <Skeleton variant="line" />
        </div>
        <div className="parent-showcase-metrics">
          <Skeleton variant="block" />
          <Skeleton variant="line" />
        </div>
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

  const childrenQuery = useQuery({
    queryKey: parentQueryKeys.children,
    queryFn: ({ signal }) =>
      demo ? Promise.resolve(parentDemoData.getChildren()) : parentRepository.listChildren(signal),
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
    queryFn: ({ signal }) => {
      if (!activeStudentId) {
        throw new Error('Не выбран профиль ребёнка');
      }
      return demo
        ? Promise.resolve(parentDemoData.getOverview(activeStudentId))
        : parentRepository.getChildOverview(activeStudentId, signal);
    },
    enabled: Boolean(activeStudentId),
    retry: false,
  });

  const overview: ParentChildOverview | null = overviewQuery.data ?? null;

  function handleSelectChild(studentId: string) {
    if (studentId === activeStudentId) return;
    setSelectedChild(studentId);
    if (!demo) {
      void parentRepository.setActiveChild(studentId).catch(() => undefined);
    }
  }

  const isLoading =
    childrenQuery.isPending || (Boolean(activeStudentId) && overviewQuery.isPending);
  const isError = childrenQuery.isError || overviewQuery.isError;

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

  const passingGpa = overview?.goalSpecialty?.passingGpa ?? null;
  const gpaAboveCutoff =
    overview?.student.gpa !== null &&
    overview?.student.gpa !== undefined &&
    passingGpa !== null &&
    overview.student.gpa >= passingGpa;

  return (
    <div className="parent-page">
      <header className="parent-page-header parent-top-bar">
        <div>
          <span className="parent-masthead-kicker">Сопровождение абитуриента · Колледж ГУАП</span>
          <h1>Кабинет родителя</h1>
        </div>
        {!isLoading && !isError && childrenList.length > 0 && (
          <ChildSwitcherBar
            childrenList={childrenList}
            selectedStudentId={activeStudentId}
            onSelectChild={handleSelectChild}
            onOpenLinkModal={() => setLinkModalOpen(true)}
          />
        )}
      </header>

      {isOffline && (
        <div className="parent-offline-banner" role="status">
          <WifiOff size={16} strokeWidth={1.65} aria-hidden="true" />
          <span>Нет подключения к сети. Показаны последние загруженные данные</span>
        </div>
      )}

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить кабинет родителя"
            description={formatErrorMessage(
              overviewQuery.error ?? childrenQuery.error,
              'Проверьте подключение к серверу и повторите попытку',
            )}
            onRetry={() => {
              void childrenQuery.refetch();
              if (activeStudentId) {
                void overviewQuery.refetch();
              }
            }}
          />
        </Card>
      ) : childrenList.length === 0 ? (
        <section
          className="parent-showcase parent-empty-showcase"
          aria-labelledby="parent-empty-heading"
        >
          <div className="parent-showcase-visual" aria-hidden="true">
            <AerospaceBannerArt variant="parent" />
            <div className="parent-showcase-visual-inner">
              <span className="parent-showcase-eyebrow">Колледж СПО ГУАП</span>
              <p className="parent-empty-quote">
                Средний балл аттестата, этапы поступления и профпробы ребёнка в одном контуре
              </p>
            </div>
          </div>
          <div className="parent-showcase-metrics parent-empty-body">
            <h2 id="parent-empty-heading">Профиль ребёнка ещё не добавлен</h2>
            <p>
              Попросите ребёнка открыть свой профиль и продиктовать код доступа формата GUAP26.
              После подключения здесь появятся средний балл аттестата, маршрут поступления в Колледж
              ГУАП и профпробы.
            </p>
            <ol className="parent-empty-ledger">
              <li>
                <span className="parent-ledger-index">01</span>
                <span>Откройте раздел профиля на устройстве школьника</span>
              </li>
              <li>
                <span className="parent-ledger-index">02</span>
                <span>Скопируйте код доступа из 6–8 символов</span>
              </li>
              <li>
                <span className="parent-ledger-index">03</span>
                <span>Подключите профиль и следите за готовностью к СПО</span>
              </li>
            </ol>
            <div className="parent-empty-actions">
              <Button onClick={() => setLinkModalOpen(true)}>
                <UserPlus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Добавить профиль ребёнка</span>
              </Button>
            </div>
          </div>
        </section>
      ) : (
        overview && (
          <>
            <section aria-label="Сводка по ребёнку" className="parent-showcase">
              <div className="parent-showcase-visual">
                <AerospaceBannerArt variant="parent" />
                <div className="parent-showcase-visual-inner">
                  <div className="parent-showcase-student">
                    <span className="parent-showcase-eyebrow">
                      {[
                        formatEducationStage(
                          overview.student.educationStage,
                          overview.student.gradeOrCourse,
                        ),
                        overview.student.city,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <h2>{overview.student.fullName}</h2>
                  </div>

                  <div className="parent-showcase-goal">
                    {(() => {
                      const goalLevelLabel = formatSpecialtyLevel(overview.goalSpecialty?.level);
                      const goalAffiliation = overview.goalSpecialty
                        ? formatSpecialtyAffiliation(
                            overview.goalSpecialty.organizationName,
                            overview.goalSpecialty.instituteName,
                          )
                        : null;
                      return (
                        <>
                          <span className="parent-showcase-goal-kicker">
                            {goalLevelLabel
                              ? `Целевая специальность · ${goalLevelLabel}`
                              : 'Целевая специальность'}
                          </span>
                          {overview.goalSpecialty ? (
                            <>
                              <strong>
                                {overview.goalSpecialty.code} · {overview.goalSpecialty.title}
                              </strong>
                              {goalAffiliation && (
                                <span className="parent-showcase-goal-inst">{goalAffiliation}</span>
                              )}
                            </>
                          ) : (
                            <>
                              <strong>Специальность ещё не выбрана</strong>
                              <span className="parent-showcase-goal-inst">
                                Колледж (ФПТИ) СПО ГУАП
                              </span>
                            </>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div className="parent-showcase-actions">
                    <Link to="/parent/progress" className="parent-showcase-cta">
                      <span>Детали прогресса</span>
                      <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                    <Link to="/parent/reports" className="parent-showcase-link">
                      <span>Сводный отчёт</span>
                      <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>

              <div className="parent-showcase-metrics">
                <div className="parent-metric-instrument">
                  <div className="parent-instrument-head">
                    <span className="parent-instrument-label">Средний балл аттестата</span>
                    {overview.gpaReadinessPercent !== null ? (
                      <ParentStatusText tone={gpaAboveCutoff ? 'success' : 'brand'}>
                        Готовность: {overview.gpaReadinessPercent}%
                      </ParentStatusText>
                    ) : (
                      <ParentStatusText tone="neutral">
                        {overview.student.gpa === null ? 'Балл не указан' : 'Порог не задан'}
                      </ParentStatusText>
                    )}
                  </div>
                  <div className="parent-instrument-readout">
                    <span className="parent-instrument-figure">
                      {overview.student.gpa !== null
                        ? overview.student.gpa.toFixed(2)
                        : 'Не указан'}
                    </span>
                    <span className="parent-instrument-caption">
                      {overview.goalSpecialty
                        ? overview.goalSpecialty.passingGpa !== null
                          ? (() => {
                              const conditionsText = formatPassingConditions(
                                overview.goalSpecialty.passingConditions,
                              );
                              return conditionsText
                                ? `Проходной ориентир: ${overview.goalSpecialty.passingGpa.toFixed(2)} · ${conditionsText}`
                                : `Проходной ориентир: ${overview.goalSpecialty.passingGpa.toFixed(2)}`;
                            })()
                          : 'Проходной балл не указан'
                        : 'Ориентир появится после выбора специальности'}
                    </span>
                  </div>
                  <ParentGpaScale
                    gpa={overview.student.gpa}
                    passingGpa={overview.goalSpecialty?.passingGpa ?? null}
                  />
                </div>

                <div className="parent-hairline" />

                <div className="parent-flightpath">
                  <div className="parent-flightpath-head">
                    <div>
                      <span className="parent-instrument-label">Маршрут поступления</span>
                      <strong className="parent-flightpath-summary">
                        {totalSteps > 0
                          ? `Выполнено ${completedSteps} из ${totalSteps} этапов`
                          : 'Этапы сформируются после диагностики'}
                      </strong>
                    </div>
                    <span
                      className="parent-flightpath-pct"
                      role="progressbar"
                      aria-label="Прогресс маршрута"
                      aria-valuenow={roadmapPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      {roadmapPercent}%
                    </span>
                  </div>

                  {roadmapSteps.length > 0 && (
                    <div className="parent-flightpath-track" aria-hidden="true">
                      <div className="parent-flightpath-line">
                        <div
                          className="parent-flightpath-fill"
                          style={{ inlineSize: `${roadmapPercent}%` }}
                        />
                      </div>
                      <ol className="parent-flightpath-nodes">
                        {roadmapSteps.map((step, index) => {
                          const isCurrent = nextRoadmapStep?.id === step.id;
                          const state =
                            step.status === 'COMPLETED'
                              ? 'completed'
                              : isCurrent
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
                  )}

                  {nextRoadmapStep && (
                    <div className="parent-flightpath-foot">
                      <span className="parent-flightpath-next">
                        Текущий шаг: <strong>{nextRoadmapStep.title}</strong>
                      </span>
                      <Link to="/parent/progress" className="parent-flightpath-link">
                        <span>Маршрут</span>
                        <ArrowRight size={14} strokeWidth={1.8} aria-hidden="true" />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <nav aria-label="Быстрые переходы" className="parent-command-matrix">
              <Link to="/parent/progress" className="parent-command-cell">
                <div className="parent-command-top">
                  <span className="parent-command-meta">
                    <TrendingUp size={17} strokeWidth={1.65} aria-hidden="true" />
                    <span className="parent-command-index">01</span>
                  </span>
                  <ArrowUpRight
                    className="parent-command-arrow"
                    size={16}
                    strokeWidth={1.65}
                    aria-hidden="true"
                  />
                </div>
                <strong>Прогресс</strong>
                <span>Маршрут, диагностика и профпробы</span>
              </Link>

              <Link to="/parent/reports" className="parent-command-cell">
                <div className="parent-command-top">
                  <span className="parent-command-meta">
                    <FileText size={17} strokeWidth={1.65} aria-hidden="true" />
                    <span className="parent-command-index">02</span>
                  </span>
                  <ArrowUpRight
                    className="parent-command-arrow"
                    size={16}
                    strokeWidth={1.65}
                    aria-hidden="true"
                  />
                </div>
                <strong>Отчёты</strong>
                <span>Навыки и рекомендации по специальностям</span>
              </Link>

              <Link to="/parent/consents" className="parent-command-cell">
                <div className="parent-command-top">
                  <span className="parent-command-meta">
                    <ShieldCheck size={17} strokeWidth={1.65} aria-hidden="true" />
                    <span className="parent-command-index">03</span>
                  </span>
                  {overview.pendingConsentsCount > 0 ? (
                    <span className="parent-command-count">{overview.pendingConsentsCount}</span>
                  ) : (
                    <ArrowUpRight
                      className="parent-command-arrow"
                      size={16}
                      strokeWidth={1.65}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <strong>Согласия</strong>
                <span>Подтверждение документов и доступов</span>
              </Link>

              <Link to="/parent/notifications" className="parent-command-cell">
                <div className="parent-command-top">
                  <span className="parent-command-meta">
                    <Bell size={17} strokeWidth={1.65} aria-hidden="true" />
                    <span className="parent-command-index">04</span>
                  </span>
                  {unreadNotificationsCount > 0 ? (
                    <span className="parent-command-count">{unreadNotificationsCount}</span>
                  ) : (
                    <ArrowUpRight
                      className="parent-command-arrow"
                      size={16}
                      strokeWidth={1.65}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <strong>Уведомления</strong>
                <span>События по этапам и профпробам</span>
              </Link>
            </nav>

            <div className="parent-ledger-split">
              <section className="parent-ledger-col" aria-labelledby="parent-next-step-heading">
                <div className="parent-section-head">
                  <h2 id="parent-next-step-heading">Ближайший этап маршрута</h2>
                  <Link to="/parent/progress" className="parent-section-link">
                    <span>Весь маршрут</span>
                    <ArrowRight size={15} strokeWidth={1.65} aria-hidden="true" />
                  </Link>
                </div>

                {nextRoadmapStep ? (
                  <div className="parent-next-step-editorial">
                    <div className="parent-step-meta">
                      <ParentStatusText
                        tone={nextRoadmapStep.status === 'ACTIVE' ? 'brand' : 'neutral'}
                      >
                        Этап {nextRoadmapStep.order}
                      </ParentStatusText>
                      <span aria-hidden="true">·</span>
                      <span className="parent-xp-text">+{nextRoadmapStep.xpReward} XP</span>
                    </div>
                    <h3>{nextRoadmapStep.title}</h3>
                    <p>{nextRoadmapStep.description}</p>
                  </div>
                ) : (
                  <p className="parent-empty-note">
                    {totalSteps > 0
                      ? 'Все этапы текущего маршрута выполнены.'
                      : 'Этапы маршрута появятся после прохождения диагностики.'}
                  </p>
                )}
              </section>

              <section className="parent-ledger-col" aria-labelledby="parent-trials-heading">
                <div className="parent-section-head">
                  <h2 id="parent-trials-heading">Активные профпробы</h2>
                  <Link to="/parent/progress?tab=trials" className="parent-section-link">
                    <span>Все профпробы</span>
                    <ArrowRight size={15} strokeWidth={1.65} aria-hidden="true" />
                  </Link>
                </div>

                {activeTrials.length > 0 ? (
                  <ul className="parent-trial-feed">
                    {activeTrials.map((trial) => (
                      <li key={trial.id} className="parent-trial-row">
                        <div className="parent-trial-row-top">
                          <h3>{trial.title}</h3>
                          <span className="parent-skill-score">{trial.progressPercent}%</span>
                        </div>
                        <div className="parent-trial-inline-meta">
                          <ParentStatusText tone={trial.format === 'ONLINE' ? 'info' : 'warning'}>
                            {trial.format === 'ONLINE' ? 'Онлайн' : 'Офлайн'}
                          </ParentStatusText>
                          <span aria-hidden="true">·</span>
                          <ParentStatusText
                            tone={trial.status === 'COMPLETED' ? 'success' : 'brand'}
                          >
                            {trial.status === 'COMPLETED' ? 'Завершена' : 'В процессе'}
                          </ParentStatusText>
                        </div>
                        <ParentProgressTrack
                          label={`Прогресс профпробы «${trial.title}»`}
                          value={trial.progressPercent}
                          tone={trial.status === 'COMPLETED' ? 'success' : 'brand'}
                        />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="parent-empty-note">
                    Пока нет активных или завершённых профпроб. Когда ребёнок запишется на курс,
                    прогресс появится здесь.
                  </p>
                )}
              </section>
            </div>
          </>
        )
      )}

      <LinkChildModal open={linkModalOpen} onClose={() => setLinkModalOpen(false)} demo={demo} />
    </div>
  );
}
