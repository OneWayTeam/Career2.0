import { useEffect, useState } from 'react';

const DEFAULT_IDLE_MS = 280;

export function useScrollIdleVisibility(idleDelayMs = DEFAULT_IDLE_MS): boolean {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }

    let timerId: number | undefined;
    let lastScrollY = window.scrollY;

    const scheduleReveal = () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        setVisible(true);
        timerId = undefined;
      }, idleDelayMs);
    };

    const handleScroll = () => {
      if (Math.abs(window.scrollY - lastScrollY) < 2) return;
      lastScrollY = window.scrollY;
      setVisible(false);
      scheduleReveal();
    };

    const handleMotionInput = () => {
      setVisible(false);
      scheduleReveal();
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('wheel', handleMotionInput, { passive: true });
    window.addEventListener('touchmove', handleMotionInput, { passive: true });
    window.addEventListener('touchend', scheduleReveal, { passive: true });

    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', handleMotionInput);
      window.removeEventListener('touchmove', handleMotionInput);
      window.removeEventListener('touchend', scheduleReveal);
    };
  }, [idleDelayMs]);

  return visible;
}
