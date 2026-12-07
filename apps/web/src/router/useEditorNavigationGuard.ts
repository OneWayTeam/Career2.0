import { useCallback, useEffect, useRef } from 'react';
import { useBeforeUnload, useBlocker, type BlockerFunction } from 'react-router-dom';

export function useEditorNavigationGuard(
  dirty: boolean,
  busy: boolean,
  onConfirmDiscard?: () => void,
) {
  const allowNextNavigation = useRef(false);
  const onConfirmDiscardRef = useRef(onConfirmDiscard);
  onConfirmDiscardRef.current = onConfirmDiscard;

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      (dirty || busy) &&
      !allowNextNavigation.current &&
      currentLocation.pathname !== nextLocation.pathname,
    [dirty, busy],
  );
  const blocker = useBlocker(shouldBlock);

  useBeforeUnload(
    useCallback(
      (event) => {
        if (dirty || busy) {
          event.preventDefault();
          event.returnValue = '';
        }
      },
      [dirty, busy],
    ),
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (!busy && window.confirm('Уйти со страницы? Несохранённые изменения будут потеряны.')) {
      onConfirmDiscardRef.current?.();
      blocker.proceed();
    } else {
      blocker.reset();
    }
  }, [blocker, busy]);

  return useCallback((navigate: () => void) => {
    allowNextNavigation.current = true;
    try {
      navigate();
    } finally {
      allowNextNavigation.current = false;
    }
  }, []);
}
