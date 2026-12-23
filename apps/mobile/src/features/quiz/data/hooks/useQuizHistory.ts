import { useMemo } from 'react';

import { listAnswers } from '../answers-repository';
import type { QuizAnswer } from '../types';
import { readOr, useQuizRevision } from './revision';

/** Every answer, newest first. */
export function useQuizHistory(): QuizAnswer[] {
  const revision = useQuizRevision();
  return useMemo(
    () => readOr([], () => listAnswers()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}
