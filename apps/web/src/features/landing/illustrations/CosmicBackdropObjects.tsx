/**
 * Full-bleed flat 2D ground horizon framing the bottom of Scene 1 (START).
 */
export function LaunchHorizonSvg() {
  return (
    <svg
      className="rj-launch-horizon-svg"
      viewBox="0 0 1440 200"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      {/* Distant sweeping cloud ridge */}
      <path
        d="M 0 148 H 340 A 48 48 0 0 0 292 100 A 68 68 0 0 0 174 78 A 56 56 0 0 0 76 98 A 44 44 0 0 0 0 120 Z"
        fill="var(--rj-cloud-back)"
        opacity="0.72"
      />
      <path
        d="M 1060 152 H 1440 V 114 A 46 46 0 0 0 1378 96 A 64 64 0 0 0 1262 76 A 54 54 0 0 0 1166 102 A 42 42 0 0 0 1060 152 Z"
        fill="var(--rj-cloud-back)"
        opacity="0.72"
      />
      {/* Gentle planetary surface arc */}
      <path d="M 0 162 Q 720 96 1440 162 L 1440 200 L 0 200 Z" fill="var(--rj-horizon-back)" />
      <path d="M 0 162 Q 720 96 1440 162" stroke="var(--rj-orbit-line-strong)" strokeWidth="1.5" />
      <path d="M 0 182 Q 720 132 1440 182 L 1440 200 L 0 200 Z" fill="var(--rj-horizon-front)" />
      {/* Distant minimal drafting relay silhouettes (left edge) */}
      <g opacity="0.45">
        <line
          x1="118"
          y1="126"
          x2="118"
          y2="152"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.4"
        />
        <line
          x1="110"
          y1="152"
          x2="118"
          y2="136"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1"
        />
        <line
          x1="126"
          y1="152"
          x2="118"
          y2="136"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1"
        />
        <circle cx="118" cy="124" r="2.2" fill="var(--rj-accent)" />
        <rect
          x="148"
          y="138"
          width="26"
          height="12"
          rx="1.5"
          fill="var(--rj-surface)"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.2"
        />
      </g>
    </svg>
  );
}

/**
 * Architectural curved boundary marking entry from upper atmosphere into orbital flight (100 km).
 * Opens a clean central transit gate so the rocket passes through without crossing any pill box.
 */
export function KarmanLineSvg() {
  return (
    <div className="rj-karman-divider" aria-hidden="true">
      <svg className="rj-karman-svg" viewBox="0 0 1440 112" preserveAspectRatio="none" fill="none">
        {/* Left & right dashed boundary wings framing an open center flight corridor (640..800) */}
        <path
          d="M 0 96 Q 360 44 634 30"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
          strokeDasharray="8 10"
          opacity="0.62"
        />
        <path
          d="M 806 30 Q 1080 44 1440 96"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
          strokeDasharray="8 10"
          opacity="0.62"
        />
        <path d="M 0 108 Q 360 56 634 42" stroke="var(--rj-orbit-line)" strokeWidth="1" />
        <path d="M 806 42 Q 1080 56 1440 108" stroke="var(--rj-orbit-line)" strokeWidth="1" />
        {/* Architectural portal ticks flanking the center corridor */}
        <line x1="634" y1="22" x2="634" y2="48" stroke="var(--rj-line)" strokeWidth="1.5" />
        <line x1="806" y1="22" x2="806" y2="48" stroke="var(--rj-line)" strokeWidth="1.5" />
        <circle cx="634" cy="30" r="2.5" fill="var(--rj-line)" />
        <circle cx="806" cy="30" r="2.5" fill="var(--rj-line)" />
      </svg>

      <div className="rj-karman-telemetry">
        <span className="rj-karman-wing rj-karman-wing-left">100 км · Линия Кармана</span>
        <span className="rj-karman-wing rj-karman-wing-right">Выход на орбиту</span>
      </div>
    </div>
  );
}

/**
 * Minimalist flat 2D course-vector diagram balancing the Problem exit statement across the center lane.
 */
export function PivotVectorSvg() {
  return (
    <svg
      className="rj-pivot-vector-svg"
      viewBox="0 0 280 96"
      width={280}
      height={96}
      fill="none"
      aria-hidden="true"
    >
      <line x1="12" y1="68" x2="262" y2="68" stroke="var(--rj-orbit-line-strong)" strokeWidth="1" />
      <path
        d="M 28 68 C 92 68 124 30 226 30"
        stroke="var(--rj-line)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 28 68 C 96 68 136 52 212 52"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="1.25"
        strokeDasharray="4 5"
      />
      <path
        d="M 28 68 C 98 68 142 82 204 82"
        stroke="var(--rj-orbit-line)"
        strokeWidth="1.25"
        strokeDasharray="4 5"
      />
      <circle
        cx="28"
        cy="68"
        r="4"
        fill="var(--rj-surface)"
        stroke="var(--rj-line)"
        strokeWidth="1.75"
      />
      <circle
        cx="226"
        cy="30"
        r="12"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="1"
        strokeDasharray="3 4"
      />
      <circle cx="226" cy="30" r="5.5" fill="var(--rj-line)" />
      <circle
        cx="212"
        cy="52"
        r="3"
        fill="var(--rj-surface)"
        stroke="var(--rj-border-strong)"
        strokeWidth="1.4"
      />
      <circle
        cx="204"
        cy="82"
        r="3"
        fill="var(--rj-surface)"
        stroke="var(--rj-border-strong)"
        strokeWidth="1.4"
      />
    </svg>
  );
}

/**
 * Rich, cohesive flat 2D stratosphere layers & atmospheric clouds for Scene 2 (PROBLEMS).
 */
export function ProblemSkyDecor() {
  return (
    <div className="rj-decor-layer" aria-hidden="true">
      <svg
        className="rj-decor rj-decor-cloud-left-low"
        viewBox="0 0 360 112"
        width={360}
        height={112}
        fill="none"
      >
        <path
          d="M 12 88 H 346 A 26 26 0 0 0 320 62 A 40 40 0 0 0 248 40 A 48 48 0 0 0 156 32 A 36 36 0 0 0 86 54 A 26 26 0 0 0 12 88 Z"
          fill="var(--rj-cloud-front)"
          stroke="var(--rj-cloud-stroke)"
          strokeWidth="1.3"
          opacity="0.82"
        />
      </svg>

      <svg
        className="rj-decor rj-decor-cloud-right-mid"
        viewBox="0 0 340 104"
        width={340}
        height={104}
        fill="none"
      >
        <path
          d="M 16 82 H 324 A 24 24 0 0 0 300 58 A 36 36 0 0 0 232 38 A 44 44 0 0 0 148 34 A 34 34 0 0 0 82 52 A 24 24 0 0 0 16 82 Z"
          fill="var(--rj-cloud-back)"
          opacity="0.82"
        />
        <line
          x1="64"
          y1="68"
          x2="188"
          y2="68"
          stroke="var(--rj-cloud-stroke)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>

      <svg
        className="rj-decor rj-decor-cloud-left-high"
        viewBox="0 0 280 86"
        width={280}
        height={86}
        fill="none"
      >
        <path
          d="M 14 68 H 266 A 18 18 0 0 0 248 50 A 30 30 0 0 0 192 34 A 36 36 0 0 0 124 30 A 28 28 0 0 0 68 46 A 18 18 0 0 0 14 68 Z"
          fill="var(--rj-cloud-back)"
          opacity="0.68"
        />
      </svg>

      <svg
        className="rj-decor rj-decor-small-planet"
        viewBox="0 0 132 132"
        width={132}
        height={132}
        fill="none"
      >
        <circle
          cx="66"
          cy="66"
          r="54"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1"
          strokeDasharray="3 7"
        />
        <circle
          cx="66"
          cy="66"
          r="24"
          fill="var(--rj-planet-secondary)"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
        />
        <path
          d="M 66 42 A 24 24 0 0 1 66 90 A 13 24 0 0 0 66 42 Z"
          fill="var(--rj-planet-shade)"
          opacity="0.52"
        />
        <circle cx="114" cy="40" r="4.5" fill="var(--rj-accent)" />
      </svg>
    </div>
  );
}

/**
 * Orbital planets, moons, relay satellites, and drafted arcs framing Scene 3 (PERSONAL JOURNEY).
 */
export function JourneySkyDecor() {
  return (
    <div className="rj-decor-layer" aria-hidden="true">
      <svg
        className="rj-decor rj-decor-ringed-left"
        viewBox="0 0 230 156"
        width={230}
        height={156}
        fill="none"
      >
        <ellipse
          cx="115"
          cy="78"
          rx="98"
          ry="25"
          transform="rotate(16 115 78)"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
          opacity="0.65"
        />
        <ellipse
          cx="115"
          cy="78"
          rx="78"
          ry="18"
          transform="rotate(16 115 78)"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1"
          strokeDasharray="4 5"
        />
        <circle
          cx="115"
          cy="78"
          r="40"
          fill="var(--rj-planet-fill)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.75"
        />
        <path
          d="M 115 38 A 40 40 0 0 1 115 118 A 22 40 0 0 0 115 38 Z"
          fill="var(--rj-planet-shade)"
          opacity="0.56"
        />
        <path
          d="M 24 52 C 66 84 156 106 206 104"
          stroke="var(--rj-accent)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="204" cy="64" r="5" fill="var(--rj-accent)" />
      </svg>

      <svg
        className="rj-decor rj-decor-crescent-right"
        viewBox="0 0 164 164"
        width={164}
        height={164}
        fill="none"
      >
        <circle
          cx="82"
          cy="82"
          r="68"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.15"
          strokeDasharray="4 8"
        />
        <circle
          cx="82"
          cy="82"
          r="34"
          fill="var(--rj-planet-secondary)"
          stroke="var(--rj-line)"
          strokeWidth="1.6"
        />
        <path
          d="M 94 50 A 34 34 0 1 0 108 104 A 27 27 0 1 1 94 50 Z"
          fill="var(--rj-bg-journey)"
          opacity="0.88"
        />
        <path
          d="M 138 34 L 140 41 L 147 43 L 140 45 L 138 52 L 136 45 L 129 43 L 136 41 Z"
          fill="var(--rj-accent)"
        />
      </svg>

      <svg
        className="rj-decor rj-decor-satellite-left"
        viewBox="0 0 156 120"
        width={156}
        height={120}
        fill="none"
      >
        <g transform="rotate(-18 78 60)">
          <rect
            x="14"
            y="46"
            width="38"
            height="28"
            rx="2"
            fill="var(--rj-accent-soft)"
            stroke="var(--rj-line)"
            strokeWidth="1.5"
          />
          <line x1="33" y1="46" x2="33" y2="74" stroke="var(--rj-line)" strokeWidth="1.15" />
          <line x1="14" y1="60" x2="52" y2="60" stroke="var(--rj-line)" strokeWidth="1.15" />
          <rect
            x="104"
            y="46"
            width="38"
            height="28"
            rx="2"
            fill="var(--rj-accent-soft)"
            stroke="var(--rj-line)"
            strokeWidth="1.5"
          />
          <line x1="123" y1="46" x2="123" y2="74" stroke="var(--rj-line)" strokeWidth="1.15" />
          <line x1="104" y1="60" x2="142" y2="60" stroke="var(--rj-line)" strokeWidth="1.15" />
          <line
            x1="52"
            y1="60"
            x2="104"
            y2="60"
            stroke="var(--rj-rocket-stroke)"
            strokeWidth="2.2"
          />
          <rect
            x="64"
            y="42"
            width="28"
            height="36"
            rx="4"
            fill="var(--rj-surface)"
            stroke="var(--rj-rocket-stroke)"
            strokeWidth="1.7"
          />
          <circle cx="78" cy="60" r="6" fill="var(--rj-accent)" />
          <line
            x1="78"
            y1="24"
            x2="78"
            y2="42"
            stroke="var(--rj-rocket-stroke)"
            strokeWidth="1.5"
          />
          <circle cx="78" cy="22" r="3" fill="var(--rj-line)" />
        </g>
      </svg>

      <svg
        className="rj-decor rj-decor-planet-right-low"
        viewBox="0 0 180 180"
        width={180}
        height={180}
        fill="none"
      >
        <circle cx="90" cy="90" r="76" stroke="var(--rj-orbit-line)" strokeWidth="1.2" />
        <circle
          cx="90"
          cy="90"
          r="52"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1"
          strokeDasharray="5 7"
        />
        <circle
          cx="90"
          cy="90"
          r="26"
          fill="var(--rj-planet-fill)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
        />
        <line
          x1="66"
          y1="84"
          x2="114"
          y2="84"
          stroke="var(--rj-line)"
          strokeWidth="1.3"
          opacity="0.55"
        />
        <line
          x1="70"
          y1="96"
          x2="110"
          y2="96"
          stroke="var(--rj-accent)"
          strokeWidth="1.3"
          opacity="0.65"
        />
        <circle cx="142" cy="38" r="5" fill="var(--rj-line)" />
      </svg>

      <svg
        className="rj-decor rj-decor-probe-right-high"
        viewBox="0 0 132 132"
        width={132}
        height={132}
        fill="none"
      >
        <circle
          cx="66"
          cy="66"
          r="18"
          fill="var(--rj-surface)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
        />
        <circle cx="66" cy="66" r="7" fill="var(--rj-line)" />
        <line
          x1="52"
          y1="78"
          x2="22"
          y2="110"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          x1="60"
          y1="82"
          x2="40"
          y2="118"
          stroke="var(--rj-accent)"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <line
          x1="74"
          y1="80"
          x2="62"
          y2="116"
          stroke="var(--rj-line)"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M 78 44 A 24 24 0 0 1 94 64"
          stroke="var(--rj-accent)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M 84 34 A 34 34 0 0 1 106 62"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
