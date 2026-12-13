import type { RoadmapStep } from '@career-nav/shared-types';
import { Fragment, useMemo } from 'react';

const S_CURVE_OFFSETS = [0, -34, -46, -12, 34, 44, 10] as const;
const NODE_ROW_HEIGHT = 128;
const STATION_HERO_HEIGHT = 248;
const LAUNCHPAD_HEIGHT = 200;

export interface NodePosition {
  x: number;
  y: number;
}

export interface RoadmapLayoutGeometry {
  nodeOffsets: number[];
  nodePositions: NodePosition[];
  trophyPosition: NodePosition;
  launchpadPosition: NodePosition;
  totalSvgHeight: number;
}

export function calculateRoadmapLayout(
  displaySteps: readonly RoadmapStep[],
  mapWidth: number,
  expandedId: string | null,
  popoverHeight: number,
): RoadmapLayoutGeometry {
  const isCompact = mapWidth < 540;
  const maxSafeOffset = isCompact ? 0 : Math.max(0, Math.min(54, mapWidth * 0.06));
  const offsetScale = maxSafeOffset / 46;

  const count = displaySteps.length;
  const nodeOffsets = displaySteps.map((_, visualIndex) => {
    const ascentIndex = count - 1 - visualIndex;
    const raw = S_CURVE_OFFSETS[ascentIndex % S_CURVE_OFFSETS.length] ?? 0;
    return Math.round(raw * offsetScale);
  });

  const centerX = isCompact ? 48 : mapWidth / 2;

  const trophyPosition: NodePosition = {
    x: centerX,
    y: STATION_HERO_HEIGHT - 16,
  };

  const nodePositions: NodePosition[] = [];
  let currentY = STATION_HERO_HEIGHT;

  displaySteps.forEach((step, visualIndex) => {
    const x = centerX + (nodeOffsets[visualIndex] ?? 0);
    const y = currentY + NODE_ROW_HEIGHT / 2;
    nodePositions.push({ x, y });
    currentY += NODE_ROW_HEIGHT;
    if (expandedId === step.id) {
      currentY += popoverHeight;
    }
  });

  const launchpadPosition: NodePosition = {
    x: centerX,
    y: currentY + 64,
  };

  return {
    nodeOffsets,
    nodePositions,
    trophyPosition,
    launchpadPosition,
    totalSvgHeight: currentY + LAUNCHPAD_HEIGHT,
  };
}

interface RoadmapMapSvgProps {
  mapWidth: number;
  totalSvgHeight: number;
  displaySteps: readonly RoadmapStep[];
  nodePositions: readonly NodePosition[];
  trophyPosition: NodePosition;
  launchpadPosition: NodePosition;
  allCompleted: boolean;
}

export function RoadmapMapSvg({
  mapWidth,
  totalSvgHeight,
  displaySteps,
  nodePositions,
  trophyPosition,
  launchpadPosition,
  allCompleted,
}: RoadmapMapSvgProps) {
  const stars = useMemo(() => {
    const pts: Array<{ key: string; x: number; y: number; r: number; o: number }> = [];
    const count = Math.max(18, Math.floor(totalSvgHeight / 55));
    for (let i = 0; i < count; i += 1) {
      // Deterministic golden-ratio scatter across the sky
      const rx = ((i * 0.6180339887) % 0.88) + 0.06;
      const ry = ((i * 0.3819660113 + 0.11) % 0.78) + 0.11;
      pts.push({
        key: `star-${i}`,
        x: Math.round(mapWidth * rx),
        y: Math.round(totalSvgHeight * ry),
        r: i % 4 === 0 ? 1.5 : 1,
        o: i % 3 === 0 ? 0.34 : 0.16,
      });
    }
    return pts;
  }, [mapWidth, totalSvgHeight]);

  // Smooth ascending Bezier segments from bottom Launchpad -> Stage 1 -> ... -> Stage N -> top Station.
  const pathSegments = useMemo(() => {
    const segments: Array<{
      key: string;
      d: string;
      completed: boolean;
      isLaunchpad?: boolean;
      activeLead?: boolean;
    }> = [];

    if (nodePositions.length > 0) {
      // 1. Launchpad (bottom) -> Stage 1 (bottom-most node)
      const firstPos = nodePositions[nodePositions.length - 1];
      const firstStep = displaySteps[displaySteps.length - 1];
      if (firstPos && firstStep) {
        const midY = (launchpadPosition.y + firstPos.y) / 2;
        segments.push({
          key: 'seg-launchpad',
          d: `M ${launchpadPosition.x} ${launchpadPosition.y} C ${launchpadPosition.x} ${midY}, ${firstPos.x} ${midY}, ${firstPos.x} ${firstPos.y}`,
          completed: firstStep.status === 'COMPLETED' || firstStep.status === 'ACTIVE',
          isLaunchpad: true,
        });
      }

      // 2. Lower stage (i+1) -> Upper stage (i)
      for (let i = nodePositions.length - 2; i >= 0; i -= 1) {
        const lowerPos = nodePositions[i + 1];
        const upperPos = nodePositions[i];
        const lowerStep = displaySteps[i + 1];
        const upperStep = displaySteps[i];
        if (!lowerPos || !upperPos || !lowerStep || !upperStep) continue;
        const midY = (lowerPos.y + upperPos.y) / 2;
        segments.push({
          key: `seg-${lowerStep.id}-${i}`,
          d: `M ${lowerPos.x} ${lowerPos.y} C ${lowerPos.x} ${midY}, ${upperPos.x} ${midY}, ${upperPos.x} ${upperPos.y}`,
          completed: lowerStep.status === 'COMPLETED',
          activeLead: lowerStep.status === 'COMPLETED' && upperStep.status === 'ACTIVE',
        });
      }

      // 3. Top-most stage -> Final College Station
      const topPos = nodePositions[0];
      const topStep = displaySteps[0];
      if (topPos && topStep) {
        const midY = (topPos.y + trophyPosition.y) / 2;
        segments.push({
          key: 'seg-trophy',
          d: `M ${topPos.x} ${topPos.y} C ${topPos.x} ${midY}, ${trophyPosition.x} ${midY}, ${trophyPosition.x} ${trophyPosition.y}`,
          completed: allCompleted || topStep.status === 'COMPLETED',
        });
      }
    }

    return segments;
  }, [allCompleted, displaySteps, launchpadPosition, nodePositions, trophyPosition]);

  return (
    <svg
      className="roadmap-svg-layer"
      width={mapWidth}
      height={totalSvgHeight}
      viewBox={`0 0 ${mapWidth} ${totalSvgHeight}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="roadmapSky" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#071122" />
          <stop offset="38%" stopColor="#09172d" />
          <stop offset="78%" stopColor="#0d203d" />
          <stop offset="100%" stopColor="#122848" />
        </linearGradient>
        <linearGradient id="roadmapCompletedStroke" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>

      <rect x={0} y={0} width={mapWidth} height={totalSvgHeight} fill="url(#roadmapSky)" />

      {/* Delicate celestial atmosphere */}
      <g>
        <circle
          cx={mapWidth * 0.88}
          cy={Math.round(totalSvgHeight * 0.34)}
          r={190}
          stroke="#38bdf8"
          strokeOpacity={0.07}
          strokeWidth={1}
          fill="none"
        />
        <circle
          cx={mapWidth * 0.12}
          cy={Math.round(totalSvgHeight * 0.62)}
          r={220}
          stroke="#2dd4bf"
          strokeOpacity={0.06}
          strokeWidth={1}
          strokeDasharray="3 8"
          fill="none"
        />
        {stars.map((s) => (
          <circle key={s.key} cx={s.x} cy={s.y} r={s.r} fill="#cbd5e1" fillOpacity={s.o} />
        ))}
      </g>

      {/* Refined ascending flight trajectory */}
      {pathSegments.map((segment) =>
        segment.completed ? (
          <Fragment key={segment.key}>
            <path
              d={segment.d}
              stroke="url(#roadmapCompletedStroke)"
              strokeOpacity={0.18}
              strokeWidth={9}
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={segment.d}
              stroke="url(#roadmapCompletedStroke)"
              strokeWidth={2.5}
              strokeLinecap="round"
              fill="none"
              data-testid={
                segment.isLaunchpad ? 'roadmap-path-launchpad' : 'roadmap-path-completed'
              }
            />
          </Fragment>
        ) : (
          <path
            key={segment.key}
            d={segment.d}
            stroke="rgba(148, 197, 255, 0.22)"
            strokeWidth={1.75}
            strokeDasharray="5 7"
            strokeLinecap="round"
            fill="none"
            data-testid={segment.isLaunchpad ? 'roadmap-path-launchpad' : 'roadmap-path-upcoming'}
          />
        ),
      )}
    </svg>
  );
}
