/**
 * Strictly 2D aerospace vector artwork shared by Login, Registration, and Recovery screens.
 * Matches the Rocket Journey landing palette via --auth-rj-* Light & Dark tokens.
 */
export function AuthSkyBackdropSvg() {
  return (
    <div className="auth-sky-backdrop" aria-hidden="true">
      <svg
        className="auth-sky-svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        {/* Concentric orbital compass arcs */}
        <circle
          cx="260"
          cy="860"
          r="520"
          stroke="var(--auth-rj-orbit)"
          strokeWidth="1.2"
          strokeDasharray="6 10"
        />
        <circle cx="260" cy="860" r="760" stroke="var(--auth-rj-orbit-soft)" strokeWidth="1" />
        <circle
          cx="1260"
          cy="120"
          r="380"
          stroke="var(--auth-rj-orbit)"
          strokeWidth="1.1"
          strokeDasharray="5 9"
        />
        <circle cx="1260" cy="120" r="610" stroke="var(--auth-rj-orbit-soft)" strokeWidth="1" />

        {/* Subtle horizon arc anchoring the lower edge */}
        <path
          d="M 0 848 Q 720 778 1440 848 L 1440 900 L 0 900 Z"
          fill="var(--auth-rj-horizon)"
          opacity="0.58"
        />
        <path d="M 0 848 Q 720 778 1440 848" stroke="var(--auth-rj-orbit)" strokeWidth="1.25" />

        {/* Minimalist 4-point drafted stars & orbital dots */}
        <g fill="var(--auth-rj-star)">
          <path
            d="M 118 142 L 121 151 L 130 154 L 121 157 L 118 166 L 115 157 L 106 154 L 115 151 Z"
            opacity="0.62"
          />
          <path
            d="M 1310 218 L 1313 227 L 1322 230 L 1313 233 L 1310 242 L 1307 233 L 1298 230 L 1307 227 Z"
            opacity="0.58"
          />
          <path
            d="M 884 114 L 886 120 L 892 122 L 886 124 L 884 130 L 882 124 L 876 122 L 882 120 Z"
            opacity="0.48"
          />
          <path
            d="M 1344 686 L 1346.5 693 L 1353.5 695.5 L 1346.5 698 L 1344 705 L 1341.5 698 L 1334.5 695.5 L 1341.5 693 Z"
            opacity="0.52"
          />
          <path
            d="M 94 694 L 96 700 L 102 702 L 96 704 L 94 710 L 92 704 L 86 702 L 92 700 Z"
            opacity="0.45"
          />
          <circle cx="212" cy="112" r="2.2" opacity="0.5" />
          <circle cx="624" cy="96" r="2" opacity="0.4" />
          <circle cx="1140" cy="144" r="2.4" opacity="0.48" />
          <circle cx="1376" cy="410" r="2.2" opacity="0.42" />
          <circle cx="72" cy="432" r="2.2" opacity="0.42" />
          <circle cx="516" cy="804" r="2" opacity="0.46" />
          <circle cx="1018" cy="792" r="2.2" opacity="0.45" />
        </g>

        {/* Quiet drafted shooting-star strokes */}
        <g stroke="var(--auth-rj-line)" strokeLinecap="round" opacity="0.32">
          <line x1="1210" y1="158" x2="1272" y2="104" strokeWidth="1.25" />
          <circle cx="1210" cy="158" r="2.2" fill="var(--auth-rj-line)" />
          <line x1="156" y1="242" x2="206" y2="198" strokeWidth="1.15" />
          <circle cx="156" cy="242" r="2" fill="var(--auth-rj-line)" />
        </g>
      </svg>
    </div>
  );
}

/**
 * Compact flat 2D aerospace scene for the Login editorial column:
 * geometric rocket ascending along an orbital waypoint arc with ringed planet and stars.
 */
export function AuthRocketOrbitSvg() {
  return (
    <svg
      className="auth-rocket-scene-svg"
      viewBox="0 0 460 220"
      role="img"
      aria-label="Схематичная 2D-иллюстрация ракеты на орбитальной траектории"
      fill="none"
    >
      <defs>
        <linearGradient id="auth-rj-hull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--auth-rj-rocket-body)" />
          <stop offset="100%" stopColor="var(--auth-rj-rocket-body-bottom)" />
        </linearGradient>
        <linearGradient id="auth-rj-nose" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--auth-rj-accent)" />
          <stop offset="100%" stopColor="var(--auth-rj-line)" />
        </linearGradient>
        <linearGradient id="auth-rj-flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--auth-rj-flame-inner)" />
          <stop offset="48%" stopColor="var(--auth-rj-flame-mid)" />
          <stop offset="100%" stopColor="var(--auth-rj-line)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Orbital rings & horizon blueprint ticks */}
      <circle
        cx="236"
        cy="126"
        r="96"
        stroke="var(--auth-rj-orbit)"
        strokeWidth="1.2"
        strokeDasharray="4 7"
      />
      <circle cx="236" cy="126" r="144" stroke="var(--auth-rj-orbit-soft)" strokeWidth="1" />

      {/* Ringed planet (top-left) */}
      <g transform="translate(88 64)">
        <ellipse
          cx="0"
          cy="0"
          rx="36"
          ry="10"
          transform="rotate(-16)"
          stroke="var(--auth-rj-line)"
          strokeWidth="1.4"
          opacity="0.7"
        />
        <circle
          cx="0"
          cy="0"
          r="17"
          fill="var(--auth-rj-planet-fill)"
          stroke="var(--auth-rj-rocket-stroke)"
          strokeWidth="1.5"
        />
        <path
          d="M 0 -17 A 17 17 0 0 1 0 17 A 9 17 0 0 0 0 -17 Z"
          fill="var(--auth-rj-planet-shade)"
          opacity="0.52"
        />
      </g>

      {/* Secondary orbital moon (bottom-right) */}
      <g transform="translate(384 136)">
        <circle
          cx="0"
          cy="0"
          r="22"
          stroke="var(--auth-rj-orbit)"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
        <circle
          cx="0"
          cy="0"
          r="11"
          fill="var(--auth-rj-surface)"
          stroke="var(--auth-rj-line)"
          strokeWidth="1.4"
        />
        <circle cx="19" cy="-11" r="3" fill="var(--auth-rj-accent)" />
      </g>

      {/* Ascending trajectory path: ghost ahead + lit trail behind */}
      <path
        d="M 32 190 C 122 184 176 154 246 108 C 304 70 364 46 432 34"
        stroke="var(--auth-rj-orbit)"
        strokeWidth="1.75"
        strokeDasharray="6 8"
        strokeLinecap="round"
      />
      <path
        d="M 32 190 C 122 184 176 154 246 108"
        stroke="var(--auth-rj-line-glow)"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M 32 190 C 122 184 176 154 246 108"
        stroke="var(--auth-rj-line)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Waypoint nodes along the trajectory */}
      <circle
        cx="96"
        cy="178"
        r="5.5"
        fill="var(--auth-rj-line)"
        stroke="var(--auth-rj-surface)"
        strokeWidth="2"
      />
      <circle
        cx="178"
        cy="148"
        r="6"
        fill="var(--auth-rj-surface)"
        stroke="var(--auth-rj-line)"
        strokeWidth="2"
      />
      <circle
        cx="352"
        cy="56"
        r="5.5"
        fill="var(--auth-rj-surface)"
        stroke="var(--auth-rj-orbit)"
        strokeWidth="1.6"
      />
      <circle
        cx="352"
        cy="56"
        r="11"
        stroke="var(--auth-rj-orbit)"
        strokeWidth="1"
        strokeDasharray="2 4"
      />

      {/* Flat 2D Rocket tilted smoothly along the orbital tangent */}
      <g transform="translate(246 108) rotate(56) scale(0.74)">
        {/* Ion plume */}
        <path d="M -9 44 Q 0 104 9 44 Z" fill="url(#auth-rj-flame)" />
        <path d="M -4.5 44 Q 0 78 4.5 44 Z" fill="var(--auth-rj-flame-inner)" opacity="0.92" />

        {/* Fins */}
        <path
          d="M -19 12 L -35 34 L -35 44 L -18 35 Z"
          fill="var(--auth-rj-line)"
          stroke="var(--auth-rj-rocket-stroke)"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M 19 12 L 35 34 L 35 44 L 18 35 Z"
          fill="var(--auth-rj-line)"
          stroke="var(--auth-rj-rocket-stroke)"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />

        {/* Fuselage */}
        <path
          d="M 0 -58 C 14 -38 20 -14 20 12 L 18 38 L -18 38 L -20 12 C -20 -14 -14 -38 0 -58 Z"
          fill="url(#auth-rj-hull)"
          stroke="var(--auth-rj-rocket-stroke)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Nose cone */}
        <path
          d="M 0 -58 C 9 -44 15 -29 17 -16 L -17 -16 C -15 -29 -9 -44 0 -58 Z"
          fill="url(#auth-rj-nose)"
          stroke="var(--auth-rj-rocket-stroke)"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Trim stripe */}
        <rect x="-18" y="16" width="36" height="7" fill="var(--auth-rj-accent)" opacity="0.88" />
        {/* Porthole */}
        <circle
          cx="0"
          cy="-2"
          r="9.5"
          fill="var(--auth-rj-surface)"
          stroke="var(--auth-rj-rocket-stroke)"
          strokeWidth="1.9"
        />
        <circle cx="0" cy="-2" r="5.5" fill="var(--auth-rj-rocket-window)" />
        <circle cx="-2" cy="-4" r="1.6" fill="#ffffff" opacity="0.88" />
        {/* Nozzle */}
        <path
          d="M -11 38 L 11 38 L 14 45 L -14 45 Z"
          fill="var(--auth-rj-rocket-window)"
          stroke="var(--auth-rj-rocket-stroke)"
          strokeWidth="1.6"
        />
      </g>

      {/* Stars */}
      <g fill="var(--auth-rj-star)">
        <path d="M 184 36 L 186.5 43 L 193.5 45.5 L 186.5 48 L 184 55 L 181.5 48 L 174.5 45.5 L 181.5 43 Z" />
        <path
          d="M 418 76 L 420 82 L 426 84 L 420 86 L 418 92 L 416 86 L 410 84 L 416 82 Z"
          opacity="0.72"
        />
        <circle cx="48" cy="128" r="2.2" opacity="0.58" />
        <circle cx="312" cy="176" r="2.4" opacity="0.55" />
      </g>
    </svg>
  );
}
