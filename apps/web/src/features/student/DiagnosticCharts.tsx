import type { DiagnosticAxisScore } from '@/services/diagnosticsRepository';

function shortenAxisLabel(raw: string): string {
  const first = raw.trim().split(/\s+/)[0] ?? raw;
  return first.length > 13 ? `${first.slice(0, 12)}.` : first;
}

function polarPoint(cx: number, cy: number, radius: number, angleRad: number) {
  return {
    x: Math.round((cx + radius * Math.cos(angleRad)) * 10) / 10,
    y: Math.round((cy + radius * Math.sin(angleRad)) * 10) / 10,
  };
}

interface CompetenceRadarChartProps {
  axes: readonly DiagnosticAxisScore[];
}

export function CompetenceRadarChart({ axes }: CompetenceRadarChartProps) {
  const safeAxes = axes.slice(0, 6);
  if (safeAxes.length < 3) {
    return null;
  }

  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = 86;
  const labelRadius = maxRadius + 24;
  const levels = [0.25, 0.5, 0.75, 1];
  const stepAngle = (2 * Math.PI) / safeAxes.length;

  const polygonPoints = (ratioForIndex: (index: number) => number) =>
    safeAxes
      .map((_, index) => {
        const angle = -Math.PI / 2 + index * stepAngle;
        const pt = polarPoint(cx, cy, maxRadius * ratioForIndex(index), angle);
        return `${pt.x},${pt.y}`;
      })
      .join(' ');

  const dataPoints = safeAxes.map((axis, index) => {
    const angle = -Math.PI / 2 + index * stepAngle;
    const clamped = Math.max(0, Math.min(100, axis.score)) / 100;
    return polarPoint(cx, cy, maxRadius * clamped, angle);
  });

  return (
    <div className="results-radar-wrap">
      <svg
        className="results-radar-svg"
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label="Радар распределения баллов по профессиональным осям"
        data-testid="diagnostic-radar-chart"
      >
        {levels.map((level) => (
          <polygon key={level} className="results-radar-grid" points={polygonPoints(() => level)} />
        ))}

        {safeAxes.map((axis, index) => {
          const angle = -Math.PI / 2 + index * stepAngle;
          const end = polarPoint(cx, cy, maxRadius, angle);
          return (
            <line
              key={`axis-${axis.label}`}
              className="results-radar-axis"
              x1={cx}
              y1={cy}
              x2={end.x}
              y2={end.y}
            />
          );
        })}

        <polygon className="results-radar-target" points={polygonPoints(() => 0.8)} />

        <polygon
          className="results-radar-area"
          points={dataPoints.map((pt) => `${pt.x},${pt.y}`).join(' ')}
        />

        {dataPoints.map((pt, index) => (
          <circle
            key={`dot-${safeAxes[index]?.label ?? index}`}
            className="results-radar-dot"
            cx={pt.x}
            cy={pt.y}
            r={4}
          />
        ))}

        {safeAxes.map((axis, index) => {
          const angle = -Math.PI / 2 + index * stepAngle;
          const pos = polarPoint(cx, cy, labelRadius, angle);
          const cos = Math.cos(angle);
          const textAnchor = cos > 0.2 ? 'start' : cos < -0.2 ? 'end' : 'middle';
          return (
            <text
              key={`label-${axis.label}`}
              className="results-radar-label"
              x={pos.x}
              y={pos.y}
              textAnchor={textAnchor}
              dominantBaseline="middle"
            >
              {shortenAxisLabel(axis.label)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

interface AxisDistributionChartProps {
  axes: readonly DiagnosticAxisScore[];
}

export function AxisDistributionChart({ axes }: AxisDistributionChartProps) {
  const sorted = [...axes].sort((a, b) => b.score - a.score);

  return (
    <div
      className="results-bars-list"
      role="list"
      aria-label="Распределение баллов по направлениям"
      data-testid="diagnostic-bar-chart"
    >
      {sorted.map((axis, index) => {
        const clamped = Math.max(0, Math.min(100, Math.round(axis.score)));
        return (
          <div key={axis.label} className="results-bar-row" role="listitem">
            <div className="results-bar-head">
              <span className="results-bar-label">{axis.label}</span>
              <span className="results-bar-value">{clamped}%</span>
            </div>
            <div
              className="results-bar-track"
              role="progressbar"
              aria-label={axis.label}
              aria-valuenow={clamped}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`results-bar-fill ${index === 0 ? 'results-bar-fill--top' : ''}`}
                style={{ inlineSize: `${clamped}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
