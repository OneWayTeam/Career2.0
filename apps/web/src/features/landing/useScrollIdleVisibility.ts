import { useEffect, useState } from 'react';

const DEFAULT_IDLE_MS = 280;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function useScrollIdleVisibility(idleDelayMs = DEFAULT_IDLE_MS): boolean {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery =
      typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED_MOTION_QUERY) : null;
    let reducedMotion = Boolean(mediaQuery?.matches);
    let timerId: number | undefined;
    let lastScrollY = window.scrollY;

    const clearRevealTimer = () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
        timerId = undefined;
      }
    };

    const scheduleReveal = () => {
      if (reducedMotion) return;
      clearRevealTimer();
      timerId = window.setTimeout(() => {
        setVisible(true);
        timerId = undefined;
      }, idleDelayMs);
    };

    const handleScroll = () => {
      if (reducedMotion) return;
      if (Math.abs(window.scrollY - lastScrollY) < 2) return;
      lastScrollY = window.scrollY;
      setVisible(false);
      scheduleReveal();
    };

    const handleMotionInput = () => {
      if (reducedMotion) return;
      setVisible(false);
      scheduleReveal();
    };

    const handleMediaChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      if (reducedMotion) {
        clearRevealTimer();
        setVisible(true);
      } else {
        lastScrollY = window.scrollY;
      }
    };

    if (reducedMotion) {
      setVisible(true);
    }

    mediaQuery?.addEventListener?.('change', handleMediaChange);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('wheel', handleMotionInput, { passive: true });
    window.addEventListener('touchmove', handleMotionInput, { passive: true });
    window.addEventListener('touchend', scheduleReveal, { passive: true });

    return () => {
      clearRevealTimer();
      mediaQuery?.removeEventListener?.('change', handleMediaChange);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', handleMotionInput);
      window.removeEventListener('touchmove', handleMotionInput);
      window.removeEventListener('touchend', scheduleReveal);
    };
  }, [idleDelayMs]);

  return visible;
}
