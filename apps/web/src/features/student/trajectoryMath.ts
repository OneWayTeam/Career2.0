import { calculateCollegeAdmissionChance } from '@career-nav/domain';

export const STAGE_WIDTH = 560;
export const STAGE_HEIGHT = 320;

export const ORBIT_CENTER = {
  x: 288,
  y: 156,
} as const;

export const START_FLIGHT_T = 0.02;
export const WAYPOINT_START_T = 0.19;
export const WAYPOINT_END_T = 0.99;
export const FINAL_DOCK_T = 0.9;

/** C1-continuous two-segment cubic Bezier trajectory path inside the 560x320 stage. */
export const TRAJECTORY_PATH_D = 'M 70 262 C 176 260 232 212 292 152 C 352 92 408 62 494 56';

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

interface CubicSegment {
  readonly p0: Point2D;
  readonly p1: Point2D;
  readonly p2: Point2D;
  readonly p3: Point2D;
}

const TRAJECTORY_SEGMENTS: readonly [CubicSegment, CubicSegment] = [
  {
    p0: { x: 70, y: 262 },
    p1: { x: 176, y: 260 },
    p2: { x: 232, y: 212 },
    p3: { x: 292, y: 152 },
  },
  {
    p0: { x: 292, y: 152 },
    p1: { x: 352, y: 92 },
    p2: { x: 408, y: 62 },
    p3: { x: 494, y: 56 },
  },
];

export const LAUNCH_ORIGIN: Point2D = TRAJECTORY_SEGMENTS[0].p0;

export interface TrajectorySample {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
  readonly angleDeg: number;
  readonly t: number;
}

export interface TrajectoryMilestone {
  id: string;
  title: string;
  status: 'COMPLETED' | 'ACTIVE' | 'IN_PROGRESS' | 'LOCKED' | 'SKIPPED' | string;
  order?: number;
  href?: string;
}

export type MilestoneVisualState = 'completed' | 'active' | 'upcoming';

export interface PlannedTrajectoryWaypoint {
  readonly id: string;
  readonly index: number;
  readonly title: string;
  readonly rawStatus: string;
  readonly state: MilestoneVisualState;
  readonly statusLabel: string;
  readonly href?: string;
  readonly t: number;
  readonly igniteT: number;
  readonly shouldReach: boolean;
  readonly isDestination: boolean;
  readonly x: number;
  readonly y: number;
  readonly leftPercent: number;
  readonly topPercent: number;
}

export interface TrajectoryFlightPlan {
  readonly waypoints: readonly PlannedTrajectoryWaypoint[];
  readonly completedCount: number;
  readonly totalSteps: number;
  readonly currentStepId: string | null;
  readonly activeIndex: number;
  readonly startT: number;
  readonly targetT: number;
  readonly targetSample: TrajectorySample;
}

export type GpaStatusTone = 'excellent' | 'good' | 'improve' | 'neutral';

export interface GpaStatusDescriptor {
  readonly label: string;
  readonly tone: GpaStatusTone;
}

// Mirrors module-private certificate GPA bounds in packages/domain/src/admission.ts.
const CERTIFICATE_GPA_MIN = 3.0;
const CERTIFICATE_GPA_MAX = 5.0;

const SAMPLES_PER_SEGMENT = 180;
const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;

export function clamp(value: number, min: number, max: number): number {
  if (value <= min) return min;
  if (value >= max) return max;
  return value;
}

function evalCubic(segment: CubicSegment, u: number): Point2D {
  const inv = 1 - u;
  const inv2 = inv * inv;
  const inv3 = inv2 * inv;
  const u2 = u * u;
  const u3 = u2 * u;

  return {
    x:
      inv3 * segment.p0.x +
      3 * inv2 * u * segment.p1.x +
      3 * inv * u2 * segment.p2.x +
      u3 * segment.p3.x,
    y:
      inv3 * segment.p0.y +
      3 * inv2 * u * segment.p1.y +
      3 * inv * u2 * segment.p2.y +
      u3 * segment.p3.y,
  };
}

function evalCubicUnitTangent(segment: CubicSegment, u: number): Point2D {
  const inv = 1 - u;
  const dx =
    3 * inv * inv * (segment.p1.x - segment.p0.x) +
    6 * inv * u * (segment.p2.x - segment.p1.x) +
    3 * u * u * (segment.p3.x - segment.p2.x);
  const dy =
    3 * inv * inv * (segment.p1.y - segment.p0.y) +
    6 * inv * u * (segment.p2.y - segment.p1.y) +
    3 * u * u * (segment.p3.y - segment.p2.y);

  const length = Math.hypot(dx, dy);
  if (length < 1e-6) {
    return { x: 1, y: 0 };
  }
  return { x: dx / length, y: dy / length };
}

interface LutEntry {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
  readonly s: number;
  t: number;
}

function buildArcLengthTable(): {
  readonly entries: readonly LutEntry[];
  readonly totalLength: number;
} {
  const entries: LutEntry[] = [];
  let cumulative = 0;
  let prevX = TRAJECTORY_SEGMENTS[0].p0.x;
  let prevY = TRAJECTORY_SEGMENTS[0].p0.y;

  TRAJECTORY_SEGMENTS.forEach((segment, segmentIndex) => {
    const startStep = segmentIndex === 0 ? 0 : 1;
    for (let step = startStep; step <= SAMPLES_PER_SEGMENT; step += 1) {
      const u = step / SAMPLES_PER_SEGMENT;
      const point = evalCubic(segment, u);
      const tangent = evalCubicUnitTangent(segment, u);

      if (entries.length > 0) {
        cumulative += Math.hypot(point.x - prevX, point.y - prevY);
      }

      entries.push({
        x: point.x,
        y: point.y,
        dx: tangent.x,
        dy: tangent.y,
        s: cumulative,
        t: 0,
      });

      prevX = point.x;
      prevY = point.y;
    }
  });

  const safeTotal = cumulative > 0 ? cumulative : 1;
  for (const entry of entries) {
    entry.t = entry.s / safeTotal;
  }

  return { entries, totalLength: safeTotal };
}

const ARC_TABLE = buildArcLengthTable();
const LUT = ARC_TABLE.entries;

export const TRAJECTORY_TOTAL_LENGTH = ARC_TABLE.totalLength;

/**
 * Samples position and unit tangent along the trajectory curve by normalized
 * arc length `t` in `[0, 1]` using binary search over a precomputed LUT.
 * Returned `angleDeg` maps an upright (`0 deg`) rocket sprite tangentially.
 */
export function sampleTrajectoryAt(rawT: number): TrajectorySample {
  const t = clamp(Number.isFinite(rawT) ? rawT : 0, 0, 1);
  const first = LUT[0];
  const last = LUT[LUT.length - 1];

  if (!first || !last) {
    return { x: LAUNCH_ORIGIN.x, y: LAUNCH_ORIGIN.y, dx: 1, dy: 0, angleDeg: 90, t: 0 };
  }
  if (t <= 0) {
    return {
      x: first.x,
      y: first.y,
      dx: first.dx,
      dy: first.dy,
      angleDeg: Math.atan2(first.dy, first.dx) * RAD_TO_DEG + 90,
      t: 0,
    };
  }
  if (t >= 1) {
    return {
      x: last.x,
      y: last.y,
      dx: last.dx,
      dy: last.dy,
      angleDeg: Math.atan2(last.dy, last.dx) * RAD_TO_DEG + 90,
      t: 1,
    };
  }

  let lo = 0;
  let hi = LUT.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    const midEntry = LUT[mid];
    if (midEntry && midEntry.t < t) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = LUT[lo] ?? first;
  const b = LUT[hi] ?? last;
  const span = b.t - a.t;
  const alpha = span > 1e-7 ? (t - a.t) / span : 0;

  const x = a.x + (b.x - a.x) * alpha;
  const y = a.y + (b.y - a.y) * alpha;
  const rawDx = a.dx + (b.dx - a.dx) * alpha;
  const rawDy = a.dy + (b.dy - a.dy) * alpha;
  const tangentLen = Math.hypot(rawDx, rawDy);
  const dx = tangentLen > 1e-6 ? rawDx / tangentLen : a.dx;
  const dy = tangentLen > 1e-6 ? rawDy / tangentLen : a.dy;

  return {
    x,
    y,
    dx,
    dy,
    angleDeg: Math.atan2(dy, dx) * RAD_TO_DEG + 90,
    t,
  };
}

/** Builds a lightweight polyline SVG path for the rocket's slipstream wake. */
export function buildTrailPath(fromT: number, toT: number, segments = 14): string {
  const start = clamp(fromT, 0, 1);
  const end = clamp(toT, 0, 1);
  if (end - start <= 0.002) {
    const point = sampleTrajectoryAt(end);
    return `M ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  }

  const count = Math.max(2, segments);
  const parts: string[] = [];
  for (let i = 0; i <= count; i += 1) {
    const t = start + ((end - start) * i) / count;
    const sample = sampleTrajectoryAt(t);
    const prefix = i === 0 ? 'M' : 'L';
    parts.push(`${prefix} ${sample.x.toFixed(2)} ${sample.y.toFixed(2)}`);
  }
  return parts.join(' ');
}

function sortMilestones(steps: readonly TrajectoryMilestone[]): readonly TrajectoryMilestone[] {
  return steps
    .map((step, originalIndex) => ({ step, originalIndex }))
    .sort((left, right) => {
      const leftOrder = left.step.order;
      const rightOrder = right.step.order;
      if (
        typeof leftOrder === 'number' &&
        typeof rightOrder === 'number' &&
        leftOrder !== rightOrder
      ) {
        return leftOrder - rightOrder;
      }
      return left.originalIndex - right.originalIndex;
    })
    .map((item) => item.step);
}

function isExplicitlyActive(status: string): boolean {
  return status === 'ACTIVE' || status === 'IN_PROGRESS';
}

function resolveStatusDescriptor(
  status: string,
  isCurrent: boolean,
): { readonly state: MilestoneVisualState; readonly label: string } {
  if (status === 'COMPLETED') {
    return { state: 'completed', label: 'Пройден' };
  }
  if (isCurrent) {
    return { state: 'active', label: 'Текущий' };
  }
  return { state: 'upcoming', label: 'Впереди' };
}

function distributeWaypointPositions(count: number): readonly number[] {
  if (count <= 0) return [];
  if (count === 1) return [0.52];
  const positions: number[] = [];
  const range = WAYPOINT_END_T - WAYPOINT_START_T;
  for (let index = 0; index < count; index += 1) {
    positions.push(WAYPOINT_START_T + (range * index) / (count - 1));
  }
  return positions;
}

/**
 * Deterministically maps roadmap milestones onto the S-curve and selects the
 * rocket's destination arc-length parameter `targetT`.
 */
export function computeTrajectoryFlightPlan(
  steps: readonly TrajectoryMilestone[],
): TrajectoryFlightPlan {
  if (steps.length === 0) {
    return {
      waypoints: [],
      completedCount: 0,
      totalSteps: 0,
      currentStepId: null,
      activeIndex: -1,
      startT: START_FLIGHT_T,
      targetT: 0,
      targetSample: sampleTrajectoryAt(0),
    };
  }

  const sourceSteps = sortMilestones(steps);
  const count = sourceSteps.length;
  const positions = distributeWaypointPositions(count);

  let completedCount = 0;
  for (const step of sourceSteps) {
    if (step.status === 'COMPLETED') {
      completedCount += 1;
    }
  }

  let currentStepId: string | null = null;
  let activeIndex = count - 1;
  if (completedCount < count) {
    const explicitIndex = sourceSteps.findIndex((step) => isExplicitlyActive(step.status));
    if (explicitIndex >= 0) {
      activeIndex = explicitIndex;
    } else {
      const nextOpenIndex = sourceSteps.findIndex((step) => step.status !== 'COMPLETED');
      activeIndex = nextOpenIndex >= 0 ? nextOpenIndex : 0;
    }
    currentStepId = sourceSteps[activeIndex]?.id ?? null;
  }

  const anchorT = positions[activeIndex] ?? WAYPOINT_START_T;
  const targetT =
    count > 1 && (completedCount >= count || activeIndex === count - 1) ? FINAL_DOCK_T : anchorT;

  const waypoints: PlannedTrajectoryWaypoint[] = sourceSteps.map((step, index) => {
    const t = positions[index] ?? WAYPOINT_START_T;
    const sample = sampleTrajectoryAt(t);
    const isCurrent = currentStepId !== null && step.id === currentStepId && index === activeIndex;
    const descriptor = resolveStatusDescriptor(step.status, isCurrent);
    const isDestination = index === count - 1;
    const shouldReach = step.status === 'COMPLETED' || isCurrent || t <= targetT + 0.004;
    const igniteT = shouldReach ? Math.min(t, Math.max(START_FLIGHT_T, targetT - 0.004)) : t;

    return {
      id: step.id,
      index,
      title: step.title,
      rawStatus: step.status,
      state: descriptor.state,
      statusLabel: descriptor.label,
      href: step.href,
      t,
      igniteT,
      shouldReach,
      isDestination,
      x: sample.x,
      y: sample.y,
      leftPercent: (sample.x / STAGE_WIDTH) * 100,
      topPercent: (sample.y / STAGE_HEIGHT) * 100,
    };
  });

  return {
    waypoints,
    completedCount,
    totalSteps: count,
    currentStepId,
    activeIndex,
    startT: START_FLIGHT_T,
    targetT,
    targetSample: sampleTrajectoryAt(targetT),
  };
}

export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number,
): Point2D {
  const radians = angleDeg * DEG_TO_RAD;
  return {
    x: cx + radius * Math.cos(radians),
    y: cy + radius * Math.sin(radians),
  };
}

export function describeClockwiseArc(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number,
): string {
  const start = polarToCartesian(cx, cy, radius, startAngleDeg);
  const end = polarToCartesian(cx, cy, radius, endAngleDeg);
  const sweep = endAngleDeg - startAngleDeg;
  const largeArcFlag = Math.abs(sweep) > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function computeGpaProgress(studentGpa: number): number {
  if (!Number.isFinite(studentGpa)) return 0.08;
  return clamp(
    (studentGpa - CERTIFICATE_GPA_MIN) / (CERTIFICATE_GPA_MAX - CERTIFICATE_GPA_MIN),
    0.08,
    1,
  );
}

/**
 * Classifies certificate GPA against the target budget cutoff using the official
 * `@career-nav/domain` admission chance bands (+0.05 HIGH, -0.15 MEDIUM).
 */
export function getGpaStatus(studentGpa: number, targetCutoff: number | null): GpaStatusDescriptor {
  if (targetCutoff === null || !Number.isFinite(targetCutoff) || !Number.isFinite(studentGpa)) {
    return { label: 'Цель не выбрана', tone: 'neutral' };
  }
  const evaluation = calculateCollegeAdmissionChance({
    certificateGpa: studentGpa,
    baseGrade: 9,
    cutoffBudgetGpa: targetCutoff,
    cutoffPaidGpa: targetCutoff,
  });
  if (evaluation.budgetChance === 'HIGH') {
    return { label: 'Отличный показатель', tone: 'excellent' };
  }
  if (evaluation.budgetChance === 'MEDIUM') {
    return { label: 'Хороший запас', tone: 'good' };
  }
  return { label: 'Нужно подтянуть балл', tone: 'improve' };
}
