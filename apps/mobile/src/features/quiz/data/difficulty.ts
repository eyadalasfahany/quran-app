import type { QuizDifficulty } from './types';

/** Question numbers by difficulty (docs/plans/quiz.md §3): 1–10 easy, 11–25 medium, 26 and on hard. */
const MEDIUM_FROM = 11;
const HARD_FROM = 26;

/** The difficulty of the question at this number in a climb. */
export function difficultyAt(number: number): QuizDifficulty {
  if (number >= HARD_FROM) {
    return 3;
  }
  if (number >= MEDIUM_FROM) {
    return 2;
  }
  return 1;
}

/** The number at which the difficulty changes next, or null on the hard questions (no more changes). */
export function nextDifficultyStart(number: number): number | null {
  if (number < MEDIUM_FROM) {
    return MEDIUM_FROM;
  }
  if (number < HARD_FROM) {
    return HARD_FROM;
  }
  return null;
}

/** The first and last number of the band that holds this number; `end` is null for the open-ended hard band. */
export function bandOf(number: number): { start: number; end: number | null } {
  if (number >= HARD_FROM) {
    return { start: HARD_FROM, end: null };
  }
  if (number >= MEDIUM_FROM) {
    return { start: MEDIUM_FROM, end: HARD_FROM - 1 };
  }
  return { start: 1, end: MEDIUM_FROM - 1 };
}
