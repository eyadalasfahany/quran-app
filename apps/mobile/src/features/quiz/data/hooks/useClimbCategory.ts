import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';

import { chooseClimbCategory, climbCategory } from '../climb';
import { quizCategories } from '../content-repository';
import type { QuizCategory } from '../types';
import { readOr, useQuizRevision } from './revision';

export type UseClimbCategory = {
  /** The categories with questions, in the packs' order. */
  categories: QuizCategory[];
  /** The chosen category, or null for all of them. */
  selected: QuizCategory | null;
  choose: (slug: string | null) => void;
};

/** The category the climb on the quiz home asks from (ADR 0155). */
export function useClimbCategory(): UseClimbCategory {
  const revision = useQuizRevision();
  const categories = useMemo(
    () => readOr([], () => quizCategories(openContentDb().executor).filter((category) => category.total > 0)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
  const slug = useMemo(
    () => readOr(null, () => climbCategory()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
  return { categories, selected: categories.find((category) => category.slug === slug) ?? null, choose: chooseClimbCategory };
}
