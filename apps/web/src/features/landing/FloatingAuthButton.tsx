import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { homeFor } from '@/router/roles';
import { useAuthStore } from '@/store/authStore';
import { useScrollIdleVisibility } from './useScrollIdleVisibility';

interface FloatingAuthButtonProps {
  suppressed?: boolean;
}

export function FloatingAuthButton({ suppressed = false }: FloatingAuthButtonProps) {
  const idleVisible = useScrollIdleVisibility(280);
  const [hasFocus, setHasFocus] = useState(false);
  const visible = !suppressed && (idleVisible || hasFocus);
  const user = useAuthStore((state) => state.user);
  const hasRouter = useInRouterContext();
  const target = user ? homeFor(user.role) : '/login';
  const label = user ? 'Войти в кабинет' : 'Войти';

  const content = (
    <>
      <span>{label}</span>
      <ArrowRight size={15} strokeWidth={1.85} aria-hidden="true" />
    </>
  );

  const sharedProps = {
    className: 'story-floating-auth',
    'data-scroll-visible': visible ? 'true' : 'false',
    tabIndex: visible ? 0 : -1,
    'aria-hidden': visible ? undefined : true,
    onFocus: () => setHasFocus(true),
    onBlur: () => setHasFocus(false),
  } as const;

  if (hasRouter) {
    return (
      <Link to={target} {...sharedProps}>
        {content}
      </Link>
    );
  }

  return (
    <a href={target} {...sharedProps}>
      {content}
    </a>
  );
}
