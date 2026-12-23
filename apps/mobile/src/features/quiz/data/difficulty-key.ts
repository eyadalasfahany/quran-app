import type { QuizDifficulty } from './types';

const KEYS = { 1: 'easy', 2: 'medium', 3: 'hard' } as const;

/** The i18n key part of a difficulty: `quiz.play.difficulty.<key>`. */
export function difficultyKey(difficulty: QuizDifficulty): (typeof KEYS)[QuizDifficulty] {
  return KEYS[difficulty];
}
