import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';
import { getVerse } from '@/core/db/content/verses';

/** Ta-Ha 114, the whole ayah, from the app's own Tanzil text (docs/plans/quiz-rooms.md §2, the winner's dua). Never typed here. */
export const WINNER_DUA_KEY = '20:114';

/** The stored text of the winner's dua, or null when the content is not there yet (a test, or before it opens). */
export function useDuaAyah(): string | null {
  return useMemo(() => {
    try {
      const verse = getVerse(openContentDb().executor, WINNER_DUA_KEY);
      return verse?.textUthmani ?? null;
    } catch {
      return null;
    }
  }, []);
}
