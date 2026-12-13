import gsap from 'gsap';
import type { JSX, RefObject } from 'react';
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { blueprintGlowBg, rocketSprite, rocketSpriteDark } from '@/assets/student-dashboard';
import { useTheme } from '@/theme/ThemeProvider';
import './readiness-trajectory.css';
import {
  GAUGE_ARC_D,
  GAUGE_ARC_LENGTH,
  GAUGE_CX,
  GAUGE_CY,
  GAUGE_TICKS,
  GPA_LEADER_LENGTH,
  KPI_LEADER_LENGTH,
  LOCK_COUNTER_ARC_D,
  LOCK_PRIMARY_ARC_D,
  TrajectoryBlueprintLayer,
  TrajectorySvgDefs,
} from './trajectoryBackdrop';
import {
  buildTrailPath,
  clamp,
  computeGpaProgress,
  computeTrajectoryFlightPlan,
  getGpaStatus,
  LAUNCH_ORIGIN,
  ORBIT_CENTER,
  type PlannedTrajectoryWaypoint,
  sampleTrajectoryAt,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  TRAJECTORY_PATH_D,
  TRAJECTORY_TOTAL_LENGTH,
  type TrajectoryMilestone,
} from './trajectoryMath';

export type { TrajectoryMilestone } from './trajectoryMath';

export interface ReadinessTrajectoryStageProps {
  readinessPercent: number;
  readinessLabel?: string;
  studentGpa: number;
  targetCutoff: number | null;
  secondaryLabel?: string;
  steps: readonly TrajectoryMilestone[];
  onNavigateRoadmap?: () => void;
}

const DEFAULT_READINESS_LINES: readonly string[] = ['Готовность', 'к поступлению'];

function resolveReadinessLines(readinessLabel: string | undefined): readonly string[] {
  const trimmed = readinessLabel?.trim();
  if (!trimmed) {
    return DEFAULT_READINESS_LINES;
  }
  const lines = trimmed
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return lines.length > 0 ? lines : DEFAULT_READINESS_LINES;
}

const SPARK_SPECS = [
  { offset: 0.046, radius: 1.95, freq: 34, amp: 1.6, baseOpacity: 0.92 },
  { offset: 0.066, radius: 1.55, freq: 42, amp: -2.1, baseOpacity: 0.72 },
  { offset: 0.089, radius: 1.25, freq: 51, amp: 1.85, baseOpacity: 0.54 },
  { offset: 0.112, radius: 0.95, freq: 60, amp: -1.45, baseOpacity: 0.36 },
] as const;

function readPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getTooltipPlacementClass(waypoint: PlannedTrajectoryWaypoint): string {
  const vertical = waypoint.y < 126 ? 'rts-tooltip--below' : 'rts-tooltip--above';
  const horizontal =
    waypoint.x < 176
      ? 'rts-tooltip--left'
      : waypoint.x > 382
        ? 'rts-tooltip--right'
        : 'rts-tooltip--center';
  return `rts-tooltip ${vertical} ${horizontal}`;
}

interface TelemetryValueDisplayProps {
  valueRef: RefObject<HTMLSpanElement | null>;
  initialValue: string;
}

const TelemetryValueDisplay = memo(function TelemetryValueDisplay({
  valueRef,
  initialValue,
}: TelemetryValueDisplayProps): JSX.Element {
  return (
    <span ref={valueRef} className="rts-kpi-value" data-testid="trajectory-readiness-value">
      {initialValue}
    </span>
  );
});

interface GpaValueTextProps {
  valueRef: RefObject<SVGTextElement | null>;
  initialValue: string;
  y: number;
}

const GpaValueText = memo(function GpaValueText({
  valueRef,
  initialValue,
  y,
}: GpaValueTextProps): JSX.Element {
  return (
    <text ref={valueRef} x={GAUGE_CX} y={y} textAnchor="middle" className="rts-gauge-value">
      {initialValue}
    </text>
  );
});

export function ReadinessTrajectoryStage({
  readinessPercent,
  readinessLabel,
  studentGpa,
  targetCutoff,
  secondaryLabel,
  steps,
  onNavigateRoadmap,
}: ReadinessTrajectoryStageProps): JSX.Element {
  const { resolvedMode } = useTheme();
  const rawId = useId();
  const idPrefix = useMemo(() => `rts-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`, [rawId]);

  const safeReadiness = Number.isFinite(readinessPercent) ? clamp(readinessPercent, 0, 100) : 0;
  const roundedReadiness = Math.round(safeReadiness);
  const safeGpa = Number.isFinite(studentGpa) ? clamp(studentGpa, 0, 5) : 0;
  const safeCutoff =
    targetCutoff !== null && Number.isFinite(targetCutoff) ? clamp(targetCutoff, 0, 5) : null;
  const trimmedSecondaryLabel = secondaryLabel?.trim() || null;
  const readinessLines = useMemo(() => resolveReadinessLines(readinessLabel), [readinessLabel]);
  const gpaProgress = useMemo(() => computeGpaProgress(safeGpa), [safeGpa]);
  const gpaStatus = useMemo(() => getGpaStatus(safeGpa, safeCutoff), [safeGpa, safeCutoff]);

  const flightPlan = useMemo(() => computeTrajectoryFlightPlan(steps), [steps]);
  const hasSteps = flightPlan.waypoints.length > 0;
  const flightPlanKey = useMemo(
    () =>
      [
        flightPlan.totalSteps,
        flightPlan.currentStepId ?? 'none',
        flightPlan.targetT.toFixed(4),
        flightPlan.activeIndex,
        ...flightPlan.waypoints.map((wp) => `${wp.id}:${wp.state}:${wp.shouldReach ? 1 : 0}`),
      ].join('|'),
    [flightPlan],
  );

  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] =
    useState<boolean>(readPrefersReducedMotion);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const blueprintLayerRef = useRef<SVGGElement | null>(null);
  const kpiLeaderRef = useRef<SVGPathElement | null>(null);
  const gpaLeaderRef = useRef<SVGPathElement | null>(null);
  const pathGlowRef = useRef<SVGPathElement | null>(null);
  const pathActiveRef = useRef<SVGPathElement | null>(null);
  const slipstreamGroupRef = useRef<SVGGElement | null>(null);
  const slipstreamGlowRef = useRef<SVGPathElement | null>(null);
  const slipstreamCoreRef = useRef<SVGPathElement | null>(null);
  const sparkRefs = useRef<Array<SVGCircleElement | null>>([]);
  const rocketGroupRef = useRef<SVGGElement | null>(null);
  const rocketScaleRef = useRef<SVGGElement | null>(null);
  const lockRingGroupRef = useRef<SVGGElement | null>(null);
  const lockRingSpinRef = useRef<SVGGElement | null>(null);
  const beaconAuraRef = useRef<SVGCircleElement | null>(null);
  const waypointGroupRefs = useRef<Array<SVGGElement | null>>([]);
  const waypointCoreRefs = useRef<Array<SVGCircleElement | null>>([]);
  const waypointRippleRefs = useRef<Array<SVGCircleElement | null>>([]);
  const readinessValueRef = useRef<HTMLSpanElement | null>(null);
  const gpaValueRef = useRef<SVGTextElement | null>(null);
  const gpaArcRef = useRef<SVGPathElement | null>(null);

  const currentReadinessRef = useRef(0);
  const currentGpaRef = useRef(0);
  const currentGpaProgressRef = useRef(0);
  const kpiInitializedRef = useRef(false);
  const gpaInitializedRef = useRef(false);
  const flightPlanRef = useRef(flightPlan);
  flightPlanRef.current = flightPlan;

  const initialReadinessLabelRef = useRef(`${roundedReadiness}%`);
  const initialGpaLabelRef = useRef(safeGpa.toFixed(2));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setPrefersReducedMotion(media.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  // Finite on-load GSAP flight sequence (settles calmly within ~2.1s, no infinite loops).
  useLayoutEffect(() => {
    const root = stageRef.current;
    if (!root) return undefined;

    const { waypoints, startT, targetT, targetSample } = flightPlanRef.current;

    const applyFlightFrame = (progressT: number, wakeIntensity: number) => {
      const clampedT = clamp(progressT, 0, 1);
      const sample = sampleTrajectoryAt(clampedT);
      const dashOffset = (TRAJECTORY_TOTAL_LENGTH * (1 - clampedT)).toFixed(2);

      if (pathActiveRef.current) {
        pathActiveRef.current.style.strokeDashoffset = dashOffset;
      }
      if (pathGlowRef.current) {
        pathGlowRef.current.style.strokeDashoffset = dashOffset;
      }
      if (rocketGroupRef.current) {
        rocketGroupRef.current.setAttribute(
          'transform',
          `translate(${sample.x.toFixed(2)} ${sample.y.toFixed(2)}) rotate(${sample.angleDeg.toFixed(2)})`,
        );
      }

      const trailSpan = 0.056 + wakeIntensity * 0.088;
      const trailEnd = Math.max(0, clampedT - 0.034);
      const trailStart = Math.max(0, clampedT - trailSpan);
      const trailPath = buildTrailPath(trailStart, trailEnd, 14);

      if (slipstreamGlowRef.current) {
        slipstreamGlowRef.current.setAttribute('d', trailPath);
      }
      if (slipstreamCoreRef.current) {
        slipstreamCoreRef.current.setAttribute('d', trailPath);
      }

      const nx = -sample.dy;
      const ny = sample.dx;
      SPARK_SPECS.forEach((spec, index) => {
        const sparkEl = sparkRefs.current[index];
        if (!sparkEl) return;
        const sparkT = trailEnd - (spec.offset - 0.034) * (0.65 + wakeIntensity * 0.55);
        if (sparkT <= 0.002 || wakeIntensity <= 0.04) {
          sparkEl.setAttribute('opacity', '0');
          return;
        }
        const pt = sampleTrajectoryAt(sparkT);
        const lateral = Math.sin(clampedT * spec.freq + index * 1.9) * spec.amp * wakeIntensity;
        sparkEl.setAttribute('cx', (pt.x + nx * lateral).toFixed(2));
        sparkEl.setAttribute('cy', (pt.y + ny * lateral).toFixed(2));
        sparkEl.setAttribute('opacity', (spec.baseOpacity * wakeIntensity).toFixed(3));
      });
    };

    let activeCtx: gsap.Context | null = null;

    const setWaypointReached = (index: number, reached: boolean, animatePulse: boolean) => {
      const groupEl = waypointGroupRefs.current[index];
      if (groupEl) {
        groupEl.dataset.reached = reached ? 'true' : 'false';
      }
      if (!animatePulse || !activeCtx) return;

      activeCtx.add(() => {
        const rippleEl = waypointRippleRefs.current[index];
        if (rippleEl) {
          const rippleState = { scale: 0.75, opacity: 0.78 };
          rippleEl.setAttribute('transform', 'scale(0.75)');
          rippleEl.style.opacity = '0.78';
          gsap.to(rippleState, {
            scale: 2.6,
            opacity: 0,
            duration: 0.58,
            ease: 'power2.out',
            onUpdate: () => {
              rippleEl.setAttribute('transform', `scale(${rippleState.scale.toFixed(3)})`);
              rippleEl.style.opacity = rippleState.opacity.toFixed(3);
            },
          });
        }

        const coreEl = waypointCoreRefs.current[index];
        if (coreEl) {
          const coreState = { scale: 1.32 };
          coreEl.setAttribute('transform', 'scale(1.32)');
          gsap.to(coreState, {
            scale: 1,
            duration: 0.34,
            ease: 'power2.out',
            onUpdate: () => {
              coreEl.setAttribute('transform', `scale(${coreState.scale.toFixed(3)})`);
            },
          });
        }
      });
    };

    const ctx = gsap.context((self) => {
      activeCtx = self;

      if (waypoints.length === 0) {
        if (prefersReducedMotion) {
          if (blueprintLayerRef.current) {
            gsap.set(blueprintLayerRef.current, { opacity: 1 });
          }
          if (kpiLeaderRef.current) {
            kpiLeaderRef.current.style.strokeDashoffset = '0';
          }
          if (gpaLeaderRef.current) {
            gpaLeaderRef.current.style.strokeDashoffset = '0';
          }
          return;
        }
        if (blueprintLayerRef.current) {
          gsap.fromTo(
            blueprintLayerRef.current,
            { opacity: 0.65 },
            { opacity: 1, duration: 0.42, ease: 'power2.out' },
          );
        }
        if (kpiLeaderRef.current) {
          kpiLeaderRef.current.style.strokeDashoffset = KPI_LEADER_LENGTH.toFixed(2);
          gsap.to(kpiLeaderRef.current, {
            strokeDashoffset: 0,
            duration: 0.52,
            delay: 0.08,
            ease: 'power2.out',
          });
        }
        if (gpaLeaderRef.current) {
          gpaLeaderRef.current.style.strokeDashoffset = GPA_LEADER_LENGTH.toFixed(2);
          gsap.to(gpaLeaderRef.current, {
            strokeDashoffset: 0,
            duration: 0.52,
            delay: 0.14,
            ease: 'power2.out',
          });
        }
        return;
      }

      lockRingGroupRef.current?.setAttribute(
        'transform',
        `translate(${targetSample.x.toFixed(2)} ${targetSample.y.toFixed(2)})`,
      );

      const applyRocketScale = (scale: number, opacity: number) => {
        if (!rocketScaleRef.current) return;
        rocketScaleRef.current.setAttribute('transform', `scale(${scale.toFixed(3)})`);
        rocketScaleRef.current.setAttribute('opacity', opacity.toFixed(3));
      };

      const applyLockRing = (rotation: number, scale: number, opacity: number) => {
        if (!lockRingSpinRef.current) return;
        lockRingSpinRef.current.setAttribute(
          'transform',
          `rotate(${rotation.toFixed(2)}) scale(${scale.toFixed(3)})`,
        );
        lockRingSpinRef.current.setAttribute('opacity', opacity.toFixed(3));
      };

      if (prefersReducedMotion) {
        if (blueprintLayerRef.current) {
          gsap.set(blueprintLayerRef.current, { opacity: 1 });
        }
        if (kpiLeaderRef.current) {
          kpiLeaderRef.current.style.strokeDashoffset = '0';
        }
        if (gpaLeaderRef.current) {
          gpaLeaderRef.current.style.strokeDashoffset = '0';
        }
        applyRocketScale(1, 1);
        applyLockRing(0, 1, 1);
        slipstreamGroupRef.current?.setAttribute('opacity', '0.3');
        beaconAuraRef.current?.setAttribute('opacity', '0.76');
        waypoints.forEach((wp, index) => {
          setWaypointReached(index, wp.shouldReach, false);
          const rippleEl = waypointRippleRefs.current[index];
          if (rippleEl) {
            rippleEl.style.opacity = '0';
            rippleEl.setAttribute('transform', 'scale(1)');
          }
          waypointCoreRefs.current[index]?.setAttribute('transform', 'scale(1)');
        });
        applyFlightFrame(targetT, 0);
        return;
      }

      waypoints.forEach((_, index) => {
        setWaypointReached(index, false, false);
        const rippleEl = waypointRippleRefs.current[index];
        if (rippleEl) {
          rippleEl.style.opacity = '0';
          rippleEl.setAttribute('transform', 'scale(0.75)');
        }
        waypointCoreRefs.current[index]?.setAttribute('transform', 'scale(1)');
      });

      const ignited = waypoints.map(() => false);
      const flightState = { t: startT, wake: 0 };
      const rocketEntry = { scale: 0.78, opacity: 0 };
      const lockState = { rotation: -32, scale: 1.32, opacity: 0 };
      const wakeOpacity = { value: 0 };
      const travelSpan = Math.max(0.04, targetT - startT);

      applyFlightFrame(startT, 0);
      applyRocketScale(rocketEntry.scale, rocketEntry.opacity);
      applyLockRing(lockState.rotation, lockState.scale, lockState.opacity);
      slipstreamGroupRef.current?.setAttribute('opacity', '0');
      beaconAuraRef.current?.setAttribute('opacity', '0.68');

      if (blueprintLayerRef.current) {
        gsap.set(blueprintLayerRef.current, { opacity: 0.65 });
      }
      if (kpiLeaderRef.current) {
        kpiLeaderRef.current.style.strokeDashoffset = KPI_LEADER_LENGTH.toFixed(2);
      }
      if (gpaLeaderRef.current) {
        gpaLeaderRef.current.style.strokeDashoffset = GPA_LEADER_LENGTH.toFixed(2);
      }

      const tl = gsap.timeline();

      if (blueprintLayerRef.current) {
        tl.to(blueprintLayerRef.current, { opacity: 1, duration: 0.42, ease: 'power2.out' }, 0);
      }
      if (kpiLeaderRef.current) {
        tl.to(
          kpiLeaderRef.current,
          { strokeDashoffset: 0, duration: 0.52, ease: 'power2.out' },
          0.08,
        );
      }
      if (gpaLeaderRef.current) {
        tl.to(
          gpaLeaderRef.current,
          { strokeDashoffset: 0, duration: 0.52, ease: 'power2.out' },
          0.14,
        );
      }

      tl.to(
        rocketEntry,
        {
          scale: 1,
          opacity: 1,
          duration: 0.22,
          ease: 'power2.out',
          onUpdate: () => applyRocketScale(rocketEntry.scale, rocketEntry.opacity),
        },
        0.02,
      );
      tl.to(
        wakeOpacity,
        {
          value: 1,
          duration: 0.2,
          ease: 'power2.out',
          onUpdate: () =>
            slipstreamGroupRef.current?.setAttribute('opacity', wakeOpacity.value.toFixed(3)),
        },
        0.06,
      );

      tl.to(
        flightState,
        {
          t: Math.max(0.008, startT - 0.01),
          wake: 0.4,
          duration: 0.1,
          ease: 'power2.in',
          onUpdate: () => applyFlightFrame(flightState.t, flightState.wake),
        },
        0.04,
      );

      tl.to(
        flightState,
        {
          t: targetT,
          duration: 1.66,
          ease: 'power2.inOut',
          onUpdate: () => {
            const normalized = clamp((flightState.t - startT) / travelSpan, 0, 1);
            const bell = Math.sin(normalized * Math.PI);
            const wake = 0.18 + bell * 0.82;
            applyFlightFrame(flightState.t, wake);

            waypoints.forEach((wp, index) => {
              if (!ignited[index] && wp.shouldReach && flightState.t >= wp.igniteT) {
                ignited[index] = true;
                setWaypointReached(index, true, true);
              }
            });
          },
          onComplete: () => {
            applyFlightFrame(targetT, 0);
            beaconAuraRef.current?.setAttribute('opacity', '0.78');
            waypoints.forEach((wp, index) => {
              if (!ignited[index] && wp.shouldReach) {
                ignited[index] = true;
                setWaypointReached(index, true, true);
              }
            });
          },
        },
        0.14,
      );

      tl.to(
        lockState,
        {
          opacity: 1,
          scale: 1,
          rotation: 0,
          duration: 0.4,
          ease: 'power3.out',
          onUpdate: () => applyLockRing(lockState.rotation, lockState.scale, lockState.opacity),
        },
        1.58,
      );

      tl.to(
        wakeOpacity,
        {
          value: 0.3,
          duration: 0.32,
          ease: 'power2.out',
          onUpdate: () =>
            slipstreamGroupRef.current?.setAttribute('opacity', wakeOpacity.value.toFixed(3)),
        },
        1.72,
      );
    }, root);

    return () => {
      activeCtx = null;
      ctx.revert();
    };
  }, [flightPlanKey, prefersReducedMotion]);

  // Rolling readiness percentage readout (counts from 0 on mount; glides smoothly on prop updates).
  useLayoutEffect(() => {
    const el = readinessValueRef.current;
    const isFreshRun = !kpiInitializedRef.current;
    kpiInitializedRef.current = true;

    if (!el) {
      currentReadinessRef.current = safeReadiness;
      return undefined;
    }

    if (prefersReducedMotion) {
      currentReadinessRef.current = safeReadiness;
      el.textContent = `${roundedReadiness}%`;
      return undefined;
    }

    const fromValue = isFreshRun ? 0 : currentReadinessRef.current;
    const counter = { value: fromValue };
    let progressed = false;
    el.textContent = `${Math.round(fromValue)}%`;

    const ctx = gsap.context(() => {
      gsap.to(counter, {
        value: safeReadiness,
        duration: isFreshRun ? 1.44 : 0.44,
        delay: isFreshRun ? 0.1 : 0,
        ease: 'power2.out',
        onUpdate: () => {
          progressed = true;
          currentReadinessRef.current = counter.value;
          el.textContent = `${Math.round(counter.value)}%`;
        },
        onComplete: () => {
          progressed = true;
          currentReadinessRef.current = safeReadiness;
          el.textContent = `${roundedReadiness}%`;
        },
      });
    }, stageRef);

    return () => {
      if (!progressed && isFreshRun) {
        kpiInitializedRef.current = false;
      }
      ctx.revert();
    };
  }, [safeReadiness, roundedReadiness, prefersReducedMotion]);

  // GPA radial telemetry arc and rolling readout (updates smoothly without resetting flight).
  useLayoutEffect(() => {
    const textEl = gpaValueRef.current;
    const arcEl = gpaArcRef.current;
    const isFreshRun = !gpaInitializedRef.current;
    gpaInitializedRef.current = true;

    const applyGauge = (gpaVal: number, progressVal: number) => {
      currentGpaRef.current = gpaVal;
      currentGpaProgressRef.current = progressVal;
      if (textEl) {
        textEl.textContent = gpaVal.toFixed(2);
      }
      if (arcEl) {
        arcEl.style.strokeDashoffset = (GAUGE_ARC_LENGTH * (1 - progressVal)).toFixed(2);
      }
    };

    if (prefersReducedMotion) {
      applyGauge(safeGpa, gpaProgress);
      return undefined;
    }

    const fromGpa = isFreshRun ? 0 : currentGpaRef.current;
    const fromProgress = isFreshRun ? 0 : currentGpaProgressRef.current;
    const state = { gpa: fromGpa, progress: fromProgress };
    let progressed = false;
    applyGauge(fromGpa, fromProgress);

    const ctx = gsap.context(() => {
      gsap.to(state, {
        gpa: safeGpa,
        progress: gpaProgress,
        duration: isFreshRun ? 1.52 : 0.44,
        delay: isFreshRun ? 0.14 : 0,
        ease: 'power2.out',
        onUpdate: () => {
          progressed = true;
          applyGauge(state.gpa, state.progress);
        },
        onComplete: () => {
          progressed = true;
          applyGauge(safeGpa, gpaProgress);
        },
      });
    }, stageRef);

    return () => {
      if (!progressed && isFreshRun) {
        gpaInitializedRef.current = false;
      }
      ctx.revert();
    };
  }, [safeGpa, gpaProgress, prefersReducedMotion]);

  const handleWaypointSelect = useCallback(() => {
    onNavigateRoadmap?.();
  }, [onNavigateRoadmap]);

  const readinessCaptionText = readinessLines.join(' ');
  const gpaAriaSegment =
    safeCutoff !== null
      ? `средний балл ${safeGpa.toFixed(2)} из ${safeCutoff.toFixed(2)}`
      : `средний балл ${safeGpa.toFixed(2)}, цель не выбрана`;
  const stepsAriaSegment = hasSteps
    ? `пройдено этапов ${flightPlan.completedCount} из ${flightPlan.totalSteps}`
    : 'маршрут ещё формируется';
  const stageAriaLabel = `${readinessCaptionText}: ${roundedReadiness}%, ${stepsAriaSegment}, ${gpaAriaSegment}`;

  const activeRocketHref = resolvedMode === 'dark' ? rocketSpriteDark : rocketSprite;
  const totalDisplayed = flightPlan.waypoints.length;

  return (
    <section ref={stageRef} className="rts-stage" aria-label={stageAriaLabel}>
      <div className="rts-backdrop" aria-hidden="true">
        <img
          src={blueprintGlowBg}
          alt=""
          width={1200}
          height={800}
          decoding="async"
          className="rts-backdrop-plate"
        />
        <div className="rts-backdrop-dark-aura" />
      </div>

      <svg
        className="rts-svg"
        viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
        role="presentation"
        aria-hidden="true"
      >
        <TrajectorySvgDefs idPrefix={idPrefix} />
        <TrajectoryBlueprintLayer
          idPrefix={idPrefix}
          layerRef={blueprintLayerRef}
          kpiLeaderRef={kpiLeaderRef}
          gpaLeaderRef={gpaLeaderRef}
        />

        {/* Bottom-right circular GPA radial telemetry gauge */}
        <g>
          <circle cx={GAUGE_CX} cy={GAUGE_CY} r={76} fill={`url(#${idPrefix}-gauge-aura)`} />
          <circle cx={GAUGE_CX} cy={GAUGE_CY} r={65} className="rts-gauge-plate" />
          <circle cx={GAUGE_CX} cy={GAUGE_CY} r={45.8} className="rts-gauge-inner-rim" />

          {GAUGE_TICKS.map((tick) => (
            <line
              key={tick.index}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              className={tick.isMajor ? 'rts-gauge-tick rts-gauge-tick--major' : 'rts-gauge-tick'}
            />
          ))}

          <path d={GAUGE_ARC_D} className="rts-gauge-track" />
          <path
            ref={gpaArcRef}
            d={GAUGE_ARC_D}
            className="rts-gauge-arc"
            stroke={`url(#${idPrefix}-gauge-grad)`}
            strokeDasharray={GAUGE_ARC_LENGTH.toFixed(2)}
            strokeDashoffset={(GAUGE_ARC_LENGTH * (1 - gpaProgress)).toFixed(2)}
          />

          <GpaValueText
            valueRef={gpaValueRef}
            initialValue={initialGpaLabelRef.current}
            y={safeCutoff !== null ? GAUGE_CY + 1 : GAUGE_CY + 9}
          />
          {safeCutoff !== null ? (
            <text x={GAUGE_CX} y={GAUGE_CY + 18.5} textAnchor="middle" className="rts-gauge-cutoff">
              / {safeCutoff.toFixed(2)}
            </text>
          ) : null}

          <text
            x={GAUGE_CX}
            y={277}
            textAnchor="middle"
            className="rts-gauge-status"
            data-tone={gpaStatus.tone}
          >
            {gpaStatus.label}
          </text>

          {trimmedSecondaryLabel ? (
            <text x={GAUGE_CX} y={291} textAnchor="middle" className="rts-gauge-baseline">
              {trimmedSecondaryLabel}
            </text>
          ) : null}
        </g>

        {/* Orbital S-curve, slipstream wake, milestone dots, orbital lock ring, and rocket */}
        <g>
          <path d={TRAJECTORY_PATH_D} className="rts-rail-wire" />
          <path d={TRAJECTORY_PATH_D} className="rts-rail-dash" />
          <circle cx={LAUNCH_ORIGIN.x} cy={LAUNCH_ORIGIN.y} r={3.1} className="rts-origin-dot" />

          {hasSteps ? (
            <>
              <path
                ref={pathGlowRef}
                d={TRAJECTORY_PATH_D}
                className="rts-path-glow"
                stroke={`url(#${idPrefix}-path-glow-grad)`}
                filter={`url(#${idPrefix}-soft-blur)`}
                strokeDasharray={TRAJECTORY_TOTAL_LENGTH.toFixed(2)}
                strokeDashoffset={(TRAJECTORY_TOTAL_LENGTH * (1 - flightPlan.targetT)).toFixed(2)}
              />
              <path
                ref={pathActiveRef}
                d={TRAJECTORY_PATH_D}
                className="rts-path-active"
                strokeDasharray={TRAJECTORY_TOTAL_LENGTH.toFixed(2)}
                strokeDashoffset={(TRAJECTORY_TOTAL_LENGTH * (1 - flightPlan.targetT)).toFixed(2)}
              />

              <g ref={slipstreamGroupRef}>
                <path
                  ref={slipstreamGlowRef}
                  d={`M ${LAUNCH_ORIGIN.x} ${LAUNCH_ORIGIN.y}`}
                  className="rts-slipstream-glow"
                  filter={`url(#${idPrefix}-wake-blur)`}
                />
                <path
                  ref={slipstreamCoreRef}
                  d={`M ${LAUNCH_ORIGIN.x} ${LAUNCH_ORIGIN.y}`}
                  className="rts-slipstream-core"
                />
                {SPARK_SPECS.map((spec, index) => (
                  <circle
                    key={spec.offset}
                    ref={(node) => {
                      sparkRefs.current[index] = node;
                    }}
                    cx={LAUNCH_ORIGIN.x}
                    cy={LAUNCH_ORIGIN.y}
                    r={spec.radius}
                    opacity={0}
                    className="rts-spark"
                  />
                ))}
              </g>

              {flightPlan.waypoints.map((waypoint, index) => (
                <g
                  key={waypoint.id}
                  ref={(node) => {
                    waypointGroupRefs.current[index] = node;
                  }}
                  className="rts-waypoint"
                  transform={`translate(${waypoint.x.toFixed(2)} ${waypoint.y.toFixed(2)})`}
                  data-state={waypoint.state}
                  data-reached={waypoint.shouldReach ? 'true' : 'false'}
                  data-destination={waypoint.isDestination ? 'true' : 'false'}
                  data-highlighted={highlightedId === waypoint.id ? 'true' : 'false'}
                >
                  {waypoint.isDestination ? (
                    <circle
                      ref={beaconAuraRef}
                      cx={0}
                      cy={0}
                      r={24}
                      fill={`url(#${idPrefix}-beacon-grad)`}
                      className="rts-beacon-aura"
                    />
                  ) : null}

                  <circle
                    ref={(node) => {
                      waypointRippleRefs.current[index] = node;
                    }}
                    cx={0}
                    cy={0}
                    r={waypoint.isDestination ? 9.5 : 6.2}
                    opacity={0}
                    className="rts-waypoint-ripple"
                  />

                  <circle
                    cx={0}
                    cy={0}
                    r={waypoint.isDestination ? 9.4 : 7.4}
                    className="rts-waypoint-halo"
                  />

                  <circle
                    ref={(node) => {
                      waypointCoreRefs.current[index] = node;
                    }}
                    cx={0}
                    cy={0}
                    r={waypoint.isDestination ? 5.2 : 4.2}
                    className="rts-waypoint-core"
                  />

                  <circle
                    cx={0}
                    cy={0}
                    r={waypoint.isDestination ? 2.4 : 1.7}
                    className="rts-waypoint-pin"
                  />
                </g>
              ))}

              <g
                ref={lockRingGroupRef}
                transform={`translate(${flightPlan.targetSample.x.toFixed(2)} ${flightPlan.targetSample.y.toFixed(2)})`}
              >
                <g ref={lockRingSpinRef}>
                  <circle cx={0} cy={0} r={34} className="rts-lock-track" />
                  <circle cx={0} cy={0} r={39.5} className="rts-lock-outer" />
                  <path
                    d={LOCK_PRIMARY_ARC_D}
                    className="rts-lock-primary"
                    stroke={`url(#${idPrefix}-lock-grad)`}
                  />
                  <path d={LOCK_COUNTER_ARC_D} className="rts-lock-counter" />
                  <line x1={0} y1={-37.5} x2={0} y2={-31.2} className="rts-lock-notch" />
                  <line x1={31.2} y1={0} x2={37.2} y2={0} className="rts-lock-notch" />
                </g>
              </g>

              <g
                ref={rocketGroupRef}
                className="rts-rocket-group"
                data-testid="trajectory-rocket"
                transform={`translate(${flightPlan.targetSample.x.toFixed(2)} ${flightPlan.targetSample.y.toFixed(2)}) rotate(${flightPlan.targetSample.angleDeg.toFixed(2)})`}
              >
                <g ref={rocketScaleRef}>
                  <image
                    href={activeRocketHref}
                    x={-26}
                    y={-26}
                    width={52}
                    height={52}
                    preserveAspectRatio="xMidYMid meet"
                    className="rts-rocket-sprite"
                  />
                </g>
              </g>
            </>
          ) : (
            <text
              x={ORBIT_CENTER.x}
              y={ORBIT_CENTER.y + 4}
              textAnchor="middle"
              className="rts-empty-label"
            >
              Маршрут ещё формируется
            </text>
          )}
        </g>
      </svg>

      {/* Top-left readiness readout */}
      <div className="rts-kpi">
        <TelemetryValueDisplay
          valueRef={readinessValueRef}
          initialValue={initialReadinessLabelRef.current}
        />
        <span className="rts-kpi-caption">
          {readinessLines.map((line, index) => (
            <span key={`${index}-${line}`}>{line}</span>
          ))}
        </span>
      </div>

      {/* Native-focusable 44x44 milestone targets and hover/focus popovers */}
      <div className="rts-waypoints-layer">
        {flightPlan.waypoints.map((waypoint) => {
          const isOpen = highlightedId === waypoint.id;
          const tooltipId = `${idPrefix}-tip-${waypoint.index}`;
          return (
            <div
              key={waypoint.id}
              className="rts-waypoint-anchor"
              style={{
                left: `${waypoint.leftPercent.toFixed(3)}%`,
                top: `${waypoint.topPercent.toFixed(3)}%`,
              }}
            >
              <button
                type="button"
                className="rts-waypoint-btn"
                aria-label={`Этап ${waypoint.index + 1} из ${totalDisplayed}: ${waypoint.title} (${waypoint.statusLabel})`}
                aria-describedby={isOpen ? tooltipId : undefined}
                onMouseEnter={() => setHighlightedId(waypoint.id)}
                onMouseLeave={() =>
                  setHighlightedId((current) => (current === waypoint.id ? null : current))
                }
                onFocus={() => setHighlightedId(waypoint.id)}
                onBlur={() =>
                  setHighlightedId((current) => (current === waypoint.id ? null : current))
                }
                onClick={handleWaypointSelect}
              />
              {isOpen ? (
                <div id={tooltipId} role="tooltip" className={getTooltipPlacementClass(waypoint)}>
                  <div className="rts-tooltip-meta">
                    <span className="rts-tooltip-step">
                      Этап {waypoint.index + 1} из {totalDisplayed}
                    </span>
                    <span className="rts-tooltip-badge" data-state={waypoint.state}>
                      {waypoint.statusLabel}
                    </span>
                  </div>
                  <span className="rts-tooltip-title">{waypoint.title}</span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
