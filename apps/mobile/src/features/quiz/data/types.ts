/** The quiz bank (ADR 0140, docs/plans/quiz.md §3–§4). Questions come from `content.db`; answers live in `user.db`. */

/** 1 easy, 2 medium, 3 hard (the pack's `difficulty`). */
export type QuizDifficulty = 1 | 2 | 3;

/** One option as the pack stores it: its position (from 0; three options in Dorar's bank, four in the second) and its text. */
export type QuizOptionRow = {
  position: number;
  text: string;
};

export type QuizOption = QuizOptionRow & {
  isRight: boolean;
};

/** A question with its options, read for one screen. `explanation` is null until a real source gives its text. */
export type QuizQuestion = {
  key: string;
  categorySlug: string;
  categoryName: string;
  difficulty: QuizDifficulty;
  text: string;
  options: QuizOption[];
  verseKey: string | null;
  explanation: string | null;
  explanationSource: string | null;
};

/** The list-sized view of a question: enough to search, filter and sort, never the options. */
export type QuizQuestionSummary = {
  key: string;
  text: string;
  textSearch: string;
  categorySlug: string;
  categoryName: string;
  difficulty: QuizDifficulty;
};

/** A category with the number of questions the installed packs have in it. */
export type QuizCategory = {
  slug: string;
  name: string;
  total: number;
};

/** One recorded answer. `climbId` is null when the question was answered from the all-questions list. */
export type QuizAnswer = {
  id: string;
  questionKey: string;
  category: string;
  climbId: string | null;
  chosen: number;
  correct: boolean;
  answeredAt: number;
  date: string;
};

/** The state of a question for the all-questions list. */
export type QuizQuestionState = 'new' | 'right' | 'wrong';

export type QuizQuestionListItem = QuizQuestionSummary & {
  state: QuizQuestionState;
};

/** What the medals and the home screen count, read in a few queries (`answers-repository.ts`). */
export type QuizTotals = {
  /** The most correct answers in one climb. */
  bestRun: number;
  /** Distinct questions ever answered. */
  answered: number;
  /** Distinct questions whose latest answer is right. */
  right: number;
  /** Distinct questions whose latest answer is wrong. */
  wrong: number;
  /** Distinct questions ever answered right. */
  rightTotal: number;
  /** Climbs with at least 25 correct answers (they reached question 26). */
  hardClimbs: number;
  /** Distinct questions ever answered right, per category slug. */
  rightByCategory: ReadonlyMap<string, number>;
};

export const EMPTY_QUIZ_TOTALS: QuizTotals = {
  bestRun: 0,
  answered: 0,
  right: 0,
  wrong: 0,
  rightTotal: 0,
  hardClimbs: 0,
  rightByCategory: new Map(),
};
