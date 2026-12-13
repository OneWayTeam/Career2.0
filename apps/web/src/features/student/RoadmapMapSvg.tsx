import type { RoadmapStep } from '@career-nav/shared-types';
import { Fragment, useMemo } from 'react';

const S_CURVE_OFFSETS = [0, -56, -72, -16, 56, 70, 14] as const;
const NODE_DIAMETER = 58;
const CALLOUT_TOTAL_HEIGHT = 28;
const MAP_TOP_PADDING = 24;
const MAP_BOTTOM_PADDING = 24;
const NODE_ROW_BASE_HEIGHT = 172;
const TROPHY_TOP_PADDING = 18;
const TROPHY_SECTION_HEIGHT = 188;

export interface NodePosition {
  x: number;
  y: number;
}

export interface RoadmapLayoutGeometry {
  nodeOffsets: number[];
  nodePositions: NodePosition[];
  trophyPosition: NodePosition;
  totalSvgHeight: number;
}

export function calculateRoadmapLayout(
  visibleSteps: readonly RoadmapStep[],
  mapWidth: number,
  expandedId: string | null,
  popoverHeight: number,
): RoadmapLayoutGeometry {
  const maxSafeOffset = Math.max(0, Math.min(112, mapWidth / 2 - 120));
  const offsetScale = maxSafeOffset / 72;

  const nodeOffsets = visibleSteps.map((_, index) => {
    const raw = S_CURVE_OFFSETS[index % S_CURVE_OFFSETS.length] ?? 0;
    return Math.round(raw * offsetScale);
  });

  const nodePositions: NodePosition[] = [];
  let currentY = MAP_TOP_PADDING;

  visibleSteps.forEach((step, index) => {
    const x = mapWidth / 2 + (nodeOffsets[index] ?? 0);
    const y = currentY + CALLOUT_TOTAL_HEIGHT + NODE_DIAMETER / 2;
    nodePositions.push({ x, y });
    currentY += NODE_ROW_BASE_HEIGHT;
    if (expandedId === step.id) {
      currentY += popoverHeight;
    }
  });

  const trophyPosition: NodePosition = {
    x: mapWidth / 2,
    y: currentY + TROPHY_TOP_PADDING + NODE_DIAMETER / 2,
  };

  return {
    nodeOffsets,
    nodePositions,
    trophyPosition,
    totalSvgHeight: currentY + TROPHY_SECTION_HEIGHT + MAP_BOTTOM_PADDING,
  };
}

interface RoadmapMapSvgProps {
  mapWidth: number;
  totalSvgHeight: number;
  visibleSteps: readonly RoadmapStep[];
  nodePositions: readonly NodePosition[];
  trophyPosition: NodePosition;
  allCompleted: boolean;
}

export function RoadmapMapSvg({
  mapWidth,
  totalSvgHeight,
  visibleSteps,
  nodePositions,
  trophyPosition,
  allCompleted,
}: RoadmapMapSvgProps) {
  const constellationMarks = useMemo(() => {
    const marks: Array<{ key: string; x: number; y: number; kind: 'dot' | 'plus'; r: number }> = [];
    const bandCount = Math.max(4, Math.ceil(totalSvgHeight / 170));
    const xRatios = [0.1, 0.9, 0.14, 0.86, 0.2, 0.8];

    for (let i = 0; i < bandCount; i += 1) {
      const baseY = 58 + i * 165;
      if (baseY > totalSvgHeight - 30) break;
      const leftRatio = xRatios[i % xRatios.length] ?? 0.12;
      const rightRatio = xRatios[(i + 1) % xRatios.length] ?? 0.88;
      marks.push({
        key: `mark-a-${i}`,
        x: Math.round(mapWidth * leftRatio),
        y: baseY,
        kind: i % 2 === 0 ? 'plus' : 'dot',
        r: i % 3 === 0 ? 2.4 : 1.8,
      });
      marks.push({
        key: `mark-b-${i}`,
        x: Math.round(mapWidth * rightRatio),
        y: baseY + 74,
        kind: i % 2 === 0 ? 'dot' : 'plus',
        r: 2,
      });
    }
    return marks;
  }, [mapWidth, totalSvgHeight]);

  const pathSegments = useMemo(() => {
    const segments: Array<{ key: string; d: string; completed: boolean }> = [];

    for (let i = 0; i < nodePositions.length - 1; i += 1) {
      const from = nodePositions[i];
      const to = nodePositions[i + 1];
      const fromStep = visibleSteps[i];
      if (!from || !to || !fromStep) continue;
      const midY = (from.y + to.y) / 2;
      segments.push({
        key: `seg-${fromStep.id}-${i}`,
        d: `M ${from.x} ${from.y} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y}`,
        completed: fromStep.status === 'COMPLETED',
      });
    }

    if (nodePositions.length > 0) {
      const lastPos = nodePositions[nodePositions.length - 1];
      const lastStep = visibleSteps[visibleSteps.length - 1];
      if (lastPos && lastStep) {
        const midY = (lastPos.y + trophyPosition.y) / 2;
        segments.push({
          key: 'seg-trophy',
          d: `M ${lastPos.x} ${lastPos.y} C ${lastPos.x} ${midY}, ${trophyPosition.x} ${midY}, ${trophyPosition.x} ${trophyPosition.y}`,
          completed: allCompleted,
        });
      }
    }

    return segments;
  }, [allCompleted, nodePositions, trophyPosition, visibleSteps]);

  return (
    <svg
      className="roadmap-svg-layer"
      width={mapWidth}
      height={totalSvgHeight}
      viewBox={`0 0 ${mapWidth} ${totalSvgHeight}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="roadmapCanvasBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--roadmap-bg-start)" />
          <stop offset="52%" stopColor="var(--roadmap-bg-mid)" />
          <stop offset="100%" stopColor="var(--roadmap-bg-end)" />
        </linearGradient>
      </defs>

      <rect x={0} y={0} width={mapWidth} height={totalSvgHeight} fill="url(#roadmapCanvasBg)" />

      <g>
        <circle
          cx={mapWidth * 0.94}
          cy={132}
          r={126}
          stroke="var(--roadmap-orbit-blue)"
          strokeOpacity="var(--roadmap-orbit-opacity)"
          strokeWidth={1.2}
          fill="none"
        />
        <circle
          cx={mapWidth * 0.94}
          cy={132}
          r={174}
          stroke="var(--roadmap-orbit-blue)"
          strokeOpacity="var(--roadmap-orbit-opacity)"
          strokeWidth={1}
          strokeDasharray="6 8"
          fill="none"
        />
        <ellipse
          cx={mapWidth * 0.06}
          cy={Math.min(totalSvgHeight * 0.48, 440)}
          rx={142}
          ry={192}
          stroke="var(--roadmap-orbit-green)"
          strokeOpacity="var(--roadmap-orbit-opacity)"
          strokeWidth={1.1}
          fill="none"
        />
        <circle
          cx={mapWidth * 0.92}
          cy={Math.max(totalSvgHeight - 210, 560)}
          r={154}
          stroke="var(--roadmap-orbit-blue)"
          strokeOpacity="var(--roadmap-orbit-opacity)"
          strokeWidth={1.1}
          strokeDasharray="4 9"
          fill="none"
        />
        <path
          d={`M -24 ${Math.round(totalSvgHeight * 0.28)} Q ${Math.round(mapWidth * 0.52)} ${Math.round(totalSvgHeight * 0.22)}, ${mapWidth + 24} ${Math.round(totalSvgHeight * 0.36)}`}
          stroke="var(--roadmap-orbit-blue)"
          strokeOpacity="var(--roadmap-orbit-opacity)"
          strokeWidth={1}
          strokeDasharray="5 10"
          fill="none"
        />
        <path
          d={`M -24 ${Math.round(totalSvgHeight * 0.72)} Q ${Math.round(mapWidth * 0.48)} ${Math.round(totalSvgHeight * 0.66)}, ${mapWidth + 24} ${Math.round(totalSvgHeight * 0.8)}`}
          stroke="var(--roadmap-orbit-green)"
          strokeOpacity="var(--roadmap-orbit-opacity)"
          strokeWidth={1}
          strokeDasharray="4 8"
          fill="none"
        />

        {constellationMarks.map((mark) =>
          mark.kind === 'dot' ? (
            <circle
              key={mark.key}
              cx={mark.x}
              cy={mark.y}
              r={mark.r}
              fill="var(--roadmap-orbit-blue)"
              fillOpacity={0.14}
            />
          ) : (
            <g key={mark.key}>
              <line
                x1={mark.x - 4}
                y1={mark.y}
                x2={mark.x + 4}
                y2={mark.y}
                stroke="var(--roadmap-orbit-blue)"
                strokeOpacity={0.14}
                strokeWidth={1.2}
                strokeLinecap="round"
              />
              <line
                x1={mark.x}
                y1={mark.y - 4}
                x2={mark.x}
                y2={mark.y + 4}
                stroke="var(--roadmap-orbit-blue)"
                strokeOpacity={0.14}
                strokeWidth={1.2}
                strokeLinecap="round"
              />
            </g>
          ),
        )}
      </g>

      {pathSegments.map((segment) =>
        segment.completed ? (
          <Fragment key={segment.key}>
            <path
              d={segment.d}
              stroke="#16A34A"
              strokeOpacity={0.2}
              strokeWidth={12}
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={segment.d}
              stroke="#16A34A"
              strokeWidth={6}
              strokeLinecap="round"
              fill="none"
              data-testid="roadmap-path-completed"
            />
          </Fragment>
        ) : (
          <path
            key={segment.key}
            d={segment.d}
            stroke="var(--roadmap-path-future)"
            strokeWidth={5}
            strokeDasharray="9 9"
            strokeLinecap="round"
            fill="none"
            data-testid="roadmap-path-upcoming"
          />
        ),
      )}
    </svg>
  );
}
