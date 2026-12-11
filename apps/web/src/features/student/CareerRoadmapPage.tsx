import { calculateEarnedRoadmapXp, calculateRoadmapProgress } from '@career-nav/domain';
import type { RoadmapStep } from '@career-nav/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  Calculator,
  Check,
  Compass,
  Cpu,
  GraduationCap,
  Lock,
  Star,
  Trophy,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  formatShortDate,
  mapRoadmapTargetToWebRoute,
  type StudentRoadmapData,
  studentQueryKeys,
  studentRepository,
} from '@/services/studentRepository';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, useToast } from '@/ui';
import { RocketVehicleSvg } from '../landing/illustrations/RocketVehicleSvg';
import { UniversityStationSvg } from '../landing/illustrations/UniversityStationSvg';
import { filterRoadmapSteps, type RoadmapFilter, RoadmapHudHeader } from './RoadmapHudHeader';
import { calculateRoadmapLayout, RoadmapMapSvg } from './RoadmapMapSvg';
import './student.css';
import './roadmap.css';

export { filterRoadmapSteps, type RoadmapFilter };

const DEFAULT_MAP_WIDTH = 640;
const DEFAULT_POPOVER_HEIGHT = 228;

const STAGE_ICONS: readonly LucideIcon[] = [
  Compass,
  Cpu,
  Calculator,
  BookOpen,
  Award,
  GraduationCap,
];

function getStageIcon(step: RoadmapStep): LucideIcon {
  if (step.order >= 6 && step.category === 'ADMISSION') {
    return GraduationCap;
  }
  const route = step.targetRoute.toLowerCase();
  if (route.includes('diagnostic')) return Compass;
  if (route.includes('trial')) return Cpu;
  if (route.includes('calculator') || route.includes('admission')) return Calculator;
  if (route.includes('specialt') || route.includes('matching')) return BookOpen;
  if (route.includes('achiev')) return Award;
  return STAGE_ICONS[(Math.max(1, step.order) - 1) % STAGE_ICONS.length] ?? Compass;
}

function RoadmapSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <Skeleton variant="line" />
      <div className="roadmap-hud">
        <Skeleton variant="line" />
        <Skeleton variant="line" />
        <Skeleton variant="line" />
      </div>
      <Skeleton variant="block" />
      <Skeleton variant="block" />
    </div>
  );
}

export function CareerRoadmapPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<RoadmapFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [mapWidth, setMapWidth] = useState<number>(DEFAULT_MAP_WIDTH);
  const [popoverHeight, setPopoverHeight] = useState<number>(DEFAULT_POPOVER_HEIGHT);

  const canvasRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const nodeButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const roadmapQuery = useQuery({
    queryKey: studentQueryKeys.roadmap,
    queryFn: ({ signal }) => studentRepository.getRoadmap(signal),
    retry: false,
  });

  const gamificationQuery = useQuery({
    queryKey: studentQueryKeys.achievements,
    queryFn: ({ signal }) => studentRepository.getAchievements(signal),
    retry: false,
  });

  const toggleMutation = useMutation({
    mutationFn: (step: RoadmapStep) => studentRepository.toggleRoadmapStep(step),
    onSuccess: ({ roadmap: updated, xpAdded }, step) => {
      const wasCompleted = step.status === 'COMPLETED';
      queryClient.setQueryData<StudentRoadmapData>(studentQueryKeys.roadmap, updated);
      void queryClient.invalidateQueries({ queryKey: studentQueryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: studentQueryKeys.achievements });
      showToast({
        tone: 'success',
        message: wasCompleted
          ? 'Этап возвращён в работу'
          : xpAdded > 0
            ? `Этап выполнен: +${xpAdded} XP`
            : 'Этап снова отмечен выполненным',
      });
    },
    onError: () => {
      showToast({ tone: 'error', message: 'Не удалось обновить этап. Попробуйте ещё раз' });
    },
  });

  const closePopoverAndRestoreFocus = useCallback((stepId: string | null) => {
    setExpandedId(null);
    if (stepId) {
      nodeButtonRefs.current[stepId]?.focus();
    }
  }, []);

  useEffect(() => {
    if (!expandedId) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePopoverAndRestoreFocus(expandedId);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [closePopoverAndRestoreFocus, expandedId]);

  useLayoutEffect(() => {
    const node = canvasRef.current;
    if (!node) return;

    const updateWidth = () => {
      const rectWidth = Math.round(node.getBoundingClientRect().width);
      if (rectWidth > 0) {
        setMapWidth(rectWidth);
      }
    };
    updateWidth();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(node);
    return () => observer.disconnect();
  }, [roadmapQuery.data, filter]);

  useLayoutEffect(() => {
    if (!expandedId) return;
    const popNode = popoverRef.current;
    if (!popNode) return;

    const updateHeight = () => {
      const rectHeight = Math.round(popNode.getBoundingClientRect().height);
      if (rectHeight > 0) {
        setPopoverHeight(rectHeight);
      }
    };
    updateHeight();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(updateHeight);
    observer.observe(popNode);
    return () => observer.disconnect();
  }, [expandedId]);

  const roadmap = roadmapQuery.data;

  const visibleSteps = useMemo(
    () => (roadmap ? filterRoadmapSteps(roadmap.steps, filter) : []),
    [filter, roadmap],
  );

  const completedCount = useMemo(
    () => (roadmap ? roadmap.steps.filter((step) => step.status === 'COMPLETED').length : 0),
    [roadmap],
  );

  const activeCount = useMemo(
    () => (roadmap ? roadmap.steps.filter((step) => step.status === 'ACTIVE').length : 0),
    [roadmap],
  );

  const earnedXp = useMemo(
    () => (roadmap ? calculateEarnedRoadmapXp(roadmap.steps) : 0),
    [roadmap],
  );

  const completionPercent = useMemo(
    () => (roadmap ? calculateRoadmapProgress(roadmap.steps) : 0),
    [roadmap],
  );

  const level = Math.max(1, Math.floor(earnedXp / 200) + 1);
  const streakDays = gamificationQuery.data?.currentStreakDays ?? 0;
  const allCompleted = Boolean(
    roadmap && roadmap.steps.length > 0 && completedCount === roadmap.steps.length,
  );
  const primaryActiveStepId = useMemo(
    () => visibleSteps.find((step) => step.status === 'ACTIVE')?.id ?? null,
    [visibleSteps],
  );

  const { nodeOffsets, nodePositions, trophyPosition, totalSvgHeight } = useMemo(
    () => calculateRoadmapLayout(visibleSteps, mapWidth, expandedId, popoverHeight),
    [expandedId, mapWidth, popoverHeight, visibleSteps],
  );

  if (roadmapQuery.isPending) {
    return <RoadmapSkeleton />;
  }

  if (roadmapQuery.isError || !roadmap) {
    return (
      <div className="student-workspace">
        <Card>
          <ErrorState
            title="Не удалось загрузить карту маршрута"
            description="Проверьте подключение и повторите попытку, чтобы открыть этапы поступления в Колледж ГУАП"
            onRetry={() => void roadmapQuery.refetch()}
          />
        </Card>
      </div>
    );
  }

  const busyStepId = toggleMutation.isPending ? toggleMutation.variables?.id : null;

  return (
    <div className="student-workspace roadmap-page">
      <header className="student-page-head">
        <div>
          <h1>Карьерный маршрут</h1>
          <p className="student-page-subtitle">
            Интерактивная карта поступления в Колледж (ФПТИ) СПО ГУАП
          </p>
        </div>
      </header>

      <RoadmapHudHeader
        streakDays={streakDays}
        earnedXp={earnedXp}
        level={level}
        goalTitle={roadmap.currentGoalTitle}
        completedCount={completedCount}
        activeCount={activeCount}
        totalSteps={roadmap.steps.length}
        completionPercent={completionPercent}
        filter={filter}
        onFilterChange={(next) => {
          setFilter(next);
          setExpandedId(null);
        }}
      />

      {visibleSteps.length === 0 ? (
        <Card>
          <EmptyState
            title="Здесь пока пусто"
            description="Измените фильтр, чтобы увидеть остальные этапы маршрута поступления"
            action={
              <Button variant="secondary" onClick={() => setFilter('all')}>
                Показать все этапы
              </Button>
            }
          />
        </Card>
      ) : (
        <div ref={canvasRef} className="roadmap-map-canvas" data-testid="roadmap-winding-map">
          <RoadmapMapSvg
            mapWidth={mapWidth}
            totalSvgHeight={totalSvgHeight}
            visibleSteps={visibleSteps}
            nodePositions={nodePositions}
            trophyPosition={trophyPosition}
            allCompleted={allCompleted}
          />

          <div className="roadmap-nodes-layer">
            {visibleSteps.map((step, index) => {
              const isDone = step.status === 'COMPLETED';
              const isActive = step.status === 'ACTIVE';
              const isPrimaryActive = isActive && step.id === primaryActiveStepId;
              const isLocked = step.status === 'LOCKED';
              const isExpanded = expandedId === step.id;
              const isBusy = busyStepId === step.id;
              const StageIcon = getStageIcon(step);
              const offsetX = nodeOffsets[index] ?? 0;
              const popoverWidth = Math.min(512, mapWidth);
              const popoverLeftEdge = (mapWidth - popoverWidth) / 2;
              const nodeCenterX = mapWidth / 2 + offsetX;
              const pointerOffsetX = Math.max(
                28,
                Math.min(popoverWidth - 42, nodeCenterX - popoverLeftEdge - 7),
              );
              const targetHref = mapRoadmapTargetToWebRoute(step.targetRoute);

              return (
                <div key={step.id} className="roadmap-node-slot">
                  <div className="roadmap-node-row">
                    <div
                      className="roadmap-node-cluster"
                      style={{ transform: `translateX(${offsetX}px)` }}
                    >
                      {isPrimaryActive ? (
                        <div className="roadmap-callout-wrap" aria-hidden="true">
                          <span className="roadmap-callout-bubble">
                            {completedCount > 0 ? 'Текущий этап' : 'Старт полёта'}
                          </span>
                        </div>
                      ) : (
                        <div className="roadmap-callout-spacer" aria-hidden="true" />
                      )}

                      <div className="roadmap-disc-frame">
                        {isPrimaryActive && (
                          <div className="roadmap-rocket-companion" aria-hidden="true">
                            <RocketVehicleSvg className="roadmap-rocket-svg" showExhaust />
                          </div>
                        )}

                        <button
                          ref={(el) => {
                            nodeButtonRefs.current[step.id] = el;
                          }}
                          type="button"
                          className="roadmap-node-btn"
                          data-status={step.status}
                          data-testid={`roadmap-stage-${step.id}`}
                          aria-label={`Этап ${step.order}: ${step.title}`}
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedId((current) => (current === step.id ? null : step.id))
                          }
                        >
                          <span className="roadmap-disc-top" aria-hidden="true">
                            {isDone ? (
                              <Check size={22} strokeWidth={2.2} />
                            ) : isLocked ? (
                              <Lock size={20} strokeWidth={1.75} />
                            ) : (
                              <StageIcon size={22} strokeWidth={1.75} />
                            )}
                          </span>
                          {isDone && (
                            <span className="roadmap-star-badge" aria-hidden="true">
                              <Star size={10} fill="currentColor" strokeWidth={1.8} />
                            </span>
                          )}
                        </button>
                      </div>

                      <span
                        className={`roadmap-caption-pill ${
                          isActive
                            ? 'roadmap-caption-pill--active'
                            : isLocked
                              ? 'roadmap-caption-pill--locked'
                              : ''
                        }`}
                      >
                        {step.title}
                      </span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div
                      ref={popoverRef}
                      className="roadmap-popover-wrap"
                      role="region"
                      aria-label={`Детали этапа ${step.order}: ${step.title}`}
                      data-testid={`roadmap-popover-${step.id}`}
                    >
                      <span
                        className="roadmap-popover-pointer"
                        data-status={step.status}
                        style={{ left: `${pointerOffsetX}px` }}
                        aria-hidden="true"
                      />

                      <div className="roadmap-popover-card" data-status={step.status}>
                        <div className="roadmap-popover-head">
                          <div className="roadmap-popover-title-col">
                            <span className="roadmap-popover-order">
                              Этап {step.order} из {roadmap.steps.length}
                            </span>
                            <h3>{step.title}</h3>
                          </div>
                          <div className="roadmap-popover-head-right">
                            <Badge tone="brand">
                              <span className="student-tabular">+{step.xpReward} XP</span>
                            </Badge>
                            <Button
                              variant="quiet"
                              iconOnly
                              aria-label="Закрыть детали этапа"
                              onClick={() => closePopoverAndRestoreFocus(step.id)}
                            >
                              <X size={18} strokeWidth={1.75} aria-hidden="true" />
                            </Button>
                          </div>
                        </div>

                        <p className="roadmap-popover-description">{step.description}</p>

                        <div className="roadmap-popover-badges">
                          {isDone ? (
                            <Badge tone="success">
                              {step.completedAt
                                ? `Завершён ${formatShortDate(step.completedAt)}`
                                : 'Завершён'}
                            </Badge>
                          ) : isLocked ? (
                            <Badge tone="neutral">Откроется после предыдущего этапа</Badge>
                          ) : (
                            <Badge tone="info">Активный этап</Badge>
                          )}
                        </div>

                        <div className="roadmap-popover-actions">
                          <Button
                            variant={isDone ? 'secondary' : 'primary'}
                            disabled={isLocked || toggleMutation.isPending}
                            data-testid={`roadmap-toggle-${step.id}`}
                            onClick={() => toggleMutation.mutate(step)}
                          >
                            {isBusy
                              ? 'Сохранение…'
                              : isDone
                                ? 'Выполнено — вернуть'
                                : isLocked
                                  ? 'Закрыто'
                                  : `Завершить этап · +${step.xpReward} XP`}
                          </Button>

                          <Button
                            variant="secondary"
                            disabled={isLocked}
                            data-testid={`roadmap-open-${step.id}`}
                            onClick={() => navigate(targetHref)}
                          >
                            <span>Открыть модуль</span>
                            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            <div className="roadmap-trophy-wrap" data-testid="roadmap-trophy-milestone">
              <div className="roadmap-station-visual" aria-hidden="true">
                <UniversityStationSvg />
              </div>

              <div className="roadmap-trophy-card">
                <span className="roadmap-trophy-kicker">
                  <Trophy size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {allCompleted ? 'Орбита достигнута · +500 XP' : 'Финальная станция · +500 XP'}
                  </span>
                </span>
                <p className="roadmap-trophy-title">Финал · Подача документов в Колледж ГУАП</p>
                <Link to="/student/calculator" className="roadmap-trophy-link">
                  <span>Калькулятор аттестата и подача документов</span>
                  <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
