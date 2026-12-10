import type { JSX, RefObject } from 'react';
import { memo } from 'react';
import { describeClockwiseArc, ORBIT_CENTER, polarToCartesian } from './trajectoryMath';

export const KPI_LEADER_D = 'M 248 114 L 200 66 L 164 66';
export const KPI_LEADER_LENGTH = Math.hypot(48, 48) + 36;

export const GPA_LEADER_D = 'M 319 185 L 346 212 L 384 212';
export const GPA_LEADER_LENGTH = Math.hypot(27, 27) + 38;

export const LOCK_PRIMARY_ARC_D = describeClockwiseArc(0, 0, 34, 136, 274);
export const LOCK_COUNTER_ARC_D = describeClockwiseArc(0, 0, 34, 14, 54);

export const GAUGE_CX = 450;
export const GAUGE_CY = 198;
const GAUGE_RADIUS = 52;
const GAUGE_START_DEG = 140;
const GAUGE_END_DEG = 400;
const GAUGE_SWEEP_DEG = GAUGE_END_DEG - GAUGE_START_DEG;

export const GAUGE_ARC_D = describeClockwiseArc(
  GAUGE_CX,
  GAUGE_CY,
  GAUGE_RADIUS,
  GAUGE_START_DEG,
  GAUGE_END_DEG,
);
export const GAUGE_ARC_LENGTH = 2 * Math.PI * GAUGE_RADIUS * (GAUGE_SWEEP_DEG / 360);

export const GAUGE_TICKS = Array.from({ length: 33 }, (_, index) => {
  const angle = GAUGE_START_DEG + (GAUGE_SWEEP_DEG * index) / 32;
  const isMajor = index % 8 === 0;
  const outer = polarToCartesian(GAUGE_CX, GAUGE_CY, 44.2, angle);
  const inner = polarToCartesian(GAUGE_CX, GAUGE_CY, isMajor ? 38.8 : 41.1, angle);
  return {
    index,
    isMajor,
    x1: inner.x.toFixed(2),
    y1: inner.y.toFixed(2),
    x2: outer.x.toFixed(2),
    y2: outer.y.toFixed(2),
  };
});

const CORNER_RETICLES = [
  { id: 'tl', x: 20, y: 18 },
  { id: 'tr', x: 540, y: 18 },
  { id: 'bl', x: 20, y: 302 },
  { id: 'br', x: 540, y: 302 },
] as const;

const RULER_TICKS = Array.from({ length: 25 }, (_, index) => {
  const y = 86 + index * 6.16;
  const isMajor = index % 6 === 0;
  const isMid = !isMajor && index % 3 === 0;
  return {
    index,
    y: Number(y.toFixed(2)),
    inward: isMajor ? 10.5 : isMid ? 6.8 : 3.5,
    outward: isMajor ? 3 : 0,
  };
});

interface TrajectorySvgDefsProps {
  idPrefix: string;
}

export const TrajectorySvgDefs = memo(function TrajectorySvgDefs({
  idPrefix,
}: TrajectorySvgDefsProps): JSX.Element {
  return (
    <defs>
      <linearGradient id={`${idPrefix}-axis-h`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" style={{ stopColor: 'var(--rts-axis-color)' }} stopOpacity="0" />
        <stop offset="18%" style={{ stopColor: 'var(--rts-axis-color)' }} stopOpacity="0.22" />
        <stop offset="82%" style={{ stopColor: 'var(--rts-axis-color)' }} stopOpacity="0.22" />
        <stop offset="100%" style={{ stopColor: 'var(--rts-axis-color)' }} stopOpacity="0" />
      </linearGradient>

      <linearGradient id={`${idPrefix}-axis-v`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" style={{ stopColor: 'var(--rts-axis-color)' }} stopOpacity="0" />
        <stop offset="16%" style={{ stopColor: 'var(--rts-axis-color)' }} stopOpacity="0.22" />
        <stop offset="84%" style={{ stopColor: 'var(--rts-axis-color)' }} stopOpacity="0.22" />
        <stop offset="100%" style={{ stopColor: 'var(--rts-axis-color)' }} stopOpacity="0" />
      </linearGradient>

      <linearGradient id={`${idPrefix}-path-glow-grad`} x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" style={{ stopColor: 'var(--rts-glow-start)' }} stopOpacity="0.3" />
        <stop offset="52%" style={{ stopColor: 'var(--rts-glow-mid)' }} stopOpacity="0.95" />
        <stop offset="100%" style={{ stopColor: 'var(--rts-glow-end)' }} stopOpacity="1" />
      </linearGradient>

      <linearGradient id={`${idPrefix}-lock-grad`} x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" style={{ stopColor: 'var(--rts-lock-start)' }} stopOpacity="0.72" />
        <stop offset="55%" style={{ stopColor: 'var(--rts-lock-mid)' }} stopOpacity="1" />
        <stop offset="100%" style={{ stopColor: 'var(--rts-lock-end)' }} stopOpacity="1" />
      </linearGradient>

      <linearGradient id={`${idPrefix}-gauge-grad`} x1="12%" y1="84%" x2="90%" y2="54%">
        <stop offset="0%" style={{ stopColor: 'var(--rts-gauge-stop-0)' }} />
        <stop offset="48%" style={{ stopColor: 'var(--rts-gauge-stop-1)' }} />
        <stop offset="78%" style={{ stopColor: 'var(--rts-gauge-stop-2)' }} />
        <stop offset="100%" style={{ stopColor: 'var(--rts-gauge-stop-3)' }} />
      </linearGradient>

      <radialGradient id={`${idPrefix}-beacon-grad`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" style={{ stopColor: 'var(--rts-beacon-core)' }} stopOpacity="0.34" />
        <stop offset="48%" style={{ stopColor: 'var(--rts-beacon-mid)' }} stopOpacity="0.14" />
        <stop offset="100%" style={{ stopColor: 'var(--rts-beacon-mid)' }} stopOpacity="0" />
      </radialGradient>

      <radialGradient id={`${idPrefix}-gauge-aura`} cx="50%" cy="50%" r="50%">
        <stop
          offset="0%"
          style={{
            stopColor: 'var(--rts-aura-cobalt)',
            stopOpacity: 'var(--rts-aura-cobalt-opacity)',
          }}
        />
        <stop
          offset="56%"
          style={{ stopColor: 'var(--rts-aura-teal)', stopOpacity: 'var(--rts-aura-teal-opacity)' }}
        />
        <stop offset="100%" style={{ stopColor: 'var(--rts-aura-teal)' }} stopOpacity="0" />
      </radialGradient>

      <filter id={`${idPrefix}-soft-blur`} x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="2.4" />
      </filter>

      <filter id={`${idPrefix}-wake-blur`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="2.2" />
      </filter>
    </defs>
  );
});

interface TrajectoryBlueprintLayerProps {
  idPrefix: string;
  layerRef: RefObject<SVGGElement | null>;
  kpiLeaderRef: RefObject<SVGPathElement | null>;
  gpaLeaderRef: RefObject<SVGPathElement | null>;
}

export const TrajectoryBlueprintLayer = memo(function TrajectoryBlueprintLayer({
  idPrefix,
  layerRef,
  kpiLeaderRef,
  gpaLeaderRef,
}: TrajectoryBlueprintLayerProps): JSX.Element {
  return (
    <g ref={layerRef} className="rts-blueprint-layer">
      <line
        x1={34}
        y1={ORBIT_CENTER.y}
        x2={526}
        y2={ORBIT_CENTER.y}
        className="rts-axis"
        stroke={`url(#${idPrefix}-axis-h)`}
      />
      <line
        x1={ORBIT_CENTER.x}
        y1={14}
        x2={ORBIT_CENTER.x}
        y2={306}
        className="rts-axis"
        stroke={`url(#${idPrefix}-axis-v)`}
      />

      <circle
        cx={ORBIT_CENTER.x}
        cy={ORBIT_CENTER.y}
        r={126}
        className="rts-orbit-ring rts-orbit-ring--outer"
        strokeWidth={0.85}
      />
      <circle
        cx={ORBIT_CENTER.x}
        cy={ORBIT_CENTER.y}
        r={92}
        className="rts-orbit-ring rts-orbit-ring--dashed"
        strokeWidth={0.8}
      />
      <circle
        cx={ORBIT_CENTER.x}
        cy={ORBIT_CENTER.y}
        r={82}
        className="rts-orbit-ring"
        strokeWidth={0.95}
      />
      <circle
        cx={ORBIT_CENTER.x}
        cy={ORBIT_CENTER.y}
        r={54}
        className="rts-orbit-ring rts-orbit-ring--outer"
        strokeWidth={0.85}
      />

      {CORNER_RETICLES.map((mark) => (
        <g key={mark.id} className="rts-reticle" strokeWidth={0.9}>
          <circle cx={mark.x} cy={mark.y} r={4.5} />
          <line x1={mark.x - 8.5} y1={mark.y} x2={mark.x + 8.5} y2={mark.y} />
          <line x1={mark.x} y1={mark.y - 8.5} x2={mark.x} y2={mark.y + 8.5} />
        </g>
      ))}

      <g className="rts-ruler">
        <line x1={20} y1={86} x2={20} y2={234} strokeWidth={0.85} />
        {RULER_TICKS.map((tick) => (
          <line
            key={`l-${tick.index}`}
            x1={20 - tick.outward}
            y1={tick.y}
            x2={20 + tick.inward}
            y2={tick.y}
            strokeWidth={tick.outward > 0 ? 1 : 0.72}
          />
        ))}
      </g>

      <g className="rts-ruler">
        <line x1={540} y1={86} x2={540} y2={234} strokeWidth={0.85} />
        {RULER_TICKS.map((tick) => (
          <line
            key={`r-${tick.index}`}
            x1={540 - tick.inward}
            y1={tick.y}
            x2={540 + tick.outward}
            y2={tick.y}
            strokeWidth={tick.outward > 0 ? 1 : 0.72}
          />
        ))}
      </g>

      <g transform="translate(110 184)">
        <rect x={0} y={0} width={34} height={29} className="rts-viewfinder-frame" />
        <path
          className="rts-viewfinder-bracket"
          d="M 0 6 L 0 0 L 6 0 M 28 0 L 34 0 L 34 6 M 34 23 L 34 29 L 28 29 M 6 29 L 0 29 L 0 23"
        />
        <circle cx={17} cy={14.5} r={5.4} className="rts-reticle" strokeWidth={0.75} />
        <line x1={9.5} y1={14.5} x2={24.5} y2={14.5} className="rts-reticle" strokeWidth={0.7} />
        <line x1={17} y1={7.5} x2={17} y2={21.5} className="rts-reticle" strokeWidth={0.7} />
        <circle cx={17} cy={14.5} r={1.45} className="rts-glyph-bar--accent" />

        <rect x={40} y={11} width={1.8} height={7} rx={0.9} className="rts-glyph-bar--muted" />
        <rect x={43.5} y={8.5} width={1.8} height={12} rx={0.9} className="rts-glyph-bar--accent" />
        <rect x={47} y={12} width={1.8} height={5} rx={0.9} className="rts-glyph-bar--muted" />
        <rect x={50.5} y={10} width={1.8} height={9} rx={0.9} className="rts-glyph-bar--muted" />
      </g>
      <path d="M 144 211 L 178 242" className="rts-viewfinder-link" />

      <g transform="translate(202 268)">
        <rect x={0} y={0} width={28} height={3.2} rx={1.6} className="rts-glyph-bar--accent" />
        <rect x={0} y={7.5} width={38} height={1.8} rx={0.9} className="rts-glyph-bar--muted" />
        <rect x={0} y={12.5} width={33} height={1.8} rx={0.9} className="rts-glyph-bar--muted" />
        <rect x={0} y={17.5} width={36} height={1.8} rx={0.9} className="rts-glyph-bar--muted" />
        <rect x={0} y={22.5} width={23} height={1.8} rx={0.9} className="rts-glyph-bar--muted" />
      </g>

      <g transform="translate(406 94)">
        <rect x={0} y={0} width={26} height={3.2} rx={1.6} className="rts-glyph-bar--accent" />
        <rect x={0} y={7.5} width={42} height={1.8} rx={0.9} className="rts-glyph-bar--muted" />
        <rect x={0} y={12.5} width={35} height={1.8} rx={0.9} className="rts-glyph-bar--muted" />
        <rect x={0} y={17.5} width={25} height={1.8} rx={0.9} className="rts-glyph-bar--muted" />
      </g>

      <g>
        <path
          ref={kpiLeaderRef}
          d={KPI_LEADER_D}
          className="rts-leader-line"
          strokeDasharray={KPI_LEADER_LENGTH.toFixed(2)}
          strokeDashoffset={0}
        />
        <circle cx={248} cy={114} r={2.4} className="rts-leader-dot" />
      </g>

      <g>
        <path
          ref={gpaLeaderRef}
          d={GPA_LEADER_D}
          className="rts-leader-line"
          strokeDasharray={GPA_LEADER_LENGTH.toFixed(2)}
          strokeDashoffset={0}
        />
        <circle cx={319} cy={185} r={2.4} className="rts-leader-dot" />
      </g>
    </g>
  );
});
