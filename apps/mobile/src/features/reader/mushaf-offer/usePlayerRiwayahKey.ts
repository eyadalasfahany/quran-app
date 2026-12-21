import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';
import { isSvgMushafKey, type SvgMushafKey } from '@/core/mushaf-pack';
import { riwayahKeyOfReciter } from '@/features/audio/data/riwayah-timings';
import { usePlayerStore } from '@/features/audio/playerStore';

/** The riwayah of the player's reciter, or null for Hafs, no reciter, or an unreadable catalogue. */
export function usePlayerRiwayahKey(): SvgMushafKey | null {
  const reciterId = usePlayerStore((state) => state.reciterId);
  return useMemo(() => {
    if (reciterId === null) {
      return null;
    }
    try {
      const key = riwayahKeyOfReciter(openContentDb().executor, reciterId);
      return key !== null && isSvgMushafKey(key) ? key : null;
    } catch {
      return null;
    }
  }, [reciterId]);
}
