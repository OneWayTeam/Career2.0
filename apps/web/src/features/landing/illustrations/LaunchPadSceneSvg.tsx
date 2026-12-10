/**
 * Scene 1 — Flat 2D geometric launchpad backdrop.
 * Articulated gantry service arms ([data-gantry-arm]) and flat cloud shelves
 * ([data-launch-cloud]) are driven strictly by scroll progress from useStoryChoreography.
 */
export function LaunchPadSceneSvg() {
  return (
    <svg
      className="rj-launchpad-svg"
      viewBox="0 0 560 540"
      width={560}
      height={540}
      fill="none"
      aria-hidden="true"
    >
      {/* Concentric flat altitude dial rings centered behind rocket bay (284, 272) */}
      <circle
        cx="284"
        cy="272"
        r="228"
        stroke="var(--rj-orbit-line)"
        strokeWidth="1"
        strokeDasharray="4 8"
      />
      <circle cx="284" cy="272" r="168" stroke="var(--rj-orbit-line)" strokeWidth="1.25" />
      <circle
        cx="284"
        cy="272"
        r="112"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="1"
        strokeDasharray="2 6"
      />
      <path
        d="M 116 272 A 168 168 0 0 1 284 104"
        stroke="var(--rj-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Cardinal degree ticks */}
      <line x1="284" y1="94" x2="284" y2="112" stroke="var(--rj-line)" strokeWidth="1.5" />
      <line x1="452" y1="272" x2="464" y2="272" stroke="var(--rj-line)" strokeWidth="1.5" />
      <line x1="104" y1="272" x2="116" y2="272" stroke="var(--rj-line)" strokeWidth="1.5" />

      {/* Ringed geometric planet (upper right) */}
      <g data-parallax-y="-28">
        <ellipse
          cx="458"
          cy="118"
          rx="58"
          ry="16"
          transform="rotate(-21 458 118)"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
          opacity="0.72"
        />
        <circle
          cx="458"
          cy="118"
          r="29"
          fill="var(--rj-planet-fill)"
          stroke="var(--rj-rocket-stroke)"
          strokeWidth="1.75"
        />
        <path
          d="M 458 89 A 29 29 0 0 1 458 147 A 18 29 0 0 0 458 89 Z"
          fill="var(--rj-planet-shade)"
          opacity="0.6"
        />
        <path
          d="M 404 139 C 425 141 478 122 512 97"
          stroke="var(--rj-accent)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="508" cy="82" r="5" fill="var(--rj-accent)" />
      </g>

      {/* Distant small crescent moon (upper left) */}
      <g data-parallax-y="-18">
        <circle
          cx="110"
          cy="118"
          r="18"
          fill="var(--rj-planet-secondary)"
          stroke="var(--rj-line)"
          strokeWidth="1.5"
        />
        <path
          d="M 116 101 A 18 18 0 1 0 124 130 A 14 14 0 1 1 116 101 Z"
          fill="var(--rj-bg-start)"
        />
      </g>

      {/* Editorial 4-point geometric stars */}
      <path
        d="M 186 78 L 189 87 L 198 90 L 189 93 L 186 102 L 183 93 L 174 90 L 183 87 Z"
        fill="var(--rj-star)"
      />
      <path
        d="M 382 62 L 384 68 L 390 70 L 384 72 L 382 78 L 380 72 L 374 70 L 380 68 Z"
        fill="var(--rj-accent)"
      />
      <path
        d="M 498 214 L 500 220 L 506 222 L 500 224 L 498 230 L 496 224 L 490 222 L 496 220 Z"
        fill="var(--rj-star)"
      />
      <path
        d="M 76 206 L 78 211 L 83 213 L 78 215 L 76 220 L 74 215 L 69 213 L 74 211 Z"
        fill="var(--rj-star)"
        opacity="0.8"
      />
      <circle cx="144" cy="176" r="2.2" fill="var(--rj-accent)" opacity="0.7" />
      <circle cx="352" cy="146" r="2.5" fill="var(--rj-star)" opacity="0.8" />
      <circle cx="436" cy="242" r="2" fill="var(--rj-star)" opacity="0.65" />

      {/* Right-side slender telemetry mast */}
      <g className="rj-pad-structure">
        <line
          x1="418"
          y1="258"
          x2="418"
          y2="430"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.75"
        />
        <line
          x1="406"
          y1="430"
          x2="418"
          y2="346"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.25"
        />
        <line
          x1="430"
          y1="430"
          x2="418"
          y2="346"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.25"
        />
        <line
          x1="410"
          y1="290"
          x2="426"
          y2="290"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.25"
        />
        <circle cx="418" cy="254" r="3.5" fill="var(--rj-accent)" />
      </g>

      {/* Left architectural launch gantry truss tower */}
      <g className="rj-pad-structure">
        <rect
          x="138"
          y="174"
          width="36"
          height="256"
          fill="var(--rj-surface)"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.75"
        />
        <line
          x1="156"
          y1="142"
          x2="156"
          y2="174"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.75"
        />
        <circle cx="156" cy="139" r="3" fill="var(--rj-line)" />
        {/* Horizontal deck tiers */}
        <line
          x1="138"
          y1="216"
          x2="174"
          y2="216"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.3"
        />
        <line
          x1="138"
          y1="258"
          x2="174"
          y2="258"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.3"
        />
        <line
          x1="138"
          y1="300"
          x2="174"
          y2="300"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.3"
        />
        <line
          x1="138"
          y1="342"
          x2="174"
          y2="342"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.3"
        />
        <line
          x1="138"
          y1="384"
          x2="174"
          y2="384"
          stroke="var(--rj-structure-stroke)"
          strokeWidth="1.3"
        />
        {/* Diagonal cross-bracing */}
        <path
          d="M 138 174 L 174 216 M 174 174 L 138 216 M 138 216 L 174 258 M 174 216 L 138 258 M 138 258 L 174 300 M 174 258 L 138 300 M 138 300 L 174 342 M 174 300 L 138 342 M 138 342 L 174 384 M 174 342 L 138 384 M 138 384 L 174 430 M 174 384 L 138 430"
          stroke="var(--rj-structure-brace)"
          strokeWidth="1.15"
        />
        {/* Articulated upper service umbilical arm */}
        <g data-gantry-arm="upper">
          <rect
            x="174"
            y="220"
            width="64"
            height="10"
            rx="2"
            fill="var(--rj-accent-soft)"
            stroke="var(--rj-structure-stroke)"
            strokeWidth="1.5"
          />
          <rect x="234" y="218" width="6" height="14" rx="1.5" fill="var(--rj-line)" />
        </g>
        {/* Articulated lower service umbilical arm */}
        <g data-gantry-arm="lower">
          <rect
            x="174"
            y="308"
            width="54"
            height="10"
            rx="2"
            fill="var(--rj-accent-soft)"
            stroke="var(--rj-structure-stroke)"
            strokeWidth="1.5"
          />
          <rect x="224" y="306" width="6" height="14" rx="1.5" fill="var(--rj-accent)" />
        </g>
      </g>

      {/* Expanding concentric acoustic shock rings visible right during liftoff */}
      <g data-liftoff-ring="outer" opacity="0">
        <circle
          cx="284"
          cy="422"
          r="118"
          stroke="var(--rj-accent)"
          strokeWidth="1.6"
          strokeDasharray="6 6"
        />
      </g>
      <g data-liftoff-ring="inner" opacity="0">
        <circle cx="284" cy="422" r="76" stroke="var(--rj-line)" strokeWidth="2" />
      </g>

      {/* Launch pedestal deck & hold-down clamps */}
      <path
        d="M 218 422 L 350 422 L 368 442 L 200 442 Z"
        fill="var(--rj-surface)"
        stroke="var(--rj-structure-stroke)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <rect x="248" y="408" width="12" height="14" rx="1.5" fill="var(--rj-line)" />
      <rect x="308" y="408" width="12" height="14" rx="1.5" fill="var(--rj-line)" />
      <line
        x1="258"
        y1="432"
        x2="310"
        y2="432"
        stroke="var(--rj-accent)"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Horizontal flat blast-trench vapor plumes surging outward on liftoff */}
      <g data-blast-plume="left" opacity="0">
        <path
          d="M 278 444 H 104 A 18 18 0 0 1 122 426 A 26 26 0 0 1 172 416 A 28 28 0 0 1 226 420 A 22 22 0 0 1 278 444 Z"
          fill="var(--rj-rocket-flame-mid)"
          opacity="0.48"
        />
      </g>
      <g data-blast-plume="right" opacity="0">
        <path
          d="M 290 444 H 464 A 18 18 0 0 0 446 426 A 26 26 0 0 0 396 416 A 28 28 0 0 0 342 420 A 22 22 0 0 0 290 444 Z"
          fill="var(--rj-rocket-flame-mid)"
          opacity="0.48"
        />
      </g>

      {/* Layered flat geometric cloud shelves parting horizontally at liftoff */}
      <g data-launch-cloud="left">
        <path
          d="M 24 468 H 254 A 34 34 0 0 0 220 434 A 44 44 0 0 0 138 420 A 38 38 0 0 0 68 438 A 28 28 0 0 0 24 468 Z"
          fill="var(--rj-cloud-back)"
        />
        <path
          d="M 46 482 H 236 A 26 26 0 0 0 210 456 A 32 32 0 0 0 148 448 A 28 28 0 0 0 92 458 A 22 22 0 0 0 46 482 Z"
          fill="var(--rj-cloud-front)"
          stroke="var(--rj-cloud-stroke)"
          strokeWidth="1.4"
        />
      </g>
      <g data-launch-cloud="right">
        <path
          d="M 314 468 H 538 A 28 28 0 0 0 494 440 A 42 42 0 0 0 416 420 A 38 38 0 0 0 346 436 A 30 30 0 0 0 314 468 Z"
          fill="var(--rj-cloud-back)"
        />
        <path
          d="M 332 482 H 518 A 22 22 0 0 0 474 460 A 34 34 0 0 0 410 448 A 28 28 0 0 0 356 460 A 20 20 0 0 0 332 482 Z"
          fill="var(--rj-cloud-front)"
          stroke="var(--rj-cloud-stroke)"
          strokeWidth="1.4"
        />
      </g>

      {/* Horizon baseline rule */}
      <line
        x1="36"
        y1="482"
        x2="524"
        y2="482"
        stroke="var(--rj-orbit-line-strong)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
