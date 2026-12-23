import { difficultyAt } from './difficulty';
import type { QuizAnswer, QuizDifficulty, QuizQuestionSummary } from './types';

export type PickInput = {
  summaries: readonly QuizQuestionSummary[];
  /** Every answer the reader has ever given (any climb, the list too). */
  answers: readonly QuizAnswer[];
  /** The keys already asked in this climb: never asked again in it. */
  usedInClimb: readonly string[];
  /** The question number being picked (1-based): its difficulty is `difficultyAt(number)`. */
  number: number;
  /** Returns a number in [0, 1). Injected so tests are exact. */
  random: () => number;
};

/**
 * The difficulties to try, in order, when the number's own difficulty has no question left in this climb.
 * 3 falls back to 2 then 1; 1 to 2 then 3; 2 to 1 then 3 (the easier one first).
 */
const FALLBACK: Record<QuizDifficulty, readonly QuizDifficulty[]> = {
  1: [1, 2, 3],
  2: [2, 1, 3],
  3: [3, 2, 1],
};

type LatestState = { correct: boolean; answeredAt: number };

/** The latest answer of each question. Only the newest answer counts for right and wrong. */
function latestByKey(answers: readonly QuizAnswer[]): Map<string, LatestState> {
  const latest = new Map<string, LatestState>();
  for (const answer of answers) {
    const known = latest.get(answer.questionKey);
    if (known === undefined || answer.answeredAt >= known.answeredAt) {
      latest.set(answer.questionKey, { correct: answer.correct, answeredAt: answer.answeredAt });
    }
  }
  return latest;
}

/** The question for this pool: a random one of the never answered, else the wrong (longest ago first), else the right. */
function chooseFrom(pool: readonly QuizQuestionSummary[], latest: Map<string, LatestState>, random: () => number): QuizQuestionSummary | null {
  const fresh = pool.filter((question) => !latest.has(question.key));
  if (fresh.length > 0) {
    return fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))] ?? null;
  }
  for (const wantCorrect of [false, true]) {
    const group = pool
      .filter((question) => latest.get(question.key)?.correct === wantCorrect)
      .sort((a, b) => (latest.get(a.key)?.answeredAt ?? 0) - (latest.get(b.key)?.answeredAt ?? 0));
    if (group.length > 0) {
      return group[0] ?? null;
    }
  }
  return null;
}

/**
 * The next question of a climb. Its difficulty comes from its number. Never a question already asked in this climb. The
 * order: never answered (random), then the ones whose latest answer was wrong (longest ago first), then the right ones
 * (longest ago first). When the difficulty is used up in this climb, the nearest difficulty is taken. Null only when
 * every question was asked in this climb.
 */
export function pickQuestion(input: PickInput): QuizQuestionSummary | null {
  const used = new Set(input.usedInClimb);
  const latest = latestByKey(input.answers);
  for (const difficulty of FALLBACK[difficultyAt(input.number)]) {
    const pool = input.summaries.filter((question) => question.difficulty === difficulty && !used.has(question.key));
    const picked = chooseFrom(pool, latest, input.random);
    if (picked !== null) {
      return picked;
    }
  }
  return null;
}
