import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';

import { listAnswers } from '../answers-repository';
import { quizQuestionSummaries } from '../content-repository';
import type { QuizQuestionListItem, QuizQuestionState } from '../types';
import { readOr, useQuizRevision } from './revision';

/** Every question with its state: new (never answered), right or wrong (by its latest answer). */
export function useQuizQuestions(): QuizQuestionListItem[] {
  const revision = useQuizRevision();
  return useMemo(
    () =>
      readOr([], () => {
        // The history is newest first, so the first answer seen for a question is its latest.
        const latest = new Map<string, QuizQuestionState>();
        for (const answer of listAnswers()) {
          if (!latest.has(answer.questionKey)) {
            latest.set(answer.questionKey, answer.correct ? 'right' : 'wrong');
          }
        }
        return quizQuestionSummaries(openContentDb().executor).map((summary) => ({
          ...summary,
          state: latest.get(summary.key) ?? 'new',
        }));
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}
