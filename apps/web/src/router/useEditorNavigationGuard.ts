import { useCallback, useEffect, useRef } from 'react';
import { useBeforeUnload, useBlocker, type BlockerFunction } from 'react-router-dom';

export interface EditorNavigationGuardResult {
  allowNavigation: (navigate: () => void) => void;
  leaveModalOpen: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
}

export function useEditorNavigationGuard(
  dirty: boolean,
  busy: boolean,
  onConfirmDiscard?: () => void,
): EditorNavigationGuardResult {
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
    if (blocker.state === 'blocked' && busy) {
      blocker.reset();
    }
  }, [blocker, busy]);

  const confirmLeave = useCallback(() => {
    if (blocker.state !== 'blocked') return;
    onConfirmDiscardRef.current?.();
    blocker.proceed();
  }, [blocker]);

  const cancelLeave = useCallback(() => {
    if (blocker.state !== 'blocked') return;
    blocker.reset();
  }, [blocker]);

  const allowNavigation = useCallback((navigate: () => void) => {
    allowNextNavigation.current = true;
    try {
      navigate();
    } finally {
      allowNextNavigation.current = false;
    }
  }, []);

  return {
    allowNavigation,
    leaveModalOpen: blocker.state === 'blocked' && !busy,
    confirmLeave,
    cancelLeave,
  };
}
