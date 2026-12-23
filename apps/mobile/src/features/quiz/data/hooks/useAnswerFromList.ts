import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';

import { answersOf } from '../answers-repository';
import { answerFromList } from '../list-answer';
import { quizQuestion } from '../content-repository';
import type { QuizAnswer, QuizQuestion } from '../types';
import { readOr, useQuizRevision } from './revision';

export type UseAnswerFromList = {
  /** The question with its options, or null when the pack does not hold the key. */
  question: QuizQuestion | null;
  /** Every answer to it so far, newest first. */
  answers: QuizAnswer[];
  /** Answers from the list. Returns false (and writes nothing) when the question already has an answer. */
  answer: (position: number) => boolean;
};

/** One question opened from the all-questions list. */
export function useAnswerFromList(questionKey: string): UseAnswerFromList {
  const revision = useQuizRevision();
  const question = useMemo(
    () => readOr(null, () => quizQuestion(openContentDb().executor, questionKey)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, questionKey],
  );
  const answers = useMemo(
    () => readOr([], () => answersOf(questionKey)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, questionKey],
  );
  return {
    question,
    answers,
    answer: (position: number) => answerFromList(questionKey, position) !== null,
  };
}
