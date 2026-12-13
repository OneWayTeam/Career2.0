/**
 * Scene 4 — Stylized flat 2D GUAP Orbital University Station.
 * Central docking apron sits at y = 176 (x = 440); the continuous 2D rocket
 * touches down precisely onto [data-flight-anchor="dock"] positioned directly above it.
 */
export function UniversityStationSvg() {
  return (
    <svg
      className="rj-station-svg"
      viewBox="0 0 880 340"
      width={880}
      height={340}
      fill="none"
      role="img"
      aria-label="Стилизованная космическая станция и корпус Колледжа ГУАП"
    >
      {/* Concentric orbital arrival rings behind docking zone (scaled subtly by scroll arrival) */}
      <g data-station-ring="outer">
        <circle
          cx="440"
          cy="176"
          r="158"
          stroke="var(--rj-orbit-line)"
          strokeWidth="1.2"
          strokeDasharray="5 8"
        />
      </g>
      <g data-station-ring="inner">
        <circle
          cx="440"
          cy="176"
          r="114"
          stroke="var(--rj-accent)"
          strokeWidth="1.5"
          opacity="0.58"
        />
      </g>

      {/* Upper-left small ringed planet & editorial 4-point stars */}
      <ellipse
        cx="134"
        cy="80"
        rx="38"
        ry="11"
        transform="rotate(-16 134 80)"
        stroke="var(--rj-line)"
        strokeWidth="1.35"
        opacity="0.7"
      />
      <circle
        cx="134"
        cy="80"
        r="18"
        fill="var(--rj-planet-fill)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.6"
      />
      <path
        d="M 99 90 C 116 92 148 82 169 68"
        stroke="var(--rj-accent)"
        strokeWidth="1.7"
        strokeLinecap="round"
      />

      <circle
        cx="748"
        cy="76"
        r="13"
        fill="var(--rj-planet-secondary)"
        stroke="var(--rj-line)"
        strokeWidth="1.4"
      />
      <path
        d="M 248 56 L 250 62 L 256 64 L 250 66 L 248 72 L 246 66 L 240 64 L 246 62 Z"
        fill="var(--rj-star)"
      />
      <path
        d="M 642 52 L 644 59 L 651 61 L 644 63 L 642 70 L 640 63 L 633 61 L 640 59 Z"
        fill="var(--rj-accent)"
      />
      <path
        d="M 796 128 L 798 133 L 803 135 L 798 137 L 796 142 L 794 137 L 789 135 L 794 133 Z"
        fill="var(--rj-star)"
      />
      <circle cx="84" cy="138" r="2.2" fill="var(--rj-star)" opacity="0.75" />
      <circle cx="694" cy="108" r="2.5" fill="var(--rj-star)" opacity="0.7" />

      {/* Broad curved orbital horizon rim */}
      <path
        d="M 24 316 Q 440 242 856 316"
        fill="var(--rj-surface-soft)"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="1.5"
      />

      {/* Flanking atmospheric ribbon clouds */}
      <path
        d="M 42 292 H 204 A 18 18 0 0 0 186 274 A 26 26 0 0 0 136 264 A 22 22 0 0 0 92 272 A 16 16 0 0 0 42 292 Z"
        fill="var(--rj-cloud-front)"
        stroke="var(--rj-cloud-stroke)"
        strokeWidth="1.25"
      />
      <path
        d="M 678 292 H 838 A 16 16 0 0 0 792 274 A 24 24 0 0 0 744 264 A 22 22 0 0 0 698 274 A 16 16 0 0 0 678 292 Z"
        fill="var(--rj-cloud-front)"
        stroke="var(--rj-cloud-stroke)"
        strokeWidth="1.25"
      />

      {/* Left solar telemetry array wing */}
      <g>
        <line
          x1="178"
          y1="226"
          x2="216"
          y2="226"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="2.5"
        />
        <polygon
          points="74,200 178,208 178,244 74,252"
          fill="var(--rj-accent-soft)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <line x1="108" y1="203" x2="108" y2="249" stroke="var(--rj-line)" strokeWidth="1.2" />
        <line x1="143" y1="205" x2="143" y2="247" stroke="var(--rj-line)" strokeWidth="1.2" />
        <line x1="74" y1="226" x2="178" y2="226" stroke="var(--rj-line)" strokeWidth="1.2" />
      </g>

      {/* Right solar telemetry array wing */}
      <g>
        <line
          x1="664"
          y1="226"
          x2="702"
          y2="226"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="2.5"
        />
        <polygon
          points="702,208 806,200 806,252 702,244"
          fill="var(--rj-accent-soft)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <line x1="737" y1="205" x2="737" y2="247" stroke="var(--rj-line)" strokeWidth="1.2" />
        <line x1="772" y1="203" x2="772" y2="249" stroke="var(--rj-line)" strokeWidth="1.2" />
        <line x1="702" y1="226" x2="806" y2="226" stroke="var(--rj-line)" strokeWidth="1.2" />
      </g>

      {/* Left academic station wing (modernized portico rhythm) */}
      <rect
        x="216"
        y="194"
        width="136"
        height="88"
        rx="4"
        fill="var(--rj-surface)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.75"
      />
      <rect
        x="216"
        y="186"
        width="136"
        height="8"
        fill="var(--rj-line)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.5"
      />
      <line
        x1="248"
        y1="158"
        x2="248"
        y2="186"
        stroke="var(--rj-structure-stroke)"
        strokeWidth="1.6"
      />
      <circle cx="248" cy="155" r="3" fill="var(--rj-accent)" />
      {[232, 258, 284, 310].map((x) => (
        <g key={`lw-${x}`}>
          <rect
            x={x}
            y="210"
            width="16"
            height="22"
            rx="2"
            fill="var(--rj-accent-soft)"
            stroke="var(--rj-line)"
            strokeWidth="1.1"
          />
          <rect
            x={x}
            y="244"
            width="16"
            height="22"
            rx="2"
            fill="var(--rj-accent-soft)"
            stroke="var(--rj-line)"
            strokeWidth="1.1"
          />
        </g>
      ))}

      {/* Right academic station wing */}
      <rect
        x="528"
        y="194"
        width="136"
        height="88"
        rx="4"
        fill="var(--rj-surface)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.75"
      />
      <rect
        x="528"
        y="186"
        width="136"
        height="8"
        fill="var(--rj-line)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.5"
      />
      <line
        x1="632"
        y1="158"
        x2="632"
        y2="186"
        stroke="var(--rj-structure-stroke)"
        strokeWidth="1.6"
      />
      <circle cx="632" cy="155" r="3" fill="var(--rj-accent)" />
      {[554, 580, 606, 632].map((x) => (
        <g key={`rw-${x}`}>
          <rect
            x={x}
            y="210"
            width="16"
            height="22"
            rx="2"
            fill="var(--rj-accent-soft)"
            stroke="var(--rj-line)"
            strokeWidth="1.1"
          />
          <rect
            x={x}
            y="244"
            width="16"
            height="22"
            rx="2"
            fill="var(--rj-accent-soft)"
            stroke="var(--rj-line)"
            strokeWidth="1.1"
          />
        </g>
      ))}

      {/* Central docking atrium pavilion */}
      <rect
        x="352"
        y="176"
        width="176"
        height="112"
        rx="4"
        fill="var(--rj-surface)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.9"
      />
      {/* Elevated flat docking pad deck at y = 176 */}
      <path
        d="M 340 176 L 540 176 L 528 190 L 352 190 Z"
        fill="var(--rj-line)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Twin landing guide beacons flanking central berth (gently engage inward on docking) */}
      <g data-dock-clamp="left">
        <rect
          x="372"
          y="160"
          width="10"
          height="16"
          rx="1.5"
          fill="var(--rj-accent-soft)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.4"
        />
        <circle cx="377" cy="156" r="3.5" fill="var(--rj-accent)" />
      </g>
      <g data-dock-clamp="right">
        <rect
          x="498"
          y="160"
          width="10"
          height="16"
          rx="1.5"
          fill="var(--rj-accent-soft)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.4"
        />
        <circle cx="503" cy="156" r="3.5" fill="var(--rj-accent)" />
      </g>
      <line
        x1="408"
        y1="183"
        x2="472"
        y2="183"
        stroke="var(--rj-rocket-flame-inner)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Classical-modern atrium portal & colonnade bays */}
      <line
        x1="382"
        y1="204"
        x2="382"
        y2="288"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="3"
      />
      <line
        x1="402"
        y1="204"
        x2="402"
        y2="288"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="3"
      />
      <line
        x1="478"
        y1="204"
        x2="478"
        y2="288"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="3"
      />
      <line
        x1="498"
        y1="204"
        x2="498"
        y2="288"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="3"
      />
      <path
        d="M 418 288 V 236 A 22 22 0 0 1 462 236 V 288 Z"
        fill="var(--rj-accent-soft)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.75"
      />
      <path
        d="M 426 288 V 238 A 14 14 0 0 1 454 238 V 288 Z"
        fill="var(--rj-line)"
        opacity="0.24"
      />
      <line x1="440" y1="214" x2="440" y2="288" stroke="var(--rj-line)" strokeWidth="1.25" />

      {/* Base orbital foundation terrace */}
      <rect
        x="196"
        y="282"
        width="488"
        height="14"
        rx="7"
        fill="var(--rj-surface-soft)"
        stroke="var(--rj-rocket-stroke)"
        strokeWidth="1.6"
      />
      <rect x="330" y="296" width="220" height="8" rx="4" fill="var(--rj-line)" opacity="0.72" />
    </svg>
  );
}
