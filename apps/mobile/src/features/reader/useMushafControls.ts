import { useEffect, useState } from 'react';

import { useScreenReaderEnabled } from '@/shared/useScreenReaderEnabled';

import { setAndroidNavigationBarHidden } from './android-navigation-bar';
import type { ReaderMode } from './anchor/reading-anchor';

/**
 * Mushaf shows its page with the controls hidden (ADR 0104). A tap toggles them; a screen reader keeps them shown.
 * Not saved: every entry into Mushaf starts hidden again.
 */
export function useMushafControls(mode: ReaderMode): { hidden: boolean; toggle: () => void; hide: () => void } {
  const [shown, setShown] = useState(false);
  const [activeMode, setActiveMode] = useState(mode);
  const screenReader = useScreenReaderEnabled();
  if (activeMode !== mode) {
    setActiveMode(mode);
    setShown(false);
  }
  const hidden = mode === 'mushaf' && !shown && !screenReader;

  useEffect(() => {
    if (!hidden) {
      return undefined;
    }
    setAndroidNavigationBarHidden(true);
    return () => {
      setAndroidNavigationBarHidden(false);
    };
  }, [hidden]);

  return { hidden, hide: () => setShown(false), toggle: () => setShown((value) => !value) };
}
