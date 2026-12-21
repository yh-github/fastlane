import { useEffect, useRef } from 'react';

interface NavigationGuardOptions {
  enabled?: boolean;
  confirmMessage?: string;
  onConfirmExit?: () => void;
}

const HISTORY_STATE_KEY = 'fastlane_game_active';

/**
 * useNavigationGuard — Prevents accidental browser refresh, tab close,
 * or back-button navigation during active gameplay.
 */
export function useNavigationGuard({
  enabled = true,
  confirmMessage = 'Are you sure you want to leave the game? Current turn progress may be lost.',
  onConfirmExit
}: NavigationGuardOptions = {}) {
  const onConfirmExitRef = useRef(onConfirmExit);
  onConfirmExitRef.current = onConfirmExit;

  useEffect(() => {
    if (!enabled) return;

    let pushedGuard = false;
    let exitedViaPopState = false;

    // 1. Prevent accidental refresh / tab close
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Modern browsers show standard browser prompt when returnValue is set
      e.returnValue = confirmMessage;
      return confirmMessage;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    // 2. Prevent accidental browser back button / swipe back gesture
    // Push a dummy history state so the first 'back' action triggers popstate instead of exiting
    if (!window.history.state?.[HISTORY_STATE_KEY]) {
      try {
        window.history.pushState({ [HISTORY_STATE_KEY]: true }, '');
        pushedGuard = true;
      } catch {
        // Ignore security/sandboxed iframe history errors
      }
    }

    const handlePopState = (_e: PopStateEvent) => {
      const shouldLeave = window.confirm(confirmMessage);
      if (shouldLeave) {
        exitedViaPopState = true;
        if (onConfirmExitRef.current) {
          onConfirmExitRef.current();
        } else {
          window.history.back();
        }
      } else {
        // Push state back so subsequent back gestures continue to be guarded
        try {
          window.history.pushState({ [HISTORY_STATE_KEY]: true }, '');
          pushedGuard = true;
        } catch {
          // Ignore
        }
      }
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
      if (pushedGuard && !exitedViaPopState && window.history.state?.[HISTORY_STATE_KEY]) {
        try {
          window.history.back();
        } catch {
          // Ignore
        }
      }
    };
  }, [enabled, confirmMessage]);
}
