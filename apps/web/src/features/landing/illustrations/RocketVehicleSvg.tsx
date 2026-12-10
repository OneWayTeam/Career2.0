import { type RefObject, useId } from 'react';

interface RocketVehicleSvgProps {
  className?: string;
  exhaustRef?: RefObject<SVGGElement | null>;
  machConeRef?: RefObject<SVGGElement | null>;
  showExhaust?: boolean;
  label?: string;
}

/**
 * Strictly 2D flat-geometric editorial spacecraft illustration.
 * Always flies nose-up (0 deg, gentle tilt on subtle course corrections).
 * Center pivot: (60, 96); thruster bell exit: y = 152.
 */
export function RocketVehicleSvg({
  className,
  exhaustRef,
  machConeRef,
  showExhaust = true,
  label,
}: RocketVehicleSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bodyGradId = `rj-body-${uid}`;
  const noseGradId = `rj-nose-${uid}`;
  const flameOuterId = `rj-flame-out-${uid}`;
  const flameInnerId = `rj-flame-in-${uid}`;

  return (
    <svg
      className={className}
      viewBox="0 0 120 264"
      width={120}
      height={264}
      fill="none"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient
          id={bodyGradId}
          x1="39"
          y1="54"
          x2="81"
          y2="146"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--rj-rocket-body)" />
          <stop offset="100%" stopColor="var(--rj-rocket-body-bottom)" />
        </linearGradient>
        <linearGradient
          id={noseGradId}
          x1="60"
          y1="14"
          x2="60"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--rj-rocket-nose-top)" />
          <stop offset="100%" stopColor="var(--rj-rocket-nose)" />
        </linearGradient>
        <linearGradient
          id={flameOuterId}
          x1="60"
          y1="150"
          x2="60"
          y2="260"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--rj-rocket-flame-outer)" stopOpacity="0.98" />
          <stop offset="56%" stopColor="var(--rj-rocket-flame-mid)" stopOpacity="0.64" />
          <stop offset="100%" stopColor="var(--rj-rocket-flame-outer)" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={flameInnerId}
          x1="60"
          y1="150"
          x2="60"
          y2="218"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--rj-rocket-flame-inner)" stopOpacity="1" />
          <stop offset="72%" stopColor="var(--rj-rocket-flame-mid)" stopOpacity="0.72" />
          <stop offset="100%" stopColor="var(--rj-rocket-flame-mid)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Scroll-velocity-reactive 2D aerodynamic vapor chevron flanking the nosecone */}
      {showExhaust && (
        <g ref={machConeRef} className="rj-mach-cone" opacity="0">
          <path
            d="M 60 6 C 40 24 22 50 10 82"
            stroke="var(--rj-vapor-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M 60 6 C 80 24 98 50 110 82"
            stroke="var(--rj-vapor-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M 60 18 C 44 34 30 56 20 80"
            stroke="var(--rj-accent)"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M 60 18 C 76 34 90 56 100 80"
            stroke="var(--rj-accent)"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M 33 58 C 44 64 76 64 87 58"
            stroke="var(--rj-vapor-stroke)"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>
      )}

      {/* Scroll-driven ion exhaust plume with crisp flat aerospace Mach shock diamonds */}
      {showExhaust && (
        <g ref={exhaustRef} className="rj-rocket-exhaust">
          {/* Outer faint slipstream envelope */}
          <path
            d="M 38 151 L 82 151 L 71 214 L 60 260 L 49 214 Z"
            fill={`url(#${flameOuterId})`}
            opacity="0.34"
          />
          {/* Side booster micro jets */}
          <path d="M 26 148 L 36 148 L 31 198 Z" fill={`url(#${flameOuterId})`} opacity="0.82" />
          <path d="M 28.5 148 L 33.5 148 L 31 178 Z" fill={`url(#${flameInnerId})`} opacity="0.9" />
          <path d="M 84 148 L 94 148 L 89 198 Z" fill={`url(#${flameOuterId})`} opacity="0.82" />
          <path d="M 86.5 148 L 91.5 148 L 89 178 Z" fill={`url(#${flameInnerId})`} opacity="0.9" />
          {/* Primary exhaust flame cone */}
          <path d="M 45 151 L 75 151 L 67 208 L 60 250 L 53 208 Z" fill={`url(#${flameOuterId})`} />
          <path d="M 51 151 L 69 151 L 64 190 L 60 218 L 56 190 Z" fill={`url(#${flameInnerId})`} />
          {/* Flat faceted Mach shock diamonds */}
          <polygon
            points="60,157 66,166 60,175 54,166"
            fill="var(--rj-rocket-flame-inner)"
            opacity="0.96"
          />
          <polygon
            points="60,179 64.5,187 60,195 55.5,187"
            fill="var(--rj-rocket-flame-inner)"
            opacity="0.78"
          />
          <polygon
            points="60,199 63,206 60,213 57,206"
            fill="var(--rj-rocket-flame-inner)"
            opacity="0.54"
          />
          {/* Detached crisp geometric thrust wake pellets */}
          <rect
            x="58.5"
            y="222"
            width="3"
            height="10"
            rx="1.5"
            fill="var(--rj-accent)"
            opacity="0.65"
          />
          <circle cx="51" cy="212" r="2" fill="var(--rj-rocket-flame-mid)" opacity="0.55" />
          <circle cx="69" cy="218" r="1.8" fill="var(--rj-rocket-flame-mid)" opacity="0.5" />
        </g>
      )}

      {/* Telemetry nose antenna */}
      <line
        x1="60"
        y1="4"
        x2="60"
        y2="16"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="60" cy="4" r="2.2" fill="var(--rj-rocket-accent)" />

      {/* Rear primary swept delta fins */}
      <path
        d="M 40 112 L 14 139 L 14 152 L 39 141 Z"
        fill="var(--rj-rocket-fin)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M 80 112 L 106 139 L 106 152 L 81 141 Z"
        fill="var(--rj-rocket-fin-shade)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />

      {/* Flanking cylindrical side boosters */}
      <path
        d="M 24 106 L 31 94 L 38 106 L 38 145 L 24 145 Z"
        fill="var(--rj-rocket-body)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M 31 94 L 38 106 L 38 145 L 31 145 Z" fill="var(--rj-rocket-shade)" opacity="0.6" />
      <path
        d="M 24 106 L 31 94 L 38 106 Z"
        fill="var(--rj-rocket-accent)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x="26.5"
        y="145"
        width="9"
        height="4"
        rx="1"
        fill="var(--rj-rocket-nozzle)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.3"
      />

      <path
        d="M 82 106 L 89 94 L 96 106 L 96 145 L 82 145 Z"
        fill="var(--rj-rocket-body)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M 89 94 L 96 106 L 96 145 L 89 145 Z" fill="var(--rj-rocket-shade)" opacity="0.72" />
      <path
        d="M 82 106 L 89 94 L 96 106 Z"
        fill="var(--rj-rocket-nose)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x="84.5"
        y="145"
        width="9"
        height="4"
        rx="1"
        fill="var(--rj-rocket-nozzle)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.3"
      />

      {/* Main stepped thruster bell */}
      <path
        d="M 48 142 L 72 142 L 75 152 L 45 152 Z"
        fill="var(--rj-rocket-nozzle)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <line
        x1="47"
        y1="147.5"
        x2="73"
        y2="147.5"
        stroke="var(--rj-rocket-accent)"
        strokeWidth="1.1"
        opacity="0.75"
      />

      {/* Core geometric fuselage silhouette */}
      <path
        d="M 60 14 C 73 29 81 47 81 69 L 81 142 L 39 142 L 39 69 C 39 47 47 29 60 14 Z"
        fill={`url(#${bodyGradId})`}
      />
      <path
        d="M 60 14 C 73 29 81 47 81 69 L 81 142 L 60 142 Z"
        fill="var(--rj-rocket-shade)"
        opacity="0.58"
      />

      {/* Cobalt ogive nose fairing */}
      <path
        d="M 60 14 C 70 25 76.5 38 79.4 52 L 40.6 52 C 43.5 38 50 25 60 14 Z"
        fill={`url(#${noseGradId})`}
      />
      <path
        d="M 60 14 C 70 25 76.5 38 79.4 52 L 60 52 Z"
        fill="var(--rj-rocket-fin-shade)"
        opacity="0.32"
      />

      {/* Graphic stage bands */}
      <rect x="39" y="52" width="42" height="5" fill="var(--rj-rocket-accent)" />
      <rect x="39" y="114" width="42" height="10" fill="var(--rj-rocket-nose)" />
      <rect
        x="60"
        y="114"
        width="21"
        height="10"
        fill="var(--rj-rocket-fin-shade)"
        opacity="0.45"
      />
      <rect x="39" y="127" width="42" height="3" fill="var(--rj-rocket-accent)" opacity="0.75" />

      {/* Crisp hull contour lines */}
      <path
        d="M 60 14 C 73 29 81 47 81 69 L 81 142 L 39 142 L 39 69 C 39 47 47 29 60 14 Z"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <line
        x1="40.6"
        y1="52"
        x2="79.4"
        y2="52"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.4"
      />
      <line x1="39" y1="114" x2="81" y2="114" stroke="var(--rj-rocket-stroke)" strokeWidth="1.4" />
      <line x1="39" y1="124" x2="81" y2="124" stroke="var(--rj-rocket-stroke)" strokeWidth="1.2" />

      {/* Center circular viewport */}
      <circle
        cx="60"
        cy="82"
        r="13.5"
        fill="var(--rj-rocket-body)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.75"
      />
      <circle
        cx="60"
        cy="82"
        r="9.2"
        fill="var(--rj-rocket-window)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.35"
      />
      <path
        d="M 54.8 79.4 A 5.8 5.8 0 0 1 61.8 76.2"
        stroke="var(--rj-rocket-flame-inner)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Center stabilizer fin & drafting rivets */}
      <line
        x1="60"
        y1="101"
        x2="60"
        y2="142"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <rect
        x="57.5"
        y="128"
        width="5"
        height="14"
        rx="1.5"
        fill="var(--rj-rocket-fin)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.3"
      />
      <circle cx="46" cy="63" r="1.3" fill="var(--rj-rocket-stroke)" opacity="0.55" />
      <circle cx="74" cy="63" r="1.3" fill="var(--rj-rocket-stroke)" opacity="0.55" />
      <circle cx="46" cy="107" r="1.3" fill="var(--rj-rocket-stroke)" opacity="0.55" />
      <circle cx="74" cy="107" r="1.3" fill="var(--rj-rocket-stroke)" opacity="0.55" />

      {/* Compact landing skids */}
      <line
        x1="44"
        y1="142"
        x2="40"
        y2="149"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <line
        x1="76"
        y1="142"
        x2="80"
        y2="149"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
