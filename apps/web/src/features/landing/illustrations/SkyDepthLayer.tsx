const STAR_DOTS = [
  { x: 68, y: 92, r: 2.2 },
  { x: 148, y: 214, r: 1.8 },
  { x: 236, y: 68, r: 2.5 },
  { x: 312, y: 318, r: 1.6 },
  { x: 404, y: 146, r: 2 },
  { x: 526, y: 84, r: 1.8 },
  { x: 642, y: 232, r: 2.1 },
  { x: 778, y: 112, r: 2.4 },
  { x: 894, y: 276, r: 1.7 },
  { x: 1018, y: 74, r: 2.2 },
  { x: 1142, y: 198, r: 1.8 },
  { x: 1264, y: 96, r: 2.6 },
  { x: 1368, y: 268, r: 1.9 },
  { x: 94, y: 452, r: 2.4 },
  { x: 196, y: 584, r: 1.8 },
  { x: 288, y: 492, r: 2 },
  { x: 468, y: 616, r: 1.6 },
  { x: 612, y: 528, r: 2.2 },
  { x: 842, y: 464, r: 1.9 },
  { x: 962, y: 598, r: 2.3 },
  { x: 1094, y: 438, r: 1.7 },
  { x: 1228, y: 548, r: 2.1 },
  { x: 1344, y: 486, r: 2.4 },
  { x: 118, y: 776, r: 1.9 },
  { x: 262, y: 848, r: 2.2 },
  { x: 418, y: 762, r: 1.7 },
  { x: 584, y: 824, r: 2.1 },
  { x: 748, y: 746, r: 1.8 },
  { x: 924, y: 838, r: 2.5 },
  { x: 1086, y: 772, r: 1.8 },
  { x: 1284, y: 816, r: 2.2 },
  { x: 1388, y: 714, r: 1.7 },
  { x: 164, y: 1012, r: 2.2 },
  { x: 356, y: 1084, r: 1.8 },
  { x: 548, y: 988, r: 2.4 },
  { x: 716, y: 1120, r: 1.9 },
  { x: 912, y: 1036, r: 2.1 },
  { x: 1126, y: 1096, r: 2.3 },
  { x: 1322, y: 1018, r: 1.8 },
  { x: 82, y: 1244, r: 2 },
  { x: 294, y: 1318, r: 2.4 },
  { x: 628, y: 1264, r: 1.7 },
  { x: 864, y: 1342, r: 2.2 },
  { x: 1184, y: 1278, r: 1.9 },
  { x: 1362, y: 1366, r: 2.3 },
] as const;

const DIAMOND_STARS = [
  { x: 124, y: 148, s: 10 },
  { x: 478, y: 204, s: 7 },
  { x: 964, y: 152, s: 11 },
  { x: 1318, y: 192, s: 8 },
  { x: 212, y: 408, s: 8 },
  { x: 1252, y: 392, s: 10 },
  { x: 152, y: 678, s: 9 },
  { x: 1168, y: 668, s: 8 },
  { x: 1348, y: 618, s: 11 },
  { x: 332, y: 916, s: 8 },
  { x: 1044, y: 928, s: 10 },
  { x: 112, y: 1138, s: 10 },
  { x: 1296, y: 1168, s: 9 },
] as const;

const SPEED_STREAKS = [
  { x: 52, y: 80, h: 116 },
  { x: 98, y: 320, h: 84 },
  { x: 142, y: 580, h: 128 },
  { x: 74, y: 780, h: 92 },
  { x: 124, y: 1040, h: 110 },
  { x: 186, y: 196, h: 72 },
  { x: 1254, y: 164, h: 78 },
  { x: 1308, y: 420, h: 124 },
  { x: 1364, y: 120, h: 98 },
  { x: 1342, y: 680, h: 118 },
  { x: 1288, y: 920, h: 88 },
  { x: 1388, y: 1080, h: 112 },
] as const;

function diamondPath(cx: number, cy: number, s: number): string {
  const inner = s * 0.28;
  return `M ${cx} ${cy - s} L ${cx + inner} ${cy - inner} L ${cx + s} ${cy} L ${cx + inner} ${cy + inner} L ${cx} ${cy + s} L ${cx - inner} ${cy + inner} L ${cx - s} ${cy} L ${cx - inner} ${cy - inner} Z`;
}

/**
 * Viewport-locked 3-depth flat 2D atmosphere background rendered inside .rj-camera.
 * Every layer moves strictly downward in proportion to native scroll progress + scroll velocity,
 * reinforcing the illusion of soaring smoothly UPWARD from sky to deep orbit.
 */
export function SkyDepthLayer() {
  return (
    <div className="rj-sky-depth" aria-hidden="true">
      {/* Continuous 5-band altitude sky backdrop translated downward 1:1 with ascent progress */}
      <div className="rj-sky-gradient" data-sky-layer="gradient" />

      {/* Subtle large architectural concentric compass arcs expanding lazily with altitude */}
      <svg
        className="rj-sky-arcs"
        data-sky-layer="arcs"
        viewBox="0 0 1440 1200"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <circle cx="720" cy="1080" r="980" stroke="var(--rj-sky-arc)" strokeWidth="1.25" />
        <circle
          cx="720"
          cy="1080"
          r="780"
          stroke="var(--rj-sky-arc)"
          strokeWidth="1"
          strokeDasharray="6 12"
        />
        <circle cx="720" cy="1080" r="560" stroke="var(--rj-sky-arc)" strokeWidth="1.25" />
        <line x1="88" y1="0" x2="88" y2="1200" stroke="var(--rj-sky-rail)" strokeWidth="1" />
        <line x1="1352" y1="0" x2="1352" y2="1200" stroke="var(--rj-sky-rail)" strokeWidth="1" />
      </svg>

      {/* Far orbital starfield + drafted comets (intensifies organically with altitude) */}
      <svg
        className="rj-sky-stars"
        data-sky-layer="stars"
        viewBox="0 0 1440 1440"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        {STAR_DOTS.map((star) => (
          <circle
            key={`${star.x}-${star.y}`}
            cx={star.x}
            cy={star.y}
            r={star.r}
            fill="var(--rj-star)"
            opacity="0.72"
          />
        ))}
        {DIAMOND_STARS.map((star) => (
          <path
            key={`d-${star.x}-${star.y}`}
            d={diamondPath(star.x, star.y, star.s)}
            fill="var(--rj-accent)"
            opacity="0.88"
          />
        ))}
        {/* Diagonal crisp drafted geometric shooting streaks */}
        <g opacity="0.62">
          <line
            x1="248"
            y1="264"
            x2="156"
            y2="356"
            stroke="var(--rj-accent)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="156" cy="356" r="3" fill="var(--rj-star)" />
          <line
            x1="1282"
            y1="308"
            x2="1186"
            y2="404"
            stroke="var(--rj-line)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="1186" cy="404" r="3" fill="var(--rj-accent)" />
          <line
            x1="1212"
            y1="884"
            x2="1128"
            y2="968"
            stroke="var(--rj-accent)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="1128" cy="968" r="2.8" fill="var(--rj-star)" />
        </g>
      </svg>

      {/* Mid-altitude flat atmospheric clouds drifting cleanly down & fading as rocket enters space */}
      <svg
        className="rj-sky-clouds"
        data-sky-layer="clouds"
        viewBox="0 0 1440 1440"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <path
          d="M -40 1120 H 410 A 42 42 0 0 0 368 1078 A 62 62 0 0 0 256 1044 A 72 72 0 0 0 120 1054 A 52 52 0 0 0 26 1086 A 38 38 0 0 0 -40 1120 Z"
          fill="var(--rj-cloud-far)"
        />
        <path
          d="M 1020 1060 H 1480 A 38 38 0 0 0 1418 1024 A 58 58 0 0 0 1308 994 A 66 66 0 0 0 1184 1008 A 48 48 0 0 0 1094 1034 A 34 34 0 0 0 1020 1060 Z"
          fill="var(--rj-cloud-far)"
        />
        <path
          d="M 48 760 H 336 A 28 28 0 0 0 308 732 A 44 44 0 0 0 228 708 A 48 48 0 0 0 136 720 A 32 32 0 0 0 48 760 Z"
          fill="var(--rj-cloud-far)"
          opacity="0.72"
        />
        <path
          d="M 1092 690 H 1396 A 26 26 0 0 0 1348 664 A 42 42 0 0 0 1266 642 A 44 44 0 0 0 1180 656 A 30 30 0 0 0 1092 690 Z"
          fill="var(--rj-cloud-far)"
          opacity="0.72"
        />
        <path
          d="M 120 420 H 352 A 20 20 0 0 0 332 400 A 32 32 0 0 0 268 386 A 30 30 0 0 0 208 394 A 22 22 0 0 0 120 420 Z"
          fill="var(--rj-cloud-far)"
          opacity="0.46"
        />
        <path
          d="M 1110 360 H 1344 A 18 18 0 0 0 1310 342 A 30 30 0 0 0 1248 328 A 28 28 0 0 0 1188 338 A 20 20 0 0 0 1110 360 Z"
          fill="var(--rj-cloud-far)"
          opacity="0.46"
        />
      </svg>

      {/* Outer slipstream speed streaks — stretch & intensify strictly while scrolling */}
      <svg
        className="rj-sky-streaks"
        data-sky-layer="streaks"
        viewBox="0 0 1440 1200"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        {SPEED_STREAKS.map((streak) => (
          <line
            key={`s-${streak.x}-${streak.y}`}
            x1={streak.x}
            y1={streak.y}
            x2={streak.x}
            y2={streak.y + streak.h}
            stroke="var(--rj-streak)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        ))}
      </svg>
    </div>
  );
}
