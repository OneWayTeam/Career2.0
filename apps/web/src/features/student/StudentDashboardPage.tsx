import {
  calculateCollegeAdmissionChance,
  type CollegeAdmissionLevel,
  getNextActiveRoadmapStep,
} from '@career-nav/domain';
import type { RoadmapStep } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import { Award, ChevronRight, Clock, Compass, Minus, Plus, Star } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { badgeMedallionUnlocked, naviBannerBg, naviOrb } from '@/assets/student-dashboard';
import { notificationsRepository } from '@/services/notificationsRepository';
import {
  studentDashboardExtras,
  type StudentDiagnosticRadarAxis,
  studentExtrasQueryKeys,
  type StudentSpecialtySummary,
} from '@/services/studentDashboardExtras';
import {
  calculateReadiness,
  mapRoadmapTargetToWebRoute,
  normalizeCertificateGpa,
  parseCertificateGpa,
  studentQueryKeys,
  studentRepository,
} from '@/services/studentRepository';
import { useAppStore } from '@/store/appStore';
import { ErrorState, Skeleton } from '@/ui';
import { ReadinessTrajectoryStage } from './ReadinessTrajectoryStage';
import './student-dashboard.css';

export interface AdmissionDeadline {
  id: string;
  title: string;
  dateLabel: string;
  hint: string;
  href: string;
  periodLabel?: string;
  isActive?: boolean;
  startDate?: string;
  endDate?: string;
}

/** Reference dates of the GUAP College (СПО) 2026 admission campaign. */
export const ADMISSION_DEADLINES: readonly AdmissionDeadline[] = [
  {
    id: 'docs',
    title: 'Приём документов в Колледж ГУАП (бюджет)',
    dateLabel: '15.08.2026',
    periodLabel: 'С 20 июня по 15 августа',
    hint: 'Проверьте средний балл аттестата в калькуляторе',
    href: '/student/calculator',
    startDate: '2026-06-20T00:00:00+03:00',
    endDate: '2026-08-15T23:59:59+03:00',
  },
  {
    id: 'consent',
    title: 'Подача оригинала аттестата на зачисление',
    dateLabel: '18.08.2026',
    periodLabel: 'До 18 августа (18:00)',
    hint: 'Сравните специальности СПО и проходные баллы',
    href: '/student/specialties',
    startDate: '2026-08-16T00:00:00+03:00',
    endDate: '2026-08-18T18:00:00+03:00',
  },
  {
    id: 'enrollment_order',
    title: 'Приказ о зачислении в Колледж ГУАП',
    dateLabel: '22.08.2026',
    periodLabel: '22 августа',
    hint: 'Проверьте итоговые списки и специальности СПО',
    href: '/student/specialties',
    startDate: '2026-08-22T00:00:00+03:00',
    endDate: '2026-08-22T23:59:59+03:00',
  },
];

const CONSENT_DEADLINE = ADMISSION_DEADLINES.find((item) => item.id === 'consent');
const NAVI_QUICK_PROMPTS = ['Куда пойти после СПО?', 'Оценить шансы на бюджет'] as const;
// Matches the 3.00–5.00 school certificate GPA bounds enforced inside @career-nav/domain.
const MIN_CERTIFICATE_GPA = 3.0;
const MAX_CERTIFICATE_GPA = 5.0;
const PREVIEW_GPA_STEP = 0.05;
const EXTRAS_STALE_TIME_MS = 5 * 60_000;
const MAX_COUNTDOWN_WINDOW_DAYS = 180;
const MS_PER_DAY = 86_400_000;
const RADAR_CENTER = 40;
const RADAR_MAX_RADIUS = 32;
const RADAR_MIN_RADIUS = 6;
const RADAR_DEFAULT_SIDES = 6;

function clampPreviewGpa(value: number): number {
  return (
    Math.round(Math.min(MAX_CERTIFICATE_GPA, Math.max(MIN_CERTIFICATE_GPA, value)) * 100) / 100
  );
}

function mapAdmissionLevelToTone(level: CollegeAdmissionLevel): 'high' | 'mid' | 'low' {
  if (level === 'HIGH') return 'high';
  if (level === 'MEDIUM') return 'mid';
  return 'low';
}

export function isAdmissionDeadlineActive(
  deadline: AdmissionDeadline,
  now: Date = new Date(),
): boolean {
  if (deadline.startDate && deadline.endDate) {
    const nowMs = now.getTime();
    const startMs = Date.parse(deadline.startDate);
    const endMs = Date.parse(deadline.endDate);
    if (Number.isFinite(startMs) && Number.isFinite(endMs)) {
      return nowMs >= startMs && nowMs <= endMs;
    }
  }
  return Boolean(deadline.isActive);
}

export interface RoadmapFrontier {
  solidRatio: number;
  frontierIndex: number;
}

export function computeRoadmapFrontier(
  steps: readonly Pick<RoadmapStep, 'id' | 'status'>[],
  activeStepId: string | null = null,
): RoadmapFrontier {
  const total = steps.length;
  if (total <= 1) {
    return { solidRatio: 0, frontierIndex: 0 };
  }

  let contiguousCompleted = 0;
  for (const step of steps) {
    if (step.status === 'COMPLETED') {
      contiguousCompleted += 1;
    } else {
      break;
    }
  }

  if (contiguousCompleted >= total) {
    return { solidRatio: 1, frontierIndex: total - 1 };
  }

  const activeIndex =
    activeStepId !== null ? steps.findIndex((step) => step.id === activeStepId) : -1;

  if (activeIndex >= 0 && activeIndex <= contiguousCompleted) {
    return {
      solidRatio: activeIndex / (total - 1),
      frontierIndex: activeIndex,
    };
  }

  if (contiguousCompleted > 0) {
    return {
      solidRatio: contiguousCompleted / (total - 1),
      frontierIndex: contiguousCompleted,
    };
  }

  if (activeIndex > 0) {
    return {
      solidRatio: activeIndex / (total - 1),
      frontierIndex: activeIndex,
    };
  }

  return { solidRatio: 0, frontierIndex: 0 };
}

function pluralizeRu(count: number, one: string, few: string, many: string): string {
  const mod100 = Math.abs(count) % 100;
  const mod10 = mod100 % 10;
  if (mod100 > 10 && mod100 < 20) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

function formatCheckpointsLabel(count: number): string {
  const adjective = pluralizeRu(count, 'контрольная', 'контрольные', 'контрольных');
  const noun = pluralizeRu(count, 'точка', 'точки', 'точек');
  return `${count} ${adjective} ${noun}`;
}

function getDaysUntilOriginalsDeadline(now: Date = new Date()): number | null {
  const targetIso = CONSENT_DEADLINE?.endDate;
  if (!targetIso) return null;
  const targetMs = Date.parse(targetIso);
  if (!Number.isFinite(targetMs)) return null;
  const diffDays = Math.ceil((targetMs - now.getTime()) / MS_PER_DAY);
  if (diffDays >= 1 && diffDays <= MAX_COUNTDOWN_WINDOW_DAYS) {
    return diffDays;
  }
  return null;
}

function formatFallbackOriginalsNotice(): string {
  const period = CONSENT_DEADLINE?.periodLabel ?? CONSENT_DEADLINE?.dateLabel ?? '';
  if (!period) {
    return 'Сроки подачи оригиналов уточняются';
  }
  return `Подача оригиналов аттестата на бюджет: ${period.charAt(0).toLowerCase()}${period.slice(1)}`;
}

function getStepStatusLabel(status: string, isCurrent: boolean): string {
  if (status === 'COMPLETED') return 'Выполнен';
  if (isCurrent) return 'Текущий этап';
  return 'Впереди';
}

function hasCompletedDiagnosticStep(steps: readonly RoadmapStep[]): boolean {
  return steps.some(
    (step) =>
      step.status === 'COMPLETED' &&
      (step.targetRoute.toLowerCase().includes('diagnostic') || /диагностик/i.test(step.title)),
  );
}

function getFeaturedSpecialtyCodes(
  goalCode: string | null,
  catalog: readonly StudentSpecialtySummary[],
): readonly string[] {
  const ordered = [
    ...(goalCode ? [goalCode.trim()] : []),
    ...catalog.map((item) => item.code.trim()),
  ].filter((code) => code.length > 0);
  return Array.from(new Set(ordered)).slice(0, 3);
}

function polarRadarPoint(index: number, sides: number, radius: number): { x: number; y: number } {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / sides;
  return {
    x: Number((RADAR_CENTER + Math.cos(angle) * radius).toFixed(1)),
    y: Number((RADAR_CENTER + Math.sin(angle) * radius).toFixed(1)),
  };
}

function formatPolygonPoints(points: readonly { x: number; y: number }[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(' ');
}

function DashboardSkeleton() {
  return (
    <div className="sd-dashboard" aria-busy="true" aria-label="Загрузка главной страницы">
      <div className="sd-skeleton-hero">
        <div className="sd-skeleton-copy">
          <div className="sd-skeleton-pill">
            <Skeleton variant="block" />
          </div>
          <div className="sd-skeleton-heading">
            <Skeleton variant="block" />
          </div>
          <div className="sd-skeleton-actions">
            <Skeleton variant="block" />
          </div>
        </div>
        <div className="sd-skeleton-stage">
          <Skeleton variant="block" />
        </div>
      </div>

      <div className="sd-row-two">
        <div className="sd-skeleton-wide">
          <Skeleton variant="block" />
        </div>
        <div className="sd-skeleton-wide">
          <Skeleton variant="block" />
        </div>
      </div>

      <div className="sd-row-four">
        <div className="sd-skeleton-compact">
          <Skeleton variant="block" />
        </div>
        <div className="sd-skeleton-compact">
          <Skeleton variant="block" />
        </div>
        <div className="sd-skeleton-compact">
          <Skeleton variant="block" />
        </div>
        <div className="sd-skeleton-compact">
          <Skeleton variant="block" />
        </div>
      </div>

      <div className="sd-row-two">
        <div className="sd-skeleton-panel">
          <Skeleton variant="block" />
        </div>
        <div className="sd-skeleton-panel">
          <Skeleton variant="block" />
        </div>
      </div>
    </div>
  );
}

function MiniRadarGraphic({ axes }: { axes: readonly StudentDiagnosticRadarAxis[] | null }) {
  const visibleAxes = axes && axes.length >= 3 ? axes.slice(0, RADAR_DEFAULT_SIDES) : null;
  const sides = visibleAxes ? visibleAxes.length : RADAR_DEFAULT_SIDES;
  const gridClass = visibleAxes ? 'sd-radar-grid' : 'sd-radar-grid sd-radar-grid--pending';
  const rings = [RADAR_MAX_RADIUS, RADAR_MAX_RADIUS * (2 / 3), RADAR_MAX_RADIUS / 3];
  const outerVertices = Array.from({ length: sides }, (_, index) =>
    polarRadarPoint(index, sides, RADAR_MAX_RADIUS),
  );
  const dataPoints = visibleAxes
    ? formatPolygonPoints(
        visibleAxes.map((axis, index) => {
          const clamped = Math.max(0, Math.min(100, axis.score));
          const radius = RADAR_MIN_RADIUS + (clamped / 100) * (RADAR_MAX_RADIUS - RADAR_MIN_RADIUS);
          return polarRadarPoint(index, sides, radius);
        }),
      )
    : null;

  return (
    <svg
      className="sd-radar-svg"
      viewBox="0 0 80 80"
      aria-hidden="true"
      data-testid="diagnostic-mini-radar"
      data-state={dataPoints ? 'completed' : 'pending'}
    >
      {rings.map((ringRadius, ringIndex) => (
        <polygon
          key={ringIndex}
          className={gridClass}
          points={formatPolygonPoints(
            Array.from({ length: sides }, (_, index) => polarRadarPoint(index, sides, ringRadius)),
          )}
        />
      ))}
      {outerVertices.map((vertex, index) => (
        <line
          key={index}
          className="sd-radar-axis"
          x1={RADAR_CENTER}
          y1={RADAR_CENTER}
          x2={vertex.x}
          y2={vertex.y}
        />
      ))}
      {dataPoints && (
        <polygon
          className="sd-radar-area"
          points={dataPoints}
          data-testid="diagnostic-radar-polygon"
        />
      )}
    </svg>
  );
}

function RoadmapStepper({
  steps,
  activeStepId,
}: {
  steps: readonly RoadmapStep[];
  activeStepId: string | null;
}) {
  const stepperId = useId();

  if (steps.length === 0) {
    return (
      <div className="sd-roadmap-track-wrap" aria-hidden="true">
        <span className="sd-roadmap-rail-track" />
      </div>
    );
  }

  const { solidRatio, frontierIndex } = computeRoadmapFrontier(steps, activeStepId);

  return (
    <div className="sd-roadmap-track-wrap" data-testid="roadmap-horizontal-bar">
      <span className="sd-roadmap-rail-track" aria-hidden="true" />
      <span
        className="sd-roadmap-rail-solid"
        style={{ transform: `translateY(-50%) scaleX(${solidRatio})` }}
        aria-hidden="true"
      />
      <ol className="sd-roadmap-nodes" aria-label="Контрольные точки маршрута">
        {steps.map((step, index) => {
          const ratio = steps.length === 1 ? 50 : (index / (steps.length - 1)) * 100;
          const isStart = index === 0;
          const isEnd = index === steps.length - 1;
          const isCompleted = step.status === 'COMPLETED';
          const isCompletedAhead = isCompleted && index > frontierIndex;
          const isCurrent = step.id === activeStepId;
          const statusLabel = getStepStatusLabel(step.status, isCurrent);
          const tooltipId = `${stepperId}-${step.id}`;
          const itemClasses = [
            'sd-roadmap-node-item',
            isStart ? 'sd-roadmap-node-item--edge-start' : '',
            isEnd ? 'sd-roadmap-node-item--edge-end' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const nodeClasses = [
            'sd-roadmap-node',
            isCompleted ? 'sd-roadmap-node--completed' : '',
            isCompletedAhead ? 'sd-roadmap-node--completed-ahead' : '',
            isCurrent ? 'sd-roadmap-node--active' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <li key={step.id} className={itemClasses} style={{ insetInlineStart: `${ratio}%` }}>
              <Link
                to={mapRoadmapTargetToWebRoute(step.targetRoute)}
                className={nodeClasses}
                aria-label={`${index + 1}. ${step.title} — ${statusLabel}`}
                aria-describedby={tooltipId}
                data-testid="roadmap-bar-milestone"
                data-active={isCurrent ? 'true' : undefined}
                data-out-of-order={isCompletedAhead ? 'true' : undefined}
              >
                <span className="sd-roadmap-dot" aria-hidden="true" />
              </Link>
              <span id={tooltipId} className="sd-roadmap-tooltip" role="tooltip">
                <strong>{step.title}</strong>
                <span>{statusLabel}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function StudentDashboardPage() {
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const hasAnimatedRef = useRef(false);
  const [draftGpa, setDraftGpa] = useState<number | null>(null);
  const [gpaInputText, setGpaInputText] = useState<string | null>(null);

  const setUnreadCount = useAppStore((state) => state.setUnreadCount);
  const hasSyncedUnreadCount = useAppStore((state) => state.hasSyncedUnreadCount);

  const dashboardQuery = useQuery({
    queryKey: studentQueryKeys.dashboard,
    queryFn: async ({ signal }) => {
      const [profile, roadmap, achievementsData, notifications] = await Promise.all([
        studentRepository.getProfile(signal),
        studentRepository.getRoadmap(signal),
        studentRepository.getAchievements(signal),
        notificationsRepository.listNotifications({ page: 1, limit: 50 }),
      ]);
      const specialtyKey = roadmap.currentGoalSpecialtyCode ?? roadmap.currentGoalSpecialtyId;
      const goalSpecialty = specialtyKey
        ? await studentRepository.getGoalSpecialty(specialtyKey, signal)
        : null;

      return {
        profile,
        roadmap,
        achievements: achievementsData.achievements,
        unreadCount: notifications.unreadCount,
        goalSpecialty,
      };
    },
    retry: false,
  });

  const isDataReady =
    !dashboardQuery.isPending && !dashboardQuery.isError && Boolean(dashboardQuery.data);

  const specialtiesQuery = useQuery({
    queryKey: studentExtrasQueryKeys.specialties,
    queryFn: ({ signal }) => studentDashboardExtras.listSpecialties(signal),
    enabled: isDataReady,
    retry: false,
    staleTime: EXTRAS_STALE_TIME_MS,
  });

  const diagnosticRadarQuery = useQuery({
    queryKey: studentExtrasQueryKeys.latestDiagnostic,
    queryFn: ({ signal }) => studentDashboardExtras.getLatestDiagnosticRadar(signal),
    enabled: isDataReady,
    retry: false,
    staleTime: EXTRAS_STALE_TIME_MS,
  });

  const trialsQuery = useQuery({
    queryKey: studentExtrasQueryKeys.trials,
    queryFn: ({ signal }) => studentDashboardExtras.getTrialsSummary(signal),
    enabled: isDataReady,
    retry: false,
    staleTime: EXTRAS_STALE_TIME_MS,
  });

  useEffect(() => {
    if (!dashboardQuery.data || hasSyncedUnreadCount) return;
    setUnreadCount(dashboardQuery.data.unreadCount);
  }, [dashboardQuery.data, hasSyncedUnreadCount, setUnreadCount]);

  useEffect(() => {
    if (!isDataReady || hasAnimatedRef.current) return;
    const container = rootRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      hasAnimatedRef.current = true;
      return;
    }

    const targets = container.querySelectorAll<HTMLElement>('[data-sd-reveal]');
    if (targets.length === 0) return;

    let completed = false;
    hasAnimatedRef.current = true;

    const ctx = gsap.context(() => {
      gsap.from(targets, {
        y: 12,
        opacity: 0,
        duration: 0.28,
        stagger: 0.04,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        onComplete: () => {
          completed = true;
        },
      });
    }, container);

    return () => {
      ctx.revert();
      if (!completed) {
        hasAnimatedRef.current = false;
      }
    };
  }, [isDataReady]);

  if (dashboardQuery.isPending) {
    return <DashboardSkeleton />;
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <div className="sd-dashboard">
        <div className="sd-error-shell">
          <ErrorState
            title="Не удалось загрузить главную страницу"
            description="Проверьте подключение и попробуйте обновить данные кабинета школьника"
            onRetry={() => void dashboardQuery.refetch()}
          />
        </div>
      </div>
    );
  }

  const { profile, roadmap, achievements, goalSpecialty } = dashboardQuery.data;
  const studentGpa = normalizeCertificateGpa(profile.gpaOrExamScore);
  const goalCode = goalSpecialty?.code ?? roadmap.currentGoalSpecialtyCode ?? null;
  const targetCutoff = goalSpecialty
    ? normalizeCertificateGpa(goalSpecialty.cutoffScoreLastYear)
    : null;
  const secondaryLabel = goalSpecialty?.cutoffPaidGpa
    ? `Контракт: от ${normalizeCertificateGpa(goalSpecialty.cutoffPaidGpa).toFixed(2)}`
    : undefined;
  const readinessPercent =
    targetCutoff !== null
      ? calculateReadiness(studentGpa, targetCutoff)
      : Math.max(0, Math.min(100, Math.round(roadmap.completionPercent)));
  const readinessLabel = targetCutoff !== null ? undefined : 'Прогресс маршрута';
  const nextStep = getNextActiveRoadmapStep(roadmap.steps);
  const activeStepId = nextStep?.id ?? null;
  const completedStepsCount = roadmap.steps.filter((step) => step.status === 'COMPLETED').length;
  const unlockedAchievementsCount = achievements.filter(
    (item) => item.progressPercent >= 100,
  ).length;
  const visibleAchievements = achievements.slice(0, 5);

  const specialtiesCatalog = specialtiesQuery.data ?? [];
  const featuredCodes = getFeaturedSpecialtyCodes(goalCode, specialtiesCatalog);
  const specialtiesCaption =
    specialtiesCatalog.length > 0
      ? `${specialtiesCatalog.length} ${pluralizeRu(specialtiesCatalog.length, 'программа', 'программы', 'программ')}`
      : 'Направления и проходные баллы';

  const trialSteps = roadmap.steps.filter((step) => step.category === 'TRIAL');
  const completedTrialSteps = trialSteps.filter((step) => step.status === 'COMPLETED').length;
  const trialsTotal = trialsQuery.data?.total ?? 0;
  const trialsCountLabel =
    trialsTotal > 0
      ? `Доступно: ${trialsTotal} ${pluralizeRu(trialsTotal, 'профпроба', 'профпробы', 'профпроб')}`
      : null;
  const allTrialStepsDone = trialSteps.length > 0 && completedTrialSteps === trialSteps.length;
  const trialsCaption = allTrialStepsDone
    ? trialsCountLabel
      ? `Этап выполнен · ${trialsCountLabel}`
      : 'Этап маршрута выполнен'
    : (trialsCountLabel ?? 'Онлайн и очные кейсы');

  const radarAxes = diagnosticRadarQuery.data ?? null;
  const hasRadarPlot = radarAxes !== null && radarAxes.length >= 3;
  const diagnosticCompleted = hasCompletedDiagnosticStep(roadmap.steps);
  const diagnosticCaption = hasRadarPlot
    ? 'Профиль склонностей'
    : diagnosticCompleted
      ? 'Диагностика пройдена'
      : 'Пройти тест склонностей';

  const previewGpa = draftGpa ?? studentGpa;
  const baseGrade: 9 | 11 = profile.educationStage === 'SCHOOL_10_11' ? 11 : 9;
  const admissionPreview =
    targetCutoff !== null
      ? calculateCollegeAdmissionChance({
          certificateGpa: previewGpa,
          baseGrade,
          cutoffBudgetGpa: targetCutoff,
          cutoffPaidGpa: goalSpecialty?.cutoffPaidGpa
            ? normalizeCertificateGpa(goalSpecialty.cutoffPaidGpa)
            : targetCutoff,
        })
      : null;
  const budgetChance = admissionPreview?.budgetProbabilityPercent ?? null;
  const chanceTone = admissionPreview
    ? mapAdmissionLevelToTone(admissionPreview.budgetChance)
    : 'mid';

  const now = new Date();
  const daysUntilOriginals = getDaysUntilOriginalsDeadline(now);
  const fallbackOriginalsNotice = formatFallbackOriginalsNotice();

  const heroSubtitle =
    goalSpecialty?.instituteName ||
    goalSpecialty?.organizationName ||
    'Личный маршрут подготовки и поступления';

  const handleStepGpa = (delta: number) => {
    setDraftGpa(clampPreviewGpa(previewGpa + delta));
    setGpaInputText(null);
  };

  const handleGpaInputChange = (rawValue: string) => {
    setGpaInputText(rawValue);
    const parsed = parseCertificateGpa(rawValue);
    if (parsed !== null) {
      setDraftGpa(clampPreviewGpa(parsed));
    }
  };

  const handleGpaInputBlur = () => {
    setGpaInputText(null);
  };

  const trajectorySteps = roadmap.steps.map((step) => ({
    id: step.id,
    title: step.title,
    status:
      step.status === 'COMPLETED' ? 'COMPLETED' : step.id === activeStepId ? 'ACTIVE' : 'LOCKED',
    order: step.order,
    href: mapRoadmapTargetToWebRoute(step.targetRoute),
  }));

  return (
    <div ref={rootRef} className="sd-dashboard">
      <section className="sd-hero" aria-label="Целевая траектория поступления в Колледж ГУАП">
        <div className="sd-hero-copy" data-sd-reveal>
          <span className="sd-hero-eyebrow">
            <Compass
              size={16}
              strokeWidth={1.75}
              className="sd-hero-eyebrow-icon"
              aria-hidden="true"
            />
            <span>Целевая траектория СПО</span>
            {goalCode && <span className="sd-hero-eyebrow-code sd-tabular">{goalCode}</span>}
          </span>
          <h1 className="sd-hero-title">
            {goalSpecialty ? goalSpecialty.title : roadmap.currentGoalTitle}
          </h1>
          <p className="sd-hero-subtitle">{heroSubtitle}</p>
          <div className="sd-hero-actions">
            <Link to="/student/roadmap" className="sd-btn sd-btn--primary">
              <span>Маршрут траектории</span>
              <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link to="/student/calculator" className="sd-btn sd-btn--secondary">
              Калькулятор аттестата
            </Link>
            <Link to="/student/specialties" className="sd-btn sd-btn--secondary">
              Сравнить направления
            </Link>
          </div>
        </div>

        <div className="sd-hero-stage" data-sd-reveal>
          <ReadinessTrajectoryStage
            readinessPercent={readinessPercent}
            readinessLabel={readinessLabel}
            studentGpa={studentGpa}
            targetCutoff={targetCutoff}
            secondaryLabel={secondaryLabel}
            steps={trajectorySteps}
            onNavigateRoadmap={() => navigate('/student/roadmap')}
          />
        </div>
      </section>

      <div className="sd-row-two">
        <article className="sd-card sd-navi-card" aria-labelledby="sd-navi-heading" data-sd-reveal>
          <img
            src={naviBannerBg}
            alt=""
            width={1200}
            height={420}
            decoding="async"
            className="sd-navi-bg"
            aria-hidden="true"
          />
          <span className="sd-navi-scrim" aria-hidden="true" />

          <div className="sd-navi-copy">
            <Link to="/student/navi" className="sd-navi-cover-link">
              <h2 id="sd-navi-heading" className="sd-navi-title">
                ИИ Нави
              </h2>
            </Link>
            <p className="sd-navi-subtitle">Ваш интеллектуальный навигатор</p>
          </div>

          <div className="sd-navi-chat-dock" aria-label="Быстрые вопросы для ИИ Нави">
            <img
              src={naviOrb}
              alt=""
              width={32}
              height={32}
              decoding="async"
              className="sd-navi-orb"
            />
            <div className="sd-navi-prompts">
              {NAVI_QUICK_PROMPTS.map((prompt) => (
                <Link
                  key={prompt}
                  to={`/student/navi?prompt=${encodeURIComponent(prompt)}`}
                  className="sd-navi-prompt"
                >
                  {prompt}
                </Link>
              ))}
            </div>
          </div>
        </article>

        <article
          className="sd-card sd-roadmap-card"
          aria-labelledby="sd-roadmap-heading"
          data-sd-reveal
        >
          <Link to="/student/roadmap" className="sd-card-head-link">
            <h2 id="sd-roadmap-heading" className="sd-card-title">
              Карта маршрута
            </h2>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              className="sd-card-chevron"
              aria-hidden="true"
            />
          </Link>

          <RoadmapStepper steps={roadmap.steps} activeStepId={activeStepId} />

          <p className="sd-card-caption sd-tabular">
            {roadmap.steps.length > 0
              ? formatCheckpointsLabel(roadmap.steps.length)
              : 'Маршрут ещё формируется'}
          </p>
        </article>
      </div>

      <div className="sd-row-four">
        <article className="sd-card sd-calc-card" aria-labelledby="sd-calc-heading" data-sd-reveal>
          <Link to="/student/calculator" className="sd-card-head-link">
            <h2 id="sd-calc-heading" className="sd-card-title">
              Калькулятор аттестата
            </h2>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              className="sd-card-chevron"
              aria-hidden="true"
            />
          </Link>

          <div
            className="sd-calc-controls"
            title={
              targetCutoff !== null ? `Ориентир бюджета: ${targetCutoff.toFixed(2)}` : undefined
            }
          >
            <span className="sd-calc-gpa sd-tabular" data-testid="mini-calc-gpa">
              {previewGpa.toFixed(2)}
            </span>
            <div
              className="sd-calc-stepper"
              role="group"
              aria-label="Изменить средний балл для прогноза"
            >
              <button
                type="button"
                className="sd-calc-step-btn"
                aria-label="Уменьшить средний балл"
                disabled={previewGpa <= MIN_CERTIFICATE_GPA}
                onClick={() => handleStepGpa(-PREVIEW_GPA_STEP)}
              >
                <Minus size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <input
                type="text"
                name="preview-gpa"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                className="sd-calc-input sd-tabular"
                aria-label="Средний балл аттестата для предпросмотра"
                value={gpaInputText ?? previewGpa.toFixed(2)}
                onChange={(event) => handleGpaInputChange(event.target.value)}
                onBlur={handleGpaInputBlur}
              />
              <button
                type="button"
                className="sd-calc-step-btn"
                aria-label="Увеличить средний балл"
                disabled={previewGpa >= MAX_CERTIFICATE_GPA}
                onClick={() => handleStepGpa(PREVIEW_GPA_STEP)}
              >
                <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="sd-calc-footer">
            {budgetChance !== null ? (
              <>
                <span className="sd-calc-budget">
                  {'Бюджет: '}
                  <span
                    className={`sd-calc-chance sd-calc-chance--${chanceTone} sd-tabular`}
                    data-testid="mini-calc-chance"
                    aria-live="polite"
                  >
                    {budgetChance}%
                  </span>
                </span>
                <span className="sd-calc-meter" aria-hidden="true">
                  <span
                    className={`sd-calc-meter-fill sd-calc-meter-fill--${chanceTone}`}
                    style={{ transform: `scaleX(${budgetChance / 100})` }}
                  />
                </span>
              </>
            ) : (
              <span className="sd-calc-budget" data-testid="mini-calc-empty">
                Выберите специальность
              </span>
            )}
          </div>
        </article>

        <article className="sd-card sd-card--interactive" data-sd-reveal>
          <Link to="/student/specialties" className="sd-card-link">
            <span className="sd-card-head">
              <h2 className="sd-card-title">Специальности СПО</h2>
              <ChevronRight
                size={16}
                strokeWidth={1.75}
                className="sd-card-chevron"
                aria-hidden="true"
              />
            </span>
            {featuredCodes.length > 0 ? (
              <span className="sd-code-chips">
                {featuredCodes.map((code) => (
                  <span key={code} className="sd-code-chip sd-tabular">
                    {code}
                  </span>
                ))}
              </span>
            ) : (
              <span className="sd-code-chip">Все программы колледжа</span>
            )}
            <span className="sd-card-caption sd-tabular">{specialtiesCaption}</span>
          </Link>
        </article>

        <article className="sd-card sd-card--interactive" data-sd-reveal>
          <Link to="/student/trials" className="sd-card-link">
            <span className="sd-card-head">
              <h2 className="sd-card-title">Профпробы</h2>
              <ChevronRight
                size={16}
                strokeWidth={1.75}
                className="sd-card-chevron"
                aria-hidden="true"
              />
            </span>
            <span className="sd-teal-pill">Практические кейсы</span>
            <span className="sd-card-caption sd-tabular">{trialsCaption}</span>
          </Link>
        </article>

        <article className="sd-card sd-card--interactive" data-sd-reveal>
          <Link to="/student/diagnostics" className="sd-diag-link">
            <span className="sd-diag-copy">
              <h2 className="sd-card-title">Диагностика</h2>
              <span className="sd-card-caption">{diagnosticCaption}</span>
            </span>
            <span className="sd-diag-visual">
              <ChevronRight
                size={16}
                strokeWidth={1.75}
                className="sd-card-chevron"
                aria-hidden="true"
              />
              <MiniRadarGraphic axes={radarAxes} />
            </span>
          </Link>
        </article>
      </div>

      <div className="sd-row-two">
        <section className="sd-card sd-panel" aria-labelledby="sd-progress-heading" data-sd-reveal>
          <h2 id="sd-progress-heading" className="sd-kicker">
            Образовательный прогресс
          </h2>

          <Link
            to={nextStep ? mapRoadmapTargetToWebRoute(nextStep.targetRoute) : '/student/roadmap'}
            className="sd-next-row"
            data-testid="dashboard-next-step-link"
          >
            <span className="sd-next-copy">
              <span className="sd-next-label">Следующий шаг</span>
              <span className="sd-next-title">
                {nextStep ? nextStep.title : 'Все этапы маршрута выполнены'}
              </span>
            </span>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              className="sd-next-chevron"
              aria-hidden="true"
            />
          </Link>

          <div className="sd-progress-block">
            <div className="sd-progress-meta">
              <span className="sd-tabular">
                {'Этапы: '}
                <strong>
                  {completedStepsCount} из {roadmap.steps.length}
                </strong>
                {' выполнено'}
              </span>
              <span className="sd-xp-chip sd-tabular">
                <Star size={16} strokeWidth={1.75} className="sd-xp-star" aria-hidden="true" />
                <span className="sd-xp-value">{profile.xp} XP</span>
                <span>· Траектория</span>
              </span>
            </div>

            {roadmap.steps.length > 0 && (
              <div
                className="sd-segments"
                style={{ gridTemplateColumns: `repeat(${roadmap.steps.length}, minmax(0, 1fr))` }}
                role="progressbar"
                aria-label="Прогресс этапов маршрута"
                aria-valuenow={completedStepsCount}
                aria-valuemin={0}
                aria-valuemax={roadmap.steps.length}
              >
                {roadmap.steps.map((step) => {
                  const isCurrent = step.id === activeStepId;
                  const segmentClass =
                    step.status === 'COMPLETED'
                      ? 'sd-segment sd-segment--completed'
                      : isCurrent
                        ? 'sd-segment sd-segment--active'
                        : 'sd-segment';
                  return (
                    <span
                      key={step.id}
                      className={segmentClass}
                      data-testid="progress-bar-segment"
                      data-active={isCurrent ? 'true' : undefined}
                    />
                  );
                })}
              </div>
            )}
          </div>

          <div className="sd-progress-footer">
            <Link to="/student/achievements" className="sd-progress-footer-link">
              <span className="sd-footer-label sd-tabular">
                {'Достижения: '}
                <strong>
                  {unlockedAchievementsCount} / {achievements.length}
                </strong>
              </span>
              {visibleAchievements.length > 0 ? (
                <span className="sd-medallions" data-testid="dashboard-achievements-row">
                  {visibleAchievements.map((achievement) => {
                    const isUnlocked = achievement.progressPercent >= 100;
                    return (
                      <span
                        key={achievement.id}
                        role="img"
                        className={
                          isUnlocked ? 'sd-medallion sd-medallion--unlocked' : 'sd-medallion'
                        }
                        title={achievement.title}
                        aria-label={`${achievement.title} — ${isUnlocked ? 'получено' : 'в процессе'}`}
                      >
                        {isUnlocked ? (
                          <img
                            src={badgeMedallionUnlocked}
                            alt=""
                            width={24}
                            height={24}
                            decoding="async"
                            className="sd-medallion-img"
                          />
                        ) : (
                          <Award size={16} strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </span>
                    );
                  })}
                </span>
              ) : (
                <span className="sd-card-caption">Награды появятся после первых этапов</span>
              )}
            </Link>

            <Link
              to="/student/profile"
              className="sd-progress-footer-link sd-progress-footer-link--gpa"
            >
              <span className="sd-footer-label">Средний балл:</span>
              <span className="sd-footer-gpa sd-tabular">{studentGpa.toFixed(2)}</span>
            </Link>
          </div>
        </section>

        <section className="sd-card sd-panel" aria-labelledby="sd-deadlines-heading" data-sd-reveal>
          <h2 id="sd-deadlines-heading" className="sd-kicker">
            Сроки приёма · Колледж ГУАП
          </h2>

          <ul className="sd-timeline">
            {ADMISSION_DEADLINES.map((deadline) => {
              const active = isAdmissionDeadlineActive(deadline, now);
              return (
                <li key={deadline.id} className="sd-timeline-item">
                  <Link to={deadline.href} className="sd-timeline-link">
                    <span
                      className={
                        active ? 'sd-timeline-dot sd-timeline-dot--active' : 'sd-timeline-dot'
                      }
                      aria-hidden="true"
                    />
                    <span className="sd-timeline-copy">
                      <span className="sd-timeline-title">{deadline.title}</span>
                      <span className="sd-timeline-period">
                        {deadline.periodLabel ?? deadline.dateLabel}
                      </span>
                    </span>
                    {active && <span className="sd-active-badge">Активно</span>}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="sd-notice-strip" data-testid="deadlines-notice">
            <Clock size={16} strokeWidth={1.75} className="sd-notice-icon" aria-hidden="true" />
            <span>
              {daysUntilOriginals !== null ? (
                <>
                  {'До окончания приёма оригиналов: '}
                  <strong className="sd-tabular">
                    {daysUntilOriginals} {pluralizeRu(daysUntilOriginals, 'день', 'дня', 'дней')}
                  </strong>
                </>
              ) : (
                fallbackOriginalsNotice
              )}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
