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

function buildRoutePath(container: HTMLElement): { d: string; width: number; height: number } {
  const rect = container.getBoundingClientRect();
  const width = Math.max(container.clientWidth, rect.width, 1);
  const height = Math.max(container.scrollHeight, rect.height, 1);
  const nodes = Array.from(container.querySelectorAll<HTMLElement>('[data-checkpoint-node]'));

  if (nodes.length === 0) {
    return { d: `M ${width / 2} 0 L ${width / 2} ${height}`, width, height };
  }

  const points = nodes.map((node) => {
    const r = node.getBoundingClientRect();
    return {
      x: r.left - rect.left + r.width / 2,
      y: r.top - rect.top + r.height / 2,
    };
  });

  const first = points[0];
  if (!first) return { d: '', width, height };

  const segments: string[] = [`M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`];
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    if (!prev || !curr) continue;
    const midY = (prev.y + curr.y) / 2;
    segments.push(
      `C ${prev.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`,
    );
  }

  return { d: segments.join(' '), width, height };
}

interface UseStoryChoreographyOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  routeRef: RefObject<HTMLDivElement | null>;
  svgRef: RefObject<SVGSVGElement | null>;
  glowPathRef: RefObject<SVGPathElement | null>;
  activePathRef: RefObject<SVGPathElement | null>;
  ghostPathRef: RefObject<SVGPathElement | null>;
  onCheckpointChange: (index: number) => void;
  onProductZoneChange?: (active: boolean) => void;
}

export function useStoryChoreography({
  rootRef,
  routeRef,
  svgRef,
  glowPathRef,
  activePathRef,
  ghostPathRef,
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
    const routeEl = routeRef.current;
    if (!root || !routeEl) return;

    ensureScrollTrigger();

    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {
      checkpointCbRef.current(0);
      return;
    }

    const syncGeometry = () => {
      const { d, width, height } = buildRoutePath(routeEl);
      if (svgRef.current) {
        svgRef.current.setAttribute('viewBox', `0 0 ${Math.round(width)} ${Math.round(height)}`);
      }
      if (ghostPathRef.current) {
        ghostPathRef.current.setAttribute('d', d);
      }
      if (glowPathRef.current) {
        glowPathRef.current.setAttribute('d', d);
      }
      if (activePathRef.current) {
        activePathRef.current.setAttribute('d', d);
        const total = activePathRef.current.getTotalLength();
        activePathRef.current.style.strokeDasharray = `${total}`;
        if (glowPathRef.current) {
          glowPathRef.current.style.strokeDasharray = `${total}`;
        }
        if (reduced) {
          activePathRef.current.style.strokeDashoffset = '0';
          if (glowPathRef.current) glowPathRef.current.style.strokeDashoffset = '0';
        }
        return total;
      }
      return 0;
    };

    let pathLength = syncGeometry();
    let lastWidth = routeEl.clientWidth;

    if (reduced) {
      checkpointCbRef.current(STORY_CHECKPOINTS.length - 1);
      const productZone = root.querySelector<HTMLElement>('.story-product-zone');
      const zoneTrigger = productZone
        ? ScrollTrigger.create({
            trigger: productZone,
            start: 'top 65%',
            end: 'bottom bottom',
            onEnter: () => productZoneCbRef.current?.(true),
            onLeaveBack: () => productZoneCbRef.current?.(false),
          })
        : null;
      return () => {
        zoneTrigger?.kill();
      };
    }

    const ctx = gsap.context(() => {
      // 1. Continuous tonal background transformation across all 6 stages
      const atmosphere = root.querySelector<HTMLElement>('.story-atmosphere');
      if (atmosphere) {
        gsap
          .timeline({
            scrollTrigger: {
              trigger: root,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.5,
            },
          })
          .to(atmosphere, {
            '--story-bg': '#0c1c38',
            '--story-glow-x': '76%',
            '--story-glow-y': '28%',
            '--story-glow-opacity': 0.52,
            duration: 0.25,
          })
          .to(atmosphere, {
            '--story-bg': '#102448',
            '--story-glow-x': '22%',
            '--story-glow-y': '50%',
            '--story-glow-opacity': 0.58,
            duration: 0.3,
          })
          .to(atmosphere, {
            '--story-bg': '#0a1934',
            '--story-glow-x': '62%',
            '--story-glow-y': '68%',
            '--story-glow-opacity': 0.48,
            duration: 0.25,
          })
          .to(atmosphere, {
            '--story-bg': '#071226',
            '--story-glow-x': '50%',
            '--story-glow-y': '44%',
            '--story-glow-opacity': 0.36,
            duration: 0.2,
          });
      }

      // 2. Stage 1 Asymmetric Hero entrance & split scroll-out
      const opening = root.querySelector<HTMLElement>('.story-opening');
      const openingBg = root.querySelector<HTMLElement>('.story-opening-photo');
      const heroLines = root.querySelectorAll<HTMLElement>('.story-line-inner');
      const openingFade = root.querySelectorAll<HTMLElement>('.story-opening-fade');
      const heroDisplay = root.querySelector<HTMLElement>('.story-hero-display');
      const heroWeight = root.querySelector<HTMLElement>('.story-hero-counterweight');
      const heroOrbit = root.querySelector<HTMLElement>('.story-hero-orbit');

      if (openingBg) {
        gsap.fromTo(
          openingBg,
          { scale: 1.09, force3D: true },
          { scale: 1, duration: 1.35, ease: 'power3.out', force3D: true, overwrite: 'auto' },
        );
      }

      if (heroLines.length > 0) {
        gsap.fromTo(
          heroLines,
          { yPercent: 110, force3D: true },
          {
            yPercent: 0,
            duration: 0.9,
            stagger: 0.11,
            ease: 'power3.out',
            force3D: true,
          },
        );
      }

      if (openingFade.length > 0) {
        gsap.fromTo(
          openingFade,
          { y: 18, opacity: 0.15, force3D: true },
          {
            y: 0,
            opacity: 1,
            stagger: 0.14,
            delay: 0.2,
            duration: 0.8,
            ease: 'power2.out',
            force3D: true,
          },
        );
      }

      if (opening && openingBg) {
        gsap.to(openingBg, {
          yPercent: 14,
          scale: 1.1,
          force3D: true,
          ease: 'none',
          scrollTrigger: {
            trigger: opening,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.55,
          },
        });
      }

      if (opening && heroDisplay) {
        gsap.to(heroDisplay, {
          x: -44,
          yPercent: -18,
          opacity: 0.1,
          force3D: true,
          ease: 'none',
          scrollTrigger: {
            trigger: opening,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.55,
          },
        });
      }

      if (opening && heroWeight) {
        gsap.to(heroWeight, {
          x: 40,
          yPercent: -12,
          opacity: 0.08,
          force3D: true,
          ease: 'none',
          scrollTrigger: {
            trigger: opening,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.55,
          },
        });
      }

      if (opening && heroOrbit) {
        gsap.to(heroOrbit, {
          rotation: 120,
          scale: 1.15,
          force3D: true,
          ease: 'none',
          scrollTrigger: {
            trigger: opening,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.55,
          },
        });
      }

      // 3. Stage 2-4 Scroll enter -> hold -> exit lifecycles
      for (const el of root.querySelectorAll<HTMLElement>('[data-scene-enter]')) {
        const dir = el.dataset.sceneEnter;
        const fromVars: gsap.TweenVars =
          dir === 'left'
            ? { x: -38, y: 12, opacity: 0.12, force3D: true }
            : dir === 'right'
              ? { x: 38, y: 12, opacity: 0.12, force3D: true }
              : { y: 36, opacity: 0.15, force3D: true };

        gsap
          .timeline({
            scrollTrigger: {
              trigger: el,
              start: 'top 92%',
              end: 'bottom 12%',
              scrub: 0.55,
            },
          })
          .fromTo(el, fromVars, { x: 0, y: 0, opacity: 1, duration: 0.34, ease: 'power2.out' })
          .to(el, { y: 0, opacity: 1, duration: 0.36 })
          .to(el, { y: -18, opacity: 0.38, duration: 0.3, ease: 'power1.in' });
      }

      const compass = root.querySelector<HTMLElement>('.story-cap-compass');
      if (compass) {
        gsap.fromTo(
          compass,
          { rotation: -24, scale: 0.92, force3D: true },
          {
            rotation: 48,
            scale: 1.04,
            force3D: true,
            ease: 'none',
            scrollTrigger: {
              trigger: compass,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.55,
            },
          },
        );
      }

      // 4. Mask clip-path + single-controller image transform across ALL story figures
      for (const mask of root.querySelectorAll<HTMLElement>('[data-story-mask]')) {
        const mode = mask.dataset.storyMask;
        const fromClip =
          mode === 'arch'
            ? 'inset(12% 6% 10% 6% round 120px 120px 20px 20px)'
            : mode === 'diagonal'
              ? 'polygon(0 12%, 100% 0%, 100% 88%, 0% 100%)'
              : 'inset(10% 3% 10% 3% round 24px)';

        const toClip =
          mode === 'diagonal'
            ? 'polygon(0 0%, 100% 0%, 100% 100%, 0% 100%)'
            : 'inset(0% 0% 0% 0% round 24px)';

        gsap.fromTo(
          mask,
          { clipPath: fromClip },
          {
            clipPath: toClip,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: mask,
              start: 'top 92%',
              end: 'top 46%',
              scrub: 0.55,
            },
          },
        );

        const img = mask.querySelector<HTMLElement>('img');
        if (img) {
          gsap.fromTo(
            img,
            { scale: 1.09, yPercent: -4, force3D: true },
            {
              scale: 1,
              yPercent: 4,
              force3D: true,
              ease: 'none',
              scrollTrigger: {
                trigger: mask,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.55,
              },
            },
          );
        }
      }

      // 5. Stage 5: SVG route line drawing through the 10 checkpoints
      const drawTargets = [activePathRef.current, glowPathRef.current].filter(
        (el): el is SVGPathElement => Boolean(el),
      );
      if (drawTargets.length > 0 && pathLength > 0) {
        gsap.fromTo(
          drawTargets,
          { strokeDashoffset: pathLength },
          {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: routeEl,
              start: 'top 58%',
              end: 'bottom 58%',
              scrub: 0.35,
              onUpdate: (self) => {
                const idx = Math.min(
                  STORY_CHECKPOINTS.length - 1,
                  Math.max(0, Math.round(self.progress * (STORY_CHECKPOINTS.length - 0.3))),
                );
                if (lastIndexRef.current !== idx) {
                  lastIndexRef.current = idx;
                  checkpointCbRef.current(idx);
                }
              },
            },
          },
        );
      }

      for (const bar of root.querySelectorAll<HTMLElement>('[data-axis-fill]')) {
        const target = bar.dataset.axisFill ?? '80%';
        gsap.fromTo(
          bar,
          { scaleX: 0, transformOrigin: 'left center', force3D: true },
          {
            scaleX: 1,
            force3D: true,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: bar,
              start: 'top 90%',
              end: 'top 56%',
              scrub: 0.45,
            },
          },
        );
        bar.style.inlineSize = target;
      }

      const checkpoints = root.querySelectorAll<HTMLElement>('.story-checkpoint');
      for (const checkpoint of checkpoints) {
        const isCenter = checkpoint.dataset.kind === 'culmination';
        const body = checkpoint.querySelector<HTMLElement>('.story-checkpoint-body');
        if (body && !isCenter) {
          const offset = checkpoint.dataset.align === 'left' ? -24 : 24;
          gsap
            .timeline({
              scrollTrigger: {
                trigger: checkpoint,
                start: 'top 92%',
                end: 'bottom 14%',
                scrub: 0.5,
              },
            })
            .fromTo(
              body,
              { x: offset, y: 22, opacity: 0.16, force3D: true },
              { x: 0, y: 0, opacity: 1, duration: 0.35, ease: 'power2.out' },
            )
            .to(body, { y: 0, opacity: 1, duration: 0.35 })
            .to(body, { y: -14, opacity: 0.42, duration: 0.3, ease: 'power1.in' });
        }
      }

      const culminationFrame = root.querySelector<HTMLElement>('.story-culmination-portal');
      if (culminationFrame) {
        gsap.fromTo(
          culminationFrame,
          { clipPath: 'inset(12% 14% 12% 14% round 160px)' },
          {
            clipPath: 'inset(0% 0% 0% 0% round 24px)',
            ease: 'power2.out',
            scrollTrigger: {
              trigger: culminationFrame,
              start: 'top 92%',
              end: 'top 40%',
              scrub: 0.55,
            },
          },
        );
        const culminationImg = culminationFrame.querySelector<HTMLElement>('img');
        if (culminationImg) {
          gsap.fromTo(
            culminationImg,
            { scale: 1.08, force3D: true },
            {
              scale: 1,
              force3D: true,
              ease: 'none',
              scrollTrigger: {
                trigger: culminationFrame,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.55,
              },
            },
          );
        }
      }

      // Stage 6: Transition from admission story into regular site header, CTA and footer
      const productZone = root.querySelector<HTMLElement>('.story-product-zone');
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

      const finale = root.querySelector<HTMLElement>('.story-finale-inner');
      if (finale) {
        gsap.fromTo(
          finale,
          { y: 28, opacity: 0.35, force3D: true },
          {
            y: 0,
            opacity: 1,
            force3D: true,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: finale,
              start: 'top 90%',
              end: 'top 50%',
              scrub: 0.5,
            },
          },
        );
      }
    }, root);

    let resizeTimer: number | undefined;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            const nextWidth = routeEl.clientWidth;
            if (Math.abs(nextWidth - lastWidth) < 2) return;
            lastWidth = nextWidth;
            if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(() => {
              pathLength = syncGeometry();
              ScrollTrigger.refresh();
            }, 120);
          })
        : null;
    resizeObserver?.observe(routeEl);

    return () => {
      if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      ctx.revert();
    };
  }, [rootRef, routeRef, svgRef, glowPathRef, activePathRef, ghostPathRef, reduced]);
}
