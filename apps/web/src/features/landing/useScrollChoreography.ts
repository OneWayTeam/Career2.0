import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type RefObject, useEffect, useState } from 'react';
import { JOURNEY_STAGES } from './landingData';

let pluginRegistered = false;

function ensureScrollTrigger() {
  if (!pluginRegistered && typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
    pluginRegistered = true;
  }
}

export function prefersReducedMotionNow(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface UseScrollChoreographyOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  onStageProgress?: (index: number, progress: number) => void;
  onSectionChange?: (sectionId: string) => void;
}

export function useScrollChoreography({
  rootRef,
  onStageProgress,
  onSectionChange,
}: UseScrollChoreographyOptions) {
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotionNow);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(media.matches);
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    ensureScrollTrigger();

    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {
      return;
    }

    const sectionIds = ['overview', 'idea', 'college', 'journey', 'outcome'] as const;
    const sectionObservers: ScrollTrigger[] = [];

    // Always track active top navigation anchor even under reduced motion.
    for (const id of sectionIds) {
      const target = root.querySelector<HTMLElement>(`#${id}`);
      if (!target) continue;
      sectionObservers.push(
        ScrollTrigger.create({
          trigger: target,
          start: 'top 42%',
          end: 'bottom 42%',
          onEnter: () => onSectionChange?.(id),
          onEnterBack: () => onSectionChange?.(id),
        }),
      );
    }

    if (reducedMotion || typeof window.matchMedia !== 'function') {
      return () => {
        for (const trigger of sectionObservers) trigger.kill();
      };
    }

    const ctx = gsap.context(() => {
      // Top global reading progress hairline
      const progressBar = root.querySelector<HTMLElement>('.landing-scroll-progress');
      if (progressBar) {
        gsap.fromTo(
          progressBar,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: root,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.25,
            },
          },
        );
      }

      // Scene 1: Hero entrance + scroll-linked parallax and exit glide
      const hero = root.querySelector<HTMLElement>('.landing-hero');
      const heroBg = root.querySelector<HTMLElement>('.landing-hero-bg');
      const heroContent = root.querySelector<HTMLElement>('.landing-hero-inner');
      const heroLines = root.querySelectorAll<HTMLElement>('.landing-hero-stagger');

      if (heroBg) {
        gsap.fromTo(
          heroBg,
          { scale: 1.12 },
          { scale: 1, duration: 1.25, ease: 'power3.out', overwrite: 'auto' },
        );
      }

      if (heroLines.length > 0) {
        gsap.fromTo(
          heroLines,
          { y: 20, opacity: 0.9 },
          {
            y: 0,
            opacity: 1,
            duration: 0.75,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform',
          },
        );
      }

      if (hero && heroBg) {
        gsap.to(heroBg, {
          yPercent: 18,
          scale: 1.08,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      if (hero && heroContent) {
        gsap.to(heroContent, {
          yPercent: -14,
          opacity: 0.28,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      // Scene 2: Kinetic typography & clip-path architectural photo reveal
      const ideaSection = root.querySelector<HTMLElement>('#idea');
      if (ideaSection) {
        const ideaTexts = ideaSection.querySelectorAll<HTMLElement>('[data-stagger-reveal]');
        if (ideaTexts.length > 0) {
          gsap.fromTo(
            ideaTexts,
            { y: 28, opacity: 0.35 },
            {
              y: 0,
              opacity: 1,
              stagger: 0.1,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: ideaSection,
                start: 'top 92%',
                end: 'top 52%',
                scrub: 0.5,
              },
            },
          );
        }

        const clipFrame = ideaSection.querySelector<HTMLElement>('.landing-clip-reveal');
        if (clipFrame) {
          gsap.fromTo(
            clipFrame,
            { clipPath: 'inset(14% 4% 14% 4% round 24px)', scale: 0.94 },
            {
              clipPath: 'inset(0% 0% 0% 0% round 24px)',
              scale: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: clipFrame,
                start: 'top 86%',
                end: 'top 30%',
                scrub: 0.7,
              },
            },
          );
        }
      }

      // Parallax depth elements across all scenes
      for (const node of root.querySelectorAll<HTMLElement>('[data-parallax]')) {
        const shift = Number(node.dataset.parallax ?? '24');
        gsap.fromTo(
          node,
          { y: shift },
          {
            y: -shift,
            ease: 'none',
            scrollTrigger: {
              trigger: node.closest('section') ?? node,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          },
        );
      }

      // Media zoom scrub across capability chapters
      for (const media of root.querySelectorAll<HTMLElement>('[data-scroll-zoom]')) {
        gsap.fromTo(
          media,
          { scale: 1.12 },
          {
            scale: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: media.closest('section') ?? media,
              start: 'top 90%',
              end: 'bottom 20%',
              scrub: true,
            },
          },
        );
      }

      // Progress bars & diagnostic axes scrubbed fill
      for (const bar of root.querySelectorAll<HTMLElement>('[data-scrub-bar]')) {
        const targetWidth = bar.dataset.scrubBar ?? '80%';
        gsap.fromTo(
          bar,
          { inlineSize: '0%' },
          {
            inlineSize: targetWidth,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: bar.closest('section') ?? bar,
              start: 'top 76%',
              end: 'top 35%',
              scrub: 0.5,
            },
          },
        );
      }

      // Alternating capability horizontal reveals
      for (const slider of root.querySelectorAll<HTMLElement>('[data-slide-x]')) {
        const offset = Number(slider.dataset.slideX ?? '36');
        gsap.fromTo(
          slider,
          { x: offset, opacity: 0.35 },
          {
            x: 0,
            opacity: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: slider,
              start: 'top 95%',
              end: 'top 60%',
              scrub: 0.45,
            },
          },
        );
      }

      // Scene 4: Desktop sticky scroll-synchronized 5-stage journey
      const journeyTrack = root.querySelector<HTMLElement>('.landing-journey-track');
      if (journeyTrack) {
        const mm = gsap.matchMedia();
        mm.add('(min-width: 64rem)', () => {
          const trigger = ScrollTrigger.create({
            trigger: journeyTrack,
            start: 'top top+=84',
            end: 'bottom bottom-=84',
            scrub: true,
            onUpdate: (self) => {
              const idx = Math.min(
                JOURNEY_STAGES.length - 1,
                Math.floor(self.progress * JOURNEY_STAGES.length),
              );
              onStageProgress?.(idx, self.progress);
            },
          });
          return () => trigger.kill();
        });
      }

      // Scene 5: Product interface showcase scale-in
      const outcomeFrame = root.querySelector<HTMLElement>('.landing-outcome-frame');
      if (outcomeFrame) {
        gsap.fromTo(
          outcomeFrame,
          { y: 36, scale: 0.95, opacity: 0.5 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: outcomeFrame,
              start: 'top 92%',
              end: 'top 48%',
              scrub: 0.5,
            },
          },
        );
      }

      // Scene 6: Final architectural CTA reveal
      const finalCta = root.querySelector<HTMLElement>('#start');
      if (finalCta) {
        const inner = finalCta.querySelector<HTMLElement>('.landing-final-inner');
        if (inner) {
          gsap.fromTo(
            inner,
            { y: 30, opacity: 0.5 },
            {
              y: 0,
              opacity: 1,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: finalCta,
                start: 'top 92%',
                end: 'top 52%',
                scrub: 0.45,
              },
            },
          );
        }
      }
    }, root);

    return () => {
      ctx.revert();
      for (const trigger of sectionObservers) trigger.kill();
    };
  }, [rootRef, reducedMotion, onStageProgress, onSectionChange]);

  return { reducedMotion };
}
