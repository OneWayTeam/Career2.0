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
const MAX_ALTITUDE_KM = 400;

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
    : { x: width * 0.5, y: inverted ? 240 : height - 260 };
  const dockPt: Point = {
    x: dockDeck.x,
    y: dockDeck.y - ROCKET_SKID_OFFSET * dockScale,
  };

  const obstacleAnchors = Array.from(
    worldEl.querySelectorAll<HTMLElement>('[data-flight-anchor^="problem-"]'),
  );
  const obstaclePts = obstacleAnchors.map((el) => centerRelativeTo(el, rect));

  const capEntryEl = worldEl.querySelector<HTMLElement>('[data-flight-anchor="cap-entry"]');
  const capMidEl = worldEl.querySelector<HTMLElement>('[data-flight-anchor="cap-mid"]');
  const capExitEl = worldEl.querySelector<HTMLElement>('[data-flight-anchor="cap-exit"]');

  const checkpointNodes = Array.from(
    worldEl.querySelectorAll<HTMLElement>('[data-checkpoint-node]'),
  );
  const checkpointPts = checkpointNodes.map((el) => centerRelativeTo(el, rect));

  const dir = inverted ? -1 : 1;
  const rawPoints: Point[] = [
    launchPt,
    { x: launchPt.x, y: launchPt.y + dir * (isCompact ? 76 : 128) },
    ...obstaclePts,
    ...(capEntryEl ? [centerRelativeTo(capEntryEl, rect)] : []),
    ...(capMidEl ? [centerRelativeTo(capMidEl, rect)] : []),
    ...(capExitEl ? [centerRelativeTo(capExitEl, rect)] : []),
    ...checkpointPts,
    { x: dockPt.x, y: dockPt.y - dir * (isCompact ? 88 : 138) },
    dockPt,
  ];

  // Clamp horizontal coordinate cleanly and keep vertical direction strictly monotonic
  const ordered: Point[] = [];
  for (let i = 0; i < rawPoints.length; i += 1) {
    const pt = rawPoints[i];
    if (!pt) continue;
    const isEndpoint = i <= 1 || i >= rawPoints.length - 2;
    const x =
      isCompact && !isEndpoint
        ? 28
        : clamp(pt.x, isCompact ? 24 : 56, width - (isCompact ? 24 : 56));
    const prev = ordered[ordered.length - 1];
    let y = pt.y;
    if (prev) {
      y = inverted ? Math.min(prev.y - 24, y) : Math.max(prev.y + 24, y);
    }
    ordered.push({ x, y });
  }
  // Keep final anchor glued strictly to exact docking berth center
  if (ordered.length > 0) {
    ordered[ordered.length - 1] = dockPt;
  }

  const d = buildSmoothVerticalSpline(ordered, isCompact ? 0.24 : 0.28);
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
}: UseStoryChoreographyOptions): { scrollToSection: (id: string) => void } {
  const [reduced, setReduced] = useState(isReducedMotionOrJsdom);
  const checkpointCbRef = useRef(onCheckpointChange);
  checkpointCbRef.current = onCheckpointChange;
  const productZoneCbRef = useRef(onProductZoneChange);
  productZoneCbRef.current = onProductZoneChange;
  const stageCbRef = useRef(onStageChange);
  stageCbRef.current = onStageChange;
  const lastIndexRef = useRef(-1);
  const lastZoneRef = useRef(false);
  const lastStageRef = useRef('opening');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(isReducedMotionOrJsdom());
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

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
      const maxAscent = Math.max(0, worldHeight - vh);
      const shellTop = shellEl.getBoundingClientRect().top + window.scrollY;

      if (id === 'opening') {
        window.scrollTo({ top: shellTop, behavior: 'smooth' });
        return;
      }
      if (id === 'product-cta') {
        window.scrollTo({ top: shellTop + maxAscent, behavior: 'smooth' });
        return;
      }

      const worldRect = worldEl.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      // In inverted upward flow, section headings sit at the bottom entry of tall sections
      const prefersEntry = id === 'problem' || id === 'route-story';
      const anchorWorldY = prefersEntry
        ? targetRect.bottom - worldRect.top - vh * 0.42
        : targetRect.top - worldRect.top + targetRect.height / 2;
      const desiredScroll = clamp(maxAscent - (anchorWorldY - vh * 0.5), 0, maxAscent);
      window.scrollTo({ top: shellTop + desiredScroll, behavior: 'smooth' });
    },
    [reduced, shellRef, worldRef],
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
    let maxAscent = 1;
    let problemEntryY = 0;
    let routeEntryY = 0;
    let lastSmoothedScroll = 0;

    const readRawScroll = () => {
      const shellTop = shellEl.getBoundingClientRect().top + window.scrollY;
      return clamp(window.scrollY - shellTop, 0, maxAscent);
    };

    const renderAt = (scrollVal: number, velocityBoost: number) => {
      if (!geo || !rocketEl || geo.totalLength <= 0) return;
      const s = clamp(scrollVal, 0, maxAscent);
      const p = maxAscent > 0 ? s / maxAscent : 0;
      const isCompact = geo.width < COMPACT_BREAKPOINT;

      // Move entire world strictly DOWNWARD 1:1 with downward scroll -> upward flight camera
      const worldY = -maxAscent + s;
      gsap.set(worldEl, { y: worldY, force3D: true });

      // Lock closing Scene 4 CTA overlay rigidly beneath the descending university station
      if (admissionCopyRef.current) {
        const revealP = smoothstep((s - (maxAscent - vh * 0.92)) / Math.max(120, vh * 0.28));
        gsap.set(admissionCopyRef.current, {
          y: worldY,
          opacity: revealP,
          pointerEvents: p > 0.86 ? 'auto' : 'none',
          force3D: true,
        });
      }

      // Track rocket horizontally along smooth upward spline, held in the lower-mid clear viewing band
      const visibleTopWorldY = -worldY;
      const sweetWorldY = visibleTopWorldY + vh * (isCompact ? 0.6 : 0.56);
      const liftoffBand = isCompact ? 260 : 420;
      const dockBand = isCompact ? 280 : 440;
      const liftEase = smoothstep(s / liftoffBand);
      const dockEase = smoothstep((s - (maxAscent - dockBand)) / dockBand);
      const cruiseY = lerp(geo.launchPt.y, sweetWorldY, liftEase);
      const targetY = clamp(lerp(cruiseY, geo.dockPt.y, dockEase), geo.dockPt.y, geo.launchPt.y);

      const arcLen = findArcLengthForAscendingY(geo, targetY);
      const u = arcLen / geo.totalLength;
      const dashOffset = Math.max(0, geo.totalLength - arcLen);
      const offsetStr = `${dashOffset.toFixed(1)}`;
      activePath.style.strokeDashoffset = offsetStr;
      if (glowPath) glowPath.style.strokeDashoffset = offsetStr;
      if (corePath) corePath.style.strokeDashoffset = offsetStr;

      const pt = activePath.getPointAtLength(arcLen);
      const delta = 6;
      const prevPt = activePath.getPointAtLength(Math.max(0, arcLen - delta));
      const nextPt = activePath.getPointAtLength(Math.min(geo.totalLength, arcLen + delta));
      // Ascending tangent (dy < 0 => angle stays centered around 0 deg, nose ALWAYS UP)
      const rawAngle = (Math.atan2(nextPt.y - prevPt.y, nextPt.x - prevPt.x) * 180) / Math.PI + 90;
      const safeBank = clamp(rawAngle, -22, 22);
      const padLock = smoothstep(arcLen / 90);
      const dockLock = 1 - smoothstep((arcLen - (geo.totalLength - 130)) / 130);
      const angle = safeBank * padLock * dockLock;

      const scaleLift = lerp(geo.heroScale, geo.cruiseScale, smoothstep(s / 360));
      const scale = lerp(scaleLift, geo.dockScale, dockEase);

      gsap.set(rocketEl, {
        x: pt.x - ROCKET_PIVOT_X,
        y: pt.y - ROCKET_PIVOT_Y,
        rotation: angle,
        scale,
        opacity: 1,
        force3D: true,
      });

      // Scroll-driven exhaust plume with strong ignition surge & velocity boost (0 idle drift)
      if (exhaustRef.current) {
        const ignition = smoothstep(s / 48);
        const liftoffSurge = Math.sin(clamp(s / 460, 0, 1) * Math.PI) * 0.44;
        const brakingBurn = dockEase > 0 && p < 0.996 ? Math.sin(dockEase * Math.PI) * 0.24 : 0;
        const cutoff = 1 - smoothstep((p - 0.972) / 0.026);
        const plumeY = clamp(
          lerp(0.08, 0.78 + liftoffSurge + brakingBurn + velocityBoost * 0.82, ignition) * cutoff,
          0,
          1.62,
        );
        const plumeX = lerp(0.86, 1.08, clamp(ignition + velocityBoost * 0.45, 0, 1));
        const plumeOp = clamp(lerp(0.18, 0.98, ignition) * cutoff, 0, 1);
        gsap.set(exhaustRef.current, {
          svgOrigin: '60 151',
          scaleY: plumeY,
          scaleX: plumeX,
          opacity: plumeOp,
        });
      }

      // Aerodynamic supersonic vapor chevron blooms briefly during brisk scroll flight
      if (machConeRef.current) {
        const inFlight = smoothstep(s / 180) * (1 - smoothstep((p - 0.88) / 0.1));
        const coneOp = clamp((velocityBoost - 0.08) * 1.55, 0, 0.86) * inFlight;
        gsap.set(machConeRef.current, {
          svgOrigin: '60 44',
          scale: 0.94 + velocityBoost * 0.14,
          opacity: coneOp,
        });
      }

      // Launchpad gantry umbilical arms, parting clouds, trench blast plumes & expanding shock rings
      const padT = smoothstep(s / 240);
      if (upperArm) gsap.set(upperArm, { svgOrigin: '174 225', rotation: -58 * padT });
      if (lowerArm) gsap.set(lowerArm, { svgOrigin: '174 313', rotation: -50 * padT });
      if (leftCloud) gsap.set(leftCloud, { x: -72 * padT, opacity: 1 - padT * 0.34 });
      if (rightCloud) gsap.set(rightCloud, { x: 72 * padT, opacity: 1 - padT * 0.34 });

      const blastT = clamp(s / 380, 0, 1);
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

      // Station arrival rings & docking guide clamps engaging softly at zenith touchdown
      if (innerRing) {
        gsap.set(innerRing, {
          svgOrigin: '440 176',
          scale: 0.76 + 0.24 * dockEase,
          opacity: 0.22 + 0.66 * dockEase,
        });
      }
      if (outerRing) {
        gsap.set(outerRing, {
          svgOrigin: '440 176',
          scale: 0.84 + 0.16 * dockEase,
          opacity: 0.14 + 0.5 * dockEase,
        });
      }
      if (clampLeft) gsap.set(clampLeft, { x: (1 - dockEase) * -8 });
      if (clampRight) gsap.set(clampRight, { x: (1 - dockEase) * 8 });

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
        const streakOffset = ((s * 0.55) % 260) - 180;
        const inFlight = smoothstep(s / 90) * (1 - smoothstep((p - 0.92) / 0.08));
        const streakOp = clamp((0.12 + velocityBoost * 1.15) * inFlight, 0, 0.82);
        gsap.set(skyStreaks, {
          y: streakOffset,
          scaleY: 0.75 + velocityBoost * 1.6,
          opacity: streakOp,
          transformOrigin: '50% 50%',
          force3D: true,
        });
      }

      // Scene 2 cosmic obstacles (rocket climbs UP so dist = oy - pt.y > 0 means obstacle passed below!)
      for (let i = 0; i < obstacleItems.length; i += 1) {
        const item = obstacleItems[i];
        const oy = geo.obstacleYs[i];
        if (!item || oy === undefined) continue;
        const dist = oy - pt.y;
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

      // Interest weight drafting bars expand smoothly as they enter the visible camera band
      for (const bar of axisBars) {
        const br = bar.getBoundingClientRect();
        const barP = smoothstep((br.bottom - vh * 0.08) / (vh * 0.42));
        gsap.set(bar, { scaleX: clamp(barP, 0.05, 1), transformOrigin: 'left center' });
      }

      // Scene 3 active checkpoint locked directly to upward rocket world Y (smaller Y = higher stage)
      let activeIdx = 0;
      for (let i = 0; i < geo.checkpointYs.length; i += 1) {
        const cy = geo.checkpointYs[i];
        if (cy !== undefined && pt.y <= cy + 96) {
          activeIdx = i;
        }
      }
      if (lastIndexRef.current !== activeIdx) {
        lastIndexRef.current = activeIdx;
        checkpointCbRef.current(activeIdx);
      }

      // Altitude HUD direct DOM write (acceleration curve aligns ~100 km with Kármán Line)
      if (altitudeValueRef.current) {
        const km = Math.round(Math.pow(clamp(u, 0, 1), 1.38) * MAX_ALTITUDE_KM);
        altitudeValueRef.current.textContent = `${km} км`;
      }
      if (altitudeFillRef.current) {
        gsap.set(altitudeFillRef.current, { scaleY: clamp(u, 0, 1), transformOrigin: '50% 100%' });
      }

      // Active navigation altitude phase
      const stageId =
        p >= 0.88
          ? 'product-cta'
          : pt.y <= routeEntryY
            ? 'route-story'
            : pt.y <= problemEntryY
              ? 'problem'
              : 'opening';
      if (lastStageRef.current !== stageId) {
        lastStageRef.current = stageId;
        stageCbRef.current?.(stageId);
      }

      // Reveal sticky product header upon approaching the station zenith
      const inZone = s >= maxAscent - vh * 0.42;
      if (lastZoneRef.current !== inZone) {
        lastZoneRef.current = inZone;
        productZoneCbRef.current?.(inZone);
      }
    };

    const scrollProxy = { s: 0 };
    const syncGeometry = () => {
      vh = window.innerHeight || 900;
      const worldHeight = Math.max(worldEl.offsetHeight, worldEl.scrollHeight, vh);
      maxAscent = Math.max(1, worldHeight - vh);
      shellEl.style.height = `${Math.round(worldHeight)}px`;

      geo = buildFlightGeometry(worldEl, svgEl, activePath, true);
      applyPathMarkup(geo, false);

      const worldRect = worldEl.getBoundingClientRect();
      problemEntryY = problemSection
        ? problemSection.getBoundingClientRect().bottom - worldRect.top
        : geo.height * 0.82;
      routeEntryY = routeSection
        ? routeSection.getBoundingClientRect().bottom - worldRect.top
        : geo.height * 0.56;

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
      const desired = clamp(maxAscent - (targetWorldY - vh * 0.5), 0, maxAscent);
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
