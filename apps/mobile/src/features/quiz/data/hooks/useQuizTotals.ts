import { useMemo } from 'react';

import { quizTotals } from '../answers-repository';
import { EMPTY_QUIZ_TOTALS, type QuizTotals } from '../types';
import { readOr, useQuizRevision } from './revision';

/** The quiz numbers (best run, totals, per category). Re-read after every answer. */
export function useQuizTotals(): QuizTotals {
  const revision = useQuizRevision();
  return useMemo(
    () => readOr(EMPTY_QUIZ_TOTALS, () => quizTotals()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}
