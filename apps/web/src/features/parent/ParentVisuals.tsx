import type { ReactNode } from 'react';

interface ParentStatusTextProps {
  tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'info';
  children: ReactNode;
}

export function ParentStatusText({ tone = 'neutral', children }: ParentStatusTextProps) {
  return (
    <span className="parent-status-inline" data-tone={tone}>
      <span className="parent-status-dot" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

interface ParentProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  label: string;
  tone?: 'brand' | 'success' | 'inverse';
}

export function ParentProgressRing({
  value,
  size = 72,
  strokeWidth = 5,
  label,
  tone = 'brand',
}: ParentProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      className="parent-ring"
      data-tone={tone}
      style={{ inlineSize: `${size}px`, blockSize: `${size}px` }}
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          className="parent-ring-track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
        />
        <circle
          className="parent-ring-indicator"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
      <span className="parent-ring-value">{clamped}%</span>
    </div>
  );
}

interface ParentProgressTrackProps {
  value: number;
  label: string;
  tone?: 'brand' | 'success' | 'warning';
}

export function ParentProgressTrack({ value, label, tone = 'brand' }: ParentProgressTrackProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div
      className="parent-track"
      data-tone={tone}
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="parent-track-fill" style={{ inlineSize: `${clamped}%` }} />
    </div>
  );
}

interface ParentGpaScaleProps {
  gpa: number | null;
  passingGpa: number | null;
}

function gpaToPercent(score: number): number {
  return Math.max(0, Math.min(100, ((score - 3) / 2) * 100));
}

export function ParentGpaScale({ gpa, passingGpa }: ParentGpaScaleProps) {
  const fillPercent = gpa !== null ? gpaToPercent(gpa) : 0;
  const thresholdPercent = passingGpa !== null ? gpaToPercent(passingGpa) : null;
  const aboveCutoff = gpa !== null && passingGpa !== null && gpa >= passingGpa;

  return (
    <div className="parent-gpa-scale">
      <div
        className="parent-gpa-rail"
        role="progressbar"
        aria-label="Готовность по среднему баллу аттестата"
        aria-valuenow={gpa !== null ? Number(gpa.toFixed(2)) : 0}
        aria-valuemin={3}
        aria-valuemax={5}
      >
        <div
          className="parent-gpa-fill"
          data-above={aboveCutoff ? 'true' : undefined}
          style={{ inlineSize: `${fillPercent}%` }}
        />
        {thresholdPercent !== null && (
          <span
            className="parent-gpa-pin"
            style={{ insetInlineStart: `${thresholdPercent}%` }}
            title={passingGpa !== null ? `Проходной ориентир: ${passingGpa.toFixed(2)}` : undefined}
            aria-hidden="true"
          />
        )}
      </div>
      <div className="parent-gpa-ticks" aria-hidden="true">
        <span>3.00</span>
        <span>4.00</span>
        <span>5.00</span>
      </div>
    </div>
  );
}
