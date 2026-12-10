import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { STORY_CHECKPOINTS } from './storyData';

let registered = false;

function ensureScrollTrigger() {
  if (!registered && typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
    registered = true;
  }
}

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
  apexIndex: number;
  liftoffClearLen: number;
  dockFlareStartLen: number;
  samples: PathSample[];
  obstacleYs: number[];
  checkpointYs: number[];
}

const ROCKET_PIVOT_X = 60;
const ROCKET_PIVOT_Y = 96;
/** Vertical offset from pivot (y = 96) down to rocket skids / nozzle tip (y = 151). */
const ROCKET_SKID_OFFSET = 55;
const SAMPLE_COUNT = 520;
const COMPACT_BREAKPOINT = 900;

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

function normalizeAngle(deg: number): number {
  let a = ((((deg + 180) % 360) + 360) % 360) - 180;
  if (a <= -180) a += 360;
  return a;
}

function lerpAngleDeg(from: number, to: number, t: number): number {
  const delta = normalizeAngle(to - from);
  return from + delta * clamp(t, 0, 1);
}

function centerRelativeTo(el: HTMLElement, containerRect: DOMRect): Point {
  const r = el.getBoundingClientRect();
  return {
    x: r.left - containerRect.left + r.width / 2,
    y: r.top - containerRect.top + r.height / 2,
  };
}

function buildFlightGeometry(
  trackEl: HTMLElement,
  svgEl: SVGSVGElement,
  measurePath: SVGPathElement,
): FlightGeometry {
  const rect = trackEl.getBoundingClientRect();
  const width = Math.max(trackEl.clientWidth, rect.width, 1);
  const height = Math.max(trackEl.scrollHeight, rect.height, 1);
  const isCompact = width < COMPACT_BREAKPOINT;

  const padWrap = trackEl.querySelector<HTMLElement>('.rj-launchpad-stage');
  const padWidth = padWrap ? padWrap.getBoundingClientRect().width : isCompact ? 340 : 520;
  const heroScale = isCompact
    ? clamp((padWidth / 560) * 1.18, 0.72, 0.96)
    : clamp((padWidth / 560) * 1.32, 0.98, 1.34);
  const cruiseScale = isCompact ? 0.44 : 0.72;

  const stationWrap = trackEl.querySelector<HTMLElement>('.rj-station-stage');
  const stationWidth = stationWrap
    ? stationWrap.getBoundingClientRect().width
    : isCompact
      ? 358
      : 820;
  const dockScale = isCompact
    ? clamp((stationWidth / 880) * 0.96, 0.48, 0.68)
    : clamp((stationWidth / 880) * 0.98, 0.76, 0.98);

  const launchDeckEl = trackEl.querySelector<HTMLElement>('[data-flight-anchor="launch"]');
  const launchDeck = launchDeckEl
    ? centerRelativeTo(launchDeckEl, rect)
    : { x: isCompact ? width * 0.5 : width * 0.72, y: 420 };
  const launchPt: Point = {
    x: launchDeck.x,
    y: launchDeck.y - ROCKET_SKID_OFFSET * heroScale,
  };

  const dockDeckEl = trackEl.querySelector<HTMLElement>('[data-flight-anchor="dock"]');
  const dockDeck = dockDeckEl
    ? centerRelativeTo(dockDeckEl, rect)
    : { x: width * 0.5, y: height - 260 };
  const dockPt: Point = {
    x: dockDeck.x,
    y: dockDeck.y - ROCKET_SKID_OFFSET * dockScale,
  };

  const obstacleAnchors = Array.from(
    trackEl.querySelectorAll<HTMLElement>('[data-flight-anchor^="problem-"]'),
  );
  const obstaclePts = obstacleAnchors.map((el) => centerRelativeTo(el, rect));

  const capEntryEl = trackEl.querySelector<HTMLElement>('[data-flight-anchor="cap-entry"]');
  const capMidEl = trackEl.querySelector<HTMLElement>('[data-flight-anchor="cap-mid"]');
  const capExitEl = trackEl.querySelector<HTMLElement>('[data-flight-anchor="cap-exit"]');

  const checkpointNodes = Array.from(
    trackEl.querySelectorAll<HTMLElement>('[data-checkpoint-node]'),
  );
  const checkpointPts = checkpointNodes.map((el) => centerRelativeTo(el, rect));

  const heroSection = trackEl.querySelector<HTMLElement>('#opening');
  const heroBottomY = heroSection
    ? heroSection.getBoundingClientRect().bottom - rect.top
    : launchPt.y + 220;

  const segments: string[] = [`M ${launchPt.x.toFixed(1)} ${launchPt.y.toFixed(1)}`];

  // Segment 1: True vertical liftoff followed by graceful parabolic gravity-turn arc
  let cursor: Point;
  if (isCompact) {
    const apexY = Math.max(66, launchPt.y - 54);
    const turnX = Math.min(width - 24, launchPt.x + 62);
    const entryX = 28;
    const entryY = heroBottomY + 24;
    segments.push(
      `C ${launchPt.x.toFixed(1)} ${(launchPt.y - 34).toFixed(1)}, ${launchPt.x.toFixed(1)} ${(apexY + 14).toFixed(1)}, ${launchPt.x.toFixed(1)} ${apexY.toFixed(1)}`,
    );
    segments.push(
      `C ${(launchPt.x + 42).toFixed(1)} ${apexY.toFixed(1)}, ${turnX.toFixed(1)} ${(apexY + 34).toFixed(1)}, ${turnX.toFixed(1)} ${(launchPt.y + 42).toFixed(1)}`,
    );
    const midToRail = (launchPt.y + 42 + entryY) / 2;
    segments.push(
      `C ${turnX.toFixed(1)} ${midToRail.toFixed(1)}, ${entryX.toFixed(1)} ${midToRail.toFixed(1)}, ${entryX.toFixed(1)} ${entryY.toFixed(1)}`,
    );
    cursor = { x: entryX, y: entryY };
  } else {
    const climbHeight = clamp(launchPt.y - 96, 78, 128);
    const apexY = launchPt.y - climbHeight;
    const arcRightX = Math.min(width - 52, launchPt.x + Math.min(138, width * 0.11));
    const exitY = Math.max(launchPt.y + 92, heroBottomY - 12);
    segments.push(
      `C ${launchPt.x.toFixed(1)} ${(launchPt.y - climbHeight * 0.56).toFixed(1)}, ${launchPt.x.toFixed(1)} ${(apexY + climbHeight * 0.24).toFixed(1)}, ${launchPt.x.toFixed(1)} ${apexY.toFixed(1)}`,
    );
    segments.push(
      `C ${(launchPt.x + (arcRightX - launchPt.x) * 0.78).toFixed(1)} ${apexY.toFixed(1)}, ${arcRightX.toFixed(1)} ${(apexY + (exitY - apexY) * 0.34).toFixed(1)}, ${arcRightX.toFixed(1)} ${exitY.toFixed(1)}`,
    );
    cursor = { x: arcRightX, y: exitY };
  }

  // Ordered descending waypoints through Obstacles -> Capabilities edge -> 10 Route checkpoints -> Pre-dock -> Dock
  const waypoints: Point[] = [
    ...obstaclePts,
    ...(capEntryEl ? [centerRelativeTo(capEntryEl, rect)] : []),
    ...(capMidEl ? [centerRelativeTo(capMidEl, rect)] : []),
    ...(capExitEl ? [centerRelativeTo(capExitEl, rect)] : []),
    ...checkpointPts,
    { x: dockPt.x, y: Math.max(cursor.y + 60, dockPt.y - (isCompact ? 92 : 148)) },
    dockPt,
  ];

  for (const rawTarget of waypoints) {
    const target: Point = {
      x:
        isCompact && rawTarget !== dockPt
          ? clamp(rawTarget.x, 22, 42)
          : clamp(rawTarget.x, 42, width - 42),
      y: Math.max(cursor.y + 24, rawTarget.y),
    };
    const midY = cursor.y + (target.y - cursor.y) * 0.52;
    segments.push(
      `C ${cursor.x.toFixed(1)} ${midY.toFixed(1)}, ${target.x.toFixed(1)} ${midY.toFixed(1)}, ${target.x.toFixed(1)} ${target.y.toFixed(1)}`,
    );
    cursor = target;
  }

  const d = segments.join(' ');
  svgEl.setAttribute('viewBox', `0 0 ${Math.round(width)} ${Math.round(height)}`);
  measurePath.setAttribute('d', d);
  const totalLength = measurePath.getTotalLength();

  const samples: PathSample[] = [];
  let apexIndex = 0;
  let minY = Number.POSITIVE_INFINITY;
  for (let i = 0; i <= SAMPLE_COUNT; i += 1) {
    const len = (totalLength * i) / SAMPLE_COUNT;
    const pt = measurePath.getPointAtLength(len);
    samples.push({ len, x: pt.x, y: pt.y });
    if (i < SAMPLE_COUNT * 0.14 && pt.y < minY) {
      minY = pt.y;
      apexIndex = i;
    }
  }

  // Enforce non-decreasing y beyond the gravity-turn apex so binary search is strictly monotonic
  for (let i = apexIndex + 1; i < samples.length; i += 1) {
    const prev = samples[i - 1];
    const curr = samples[i];
    if (prev && curr && curr.y < prev.y) {
      curr.y = prev.y;
    }
  }

  const liftoffClearLen = clamp((samples[apexIndex]?.len ?? 110) * 2.1, 140, totalLength * 0.12);
  const dockFlareStartLen = Math.max(liftoffClearLen + 120, totalLength - (isCompact ? 200 : 290));

  const obstacleItems = Array.from(trackEl.querySelectorAll<HTMLElement>('[data-obstacle-item]'));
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
    apexIndex,
    liftoffClearLen,
    dockFlareStartLen,
    samples,
    obstacleYs,
    checkpointYs,
  };
}

function findArcLengthForY(geo: FlightGeometry, targetY: number): number {
  const { samples, apexIndex, totalLength } = geo;
  const start = samples[apexIndex];
  const end = samples[samples.length - 1];
  if (!start || !end) return 0;
  if (targetY <= start.y) return start.len;
  if (targetY >= end.y) return totalLength;

  let lo = apexIndex;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    const midSample = samples[mid];
    if (midSample && midSample.y <= targetY) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = samples[lo];
  const b = samples[hi];
  if (!a || !b) return 0;
  const span = b.y - a.y;
  const frac = span > 0.001 ? clamp((targetY - a.y) / span, 0, 1) : 0;
  return lerp(a.len, b.len, frac);
}

interface UseStoryChoreographyOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  trackRef: RefObject<HTMLDivElement | null>;
  svgRef: RefObject<SVGSVGElement | null>;
  glowPathRef: RefObject<SVGPathElement | null>;
  activePathRef: RefObject<SVGPathElement | null>;
  ghostPathRef: RefObject<SVGPathElement | null>;
  rocketRef: RefObject<HTMLDivElement | null>;
  exhaustRef: RefObject<SVGGElement | null>;
  onCheckpointChange: (index: number) => void;
  onProductZoneChange?: (active: boolean) => void;
}

export function useStoryChoreography({
  rootRef,
  trackRef,
  svgRef,
  glowPathRef,
  activePathRef,
  ghostPathRef,
  rocketRef,
  exhaustRef,
  onCheckpointChange,
  onProductZoneChange,
}: UseStoryChoreographyOptions) {
  const [reduced, setReduced] = useState(isReducedMotionOrJsdom);
  const checkpointCbRef = useRef(onCheckpointChange);
  checkpointCbRef.current = onCheckpointChange;
  const productZoneCbRef = useRef(onProductZoneChange);
  productZoneCbRef.current = onProductZoneChange;
  const lastIndexRef = useRef(-1);
  const lastZoneRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(isReducedMotionOrJsdom());
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const trackEl = trackRef.current;
    const svgEl = svgRef.current;
    const activePath = activePathRef.current;
    const ghostPath = ghostPathRef.current;
    const glowPath = glowPathRef.current;
    const rocketEl = rocketRef.current;

    if (!root || !trackEl || !svgEl || !activePath) return;

    ensureScrollTrigger();

    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {
      checkpointCbRef.current(0);
      return;
    }

    const obstacleItems = Array.from(trackEl.querySelectorAll<HTMLElement>('[data-obstacle-item]'));
    const obstacleArts = obstacleItems.map((el) =>
      el.querySelector<HTMLElement>('[data-obstacle-art]'),
    );
    const upperArm = trackEl.querySelector<SVGGElement>('[data-gantry-arm="upper"]');
    const lowerArm = trackEl.querySelector<SVGGElement>('[data-gantry-arm="lower"]');
    const leftCloud = trackEl.querySelector<SVGGElement>('[data-launch-cloud="left"]');
    const rightCloud = trackEl.querySelector<SVGGElement>('[data-launch-cloud="right"]');
    const innerRing = trackEl.querySelector<SVGGElement>('[data-station-ring="inner"]');
    const outerRing = trackEl.querySelector<SVGGElement>('[data-station-ring="outer"]');
    const productZone = root.querySelector<HTMLElement>('#product-cta');

    let geo: FlightGeometry | null = null;
    let lastRenderedLen = 0;

    const applyPaths = (g: FlightGeometry, drawFull: boolean) => {
      if (ghostPath) ghostPath.setAttribute('d', g.d);
      if (glowPath) {
        glowPath.setAttribute('d', g.d);
        glowPath.style.strokeDasharray = `${g.totalLength}`;
        if (drawFull) glowPath.style.strokeDashoffset = '0';
      }
      activePath.setAttribute('d', g.d);
      activePath.style.strokeDasharray = `${g.totalLength}`;
      if (drawFull) activePath.style.strokeDashoffset = '0';
    };

    const syncStaticReduced = () => {
      trackEl.dataset.flightReady = 'true';
      geo = buildFlightGeometry(trackEl, svgEl, activePath);
      applyPaths(geo, true);
      if (rocketEl) {
        gsap.set(rocketEl, {
          x: geo.launchPt.x - ROCKET_PIVOT_X,
          y: geo.launchPt.y - ROCKET_PIVOT_Y,
          rotation: 0,
          scale: geo.heroScale,
          opacity: 1,
        });
      }
      if (exhaustRef.current) {
        gsap.set(exhaustRef.current, { svgOrigin: '60 152', scaleY: 0.25, opacity: 0.22 });
      }
      for (const item of obstacleItems) {
        item.dataset.obstacleState = 'active';
      }
      for (const art of obstacleArts) {
        if (art) gsap.set(art, { clearProps: 'transform,opacity' });
      }
      checkpointCbRef.current(STORY_CHECKPOINTS.length - 1);
    };

    if (reduced) {
      syncStaticReduced();
      const zoneTrigger = productZone
        ? ScrollTrigger.create({
            trigger: productZone,
            start: 'top 65%',
            end: 'bottom bottom',
            onEnter: () => productZoneCbRef.current?.(true),
            onLeaveBack: () => productZoneCbRef.current?.(false),
          })
        : null;

      let resizeTimer: number | undefined;
      const ro =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => {
              if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
              resizeTimer = window.setTimeout(() => {
                syncStaticReduced();
                ScrollTrigger.refresh();
              }, 120);
            })
          : null;
      ro?.observe(trackEl);

      return () => {
        if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
        ro?.disconnect();
        zoneTrigger?.kill();
      };
    }

    const renderFlightAt = (arcLen: number, velocityBoost: number) => {
      if (!geo || !rocketEl || geo.totalLength <= 0) return;
      const len = clamp(arcLen, 0, geo.totalLength);
      const u = len / geo.totalLength;
      const dashOffset = Math.max(0, geo.totalLength - len);
      activePath.style.strokeDashoffset = `${dashOffset.toFixed(1)}`;
      if (glowPath) glowPath.style.strokeDashoffset = `${dashOffset.toFixed(1)}`;

      const pt = activePath.getPointAtLength(len);
      const delta = 3;
      const prevPt = activePath.getPointAtLength(Math.max(0, len - delta));
      const nextPt = activePath.getPointAtLength(Math.min(geo.totalLength, len + delta));
      const rawTangent =
        (Math.atan2(nextPt.y - prevPt.y, nextPt.x - prevPt.x) * 180) / Math.PI + 90;

      // Upright (0 deg) on pad -> smooth gravity-turn curve -> tangent tracking -> retro-landing flare back to 0 deg
      const launchBlend = smoothstep(len / Math.max(24, geo.liftoffClearLen * 0.22));
      let angle = lerpAngleDeg(0, rawTangent, launchBlend);
      const dockSpan = Math.max(40, geo.totalLength - geo.dockFlareStartLen);
      const dockT = smoothstep((len - geo.dockFlareStartLen) / dockSpan);
      if (dockT > 0) {
        const normalized = normalizeAngle(angle);
        const dockFrom = Math.abs(normalized) > 176 ? 176 : normalized;
        angle = lerpAngleDeg(dockFrom, 0, dockT);
      }

      // Scale transitions: commanding hero centerpiece -> agile orbital traveler -> balanced docked craft
      const shrinkT = smoothstep(len / Math.max(60, geo.liftoffClearLen * 1.45));
      const baseScale = lerp(geo.heroScale, geo.cruiseScale, shrinkT);
      const scale = lerp(baseScale, geo.dockScale, dockT);

      gsap.set(rocketEl, {
        x: pt.x - ROCKET_PIVOT_X,
        y: pt.y - ROCKET_PIVOT_Y,
        rotation: angle,
        scale,
        opacity: 1,
        force3D: true,
      });

      // Strictly scroll-linked exhaust length & intensity (no independent infinite loop)
      if (exhaustRef.current) {
        const ignition = smoothstep(len / 56);
        const liftoffSurge =
          Math.sin(clamp(len / (geo.liftoffClearLen * 1.6), 0, 1) * Math.PI) * 0.42;
        const brakingBurn = dockT > 0 && u < 0.992 ? Math.sin(dockT * Math.PI) * 0.34 : 0;
        const cutoff = 1 - smoothstep((u - 0.962) / 0.036);
        const baseScaleY = lerp(0.08, 0.72 + liftoffSurge + brakingBurn + velocityBoost, ignition);
        const plumeY = clamp(baseScaleY * cutoff, 0, 1.48);
        const plumeOpacity = clamp(lerp(0.14, 0.96, ignition) * cutoff, 0, 1);
        gsap.set(exhaustRef.current, {
          svgOrigin: '60 152',
          scaleY: plumeY,
          scaleX: lerp(0.84, 1.06, clamp(ignition + velocityBoost * 0.4, 0, 1)),
          opacity: plumeOpacity,
        });
      }

      // Launchpad articulated umbilical arms & parting horizon cloud shelves
      const padT = smoothstep(len / Math.max(48, geo.liftoffClearLen * 0.78));
      if (upperArm) gsap.set(upperArm, { svgOrigin: '174 225', rotation: -56 * padT });
      if (lowerArm) gsap.set(lowerArm, { svgOrigin: '174 313', rotation: -48 * padT });
      if (leftCloud) gsap.set(leftCloud, { x: -52 * padT, opacity: 1 - padT * 0.28 });
      if (rightCloud) gsap.set(rightCloud, { x: 52 * padT, opacity: 1 - padT * 0.28 });

      // Arrival beacon rings at GUAP Orbital University Station
      if (innerRing) {
        gsap.set(innerRing, {
          svgOrigin: '440 176',
          scale: 0.8 + 0.2 * dockT,
          opacity: 0.24 + 0.56 * dockT,
        });
      }
      if (outerRing) {
        gsap.set(outerRing, {
          svgOrigin: '440 176',
          scale: 0.88 + 0.12 * dockT,
          opacity: 0.16 + 0.42 * dockT,
        });
      }

      // Scene 2 cosmic obstacle state & gentle slipstream deflection
      for (let i = 0; i < obstacleItems.length; i += 1) {
        const item = obstacleItems[i];
        const oy = geo.obstacleYs[i];
        if (!item || oy === undefined) continue;
        const dist = pt.y - oy;
        const nextState = dist < -145 ? 'upcoming' : dist <= 165 ? 'active' : 'cleared';
        if (item.dataset.obstacleState !== nextState) {
          item.dataset.obstacleState = nextState;
        }
        const art = obstacleArts[i];
        if (art) {
          const proximity = clamp(1 - Math.abs(dist) / 340, 0, 1);
          const dir = item.dataset.side === 'right' ? 1 : -1;
          const passedShift = dist > 0 ? smoothstep(dist / 260) * 14 * dir : 0;
          gsap.set(art, {
            x: dir * proximity * 22 + passedShift,
            rotation: dir * proximity * 5.5,
            force3D: true,
          });
        }
      }

      // Scene 3 active checkpoint progression locked to real waypoint Y
      let activeIdx = 0;
      for (let i = 0; i < geo.checkpointYs.length; i += 1) {
        const cy = geo.checkpointYs[i];
        if (cy !== undefined && pt.y >= cy - 88) {
          activeIdx = i;
        }
      }
      if (lastIndexRef.current !== activeIdx) {
        lastIndexRef.current = activeIdx;
        checkpointCbRef.current(activeIdx);
      }

      // Scene 4 docking / product header transition synced cleanly
      if (productZone) {
        const productTop = productZone.getBoundingClientRect().top;
        const inZone = productTop <= window.innerHeight * 0.65;
        if (lastZoneRef.current !== inZone) {
          lastZoneRef.current = inZone;
          productZoneCbRef.current?.(inZone);
        }
      }
    };

    const computeTargetArcLength = (): number => {
      if (!geo) return 0;
      const trackTopDoc = trackEl.getBoundingClientRect().top + window.scrollY;
      const localScroll = Math.max(0, window.scrollY - trackTopDoc);
      const vh = window.innerHeight || 900;
      const isCompact = geo.width < COMPACT_BREAKPOINT;
      const liftoffScroll = isCompact ? 130 : 210;
      const apexSample = geo.samples[geo.apexIndex];
      const apexLen = apexSample?.len ?? 90;
      const apexY = apexSample?.y ?? geo.launchPt.y - 80;

      if (localScroll <= 1) return 0;
      if (localScroll < liftoffScroll) {
        const t = smoothstep(localScroll / liftoffScroll);
        return lerp(0, apexLen, t);
      }

      const dockScroll = Math.max(
        liftoffScroll + 120,
        geo.dockPt.y - vh * (isCompact ? 0.36 : 0.42),
      );
      const travelT = clamp((localScroll - liftoffScroll) / (dockScroll - liftoffScroll), 0, 1);
      const anchorBandY = localScroll + vh * (isCompact ? 0.38 : 0.44);
      const blendToBand = smoothstep((localScroll - liftoffScroll) / (isCompact ? 260 : 380));
      const trackedY = lerp(apexY, anchorBandY, blendToBand);
      const blendedY = lerp(trackedY, geo.dockPt.y, smoothstep((travelT - 0.86) / 0.14));
      return findArcLengthForY(geo, Math.min(blendedY, geo.dockPt.y));
    };

    const flightState = { len: 0 };
    const ctx = gsap.context(() => {
      trackEl.dataset.flightReady = 'true';
      geo = buildFlightGeometry(trackEl, svgEl, activePath);
      applyPaths(geo, false);
      const initialLen = computeTargetArcLength();
      flightState.len = initialLen;
      lastRenderedLen = initialLen;
      renderFlightAt(initialLen, 0);

      const scrubTo = gsap.quickTo(flightState, 'len', {
        duration: 0.16,
        ease: 'power2.out',
        onUpdate: () => {
          const speed = clamp(Math.abs(flightState.len - lastRenderedLen) / 36, 0, 0.54);
          lastRenderedLen = flightState.len;
          renderFlightAt(flightState.len, speed);
        },
        onComplete: () => {
          lastRenderedLen = flightState.len;
          renderFlightAt(flightState.len, 0);
        },
      });

      const syncFromScroll = () => {
        scrubTo(computeTargetArcLength());
      };

      ScrollTrigger.create({
        trigger: trackEl,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: syncFromScroll,
      });

      // Scroll-driven vertical parallax for quiet background planets, satellite, and clouds
      for (const node of root.querySelectorAll<Element>('[data-parallax-y]')) {
        const shift = Number((node as HTMLElement).dataset.parallaxY ?? 0);
        if (!shift) continue;
        gsap.fromTo(
          node,
          { y: -shift },
          {
            y: shift,
            ease: 'none',
            force3D: true,
            scrollTrigger: {
              trigger: node.closest('section') ?? trackEl,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.4,
            },
          },
        );
      }

      // Scroll-driven interest weight drafting bars (stage 03 & capabilities overview)
      for (const bar of root.querySelectorAll<HTMLElement>('[data-axis-fill]')) {
        const target = bar.dataset.axisFill ?? '80%';
        bar.style.inlineSize = target;
        gsap.fromTo(
          bar,
          { scaleX: 0, transformOrigin: 'left center', force3D: true },
          {
            scaleX: 1,
            ease: 'power2.out',
            force3D: true,
            scrollTrigger: {
              trigger: bar,
              start: 'top 92%',
              end: 'top 62%',
              scrub: 0.35,
            },
          },
        );
      }

      // Gentle reversible scroll reveal for editorial scene blocks (never fully invisible at rest)
      for (const block of root.querySelectorAll<HTMLElement>('[data-rj-reveal]')) {
        gsap.fromTo(
          block,
          { y: 20, opacity: 0.42, force3D: true },
          {
            y: 0,
            opacity: 1,
            ease: 'power2.out',
            force3D: true,
            scrollTrigger: {
              trigger: block,
              start: 'top 92%',
              end: 'top 64%',
              scrub: 0.35,
            },
          },
        );
      }

      // Ensure ScrollTrigger header toggle stays accurate on direct anchor jump
      if (productZone) {
        ScrollTrigger.create({
          trigger: productZone,
          start: 'top 65%',
          end: 'bottom bottom',
          onEnter: () => {
            if (!lastZoneRef.current) {
              lastZoneRef.current = true;
              productZoneCbRef.current?.(true);
            }
          },
          onLeaveBack: () => {
            if (lastZoneRef.current) {
              lastZoneRef.current = false;
              productZoneCbRef.current?.(false);
            }
          },
        });
      }

      // Keep progress crisp if a scroll event occurs right at page boundaries
      window.addEventListener('scroll', syncFromScroll, { passive: true });
      return () => {
        window.removeEventListener('scroll', syncFromScroll);
      };
    }, root);

    let lastWidth = trackEl.clientWidth;
    let lastHeight = trackEl.scrollHeight;
    let resizeTimer: number | undefined;
    const rebuild = () => {
      const nextGeo = buildFlightGeometry(trackEl, svgEl, activePath);
      geo = nextGeo;
      applyPaths(nextGeo, false);
      const nextLen = computeTargetArcLength();
      flightState.len = nextLen;
      lastRenderedLen = nextLen;
      renderFlightAt(nextLen, 0);
      ScrollTrigger.refresh();
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            const nextWidth = trackEl.clientWidth;
            const nextHeight = trackEl.scrollHeight;
            if (Math.abs(nextWidth - lastWidth) < 2 && Math.abs(nextHeight - lastHeight) < 8) {
              return;
            }
            lastWidth = nextWidth;
            lastHeight = nextHeight;
            if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(rebuild, 120);
          })
        : null;
    resizeObserver?.observe(trackEl);

    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) rebuild();
    });

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      ctx.revert();
    };
  }, [
    rootRef,
    trackRef,
    svgRef,
    glowPathRef,
    activePathRef,
    ghostPathRef,
    rocketRef,
    exhaustRef,
    reduced,
  ]);
}
