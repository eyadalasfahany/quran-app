import { useMemo } from 'react';

import { quizTotals } from '../answers-repository';
import { answerClimb, currentClimb, nextQuestion, startClimb, type ClimbPhase } from '../climb';
import type { QuizQuestion } from '../types';
import { readOr, useQuizRevision } from './revision';

export type UseClimb = {
  /** The question on screen, or null when there is no climb (no pack, or none started). */
  question: QuizQuestion | null;
  /** The question number (1 when there is no climb). */
  number: number;
  /** The most correct answers in one climb, so far. */
  best: number;
  phase: ClimbPhase;
  /** The option position the reader chose, or null while asking. */
  chosen: number | null;
  /** Records the answer. Ignored unless the question is being asked. */
  answer: (position: number) => void;
  /** The next question, after a right answer only. */
  next: () => void;
  /** A new climb from question 1 (after a wrong answer). */
  restart: () => void;
};

/** The climb on screen: its question, number, phase and the actions that move it on. Re-read after every change. */
export function useClimb(): UseClimb {
  const revision = useQuizRevision();
  const view = useMemo(
    () => readOr(null, () => currentClimb()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
  const best = useMemo(
    () => readOr(0, () => quizTotals().bestRun),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
  return {
    question: view?.question ?? null,
    number: view?.state.number ?? 1,
    best,
    phase: view?.state.phase ?? 'asking',
    chosen: view?.state.chosen ?? null,
    answer: (position) => {
      answerClimb(position);
    },
    next: () => {
      nextQuestion();
    },
    restart: () => {
      startClimb();
    },
  };
}
