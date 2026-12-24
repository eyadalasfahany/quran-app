import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';
import { quizCategories } from '@/features/quiz/data/content-repository';

import type { RoomCategoryView } from '../components/types';

/** The ten categories of the quiz, from the pack in the app's content (none before it is downloaded: an empty list). */
export function useRoomCategories(): RoomCategoryView[] {
  return useMemo(() => {
    try {
      return quizCategories(openContentDb().executor).map((category) => ({ slug: category.slug, name: category.name }));
    } catch {
      return [];
    }
  }, []);
}
