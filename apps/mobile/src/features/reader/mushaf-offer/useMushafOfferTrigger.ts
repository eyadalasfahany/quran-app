import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import { openContentDb } from '@/core/db/content/open';
import { isSvgMushafKey } from '@/core/mushaf-pack';
import { readInstalled, isSvgMushafDownloadRunning } from '@/core/mushaf-pack/useSvgMushafPack';
import { catalogRiwayahKey } from '@/features/audio/data/reciters';
import { useAudioSettings } from '@/features/audio/settings';

import { shouldOfferMushaf } from './offer-rule';
import { useMushafOfferStore } from './offer-store';

/**
 * Offers a riwayah's mushaf when the user chooses a non-Hafs reciter (frame MushafOffer). The reciter saved at app start
 * is not a choice, so only a change after mount offers. Never throws: an unreadable catalogue means no offer.
 */
export function useMushafOfferTrigger(): void {
  const reciterId = useAudioSettings((state) => state.reciterId);
  const last = useRef(reciterId);
  useEffect(() => {
    if (last.current === reciterId) {
      return;
    }
    last.current = reciterId;
    if (reciterId !== null) {
      offerMushafFor(reciterId);
    }
  }, [reciterId]);
}

function offerMushafFor(resourceId: number): void {
  try {
    const riwayahKey = catalogRiwayahKey(openContentDb().executor, resourceId);
    if (riwayahKey === null || !isSvgMushafKey(riwayahKey)) {
      return;
    }
    const offer = shouldOfferMushaf({
      riwayahKey,
      installed: readInstalled(riwayahKey) !== undefined,
      running: isSvgMushafDownloadRunning(riwayahKey),
      declined: useMushafOfferStore.getState().declined[riwayahKey] === true,
    });
    if (offer) {
      router.push(`/mushaf-offer?riwayah=${riwayahKey}&reciter=${resourceId}` as Href);
    }
  } catch {
    // An unreadable catalogue means no offer.
  }
}
