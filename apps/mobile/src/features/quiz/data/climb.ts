import { randomUUID } from 'expo-crypto';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { openContentDb } from '@/core/db/content/open';
import { openUserDb } from '@/core/db/user/open';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { listAnswers, recordAnswer } from './answers-repository';
import { quizCategories, quizQuestion, quizQuestionSummaries } from './content-repository';
import { pickQuestion } from './picker';
import { notifyQuiz } from './quiz-store';
import type { QuizQuestion, QuizQuestionSummary } from './types';

/**
 * A climb («رحلة»): questions from number 1, harder as the number rises, until one answer is wrong. The state lives in
 * MMKV, one climb for all the categories and one for each category (ADR 0155), so an app restart in any phase shows the same thing (docs/plans/quiz.md §3).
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

function parseClimb(value: unknown): ClimbState | null {
  return isClimbState(value)
    ? { id: value.id, number: value.number, questionKey: value.questionKey, used: [...value.used], phase: value.phase, chosen: value.chosen }
    : null;
}

function readJson(key: string): unknown {
  const raw = storage.getString(key);
  if (raw === undefined) {
    return undefined;
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/** The climbs of the single categories, by slug. A damaged entry reads as no climb of that category. */
function readCategoryClimbs(): Record<string, ClimbState> {
  const parsed = readJson(storageKeys.quiz.climbs);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(parsed).flatMap(([slug, value]) => {
      const climb = parseClimb(value);
      return climb === null ? [] : [[slug, climb]];
    }),
  );
}

/** The stored climb of a category (null: every category), validated. Corrupt JSON or a wrong shape reads as no climb. */
function readClimbState(category: string | null): ClimbState | null {
  if (category !== null) {
    return readCategoryClimbs()[category] ?? null;
  }
  const parsed = readJson(storageKeys.quiz.climb);
  const climb = parseClimb(parsed);
  if (climb === null && parsed !== undefined) {
    storage.remove(storageKeys.quiz.climb);
  }
  return climb;
}

/** Stores the climb of a category, or removes it (null). The other categories' climbs stay as they are. */
function writeClimbState(category: string | null, state: ClimbState | null): void {
  if (category === null) {
    if (state === null) {
      storage.remove(storageKeys.quiz.climb);
    } else {
      storage.set(storageKeys.quiz.climb, JSON.stringify(state));
    }
    return;
  }
  const { [category]: _replaced, ...others } = readCategoryClimbs();
  storage.set(storageKeys.quiz.climbs, JSON.stringify(state === null ? others : { ...others, [category]: state }));
}

/** The category the climb asks from, or null for all of them. A stored slug no installed pack has reads as null. */
export function climbCategory(content: SqlExecutor = openContentDb().executor): string | null {
  const slug = storage.getString(storageKeys.quiz.category);
  if (slug === undefined) {
    return null;
  }
  return quizCategories(content).some((category) => category.slug === slug && category.total > 0) ? slug : null;
}

/** Chooses the category (null: all). Each one keeps its own climb, so choosing another loses nothing. */
export function chooseClimbCategory(slug: string | null): void {
  if (slug === null) {
    storage.remove(storageKeys.quiz.category);
  } else {
    storage.set(storageKeys.quiz.category, slug);
  }
  notifyQuiz();
}

/** The next question for this number, or null when there is none or every question of the category was asked in this climb. */
function pickFor(category: string | null, number: number, used: readonly string[], deps: ClimbDeps): QuizQuestionSummary | null {
  return pickQuestion({
    summaries: quizQuestionSummaries(deps.content).filter((summary) => category === null || summary.categorySlug === category),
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
  const category = climbCategory(deps.content);
  const stored = readClimbState(category);
  if (stored === null) {
    return null;
  }
  const kept = viewOf(stored, deps);
  if (kept !== null) {
    return kept;
  }
  const summary = pickFor(category, stored.number, stored.used, deps);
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
  writeClimbState(category, state);
  return viewOf(state, deps);
}

/** A new climb from question 1. Null when the pack has no question. */
export function startClimb(partial?: Partial<ClimbDeps>): ClimbView | null {
  const deps = resolveDeps(partial);
  const category = climbCategory(deps.content);
  const summary = pickFor(category, 1, [], deps);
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
  writeClimbState(category, state);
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
  const category = climbCategory(deps.content);
  const state: ClimbState = { ...view.state, phase: option.isRight ? 'right' : 'wrong', chosen: position };
  writeClimbState(category, state);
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
  const category = climbCategory(deps.content);
  const number = view.state.number + 1;
  const summary = pickFor(category, number, view.state.used, deps);
  if (summary === null) {
    writeClimbState(category, null);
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
  writeClimbState(category, state);
  notifyQuiz();
  return viewOf(state, deps);
}

