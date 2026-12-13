export type ObstacleKind = 'destination' | 'profession' | 'preparation' | 'mistake' | 'start';

interface ObstacleArtProps {
  kind: ObstacleKind;
}

/**
 * Five bespoke flat-geometric 2D cosmic obstacles symbolizing core student barriers.
 * Strictly unified stroke geometry and dual-theme --rj-* color tokens.
 */
export function ObstacleArt({ kind }: ObstacleArtProps) {
  if (kind === 'destination') {
    // Split polygonal asteroid with three conflicting dashed trajectory vectors
    return (
      <svg
        className="rj-obstacle-svg"
        viewBox="0 0 220 152"
        width={220}
        height={152}
        fill="none"
        aria-hidden="true"
      >
        <path d="M 28 118 Q 78 96 106 76" stroke="var(--rj-line)" strokeWidth="1.75" />
        <path
          d="M 118 68 L 182 26"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />
        <path
          d="M 122 76 L 194 76"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />
        <path
          d="M 118 84 L 182 126"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />
        {/* End cross marks (unresolved vectors) */}
        <path
          d="M 178 22 L 186 30 M 186 22 L 178 30"
          stroke="var(--rj-line)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M 190 72 L 198 80 M 198 72 L 190 80"
          stroke="var(--rj-line)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M 178 122 L 186 130 M 186 122 L 178 130"
          stroke="var(--rj-line)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Faceted split monolith */}
        <polygon
          points="72,44 108,30 132,56 126,102 88,118 58,88"
          fill="var(--rj-obstacle-fill)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <polygon
          points="108,30 132,56 126,102 98,76"
          fill="var(--rj-obstacle-shade)"
          opacity="0.72"
        />
        <polyline
          points="108,30 98,76 88,118"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <circle
          cx="80"
          cy="70"
          r="6"
          fill="var(--rj-bg-problems)"
          stroke="var(--rj-line)"
          strokeWidth="1.35"
        />
        <circle cx="114" cy="88" r="3.5" fill="var(--rj-accent)" />
        {/* Floating companion shard */}
        <polygon
          points="146,38 158,34 154,47"
          fill="var(--rj-accent-soft)"
          stroke="var(--rj-line)"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kind === 'profession') {
    // Interlocking eccentric orbital maze with competing planetary discs
    return (
      <svg
        className="rj-obstacle-svg"
        viewBox="0 0 220 152"
        width={220}
        height={152}
        fill="none"
        aria-hidden="true"
      >
        <ellipse
          cx="110"
          cy="76"
          rx="76"
          ry="30"
          transform="rotate(-24 110 76)"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
        />
        <ellipse
          cx="110"
          cy="76"
          rx="76"
          ry="30"
          transform="rotate(24 110 76)"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
          strokeDasharray="6 5"
        />
        <circle cx="110" cy="76" r="40" stroke="var(--rj-accent)" strokeWidth="1.4" opacity="0.7" />
        {/* Competing nodes */}
        <circle
          cx="110"
          cy="76"
          r="15"
          fill="var(--rj-obstacle-fill)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.75"
        />
        <circle cx="110" cy="76" r="5" fill="var(--rj-line)" />
        <circle
          cx="52"
          cy="48"
          r="11"
          fill="var(--rj-accent-soft)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
        />
        <circle
          cx="168"
          cy="50"
          r="9"
          fill="var(--rj-planet-fill)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
        />
        <circle
          cx="158"
          cy="112"
          r="12"
          fill="var(--rj-obstacle-shade)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
        />
        <circle cx="62" cy="108" r="7" fill="var(--rj-accent)" />
        <rect x="48" y="44" width="8" height="8" rx="1" stroke="var(--rj-line)" strokeWidth="1.2" />
        <path
          d="M 154 112 H 162 M 158 108 V 116"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === 'preparation') {
    // Architectural storm cloudbank cut by broken signal telemetry lines
    return (
      <svg
        className="rj-obstacle-svg"
        viewBox="0 0 220 152"
        width={220}
        height={152}
        fill="none"
        aria-hidden="true"
      >
        <line
          x1="24"
          y1="36"
          x2="88"
          y2="36"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
          strokeDasharray="10 6"
        />
        <line
          x1="128"
          y1="28"
          x2="196"
          y2="28"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />
        {/* Back cloud shelf */}
        <path
          d="M 46 90 H 192 A 22 22 0 0 0 170 68 A 30 30 0 0 0 116 54 A 26 26 0 0 0 70 68 A 20 20 0 0 0 46 90 Z"
          fill="var(--rj-obstacle-shade)"
        />
        {/* Front crisp geometric storm cloud */}
        <path
          d="M 28 106 H 178 A 22 22 0 0 0 156 84 A 34 34 0 0 0 92 70 A 26 26 0 0 0 46 86 A 18 18 0 0 0 28 106 Z"
          fill="var(--rj-obstacle-fill)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Broken horizontal signal strips inside */}
        <line
          x1="58"
          y1="90"
          x2="96"
          y2="90"
          stroke="var(--rj-line)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="106"
          y1="90"
          x2="120"
          y2="90"
          stroke="var(--rj-accent)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="130"
          y1="90"
          x2="152"
          y2="90"
          stroke="var(--rj-line)"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.55"
        />
        {/* Diagonal crisp rain/static interference lines */}
        <line
          x1="68"
          y1="116"
          x2="58"
          y2="136"
          stroke="var(--rj-line)"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <line
          x1="100"
          y1="116"
          x2="90"
          y2="140"
          stroke="var(--rj-accent)"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <line
          x1="132"
          y1="116"
          x2="122"
          y2="134"
          stroke="var(--rj-line)"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <line
          x1="160"
          y1="116"
          x2="152"
          y2="130"
          stroke="var(--rj-orbit-line-strong)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === 'mistake') {
    // Stepped gravity well arcs with orbiting flat angular meteorite shards
    return (
      <svg
        className="rj-obstacle-svg"
        viewBox="0 0 220 152"
        width={220}
        height={152}
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="110"
          cy="76"
          r="62"
          stroke="var(--rj-orbit-line)"
          strokeWidth="1.25"
          strokeDasharray="4 6"
        />
        <circle cx="110" cy="76" r="44" stroke="var(--rj-orbit-line-strong)" strokeWidth="1.4" />
        <circle
          cx="110"
          cy="76"
          r="26"
          fill="var(--rj-obstacle-shade)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
        />
        {/* Exclamation-free geometric deviation cross */}
        <circle
          cx="110"
          cy="76"
          r="8"
          fill="var(--rj-bg-problems)"
          stroke="var(--rj-line)"
          strokeWidth="1.75"
        />
        {/* Sharp faceted flat debris shards */}
        <polygon
          points="56,34 74,40 62,56 48,46"
          fill="var(--rj-obstacle-fill)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <polygon
          points="158,36 176,48 162,62 150,50"
          fill="var(--rj-accent-soft)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <polygon
          points="156,100 178,108 164,124 148,114"
          fill="var(--rj-obstacle-fill)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <polygon
          points="48,102 64,98 68,116 52,120"
          fill="var(--rj-accent-soft)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="110" cy="14" r="3" fill="var(--rj-accent)" />
        <circle cx="110" cy="138" r="3" fill="var(--rj-line)" />
      </svg>
    );
  }

  // 'start' — Unlit origin beacon veiled behind crisp geometric fog strata
  return (
    <svg
      className="rj-obstacle-svg"
      viewBox="0 0 220 152"
      width={220}
      height={152}
      fill="none"
      aria-hidden="true"
    >
      {/* Corner drafting bracket frame */}
      <path d="M 38 42 V 26 H 56" stroke="var(--rj-line)" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M 182 42 V 26 H 164"
        stroke="var(--rj-line)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M 38 110 V 126 H 56"
        stroke="var(--rj-line)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M 182 110 V 126 H 164"
        stroke="var(--rj-line)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Dormant origin ring & reticle */}
      <line
        x1="110"
        y1="30"
        x2="110"
        y2="54"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="1.35"
        strokeDasharray="3 4"
      />
      <line
        x1="110"
        y1="98"
        x2="110"
        y2="122"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="1.35"
        strokeDasharray="3 4"
      />
      <circle
        cx="110"
        cy="76"
        r="24"
        fill="var(--rj-obstacle-fill)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.75"
        strokeDasharray="6 4"
      />
      <circle cx="110" cy="76" r="6" fill="var(--rj-accent)" />
      {/* Flat translucent geometric fog bands */}
      <rect x="26" y="60" width="70" height="10" rx="5" fill="var(--rj-obstacle-shade)" />
      <rect
        x="128"
        y="54"
        width="66"
        height="10"
        rx="5"
        fill="var(--rj-cloud-front)"
        stroke="var(--rj-cloud-stroke)"
        strokeWidth="1.2"
      />
      <rect x="116" y="84" width="76" height="10" rx="5" fill="var(--rj-obstacle-shade)" />
      <rect
        x="30"
        y="90"
        width="64"
        height="10"
        rx="5"
        fill="var(--rj-cloud-front)"
        stroke="var(--rj-cloud-stroke)"
        strokeWidth="1.2"
      />
    </svg>
  );
}
