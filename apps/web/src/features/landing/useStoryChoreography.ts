import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type RefObject, useEffect, useState } from 'react';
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
  activePathRef: RefObject<SVGPathElement | null>;
  ghostPathRef: RefObject<SVGPathElement | null>;
  onCheckpointChange: (index: number, progress: number) => void;
}

export function useStoryChoreography({
  rootRef,
  routeRef,
  svgRef,
  activePathRef,
  ghostPathRef,
  onCheckpointChange,
}: UseStoryChoreographyOptions) {
  const [reduced, setReduced] = useState(isReducedMotionOrJsdom);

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
      onCheckpointChange(0, 0);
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
      if (activePathRef.current) {
        activePathRef.current.setAttribute('d', d);
        const total = activePathRef.current.getTotalLength();
        activePathRef.current.style.strokeDasharray = `${total}`;
        if (reduced) {
          activePathRef.current.style.strokeDashoffset = '0';
        }
        return total;
      }
      return 0;
    };

    let pathLength = syncGeometry();

    if (reduced) {
      onCheckpointChange(STORY_CHECKPOINTS.length - 1, 1);
      return;
    }

    const ctx = gsap.context(() => {
      // 1. Continuous ambient atmosphere shift across the full story height
      const atmosphere = root.querySelector<HTMLElement>('.story-atmosphere');
      if (atmosphere) {
        gsap
          .timeline({
            scrollTrigger: {
              trigger: root,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.4,
            },
          })
          .to(atmosphere, {
            '--story-bg': '#0b1933',
            '--story-glow-x': '72%',
            '--story-glow-y': '28%',
            '--story-glow-opacity': 0.52,
            duration: 0.3,
          })
          .to(atmosphere, {
            '--story-bg': '#0e2246',
            '--story-glow-x': '24%',
            '--story-glow-y': '54%',
            '--story-glow-opacity': 0.6,
            duration: 0.35,
          })
          .to(atmosphere, {
            '--story-bg': '#07142b',
            '--story-glow-x': '50%',
            '--story-glow-y': '74%',
            '--story-glow-opacity': 0.48,
            duration: 0.35,
          });
      }

      // 2. Act I: Opening image parallax & typography scroll-out glide
      const opening = root.querySelector<HTMLElement>('.story-opening');
      const openingBg = root.querySelector<HTMLElement>('.story-opening-photo');
      const openingCopy = root.querySelector<HTMLElement>('.story-opening-copy');
      const openingItems = root.querySelectorAll<HTMLElement>('.story-opening-rise');

      if (openingBg) {
        gsap.fromTo(
          openingBg,
          { scale: 1.09 },
          { scale: 1, duration: 1.3, ease: 'power3.out', overwrite: 'auto' },
        );
      }

      if (openingItems.length > 0) {
        gsap.fromTo(
          openingItems,
          { y: 18, opacity: 0.9 },
          {
            y: 0,
            opacity: 1,
            stagger: 0.09,
            duration: 0.75,
            ease: 'power3.out',
            clearProps: 'transform',
          },
        );
      }

      if (opening && openingBg) {
        gsap.to(openingBg, {
          yPercent: 18,
          scale: 1.12,
          ease: 'none',
          scrollTrigger: {
            trigger: opening,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      if (opening && openingCopy) {
        gsap.to(openingCopy, {
          yPercent: -14,
          opacity: 0.25,
          ease: 'none',
          scrollTrigger: {
            trigger: opening,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      // 3. Act II: SVG route line stroke-dashoffset drawn by real scroll
      if (activePathRef.current && pathLength > 0) {
        gsap.fromTo(
          activePathRef.current,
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
                onCheckpointChange(idx, self.progress);
              },
            },
          },
        );
      }

      // Progressive arrival & mask choreography per checkpoint
      const checkpoints = root.querySelectorAll<HTMLElement>('.story-checkpoint');
      for (const checkpoint of checkpoints) {
        const isCenter = checkpoint.dataset.kind === 'culmination';
        const body = checkpoint.querySelector<HTMLElement>('.story-checkpoint-body');
        if (body && !isCenter) {
          gsap.fromTo(
            body,
            { y: 28, opacity: 0.28 },
            {
              y: 0,
              opacity: 1,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: checkpoint,
                start: 'top 90%',
                end: 'top 54%',
                scrub: 0.45,
              },
            },
          );
        }

        const mask = checkpoint.querySelector<HTMLElement>('[data-story-mask]');
        if (mask) {
          const fromClip =
            mask.dataset.storyMask === 'arch'
              ? 'inset(14% 8% 12% 8% round 140px 140px 20px 20px)'
              : mask.dataset.storyMask === 'diagonal'
                ? 'polygon(0 14%, 100% 0%, 100% 86%, 0% 100%)'
                : 'inset(12% 4% 12% 4% round 28px)';

          const toClip =
            mask.dataset.storyMask === 'diagonal'
              ? 'polygon(0 0%, 100% 0%, 100% 100%, 0% 100%)'
              : 'inset(0% 0% 0% 0% round 24px)';

          gsap.fromTo(
            mask,
            { clipPath: fromClip, scale: 0.96 },
            {
              clipPath: toClip,
              scale: 1,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: checkpoint,
                start: 'top 92%',
                end: 'top 46%',
                scrub: 0.55,
              },
            },
          );
        }

        const img = checkpoint.querySelector<HTMLElement>('.story-masked-media img');
        if (img) {
          gsap.fromTo(
            img,
            { scale: 1.12 },
            {
              scale: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: checkpoint,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
              },
            },
          );
        }
      }

      // Culmination checkpoint 10 iris expansion into university atrium
      const culminationFrame = root.querySelector<HTMLElement>('.story-culmination-portal');
      if (culminationFrame) {
        gsap.fromTo(
          culminationFrame,
          { clipPath: 'inset(14% 16% 14% 16% round 180px)', scale: 0.9 },
          {
            clipPath: 'inset(0% 0% 0% 0% round 28px)',
            scale: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: culminationFrame,
              start: 'top 92%',
              end: 'top 38%',
              scrub: 0.6,
            },
          },
        );
      }

      // 4. Act III: Monumental Finale reveal
      const finale = root.querySelector<HTMLElement>('.story-finale-inner');
      if (finale) {
        gsap.fromTo(
          finale,
          { y: 36, scale: 0.96, opacity: 0.35 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: finale,
              start: 'top 92%',
              end: 'top 52%',
              scrub: 0.5,
            },
          },
        );
      }
    }, root);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            pathLength = syncGeometry();
            ScrollTrigger.refresh();
          })
        : null;
    resizeObserver?.observe(routeEl);

    return () => {
      resizeObserver?.disconnect();
      ctx.revert();
    };
  }, [rootRef, routeRef, svgRef, activePathRef, ghostPathRef, reduced, onCheckpointChange]);
}
