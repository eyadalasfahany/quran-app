import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';

import { quizQuestionsByKeys } from '../content-repository';
import type { QuizQuestion } from '../types';

import { useQuizHistory } from './useQuizHistory';
import { readOr, useQuizRevision } from './revision';

/** The questions the reader has answered, by key, with their options (for «إجاباتي السابقة»). Re-read after every answer. */
export function useAnsweredQuestions(): ReadonlyMap<string, QuizQuestion> {
  const revision = useQuizRevision();
  const history = useQuizHistory();
  return useMemo(
    () =>
      readOr(new Map<string, QuizQuestion>(), () => {
        const keys = [...new Set(history.map((answer) => answer.questionKey))];
        return new Map(quizQuestionsByKeys(openContentDb().executor, keys).map((question) => [question.key, question]));
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, history],
  );
}
