export type StageArtKind = 'diagnostic' | 'trials' | 'specialties' | 'roadmap';

/**
 * Editorial flat 2D schematic illustrations placed selectively along Scene 3's
 * personal trajectory milestones to break uniformity and anchor key stages visually.
 */
export function StageArt({ kind }: { kind: StageArtKind }) {
  if (kind === 'diagnostic') {
    return (
      <svg
        className="rj-stage-svg"
        viewBox="0 0 320 132"
        width={320}
        height={132}
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="68"
          cy="66"
          r="42"
          fill="var(--rj-surface-soft)"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.4"
        />
        <circle
          cx="68"
          cy="66"
          r="24"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <polygon
          points="68,38 75,66 68,94 61,66"
          fill="var(--rj-accent-soft)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.4"
        />
        <polygon points="68,38 75,66 61,66" fill="var(--rj-line)" />
        {/* Adaptive branching lines */}
        <path
          d="M 110 66 H 148 L 194 34 H 264"
          stroke="var(--rj-line)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 148 66 H 248"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />
        <path
          d="M 148 66 L 194 98 H 240"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />
        <circle
          cx="148"
          cy="66"
          r="5.5"
          fill="var(--rj-surface)"
          stroke="var(--rj-line)"
          strokeWidth="2"
        />
        <circle
          cx="194"
          cy="34"
          r="5.5"
          fill="var(--rj-accent)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.5"
        />
        <circle cx="264" cy="34" r="8" fill="var(--rj-line)" />
        <circle
          cx="264"
          cy="34"
          r="14"
          stroke="var(--rj-accent)"
          strokeWidth="1.25"
          opacity="0.65"
        />
        <circle
          cx="248"
          cy="66"
          r="4.5"
          fill="var(--rj-surface-soft)"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
        />
        <circle
          cx="240"
          cy="98"
          r="4.5"
          fill="var(--rj-surface-soft)"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (kind === 'trials') {
    return (
      <svg
        className="rj-stage-svg"
        viewBox="0 0 320 132"
        width={320}
        height={132}
        fill="none"
        aria-hidden="true"
      >
        {/* Flat drafting schematic of an autonomous drone frame + telemetry wave */}
        <rect
          x="24"
          y="22"
          width="144"
          height="88"
          rx="10"
          fill="var(--rj-surface-soft)"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.4"
        />
        <line
          x1="56"
          y1="42"
          x2="136"
          y2="90"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="136"
          y1="42"
          x2="56"
          y2="90"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle
          cx="56"
          cy="42"
          r="12"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <circle
          cx="136"
          cy="42"
          r="12"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <circle
          cx="56"
          cy="90"
          r="12"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <circle
          cx="136"
          cy="90"
          r="12"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <rect
          x="80"
          y="54"
          width="32"
          height="24"
          rx="4"
          fill="var(--rj-line)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.5"
        />
        <circle cx="96" cy="66" r="4.5" fill="var(--rj-rocket-flame-inner)" />
        {/* Oscilloscope telemetry readout */}
        <line
          x1="190"
          y1="88"
          x2="296"
          y2="88"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.25"
        />
        <line
          x1="190"
          y1="44"
          x2="296"
          y2="44"
          stroke="var(--rj-orbit-line)"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        <polyline
          points="190,78 208,78 216,52 228,84 242,40 256,74 270,58 282,58 296,46"
          stroke="var(--rj-accent)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="296" cy="46" r="4" fill="var(--rj-line)" />
        <rect x="190" y="98" width="44" height="6" rx="3" fill="var(--rj-accent-soft)" />
        <rect x="242" y="98" width="28" height="6" rx="3" fill="var(--rj-line)" opacity="0.6" />
      </svg>
    );
  }

  if (kind === 'specialties') {
    return (
      <svg
        className="rj-stage-svg"
        viewBox="0 0 320 132"
        width={320}
        height={132}
        fill="none"
        aria-hidden="true"
      >
        {/* Flat architectural elevation of technical college building */}
        <line
          x1="28"
          y1="108"
          x2="292"
          y2="108"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        {/* Side wing left */}
        <rect
          x="48"
          y="60"
          width="60"
          height="48"
          fill="var(--rj-surface-soft)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.5"
        />
        <rect x="60" y="72" width="12" height="14" fill="var(--rj-accent-soft)" />
        <rect x="82" y="72" width="12" height="14" fill="var(--rj-accent-soft)" />
        {/* Side wing right */}
        <rect
          x="212"
          y="60"
          width="60"
          height="48"
          fill="var(--rj-surface-soft)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.5"
        />
        <rect x="226" y="72" width="12" height="14" fill="var(--rj-accent-soft)" />
        <rect x="248" y="72" width="12" height="14" fill="var(--rj-accent-soft)" />
        {/* Central academic pavilion */}
        <rect
          x="108"
          y="42"
          width="104"
          height="66"
          fill="var(--rj-surface)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.75"
        />
        <polygon
          points="100,42 160,20 220,42"
          fill="var(--rj-line)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <line
          x1="160"
          y1="10"
          x2="160"
          y2="20"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
        />
        <circle cx="160" cy="9" r="2.8" fill="var(--rj-accent)" />
        {/* Arched entrance + columns */}
        <path
          d="M 148 108 V 84 A 12 12 0 0 1 172 84 V 108 Z"
          fill="var(--rj-accent-soft)"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
        />
        <rect x="122" y="54" width="10" height="20" fill="var(--rj-accent-soft)" />
        <rect x="142" y="54" width="10" height="20" fill="var(--rj-accent-soft)" />
        <rect x="168" y="54" width="10" height="20" fill="var(--rj-accent-soft)" />
        <rect x="188" y="54" width="10" height="20" fill="var(--rj-accent-soft)" />
      </svg>
    );
  }

  // 'roadmap' — Orbital star-chart constellation linking milestone nodes
  return (
    <svg
      className="rj-stage-svg"
      viewBox="0 0 320 132"
      width={320}
      height={132}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M 32 96 C 72 92 84 44 128 46 C 170 48 182 88 224 78 C 254 70 264 42 288 38"
        stroke="var(--rj-line)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M 32 104 C 98 112 198 22 288 30"
        stroke="var(--rj-orbit-line)"
        strokeWidth="1.2"
        strokeDasharray="4 6"
      />
      <polygon points="32,89 39,96 32,103 25,96" fill="var(--rj-line)" />
      <polygon points="94,62 101,69 94,76 87,69" fill="var(--rj-accent)" />
      <circle
        cx="152"
        cy="54"
        r="6"
        fill="var(--rj-surface)"
        stroke="var(--rj-line)"
        strokeWidth="2"
      />
      <polygon points="222,71 229,78 222,85 215,78" fill="var(--rj-accent)" />
      <circle
        cx="286"
        cy="38"
        r="14"
        stroke="var(--rj-accent)"
        strokeWidth="1.35"
        strokeDasharray="3 4"
      />
      <circle
        cx="286"
        cy="38"
        r="7"
        fill="var(--rj-line)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

/**
 * Flat 2D orbital arc gauge bound directly to the interactive certificate GPA preview slider.
 */
export function GpaArcGaugeSvg({ gpa }: { gpa: number }) {
  const clamped = Math.max(3, Math.min(5, gpa));
  const ratio = (clamped - 3) / 2;
  const radius = 84;
  const cx = 110;
  const cy = 104;
  const semiLength = Math.PI * radius;
  const dashOffset = semiLength * (1 - ratio);
  const angleRad = Math.PI - ratio * Math.PI;
  const tipX = cx + Math.cos(angleRad) * (radius - 14);
  const tipY = cy - Math.sin(angleRad) * (radius - 14);

  const ticks = [3.6, 4.18, 4.68];

  return (
    <svg
      className="rj-gpa-gauge-svg"
      viewBox="0 0 220 120"
      width={220}
      height={120}
      fill="none"
      aria-hidden="true"
    >
      {/* Background drafting arc */}
      <path
        d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="10"
        strokeLinecap="round"
      />
      {/* Active value arc */}
      <path
        d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
        stroke="var(--rj-line)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={semiLength}
        strokeDashoffset={dashOffset}
      />
      {/* Threshold reference ticks: 3.60, 4.18, 4.68 */}
      {ticks.map((value) => {
        const t = (value - 3) / 2;
        const rad = Math.PI - t * Math.PI;
        const x1 = cx + Math.cos(rad) * (radius - 9);
        const y1 = cy - Math.sin(rad) * (radius - 9);
        const x2 = cx + Math.cos(rad) * (radius + 9);
        const y2 = cy - Math.sin(rad) * (radius + 9);
        return (
          <line
            key={value}
            x1={x1.toFixed(1)}
            y1={y1.toFixed(1)}
            x2={x2.toFixed(1)}
            y2={y2.toFixed(1)}
            stroke="var(--rj-rocket-stroke)"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.7"
          />
        );
      })}
      {/* Precision gauge pointer */}
      <line
        x1={cx}
        y1={cy}
        x2={tipX.toFixed(1)}
        y2={tipY.toFixed(1)}
        stroke="var(--rj-accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle
        cx={cx}
        cy={cy}
        r="5.5"
        fill="var(--rj-surface)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="2"
      />
      <text x="20" y="117" fill="var(--rj-ink-muted)" fontSize="10" fontFamily="Inter, sans-serif">
        3.00
      </text>
      <text x="176" y="117" fill="var(--rj-ink-muted)" fontSize="10" fontFamily="Inter, sans-serif">
        5.00
      </text>
    </svg>
  );
}
