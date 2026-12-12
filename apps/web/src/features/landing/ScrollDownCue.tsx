import { useEffect, useState } from 'react';
import { useScrollIdleVisibility } from './useScrollIdleVisibility';

const SCROLL_IDLE_DELAY_MS = 2000;
const BOTTOM_THRESHOLD_PX = 64;

function isAtPageBottom(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const docHeight = Math.max(
    document.documentElement.scrollHeight,
    document.body?.scrollHeight ?? 0,
  );
  const maxScroll = docHeight - window.innerHeight;
  if (maxScroll <= BOTTOM_THRESHOLD_PX) return false;
  return window.scrollY >= maxScroll - BOTTOM_THRESHOLD_PX;
}

export function ScrollDownCue() {
  const idleVisible = useScrollIdleVisibility(SCROLL_IDLE_DELAY_MS);
  const [atBottom, setAtBottom] = useState(isAtPageBottom);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncBottom = () => {
      setAtBottom(isAtPageBottom());
    };

    syncBottom();
    window.addEventListener('scroll', syncBottom, { passive: true });
    window.addEventListener('resize', syncBottom, { passive: true });

    return () => {
      window.removeEventListener('scroll', syncBottom);
      window.removeEventListener('resize', syncBottom);
    };
  }, []);

  const visible = idleVisible && !atBottom;

  return (
    <div
      className="rj-scroll-down-cue"
      data-scroll-visible={visible ? 'true' : 'false'}
      data-testid="scroll-down-cue"
      aria-hidden="true"
    >
      <svg
        className="rj-scroll-down-mouse"
        width="26"
        height="40"
        viewBox="0 0 26 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="2" y="2" width="22" height="36" rx="11" stroke="currentColor" strokeWidth="2.4" />
        <rect
          className="rj-scroll-down-wheel"
          x="11.6"
          y="9"
          width="2.8"
          height="7.5"
          rx="1.4"
          fill="currentColor"
        />
      </svg>
      <span className="rj-scroll-down-label">Скрольте вниз</span>
    </div>
  );
}
