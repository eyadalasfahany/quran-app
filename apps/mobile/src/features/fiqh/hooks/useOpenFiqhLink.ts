// Tap on a link in a fiqh answer (ADR 0113): an ayah opens the reader; a hadith opens through useOpenHadith, which shows
// the download sheet first when its collection is not downloaded.
import { router } from 'expo-router';
import { useCallback } from 'react';

import { readHref } from '@/core/navigation/read-href';
import { useOpenHadith } from '@/features/hadith/hooks/useOpenHadith';

import type { FiqhQuoteLink } from '../api/fiqh-api';

/** Returns the tap handler for a link. An ayah opens the reader at that verse; a hadith opens via useOpenHadith. */
export function useOpenFiqhLink(): (link: FiqhQuoteLink) => void {
  const openHadith = useOpenHadith();

  return useCallback(
    (link: FiqhQuoteLink) => {
      if (link.kind === 'ayah') {
        if (link.verse_key !== null) {
          router.push(readHref(link.verse_key));
        }
        return;
      }
      if (link.collection !== null && link.hadith_number !== null) {
        openHadith(link.collection, link.hadith_number);
      }
    },
    [openHadith],
  );
}
