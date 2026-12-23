import { randomUUID } from 'expo-crypto';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { openContentDb } from '@/core/db/content/open';
import { openUserDb } from '@/core/db/user/open';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { listAnswers, recordAnswer } from './answers-repository';
import { quizQuestion, quizQuestionSummaries } from './content-repository';
import { pickQuestion } from './picker';
import { notifyQuiz } from './quiz-store';
import type { QuizQuestion, QuizQuestionSummary } from './types';

/**
 * A climb («رحلة»): questions from number 1, harder as the number rises, until one answer is wrong. The state lives in
 * MMKV (`storageKeys.quiz.climb`), so an app restart in any phase shows the same thing (docs/plans/quiz.md §3).
 */
export type ClimbPhase = 'asking' | 'right' | 'wrong';

export type ClimbState = {
  id: string;
  number: number;
  questionKey: string;
  /** Every question key asked in this climb, in order. */
  used: string[];
  phase: ClimbPhase;
  /** The option position the reader chose; null while asking. */
  chosen: number | null;
};

export type ClimbView = {
  state: ClimbState;
  question: QuizQuestion;
};

/** Injectable for tests. The defaults are the device's content.db and user.db, the clock, a UUID and Math.random. */
export type ClimbDeps = {
  content: SqlExecutor;
  user: SqlExecutor;
  random: () => number;
  now: () => number;
  newId: () => string;
};

function resolveDeps(deps?: Partial<ClimbDeps>): ClimbDeps {
  return {
    content: deps?.content ?? openContentDb().executor,
    user: deps?.user ?? openUserDb().executor,
    random: deps?.random ?? Math.random,
    now: deps?.now ?? Date.now,
    newId: deps?.newId ?? randomUUID,
  };
}

const PHASES: readonly ClimbPhase[] = ['asking', 'right', 'wrong'];

function isClimbState(value: unknown): value is ClimbState {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  const used = record.used;
  const validChosen = record.chosen === null || Number.isInteger(record.chosen);
  return (
    typeof record.id === 'string' &&
    record.id.length > 0 &&
    Number.isInteger(record.number) &&
    (record.number as number) >= 1 &&
    typeof record.questionKey === 'string' &&
    record.questionKey.length > 0 &&
    Array.isArray(used) &&
    used.every((key) => typeof key === 'string') &&
    PHASES.includes(record.phase as ClimbPhase) &&
    validChosen &&
    (record.phase === 'asking') === (record.chosen === null)
  );
}

/** The stored climb, validated. Corrupt JSON or a wrong shape is removed and reads as no climb. */
function readClimbState(): ClimbState | null {
  const raw = storage.getString(storageKeys.quiz.climb);
  if (raw === undefined) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isClimbState(parsed)) {
      return {
        id: parsed.id,
        number: parsed.number,
        questionKey: parsed.questionKey,
        used: [...parsed.used],
        phase: parsed.phase,
        chosen: parsed.chosen,
      };
    }
  } catch {
    // Corrupt JSON is handled below.
  }
  storage.remove(storageKeys.quiz.climb);
  return null;
}

function writeClimbState(state: ClimbState): void {
  storage.set(storageKeys.quiz.climb, JSON.stringify(state));
}

/** The next question for this number, or null when the pack is empty or every question was asked in this climb. */
function pickFor(number: number, used: readonly string[], deps: ClimbDeps): QuizQuestionSummary | null {
  return pickQuestion({
    summaries: quizQuestionSummaries(deps.content),
    answers: listAnswers({ db: deps.user }),
    usedInClimb: used,
    number,
    random: deps.random,
  });
}

function viewOf(state: ClimbState, deps: ClimbDeps): ClimbView | null {
  const question = quizQuestion(deps.content, state.questionKey);
  return question === null ? null : { state, question };
}

/**
 * The climb as it stands, or null when there is none (or the pack has no question). A stored question the pack no longer
 * holds is replaced by a new question of the same number; the climb (its id, number and run) is kept.
 */
export function currentClimb(partial?: Partial<ClimbDeps>): ClimbView | null {
  const deps = resolveDeps(partial);
  const stored = readClimbState();
  if (stored === null) {
    return null;
  }
  const kept = viewOf(stored, deps);
  if (kept !== null) {
    return kept;
  }
  const summary = pickFor(stored.number, stored.used, deps);
  if (summary === null) {
    return null;
  }
  const state: ClimbState = {
    ...stored,
    questionKey: summary.key,
    used: [...stored.used, summary.key],
    phase: 'asking',
    chosen: null,
  };
  writeClimbState(state);
  return viewOf(state, deps);
}

/** A new climb from question 1. Null when the pack has no question. */
export function startClimb(partial?: Partial<ClimbDeps>): ClimbView | null {
  const deps = resolveDeps(partial);
  const summary = pickFor(1, [], deps);
  if (summary === null) {
    return null;
  }
  const state: ClimbState = {
    id: deps.newId(),
    number: 1,
    questionKey: summary.key,
    used: [summary.key],
    phase: 'asking',
    chosen: null,
  };
  writeClimbState(state);
  notifyQuiz();
  return viewOf(state, deps);
}

/**
 * Answers the question in the climb. The answer row is written first, then the phase. Answering again (the phase is no
 * longer asking) or an unknown position changes nothing and returns the climb as it is.
 */
export function answerClimb(position: number, partial?: Partial<ClimbDeps>): ClimbView | null {
  const deps = resolveDeps(partial);
  const view = currentClimb(deps);
  if (view === null || view.state.phase !== 'asking') {
    return view;
  }
  const option = view.question.options.find((candidate) => candidate.position === position);
  if (option === undefined) {
    return view;
  }
  recordAnswer(
    {
      questionKey: view.state.questionKey,
      category: view.question.categorySlug,
      climbId: view.state.id,
      chosen: position,
      correct: option.isRight,
      answeredAt: deps.now(),
    },
    { db: deps.user, now: deps.now, newId: deps.newId },
  );
  const state: ClimbState = { ...view.state, phase: option.isRight ? 'right' : 'wrong', chosen: position };
  writeClimbState(state);
  notifyQuiz();
  return { state, question: view.question };
}

/**
 * The next question after a right answer (only from `right`; any other phase changes nothing). Its number is one more,
 * so its difficulty is the next one's. If every question was already asked in this climb, the climb ends and the
 * result is null.
 */
export function nextQuestion(partial?: Partial<ClimbDeps>): ClimbView | null {
  const deps = resolveDeps(partial);
  const view = currentClimb(deps);
  if (view === null || view.state.phase !== 'right') {
    return view;
  }
  const number = view.state.number + 1;
  const summary = pickFor(number, view.state.used, deps);
  if (summary === null) {
    storage.remove(storageKeys.quiz.climb);
    notifyQuiz();
    return null;
  }
  const state: ClimbState = {
    ...view.state,
    number,
    questionKey: summary.key,
    used: [...view.state.used, summary.key],
    phase: 'asking',
    chosen: null,
  };
  writeClimbState(state);
  notifyQuiz();
  return viewOf(state, deps);
}

