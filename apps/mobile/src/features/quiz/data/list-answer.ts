import type { SqlExecutor } from '@/core/db/sql-executor';
import { openContentDb } from '@/core/db/content/open';

import { answersOf, recordAnswer, type QuizStore } from './answers-repository';
import { quizQuestion } from './content-repository';
import type { QuizAnswer } from './types';

export type ListAnswerDeps = QuizStore & {
  content?: SqlExecutor;
};

/**
 * Answers a question from the all-questions list (`climbId` null). It counts toward the totals and the category medals,
 * never the climb. Refused (null) when the question already has an answer, or the pack does not hold it, or the
 * position is not one of its options.
 */
export function answerFromList(questionKey: string, position: number, deps?: ListAnswerDeps): QuizAnswer | null {
  if (answersOf(questionKey, deps).length > 0) {
    return null;
  }
  const question = quizQuestion(deps?.content ?? openContentDb().executor, questionKey);
  const option = question?.options.find((candidate) => candidate.position === position);
  if (question === null || option === undefined) {
    return null;
  }
  return recordAnswer(
    {
      questionKey,
      category: question.categorySlug,
      climbId: null,
      chosen: position,
      correct: option.isRight,
    },
    deps,
  );
}
