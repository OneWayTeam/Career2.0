import gsap from 'gsap';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { STORY_CHECKPOINTS } from './storyData';

export function isReducedMotionOrJsdom(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface Point {
  x: number;
  y: number;
}

interface PathSample {
  len: number;
  x: number;
  y: number;
}

interface FlightGeometry {
  d: string;
  width: number;
  height: number;
  totalLength: number;
  heroScale: number;
  cruiseScale: number;
  dockScale: number;
  launchPt: Point;
  dockPt: Point;
  exitPt: Point;
  zenithBottomY: number;
  samples: PathSample[];
  obstacleYs: number[];
  checkpointYs: number[];
}

const ROCKET_PIVOT_X = 60;
const ROCKET_PIVOT_Y = 96;
/** Distance from rocket pivot (y = 96) down to bottom of skids / thruster bell (y = 151). */
const ROCKET_SKID_OFFSET = 55;
const SAMPLE_COUNT = 560;
const COMPACT_BREAKPOINT = 900;
const MAX_ALTITUDE_KM = 500;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function centerRelativeTo(el: HTMLElement, containerRect: DOMRect): Point {
  const r = el.getBoundingClientRect();
  return {
    x: r.left - containerRect.left + r.width / 2,
    y: r.top - containerRect.top + r.height / 2,
  };
}

function visibleAnchorPoint(el: HTMLElement | null, containerRect: DOMRect): Point | null {
  if (!el || el.getClientRects().length === 0) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return {
    x: r.left - containerRect.left + r.width / 2,
    y: r.top - containerRect.top + r.height / 2,
  };
}

/**
 * Builds a C1-continuous, gently sloped vertical Hermite spline so the trajectory reads as a
 * sleek linear ascent with soft aerodynamic course waves and zero abrupt horizontal jumps.
 */
function buildSmoothVerticalSpline(points: readonly Point[], maxSlope: number): string {
  const n = points.length;
  const first = points[0];
  if (!first) return '';
  if (n === 1) return `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;

  const slopes = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    if (!prev || !curr || !next) continue;
    const dyTotal = next.y - prev.y;
    if (Math.abs(dyTotal) < 1) continue;
    // Zero slope at local horizontal turning peaks for clean, jump-free tangents
    const dx1 = curr.x - prev.x;
    const dx2 = next.x - curr.x;
    if (dx1 * dx2 <= 0) {
      slopes[i] = 0;
    } else {
      slopes[i] = clamp((next.x - prev.x) / dyTotal, -maxSlope, maxSlope);
    }
  }

  const segments: string[] = [`M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`];
  for (let i = 0; i < n - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) continue;
    const dy = b.y - a.y;
    const ma = slopes[i] ?? 0;
    const mb = slopes[i + 1] ?? 0;
    const cp1x = a.x + (ma * dy) / 3;
    const cp1y = a.y + dy * 0.42;
    const cp2x = b.x - (mb * dy) / 3;
    const cp2y = b.y - dy * 0.42;
    segments.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
    );
  }
  return segments.join(' ');
}

function buildFlightGeometry(
  worldEl: HTMLElement,
  svgEl: SVGSVGElement,
  measurePath: SVGPathElement,
  inverted: boolean,
): FlightGeometry {
  const rect = worldEl.getBoundingClientRect();
  const width = Math.max(worldEl.clientWidth, rect.width, 1);
  const height = Math.max(worldEl.offsetHeight, worldEl.scrollHeight, 1);
  const isCompact = width < COMPACT_BREAKPOINT;

  const padWrap = worldEl.querySelector<HTMLElement>('.rj-launchpad-stage');
  const padWidth = padWrap ? padWrap.getBoundingClientRect().width : isCompact ? 340 : 520;
  const heroScale = isCompact
    ? clamp((padWidth / 560) * 1.12, 0.7, 0.94)
    : clamp((padWidth / 560) * 1.28, 0.96, 1.3);
  const cruiseScale = isCompact ? 0.46 : 0.76;

  const stationWrap = worldEl.querySelector<HTMLElement>('.rj-station-stage');
  const stationWidth = stationWrap
    ? stationWrap.getBoundingClientRect().width
    : isCompact
      ? 348
      : 740;
  const dockScale = isCompact
    ? clamp((stationWidth / 880) * 0.92, 0.46, 0.64)
    : clamp((stationWidth / 880) * 0.96, 0.72, 0.92);

  const launchDeckEl = worldEl.querySelector<HTMLElement>('[data-flight-anchor="launch"]');
  const launchDeck = launchDeckEl
    ? centerRelativeTo(launchDeckEl, rect)
    : { x: isCompact ? width * 0.5 : width * 0.68, y: inverted ? height - 180 : 420 };
  const launchPt: Point = {
    x: launchDeck.x,
    y: launchDeck.y - ROCKET_SKID_OFFSET * heroScale,
  };

  const dockDeckEl = worldEl.querySelector<HTMLElement>('[data-flight-anchor="dock"]');
  const dockDeck = dockDeckEl
    ? centerRelativeTo(dockDeckEl, rect)
    : { x: width * 0.5, y: inverted ? 560 : height - 260 };
  const dockPt: Point = {
    x: dockDeck.x,
    y: dockDeck.y - ROCKET_SKID_OFFSET * dockScale,
  };

  const zenithEl = worldEl.querySelector<HTMLElement>('.rj-station-zenith');
  const zenithBottomY = zenithEl
    ? Math.max(0, zenithEl.getBoundingClientRect().bottom - rect.top)
    : Math.min(height, window.innerHeight || 900);
  const stationBaseY = stationWrap
    ? Math.max(dockDeck.y + 12, stationWrap.getBoundingClientRect().bottom - rect.top - 10)
    : zenithBottomY - 24;
  const exitPt: Point = inverted ? { x: dockPt.x, y: stationBaseY } : dockPt;

  const obstacleAnchors = Array.from(
    worldEl.querySelectorAll<HTMLElement>('[data-flight-anchor^="problem-"]'),
  );
  const obstaclePts = obstacleAnchors
    .map((el) => visibleAnchorPoint(el, rect))
    .filter((pt): pt is Point => pt !== null);

  const desktopCapPts = isCompact
    ? []
    : [
        visibleAnchorPoint(
          worldEl.querySelector<HTMLElement>('[data-flight-anchor="cap-entry"]'),
          rect,
        ),
        visibleAnchorPoint(
          worldEl.querySelector<HTMLElement>('[data-flight-anchor="cap-mid"]'),
          rect,
        ),
        visibleAnchorPoint(
          worldEl.querySelector<HTMLElement>('[data-flight-anchor="cap-exit"]'),
          rect,
        ),
      ].filter((pt): pt is Point => pt !== null);

  const checkpointNodes = Array.from(
    worldEl.querySelectorAll<HTMLElement>('[data-checkpoint-node]'),
  );
  const checkpointPts = checkpointNodes.map((el) => centerRelativeTo(el, rect));

  const dir = inverted ? -1 : 1;
  const firstProblemY = obstaclePts[0]?.y ?? launchPt.y + dir * 480;
  const compactClearWaypoints: Point[] =
    isCompact && inverted
      ? [
          { x: 7, y: launchPt.y - 135 },
          { x: 7, y: Math.max(firstProblemY + 120, launchPt.y - 460) },
        ]
      : [];

  const rawPoints: Point[] = [
    launchPt,
    { x: launchPt.x, y: launchPt.y + dir * (isCompact ? 56 : 128) },
    ...compactClearWaypoints,
    ...obstaclePts,
    ...desktopCapPts,
    ...checkpointPts,
    { x: exitPt.x, y: exitPt.y - dir * (isCompact ? 84 : 128) },
    exitPt,
  ];

  // Clamp horizontal coordinate cleanly (preserving mobile left/right rail switches) and stay monotonic
  const ordered: Point[] = [];
  for (let i = 0; i < rawPoints.length; i += 1) {
    const pt = rawPoints[i];
    if (!pt) continue;
    const x = clamp(pt.x, isCompact ? 7 : 56, width - (isCompact ? 7 : 56));
    const prev = ordered[ordered.length - 1];
    let y = pt.y;
    if (prev) {
      y = inverted ? Math.min(prev.y - 24, y) : Math.max(prev.y + 24, y);
    }
    ordered.push({ x, y });
  }
  // Keep final flight-path anchor aligned with the station base (or dock in static mode)
  if (ordered.length > 0) {
    ordered[ordered.length - 1] = exitPt;
  }

  const d = buildSmoothVerticalSpline(ordered, isCompact ? 0.36 : 0.28);
  svgEl.setAttribute('viewBox', `0 0 ${Math.round(width)} ${Math.round(height)}`);
  measurePath.setAttribute('d', d);
  const totalLength = measurePath.getTotalLength();

  const samples: PathSample[] = [];
  for (let i = 0; i <= SAMPLE_COUNT; i += 1) {
    const len = (totalLength * i) / SAMPLE_COUNT;
    const pt = measurePath.getPointAtLength(len);
    samples.push({ len, x: pt.x, y: pt.y });
  }

  // Enforce strict vertical monotonicity for exact binary-search lookup
  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1];
    const curr = samples[i];
    if (!prev || !curr) continue;
    curr.y = inverted ? Math.min(curr.y, prev.y) : Math.max(curr.y, prev.y);
  }

  const obstacleItems = Array.from(worldEl.querySelectorAll<HTMLElement>('[data-obstacle-item]'));
  const obstacleYs = obstacleItems.map((el) => centerRelativeTo(el, rect).y);
  const checkpointYs = checkpointPts.map((p) => p.y);

  return {
    d,
    width,
    height,
    totalLength,
    heroScale,
    cruiseScale,
    dockScale,
    launchPt,
    dockPt,
    exitPt,
    zenithBottomY,
    samples,
    obstacleYs,
    checkpointYs,
  };
}

/** Binary search on ascending path where samples[0].y >= samples[last].y. */
function findArcLengthForAscendingY(geo: FlightGeometry, targetY: number): number {
  const { samples, totalLength } = geo;
  const start = samples[0];
  const end = samples[samples.length - 1];
  if (!start || !end) return 0;
  if (targetY >= start.y) return 0;
  if (targetY <= end.y) return totalLength;

  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    const midSample = samples[mid];
    if (midSample && midSample.y >= targetY) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = samples[lo];
  const b = samples[hi];
  if (!a || !b) return 0;
  const span = a.y - b.y;
  const frac = span > 0.001 ? clamp((a.y - targetY) / span, 0, 1) : 0;
  return lerp(a.len, b.len, frac);
}

/** O(log N) cached path position & tangent lookup avoiding costly per-frame SVG getPointAtLength(). */
function samplePathAtLength(
  samples: readonly PathSample[],
  targetLen: number,
): { x: number; y: number; dx: number; dy: number } {
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (!first || !last) return { x: 0, y: 0, dx: 0, dy: -1 };
  if (targetLen <= first.len) {
    const next = samples[1] ?? last;
    return { x: first.x, y: first.y, dx: next.x - first.x, dy: next.y - first.y };
  }
  if (targetLen >= last.len) {
    const prev = samples[samples.length - 2] ?? first;
    return { x: last.x, y: last.y, dx: last.x - prev.x, dy: last.y - prev.y };
  }

  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    const midSample = samples[mid];
    if (midSample && midSample.len <= targetLen) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = samples[lo];
  const b = samples[hi];
  if (!a || !b) return { x: first.x, y: first.y, dx: 0, dy: -1 };
  const span = b.len - a.len;
  const frac = span > 0.0001 ? clamp((targetLen - a.len) / span, 0, 1) : 0;
  const prev = samples[Math.max(0, lo - 1)] ?? a;
  const next = samples[Math.min(samples.length - 1, hi + 1)] ?? b;
  return {
    x: lerp(a.x, b.x, frac),
    y: lerp(a.y, b.y, frac),
    dx: next.x - prev.x,
    dy: next.y - prev.y,
  };
}

interface UseStoryChoreographyOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  shellRef: RefObject<HTMLDivElement | null>;
  worldRef: RefObject<HTMLDivElement | null>;
  svgRef: RefObject<SVGSVGElement | null>;
  glowPathRef: RefObject<SVGPathElement | null>;
  activePathRef: RefObject<SVGPathElement | null>;
  corePathRef: RefObject<SVGPathElement | null>;
  ghostPathRef: RefObject<SVGPathElement | null>;
  rocketRef: RefObject<HTMLDivElement | null>;
  exhaustRef: RefObject<SVGGElement | null>;
  machConeRef: RefObject<SVGGElement | null>;
  admissionCopyRef: RefObject<HTMLDivElement | null>;
  altitudeValueRef: RefObject<HTMLOutputElement | null>;
  altitudeFillRef: RefObject<HTMLSpanElement | null>;
  onCheckpointChange: (index: number) => void;
  onProductZoneChange?: (active: boolean) => void;
  onStageChange?: (id: string) => void;
  onAutoGpaChange?: (gpa: number) => void;
}

export function useStoryChoreography({
  rootRef,
  shellRef,
  worldRef,
  svgRef,
  glowPathRef,
  activePathRef,
  corePathRef,
  ghostPathRef,
  rocketRef,
  exhaustRef,
  machConeRef,
  admissionCopyRef,
  altitudeValueRef,
  altitudeFillRef,
  onCheckpointChange,
  onProductZoneChange,
  onStageChange,
  onAutoGpaChange,
}: UseStoryChoreographyOptions): { scrollToSection: (id: string) => void } {
  const [reduced, setReduced] = useState(isReducedMotionOrJsdom);
  const checkpointCbRef = useRef(onCheckpointChange);
  checkpointCbRef.current = onCheckpointChange;
  const productZoneCbRef = useRef(onProductZoneChange);
  productZoneCbRef.current = onProductZoneChange;
  const stageCbRef = useRef(onStageChange);
  stageCbRef.current = onStageChange;
  const autoGpaCbRef = useRef(onAutoGpaChange);
  autoGpaCbRef.current = onAutoGpaChange;
  const lastIndexRef = useRef(-1);
  const lastZoneRef = useRef(false);
  const lastStageRef = useRef('opening');
  const lastAutoGpaRef = useRef(-1);
  const cancelNavScrollRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(isReducedMotionOrJsdom());
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  const animateWindowScroll = useCallback((targetY: number) => {
    cancelNavScrollRef.current?.();

    const startY = window.scrollY;
    const dist = Math.abs(targetY - startY);
    if (dist < 4) {
      window.scrollTo({ top: targetY, behavior: 'auto' });
      return;
    }

    const proxy = { y: startY };
    const duration = clamp(0.75 + dist / 3400, 0.85, 1.55);

    const abortOnUserInput = () => {
      cancelNavScrollRef.current?.();
    };

    const cleanup = () => {
      window.removeEventListener('wheel', abortOnUserInput);
      window.removeEventListener('touchstart', abortOnUserInput);
      window.removeEventListener('pointerdown', abortOnUserInput);
      window.removeEventListener('keydown', abortOnUserInput);
      gsap.killTweensOf(proxy);
      if (cancelNavScrollRef.current === cleanup) {
        cancelNavScrollRef.current = null;
      }
    };

    cancelNavScrollRef.current = cleanup;
    window.addEventListener('wheel', abortOnUserInput, { passive: true, once: true });
    window.addEventListener('touchstart', abortOnUserInput, { passive: true, once: true });
    window.addEventListener('pointerdown', abortOnUserInput, { passive: true, once: true });
    window.addEventListener('keydown', abortOnUserInput, { passive: true, once: true });

    gsap.to(proxy, {
      y: targetY,
      duration,
      ease: 'power2.inOut',
      onUpdate: () => {
        window.scrollTo(0, proxy.y);
      },
      onComplete: cleanup,
    });
  }, []);

  useEffect(() => () => cancelNavScrollRef.current?.(), []);

  const scrollToSection = useCallback(
    (id: string) => {
      if (typeof window === 'undefined') return;
      const targetEl = document.getElementById(id);
      if (!targetEl) return;

      const shellEl = shellRef.current;
      const worldEl = worldRef.current;
      if (reduced || !shellEl || !worldEl || shellEl.dataset.ascentMode !== 'inverted') {
        targetEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
        return;
      }

      const vh = window.innerHeight || 900;
      const worldHeight = Math.max(worldEl.offsetHeight, worldEl.scrollHeight, vh);
      const worldMaxAscent = Math.max(0, worldHeight - vh);
      const shellTop = shellEl.getBoundingClientRect().top + window.scrollY;

      if (id === 'opening') {
        animateWindowScroll(shellTop);
        return;
      }
      if (id === 'product-cta') {
        animateWindowScroll(shellTop + worldMaxAscent);
        return;
      }

      const worldRect = worldEl.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      // In inverted upward flow, section headings sit at the bottom entry of tall sections
      const prefersEntry = id === 'problem' || id === 'route-story';
      const anchorWorldY = prefersEntry
        ? targetRect.bottom - worldRect.top - vh * 0.42
        : targetRect.top - worldRect.top + targetRect.height / 2;
      const desiredScroll = clamp(worldMaxAscent - (anchorWorldY - vh * 0.5), 0, worldMaxAscent);
      animateWindowScroll(shellTop + desiredScroll);
    },
    [animateWindowScroll, reduced, shellRef, worldRef],
  );

  useEffect(() => {
    const root = rootRef.current;
    const shellEl = shellRef.current;
    const worldEl = worldRef.current;
    const svgEl = svgRef.current;
    const activePath = activePathRef.current;
    const corePath = corePathRef.current;
    const ghostPath = ghostPathRef.current;
    const glowPath = glowPathRef.current;
    const rocketEl = rocketRef.current;

    if (!root || !shellEl || !worldEl || !svgEl || !activePath) return;

    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {
      checkpointCbRef.current(0);
      return;
    }

    const obstacleItems = Array.from(worldEl.querySelectorAll<HTMLElement>('[data-obstacle-item]'));
    const obstacleArts = obstacleItems.map((el) =>
      el.querySelector<HTMLElement>('[data-obstacle-art]'),
    );
    const axisBars = Array.from(worldEl.querySelectorAll<HTMLElement>('[data-axis-fill]'));
    const upperArm = worldEl.querySelector<SVGGElement>('[data-gantry-arm="upper"]');
    const lowerArm = worldEl.querySelector<SVGGElement>('[data-gantry-arm="lower"]');
    const leftCloud = worldEl.querySelector<SVGGElement>('[data-launch-cloud="left"]');
    const rightCloud = worldEl.querySelector<SVGGElement>('[data-launch-cloud="right"]');
    const blastLeft = worldEl.querySelector<SVGGElement>('[data-blast-plume="left"]');
    const blastRight = worldEl.querySelector<SVGGElement>('[data-blast-plume="right"]');
    const shockInner = worldEl.querySelector<SVGGElement>('[data-liftoff-ring="inner"]');
    const shockOuter = worldEl.querySelector<SVGGElement>('[data-liftoff-ring="outer"]');
    const innerRing = worldEl.querySelector<SVGGElement>('[data-station-ring="inner"]');
    const outerRing = worldEl.querySelector<SVGGElement>('[data-station-ring="outer"]');
    const clampLeft = worldEl.querySelector<SVGGElement>('[data-dock-clamp="left"]');
    const clampRight = worldEl.querySelector<SVGGElement>('[data-dock-clamp="right"]');

    const skyGradient = shellEl.querySelector<HTMLDivElement>('[data-sky-layer="gradient"]');
    const skyArcs = shellEl.querySelector<SVGSVGElement>('[data-sky-layer="arcs"]');
    const skyStars = shellEl.querySelector<SVGSVGElement>('[data-sky-layer="stars"]');
    const skyClouds = shellEl.querySelector<SVGSVGElement>('[data-sky-layer="clouds"]');
    const skyStreaks = shellEl.querySelector<SVGSVGElement>('[data-sky-layer="streaks"]');

    const problemSection = worldEl.querySelector<HTMLElement>('#problem');
    const capSplitEl = worldEl.querySelector<HTMLElement>('.rj-capabilities-split');
    const routeSection = worldEl.querySelector<HTMLElement>('#route-story');
    const productZone = root.querySelector<HTMLElement>('#product-cta');

    const applyPathMarkup = (g: FlightGeometry, drawFull: boolean) => {
      if (ghostPath) ghostPath.setAttribute('d', g.d);
      for (const pathEl of [glowPath, activePath, corePath]) {
        if (!pathEl) continue;
        pathEl.setAttribute('d', g.d);
        pathEl.style.strokeDasharray = `${g.totalLength}`;
        if (drawFull) pathEl.style.strokeDashoffset = '0';
      }
    };

    if (reduced) {
      shellEl.dataset.ascentMode = 'static';
      shellEl.dataset.flightReady = 'true';
      shellEl.style.height = '';
      gsap.set(worldEl, { clearProps: 'transform' });
      if (admissionCopyRef.current) {
        admissionCopyRef.current.dataset.revealed = 'true';
        gsap.set(admissionCopyRef.current, { clearProps: 'transform,opacity,pointerEvents' });
      }
      const syncStatic = () => {
        const g = buildFlightGeometry(worldEl, svgEl, activePath, false);
        applyPathMarkup(g, true);
        if (rocketEl) {
          gsap.set(rocketEl, {
            x: g.launchPt.x - ROCKET_PIVOT_X,
            y: g.launchPt.y - ROCKET_PIVOT_Y,
            rotation: 0,
            scale: g.heroScale,
            opacity: 1,
          });
        }
        if (exhaustRef.current) {
          gsap.set(exhaustRef.current, { svgOrigin: '60 152', scaleY: 0.25, opacity: 0.24 });
        }
        if (machConeRef.current) {
          gsap.set(machConeRef.current, { opacity: 0 });
        }
        for (const item of obstacleItems) item.dataset.obstacleState = 'active';
        for (const art of obstacleArts) if (art) gsap.set(art, { clearProps: 'transform' });
        for (const bar of axisBars) gsap.set(bar, { scaleX: 1, transformOrigin: 'left center' });
        if (altitudeValueRef.current) altitudeValueRef.current.textContent = '0 км';
        if (altitudeFillRef.current) gsap.set(altitudeFillRef.current, { scaleY: 0 });
        checkpointCbRef.current(STORY_CHECKPOINTS.length - 1);
      };
      syncStatic();

      const syncZone = () => {
        if (!productZone) return;
        const inZone = productZone.getBoundingClientRect().top <= window.innerHeight * 0.65;
        if (lastZoneRef.current !== inZone) {
          lastZoneRef.current = inZone;
          productZoneCbRef.current?.(inZone);
        }
      };
      syncZone();
      window.addEventListener('scroll', syncZone, { passive: true });
      window.addEventListener('resize', syncStatic, { passive: true });
      return () => {
        window.removeEventListener('scroll', syncZone);
        window.removeEventListener('resize', syncStatic);
      };
    }

    // Inverted native downward-scroll ascent mode
    shellEl.dataset.ascentMode = 'inverted';
    shellEl.dataset.flightReady = 'true';

    let geo: FlightGeometry | null = null;
    let vh = window.innerHeight || 900;
    let worldMaxAscent = 1;
    let cachedShellTop = 0;
    let problemEntryY = 0;
    let capEntryY = 0;
    let capExitY = 0;
    let routeEntryY = 0;
    let axisBarBottomYs: number[] = [];
    let lastSmoothedScroll = 0;
    let admissionRevealed = false;

    const readRawScroll = () => clamp(window.scrollY - cachedShellTop, 0, worldMaxAscent);

    const renderAt = (scrollVal: number, velocityBoost: number) => {
      if (!geo || !rocketEl || geo.totalLength <= 0) return;
      const flightS = clamp(scrollVal, 0, worldMaxAscent);
      const p = worldMaxAscent > 0 ? flightS / worldMaxAscent : 0;
      const isCompact = geo.width < COMPACT_BREAKPOINT;

      // Move entire world strictly DOWNWARD 1:1 until station settles cleanly at bottom of viewport
      const worldY = -worldMaxAscent + flightS;
      gsap.set(worldEl, { y: worldY, force3D: true });

      const liftoffBand = isCompact ? 260 : 420;
      const liftEase = smoothstep(flightS / liftoffBand);

      // Phase 1: Steady cruise past Stage 10, then gentle smooth climb AFTER Stage 10 along the long
      //          trajectory line that connects directly to the station base before leaving the top edge.
      // Phase 2: While station is still above viewport, rocket switches offscreen to landed pose,
      //          then station + landed rocket descend together into the lower viewport.
      const sweetOffset = vh * (isCompact ? 0.6 : 0.56);
      const stage10Y = geo.checkpointYs[geo.checkpointYs.length - 1] ?? geo.exitPt.y + 420;
      const exitEnd = Math.max(120, worldMaxAscent - geo.exitPt.y - 36);
      const stage10PassedS = clamp(
        worldMaxAscent - (stage10Y - sweetOffset) + 120,
        0,
        Math.max(0, exitEnd - 220),
      );
      const exitStart = stage10PassedS;
      const exitT = smoothstep((flightS - exitStart) / Math.max(200, exitEnd - exitStart));
      const isLanded = flightS >= exitEnd;
      const stationDescentT = isLanded
        ? smoothstep((flightS - exitEnd) / Math.max(120, worldMaxAscent - exitEnd))
        : 0;

      // Phase 3: Trigger smooth CSS animation (independent of scroll steps) once station nears bottom
      if (admissionCopyRef.current) {
        if (!admissionRevealed && flightS >= worldMaxAscent - vh * 0.16) {
          admissionRevealed = true;
          admissionCopyRef.current.dataset.revealed = 'true';
        } else if (admissionRevealed && flightS < worldMaxAscent - vh * 0.42) {
          admissionRevealed = false;
          admissionCopyRef.current.dataset.revealed = 'false';
        }
      }

      // Track rocket along upward spline using cached O(log N) samples (zero SVG DOM reads)
      const visibleTopWorldY = -worldY;
      const sweetWorldY = visibleTopWorldY + sweetOffset;
      const cruiseY = lerp(geo.launchPt.y, sweetWorldY, liftEase);
      const targetY = isLanded
        ? geo.exitPt.y
        : clamp(lerp(cruiseY, geo.exitPt.y, exitT), geo.exitPt.y, geo.launchPt.y);

      const arcLen = isLanded ? geo.totalLength : findArcLengthForAscendingY(geo, targetY);
      const u = isLanded ? 1 : arcLen / geo.totalLength;
      const dashOffset = Math.max(0, geo.totalLength - arcLen);
      const offsetStr = `${dashOffset.toFixed(1)}`;
      activePath.style.strokeDashoffset = offsetStr;
      if (glowPath) glowPath.style.strokeDashoffset = offsetStr;
      if (corePath) corePath.style.strokeDashoffset = offsetStr;

      const sample = samplePathAtLength(geo.samples, arcLen);
      // Ascending tangent (dy < 0 => angle stays centered around 0 deg, nose ALWAYS UP)
      const rawAngle = (Math.atan2(sample.dy, sample.dx) * 180) / Math.PI + 90;
      const safeBank = clamp(rawAngle, -22, 22);
      const padLock = smoothstep(arcLen / 90);
      const exitLock = 1 - smoothstep((arcLen - (geo.totalLength - 120)) / 120);
      const angle = isLanded ? 0 : safeBank * padLock * exitLock;

      const scaleLift = lerp(geo.heroScale, geo.cruiseScale, smoothstep(flightS / 360));
      const scale = isLanded ? geo.dockScale : scaleLift;
      const gentleExitLift = isLanded ? 0 : -smoothstep((exitT - 0.52) / 0.48) * (vh * 0.26 + 130);

      gsap.set(rocketEl, {
        x: (isLanded ? geo.dockPt.x : sample.x) - ROCKET_PIVOT_X,
        y: (isLanded ? geo.dockPt.y : sample.y + gentleExitLift) - ROCKET_PIVOT_Y,
        rotation: angle,
        scale,
        opacity: 1,
        force3D: true,
      });

      // Scroll-driven exhaust plume: smooth surge on liftoff & gentle boost after stage 10; off once landed
      if (exhaustRef.current) {
        if (isLanded) {
          gsap.set(exhaustRef.current, {
            svgOrigin: '60 151',
            scaleY: 0,
            scaleX: 0.9,
            opacity: 0,
          });
        } else {
          const ignition = smoothstep(flightS / 48);
          const liftoffSurge = Math.sin(clamp(flightS / 460, 0, 1) * Math.PI) * 0.44;
          const exitSurge = Math.sin(exitT * Math.PI) * 0.34;
          const plumeY = clamp(
            lerp(0.08, 0.78 + liftoffSurge + exitSurge + velocityBoost * 0.82, ignition),
            0,
            1.58,
          );
          const plumeX = lerp(0.86, 1.08, clamp(ignition + velocityBoost * 0.45, 0, 1));
          const plumeOp = clamp(lerp(0.18, 0.98, ignition), 0, 1);
          gsap.set(exhaustRef.current, {
            svgOrigin: '60 151',
            scaleY: plumeY,
            scaleX: plumeX,
            opacity: plumeOp,
          });
        }
      }

      // Aerodynamic supersonic vapor chevron blooms briefly during brisk scroll flight
      if (machConeRef.current) {
        const inFlight = isLanded ? 0 : smoothstep(flightS / 180);
        const coneOp = clamp((velocityBoost - 0.08) * 1.55, 0, 0.86) * inFlight;
        gsap.set(machConeRef.current, {
          svgOrigin: '60 44',
          scale: 0.94 + velocityBoost * 0.14,
          opacity: coneOp,
        });
      }

      // Launchpad gantry umbilical arms, parting clouds, trench blast plumes & expanding shock rings
      const padT = smoothstep(flightS / 240);
      if (upperArm) gsap.set(upperArm, { svgOrigin: '174 225', rotation: -58 * padT });
      if (lowerArm) gsap.set(lowerArm, { svgOrigin: '174 313', rotation: -50 * padT });
      if (leftCloud) gsap.set(leftCloud, { x: -72 * padT, opacity: 1 - padT * 0.34 });
      if (rightCloud) gsap.set(rightCloud, { x: 72 * padT, opacity: 1 - padT * 0.34 });

      const blastT = clamp(flightS / 380, 0, 1);
      const blastOp = Math.sin(blastT * Math.PI);
      if (blastLeft) {
        gsap.set(blastLeft, {
          svgOrigin: '278 438',
          scaleX: 0.35 + blastT * 1.15,
          scaleY: 0.65 + blastT * 0.55,
          x: -blastT * 38,
          opacity: blastOp * 0.92,
        });
      }
      if (blastRight) {
        gsap.set(blastRight, {
          svgOrigin: '290 438',
          scaleX: 0.35 + blastT * 1.15,
          scaleY: 0.65 + blastT * 0.55,
          x: blastT * 38,
          opacity: blastOp * 0.92,
        });
      }
      if (shockInner) {
        gsap.set(shockInner, {
          svgOrigin: '284 422',
          scale: 0.5 + blastT * 1.65,
          opacity: blastOp * 0.72,
        });
      }
      if (shockOuter) {
        gsap.set(shockOuter, {
          svgOrigin: '284 422',
          scale: 0.6 + blastT * 1.95,
          opacity: blastOp * 0.48,
        });
      }

      // Station arrival rings & docking guide clamps already locked around the landed rocket
      if (innerRing) {
        gsap.set(innerRing, {
          svgOrigin: '440 176',
          scale: 0.86 + 0.14 * stationDescentT,
          opacity: 0.36 + 0.52 * stationDescentT,
        });
      }
      if (outerRing) {
        gsap.set(outerRing, {
          svgOrigin: '440 176',
          scale: 0.9 + 0.1 * stationDescentT,
          opacity: 0.24 + 0.4 * stationDescentT,
        });
      }
      if (clampLeft) gsap.set(clampLeft, { x: 0 });
      if (clampRight) gsap.set(clampRight, { x: 0 });

      // Multi-depth viewport sky parallax (all drift DOWNWARD as altitude climbs UP)
      if (skyGradient) {
        gsap.set(skyGradient, { yPercent: lerp(-75, 0, p), force3D: true });
      }
      if (skyArcs) {
        gsap.set(skyArcs, {
          y: lerp(-120, 140, p),
          rotation: lerp(-7, 7, p),
          transformOrigin: '50% 80%',
          force3D: true,
        });
      }
      if (skyStars) {
        gsap.set(skyStars, {
          y: lerp(-360, 220, p),
          opacity: lerp(0.32, 1, smoothstep(p / 0.58)),
          force3D: true,
        });
      }
      if (skyClouds) {
        const cloudFade = 1 - smoothstep((p - 0.3) / 0.28);
        gsap.set(skyClouds, {
          y: lerp(-240, 380, clamp(p / 0.62, 0, 1)),
          opacity: cloudFade * 0.92,
          force3D: true,
        });
      }
      if (skyStreaks) {
        const streakOffset = ((flightS * 0.55) % 260) - 180;
        const inFlight = smoothstep(flightS / 90) * (1 - stationDescentT);
        const streakOp = clamp((0.12 + velocityBoost * 1.15) * inFlight, 0, 0.82);
        gsap.set(skyStreaks, {
          y: streakOffset,
          scaleY: 0.75 + velocityBoost * 1.6,
          opacity: streakOp,
          transformOrigin: '50% 50%',
          force3D: true,
        });
      }

      // Scene 2 cosmic obstacles (rocket climbs UP so dist = oy - sample.y > 0 means obstacle passed below!)
      for (let i = 0; i < obstacleItems.length; i += 1) {
        const item = obstacleItems[i];
        const oy = geo.obstacleYs[i];
        if (!item || oy === undefined) continue;
        const dist = oy - sample.y;
        const nextState = dist < -150 ? 'upcoming' : dist <= 165 ? 'active' : 'cleared';
        if (item.dataset.obstacleState !== nextState) {
          item.dataset.obstacleState = nextState;
        }
        const art = obstacleArts[i];
        if (art) {
          const proximity = clamp(1 - Math.abs(dist) / 340, 0, 1);
          const sideDir = item.dataset.side === 'right' ? 1 : -1;
          const passedShift = dist > 0 ? smoothstep(dist / 260) * 18 * sideDir : 0;
          gsap.set(art, {
            x: sideDir * proximity * 28 + passedShift,
            rotation: sideDir * proximity * 7,
            scale: 0.96 + proximity * 0.08,
            force3D: true,
          });
        }
      }

      // Interest weight drafting bars expand using cached world coordinates (zero per-frame layout reflow)
      for (let i = 0; i < axisBars.length; i += 1) {
        const bar = axisBars[i];
        const barWorldBottom = axisBarBottomYs[i];
        if (!bar || barWorldBottom === undefined) continue;
        const barBottomViewportY = barWorldBottom + worldY;
        const barP = smoothstep((barBottomViewportY - vh * 0.08) / (vh * 0.42));
        gsap.set(bar, { scaleX: clamp(barP, 0.05, 1), transformOrigin: 'left center' });
      }

      // Auto-sweep GPA calculator smoothly from 3.00 -> 5.00 as rocket traverses #capabilities
      if (autoGpaCbRef.current && capEntryY > capExitY) {
        const rawCapP = clamp((capEntryY - sample.y) / Math.max(1, capEntryY - capExitY), 0, 1);
        const nextGpa = Number((3 + Math.round(smoothstep(rawCapP) * 40) * 0.05).toFixed(2));
        if (lastAutoGpaRef.current !== nextGpa) {
          lastAutoGpaRef.current = nextGpa;
          autoGpaCbRef.current(nextGpa);
        }
      }

      // Scene 3 active checkpoint locked directly to upward rocket world Y (smaller Y = higher stage)
      let activeIdx = 0;
      for (let i = 0; i < geo.checkpointYs.length; i += 1) {
        const cy = geo.checkpointYs[i];
        if (cy !== undefined && sample.y <= cy + 96) {
          activeIdx = i;
        }
      }
      if (lastIndexRef.current !== activeIdx) {
        lastIndexRef.current = activeIdx;
        checkpointCbRef.current(activeIdx);
      }

      // Altitude HUD direct DOM write (acceleration curve aligns ~100 km with Kármán Line, peaking at 500 km)
      if (altitudeValueRef.current) {
        const km = Math.round(Math.pow(clamp(u, 0, 1), 1.58) * MAX_ALTITUDE_KM);
        altitudeValueRef.current.textContent = `${km} км`;
      }
      if (altitudeFillRef.current) {
        gsap.set(altitudeFillRef.current, { scaleY: clamp(u, 0, 1), transformOrigin: '50% 100%' });
      }

      // Active navigation altitude phase
      const stageId =
        flightS >= worldMaxAscent - 80
          ? 'product-cta'
          : sample.y <= routeEntryY
            ? 'route-story'
            : sample.y <= problemEntryY
              ? 'problem'
              : 'opening';
      if (lastStageRef.current !== stageId) {
        lastStageRef.current = stageId;
        stageCbRef.current?.(stageId);
      }

      // Reveal sticky product header upon approaching the station zenith
      const inZone = flightS >= worldMaxAscent - vh * 0.42;
      if (lastZoneRef.current !== inZone) {
        lastZoneRef.current = inZone;
        productZoneCbRef.current?.(inZone);
      }
    };

    const scrollProxy = { s: 0 };
    const syncGeometry = () => {
      vh = window.innerHeight || 900;
      const worldHeight = Math.max(worldEl.offsetHeight, worldEl.scrollHeight, vh);
      worldMaxAscent = Math.max(1, worldHeight - vh);
      shellEl.style.height = `${Math.round(worldHeight)}px`;
      cachedShellTop = shellEl.getBoundingClientRect().top + window.scrollY;

      geo = buildFlightGeometry(worldEl, svgEl, activePath, true);
      applyPathMarkup(geo, false);

      const worldRect = worldEl.getBoundingClientRect();
      problemEntryY = problemSection
        ? problemSection.getBoundingClientRect().bottom - worldRect.top
        : geo.height * 0.82;
      if (capSplitEl) {
        const capRect = capSplitEl.getBoundingClientRect();
        capEntryY = capRect.bottom - worldRect.top + 32;
        capExitY = capRect.top - worldRect.top + 48;
      }
      routeEntryY = routeSection
        ? routeSection.getBoundingClientRect().bottom - worldRect.top
        : geo.height * 0.56;
      axisBarBottomYs = axisBars.map((bar) => bar.getBoundingClientRect().bottom - worldRect.top);

      for (const bar of axisBars) {
        bar.style.inlineSize = bar.dataset.axisFill ?? '80%';
      }

      const current = readRawScroll();
      scrollProxy.s = current;
      lastSmoothedScroll = current;
      renderAt(current, 0);
    };

    syncGeometry();

    const quickScroll = gsap.quickTo(scrollProxy, 's', {
      duration: 0.14,
      ease: 'power2.out',
      onUpdate: () => {
        const velocityBoost = clamp(Math.abs(scrollProxy.s - lastSmoothedScroll) / 48, 0, 0.72);
        lastSmoothedScroll = scrollProxy.s;
        renderAt(scrollProxy.s, velocityBoost);
      },
      onComplete: () => {
        lastSmoothedScroll = scrollProxy.s;
        renderAt(scrollProxy.s, 0);
      },
    });

    const handleScroll = () => {
      quickScroll(readRawScroll());
    };

    // Keep keyboard-focused controls inside the inverted world centered inside the sticky viewport
    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const r = target.getBoundingClientRect();
      if (r.top >= 72 && r.bottom <= vh - 24) return;
      const worldRect = worldEl.getBoundingClientRect();
      const targetWorldY = r.top - worldRect.top + r.height / 2;
      const shellTop = shellEl.getBoundingClientRect().top + window.scrollY;
      const desired = clamp(worldMaxAscent - (targetWorldY - vh * 0.5), 0, worldMaxAscent);
      window.scrollTo({ top: shellTop + desired, behavior: 'auto' });
    };

    let lastWidth = worldEl.clientWidth;
    let lastHeight = worldEl.offsetHeight;
    let resizeTimer: number | undefined;
    const scheduleRebuild = () => {
      if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const nextW = worldEl.clientWidth;
        const nextH = worldEl.offsetHeight;
        const nextVh = window.innerHeight || 900;
        if (Math.abs(nextW - lastWidth) < 2 && Math.abs(nextH - lastHeight) < 8 && nextVh === vh) {
          return;
        }
        lastWidth = nextW;
        lastHeight = nextH;
        syncGeometry();
      }, 100);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleRebuild) : null;
    resizeObserver?.observe(worldEl);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', scheduleRebuild, { passive: true });
    worldEl.addEventListener('focusin', handleFocusIn);

    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) syncGeometry();
    });

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', scheduleRebuild);
      worldEl.removeEventListener('focusin', handleFocusIn);
      gsap.killTweensOf(scrollProxy);
    };
  }, [
    rootRef,
    shellRef,
    worldRef,
    svgRef,
    glowPathRef,
    activePathRef,
    corePathRef,
    ghostPathRef,
    rocketRef,
    exhaustRef,
    machConeRef,
    admissionCopyRef,
    altitudeValueRef,
    altitudeFillRef,
    reduced,
  ]);

  return { scrollToSection };
}
