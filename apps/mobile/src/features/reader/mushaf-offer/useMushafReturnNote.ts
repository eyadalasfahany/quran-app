import { useEffect, useRef } from 'react';

import type { SvgMushafKey } from '@/core/mushaf-pack';

import { useMushafOfferStore } from './offer-store';

/**
 * The return note (frame MushafReturn): when playback stops and the mushaf shown during it differed from the chosen one,
 * the reader goes back to the chosen mushaf and this returns its key. Cleared when playback starts again or the screen
 * unmounts. Mushaf mode only.
 */
export function useMushafReturnNote(input: {
  active: boolean;
  shown: SvgMushafKey;
  chosen: SvgMushafKey;
  mushafMode: boolean;
}): SvgMushafKey | null {
  const { active, shown, chosen, mushafMode } = input;
  const wasActive = useRef(false);
  const shownWhilePlaying = useRef<SvgMushafKey | null>(null);
  const note = useMushafOfferStore((state) => state.returnNote);

  useEffect(() => {
    const store = useMushafOfferStore.getState();
    if (active) {
      if (!wasActive.current) {
        store.clearReturnNote();
        shownWhilePlaying.current = null;
      }
      wasActive.current = true;
      if (mushafMode) {
        shownWhilePlaying.current = shown;
      }
      return;
    }
    if (!wasActive.current) {
      return;
    }
    wasActive.current = false;
    if (mushafMode && shownWhilePlaying.current !== null && shownWhilePlaying.current !== chosen) {
      store.showReturnNote(chosen);
    }
    shownWhilePlaying.current = null;
  }, [active, chosen, mushafMode, shown]);

  useEffect(() => () => useMushafOfferStore.getState().clearReturnNote(), []);

  return note;
}
