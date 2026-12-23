import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';

import { hasQuiz } from '../content-repository';
import { readOr, useQuizRevision } from './revision';

/** True when the quiz pack is installed and has at least one question. False until then. */
export function useQuizReady(): boolean {
  const revision = useQuizRevision();
  return useMemo(
    () => readOr(false, () => hasQuiz(openContentDb().executor)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}
