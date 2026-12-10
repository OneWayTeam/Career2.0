/**
 * Quiet, editorial flat 2D celestial & atmospheric markers placed in open margins
 * across Scenes 2 and 3. Driven strictly by gentle scroll-linked vertical parallax
 * via [data-parallax-y] — zero independent loops.
 */
export function ProblemSkyDecor() {
  return (
    <div className="rj-decor-layer" aria-hidden="true">
      <svg
        className="rj-decor rj-decor-cloud-band"
        viewBox="0 0 320 96"
        width={320}
        height={96}
        fill="none"
        data-parallax-y="-36"
      >
        <path
          d="M 16 74 H 304 A 22 22 0 0 0 282 52 A 34 34 0 0 0 220 34 A 42 42 0 0 0 140 28 A 32 32 0 0 0 78 46 A 24 24 0 0 0 16 74 Z"
          fill="var(--rj-cloud-back)"
          opacity="0.72"
        />
      </svg>

      <svg
        className="rj-decor rj-decor-small-planet"
        viewBox="0 0 112 112"
        width={112}
        height={112}
        fill="none"
        data-parallax-y="44"
      >
        <circle
          cx="56"
          cy="56"
          r="46"
          stroke="var(--rj-orbit-line)"
          strokeWidth="1"
          strokeDasharray="3 7"
        />
        <circle
          cx="56"
          cy="56"
          r="22"
          fill="var(--rj-planet-secondary)"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
        />
        <path
          d="M 56 34 A 22 22 0 0 1 56 78 A 12 22 0 0 0 56 34 Z"
          fill="var(--rj-planet-shade)"
          opacity="0.5"
        />
        <circle cx="96" cy="34" r="4" fill="var(--rj-accent)" />
      </svg>

      <svg
        className="rj-decor rj-decor-star-field-a"
        viewBox="0 0 160 220"
        width={160}
        height={220}
        fill="none"
        data-parallax-y="-24"
      >
        <path
          d="M 42 28 L 44 35 L 51 37 L 44 39 L 42 46 L 40 39 L 33 37 L 40 35 Z"
          fill="var(--rj-star)"
        />
        <path
          d="M 124 134 L 126 139 L 131 141 L 126 143 L 124 148 L 122 143 L 117 141 L 122 139 Z"
          fill="var(--rj-accent)"
        />
        <circle cx="94" cy="74" r="2.2" fill="var(--rj-star)" opacity="0.7" />
        <circle cx="28" cy="176" r="2" fill="var(--rj-star)" opacity="0.55" />
      </svg>
    </div>
  );
}

export function JourneySkyDecor() {
  return (
    <div className="rj-decor-layer" aria-hidden="true">
      <svg
        className="rj-decor rj-decor-ringed-left"
        viewBox="0 0 190 130"
        width={190}
        height={130}
        fill="none"
        data-parallax-y="-52"
      >
        <ellipse
          cx="95"
          cy="65"
          rx="80"
          ry="21"
          transform="rotate(17 95 65)"
          stroke="var(--rj-line)"
          strokeWidth="1.4"
          opacity="0.6"
        />
        <circle
          cx="95"
          cy="65"
          r="34"
          fill="var(--rj-planet-fill)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
        />
        <path
          d="M 95 31 A 34 34 0 0 1 95 99 A 19 34 0 0 0 95 31 Z"
          fill="var(--rj-planet-shade)"
          opacity="0.55"
        />
        <path
          d="M 21 43 C 54 68 128 88 169 87"
          stroke="var(--rj-accent)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>

      <svg
        className="rj-decor rj-decor-crescent-right"
        viewBox="0 0 140 140"
        width={140}
        height={140}
        fill="none"
        data-parallax-y="48"
      >
        <circle
          cx="70"
          cy="70"
          r="56"
          stroke="var(--rj-orbit-line)"
          strokeWidth="1.1"
          strokeDasharray="4 8"
        />
        <circle
          cx="70"
          cy="70"
          r="28"
          fill="var(--rj-planet-secondary)"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
        />
        <path d="M 80 44 A 28 28 0 1 0 92 88 A 22 22 0 1 1 80 44 Z" fill="var(--rj-bg-journey)" />
        <path
          d="M 116 28 L 118 34 L 124 36 L 118 38 L 116 44 L 114 38 L 108 36 L 114 34 Z"
          fill="var(--rj-accent)"
        />
      </svg>

      <svg
        className="rj-decor rj-decor-satellite-left"
        viewBox="0 0 132 104"
        width={132}
        height={104}
        fill="none"
        data-parallax-y="-40"
      >
        <g transform="rotate(-18 66 52)">
          <rect
            x="14"
            y="40"
            width="32"
            height="24"
            rx="2"
            fill="var(--rj-accent-soft)"
            stroke="var(--rj-line)"
            strokeWidth="1.4"
          />
          <line x1="30" y1="40" x2="30" y2="64" stroke="var(--rj-line)" strokeWidth="1.1" />
          <rect
            x="86"
            y="40"
            width="32"
            height="24"
            rx="2"
            fill="var(--rj-accent-soft)"
            stroke="var(--rj-line)"
            strokeWidth="1.4"
          />
          <line x1="102" y1="40" x2="102" y2="64" stroke="var(--rj-line)" strokeWidth="1.1" />
          <line x1="46" y1="52" x2="86" y2="52" stroke="var(--rj-rocket-stroke)" strokeWidth="2" />
          <rect
            x="54"
            y="38"
            width="24"
            height="28"
            rx="4"
            fill="var(--rj-surface)"
            stroke="var(--rj-rocket-stroke)"
            strokeWidth="1.6"
          />
          <circle cx="66" cy="52" r="5" fill="var(--rj-accent)" />
          <line
            x1="66"
            y1="24"
            x2="66"
            y2="38"
            stroke="var(--rj-rocket-stroke)"
            strokeWidth="1.4"
          />
          <circle cx="66" cy="22" r="2.5" fill="var(--rj-line)" />
        </g>
      </svg>

      <svg
        className="rj-decor rj-decor-star-field-b"
        viewBox="0 0 180 260"
        width={180}
        height={260}
        fill="none"
        data-parallax-y="32"
      >
        <path
          d="M 136 32 L 139 41 L 148 44 L 139 47 L 136 56 L 133 47 L 124 44 L 133 41 Z"
          fill="var(--rj-star)"
        />
        <path
          d="M 48 164 L 50 170 L 56 172 L 50 174 L 48 180 L 46 174 L 40 172 L 46 170 Z"
          fill="var(--rj-star)"
        />
        <circle cx="86" cy="108" r="2.5" fill="var(--rj-accent)" opacity="0.7" />
        <circle cx="144" cy="222" r="2" fill="var(--rj-star)" opacity="0.6" />
        <circle cx="28" cy="54" r="2" fill="var(--rj-star)" opacity="0.55" />
      </svg>
    </div>
  );
}
