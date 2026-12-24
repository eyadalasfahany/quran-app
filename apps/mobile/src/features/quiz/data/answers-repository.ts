import { randomUUID } from 'expo-crypto';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';
import { localDateKey } from '@/features/rewards/data/activity-repository';

import { notifyQuiz } from './quiz-store';
import { EMPTY_QUIZ_TOTALS, type QuizAnswer, type QuizTotals } from './types';

/** Injectable for tests: `db` defaults to the device's user.db, `now` to the clock, `newId` to a UUID. */
export type QuizStore = {
  db?: SqlExecutor;
  now?: () => number;
  newId?: () => string;
};

export type NewQuizAnswer = {
  questionKey: string;
  category: string;
  climbId: string | null;
  chosen: number;
  correct: boolean;
  answeredAt?: number;
  id?: string;
};

type AnswerRow = {
  id: string;
  questionKey: string;
  category: string;
  climbId: string | null;
  chosen: number;
  correct: number;
  answeredAt: number;
  date: string;
};

function resolveStore(store?: QuizStore): { db: SqlExecutor; now: () => number; newId: () => string } {
  return {
    db: store?.db ?? openUserDb().executor,
    now: store?.now ?? Date.now,
    newId: store?.newId ?? randomUUID,
  };
}

function toAnswer(row: AnswerRow): QuizAnswer {
  return { ...row, correct: row.correct === 1 };
}

const ANSWER_COLUMNS = `id, question_key AS questionKey, category, climb_id AS climbId, chosen, correct,
  answered_at AS answeredAt, date`;

/** Writes one answer row and tells the quiz hub. The row is the first write of an answer (climb or list). */
export function recordAnswer(input: NewQuizAnswer, store?: QuizStore): QuizAnswer {
  const { db, now, newId } = resolveStore(store);
  const answeredAt = input.answeredAt ?? now();
  const answer: QuizAnswer = {
    id: input.id ?? newId(),
    questionKey: input.questionKey,
    category: input.category,
    climbId: input.climbId,
    chosen: input.chosen,
    correct: input.correct,
    answeredAt,
    date: localDateKey(answeredAt),
  };
  db.run(
    `INSERT INTO quiz_answers (id, question_key, category, climb_id, chosen, correct, answered_at, date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [answer.id, answer.questionKey, answer.category, answer.climbId, answer.chosen, answer.correct ? 1 : 0, answer.answeredAt, answer.date],
  );
  notifyQuiz();
  return answer;
}

/** Right answers from a room or a challenge, by their fixed ids. They are in «إجاباتي السابقة» but earn no medals (ADR 0152). */
export const GAME_ANSWER_ID = { room: 'room:', challenge: 'challenge:' } as const;
const NOT_FROM_A_GAME = `id NOT LIKE '${GAME_ANSWER_ID.room}%' AND id NOT LIKE '${GAME_ANSWER_ID.challenge}%'`;

/**
 * Writes an answer that has its own fixed `id`, once: a second call with the same id writes nothing and returns null. The
 * room and challenge games use it, where the same answer can be seen more than once (a reveal, the results, a return).
 */
export function recordAnswerOnce(input: NewQuizAnswer & { id: string }, store?: QuizStore): QuizAnswer | null {
  const { db } = resolveStore(store);
  if (db.get<{ id: string }>('SELECT id FROM quiz_answers WHERE id = ?', [input.id]) !== undefined) {
    return null;
  }
  return recordAnswer(input, store);
}

/** Every answer, newest first. */
export function listAnswers(store?: QuizStore): QuizAnswer[] {
  const { db } = resolveStore(store);
  return db
    .all<AnswerRow>(`SELECT ${ANSWER_COLUMNS} FROM quiz_answers ORDER BY answered_at DESC, rowid DESC`)
    .map(toAnswer);
}

/** The answers to one question, newest first. */
export function answersOf(questionKey: string, store?: QuizStore): QuizAnswer[] {
  const { db } = resolveStore(store);
  return db
    .all<AnswerRow>(
      `SELECT ${ANSWER_COLUMNS} FROM quiz_answers WHERE question_key = ? ORDER BY answered_at DESC, rowid DESC`,
      [questionKey],
    )
    .map(toAnswer);
}

/**
 * The medal and home numbers, from a few queries over `quiz_answers`: the best climb, the distinct questions answered,
 * right and wrong by each question's latest answer, the distinct questions ever right (in total and per category; for the
 * medals, so without the answers of the room and challenge games), and the climbs that reached the hard questions (25 or more right).
 */
export function quizTotals(store?: QuizStore): QuizTotals {
  try {
    const { db } = resolveStore(store);
    const bestRun = db.get<{ best: number | null }>(
      `SELECT MAX(c) AS best FROM (
         SELECT COUNT(*) AS c FROM quiz_answers WHERE climb_id IS NOT NULL AND correct = 1 GROUP BY climb_id
       )`,
    )?.best;
    const hardClimbs = db.get<{ count: number }>(
      `SELECT COUNT(*) AS count FROM (
         SELECT climb_id FROM quiz_answers WHERE climb_id IS NOT NULL AND correct = 1
         GROUP BY climb_id HAVING COUNT(*) >= 25
       )`,
    );
    const answered = db.get<{ count: number }>('SELECT COUNT(DISTINCT question_key) AS count FROM quiz_answers');
    const latest = db.all<{ correct: number }>(
      `SELECT correct FROM (
         SELECT correct, ROW_NUMBER() OVER (PARTITION BY question_key ORDER BY answered_at DESC, rowid DESC) AS rn
         FROM quiz_answers
       ) WHERE rn = 1`,
    );
    const right = latest.filter((row) => row.correct === 1).length;
    const perCategory = db.all<{ category: string; count: number }>(
      `SELECT category, COUNT(DISTINCT question_key) AS count FROM quiz_answers WHERE correct = 1 AND ${NOT_FROM_A_GAME} GROUP BY category`,
    );
    const rightByCategory = new Map(perCategory.map((row) => [row.category, row.count]));
    return {
      bestRun: bestRun ?? 0,
      answered: answered?.count ?? 0,
      right,
      wrong: latest.length - right,
      rightTotal: perCategory.reduce((sum, row) => sum + row.count, 0),
      hardClimbs: hardClimbs?.count ?? 0,
      rightByCategory,
    };
  } catch {
    return EMPTY_QUIZ_TOTALS;
  }
}
