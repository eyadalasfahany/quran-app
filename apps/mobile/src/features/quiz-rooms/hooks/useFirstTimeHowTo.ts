import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';

import { MODAL_SETTLE_MS } from '@/core/layout/open-modals';

import { takeFirstTimeHowTo } from '../data/how-to-store';

/**
 * Opens «كيف نلعب؟» by itself the first time a room is made or joined on this phone. It waits for the screen's own push to end:
 * iOS drops a modal that is presented during a transition, and the screen then ignores every touch. A person who has already
 * gone on to the next screen is not interrupted there; it opens when they are back.
 */
export function useFirstTimeHowTo(open: () => void): void {
  const focused = useIsFocused();
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(() => {
    if (!focused) {
      return undefined;
    }
    const timer = setTimeout(() => {
      if (takeFirstTimeHowTo()) {
        openRef.current();
      }
    }, MODAL_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [focused]);
}
