import type { RowPosition } from '@/shared/ui/row-position';

import type { QuizAnswer, QuizOption, QuizQuestion, QuizQuestionListItem } from './types';
import { matchesQuizQuery } from './search';

export type StatusFilter = 'all' | 'right' | 'wrong';

export type AnswerListItem =
  | { kind: 'header'; key: string; label: string }
  | {
      kind: 'row';
      key: string;
      questionKey: string;
      questionText: string;
      yourAnswer: string;
      rightAnswer: string;
      correct: boolean;
      /** The row's place in its day's card. */
      position: RowPosition;
    };

export type AnswerListInput = {
  /** Every answer, newest first. */
  history: readonly QuizAnswer[];
  /** The list item of each question in the pack, by key (the text and category). */
  summaries: ReadonlyMap<string, QuizQuestionListItem>;
  /** The question with its options, by key, for the reader's answer and the right one. */
  questions: ReadonlyMap<string, QuizQuestion>;
  status: StatusFilter;
  /** A category slug, or null for every category. */
  category: string | null;
  /** Already normalised (`normalizeQuizQuery`); empty for no search. */
  query: string;
  /** The day an answer was given (`localDateKey`), for grouping. */
  dayKey: (answeredAt: number) => string;
  /** The heading of a day («اليوم», «أمس», or the Hijri date). */
  dayLabel: (answeredAt: number) => string;
};

/** Tells each row its place in its day's card. */
function placeRows(items: readonly AnswerListItem[]): AnswerListItem[] {
  const isRow = (index: number) => items[index]?.kind === 'row';
  return items.map((item, index) => {
    if (item.kind === 'header') {
      return item;
    }
    const first = !isRow(index - 1);
    const last = !isRow(index + 1);
    return { ...item, position: first && last ? 'only' : first ? 'first' : last ? 'last' : 'middle' };
  });
}

function optionText(options: readonly QuizOption[], position: number): string {
  return options.find((option) => option.position === position)?.text ?? '';
}

/**
 * «إجاباتي السابقة» as list items: filtered by status, category and search, one row per question (its latest answer), grouped by
 * day with a heading before each group. An answer whose question is no longer in the pack is left out, never shown bare.
 */
export function answerListItems(input: AnswerListInput): AnswerListItem[] {
  const items: AnswerListItem[] = [];
  let currentDay: string | null = null;
  const seen = new Set<string>();

  for (const answer of input.history) {
    if (seen.has(answer.questionKey)) {
      continue;
    }
    seen.add(answer.questionKey);

    const summary = input.summaries.get(answer.questionKey);
    const question = input.questions.get(answer.questionKey);
    if (summary === undefined && question === undefined) {
      continue;
    }
    const text = summary?.text ?? question?.text ?? '';
    const categorySlug = summary?.categorySlug ?? question?.categorySlug ?? '';
    const textSearch = summary?.textSearch ?? text;
    if (input.status === 'right' && !answer.correct) continue;
    if (input.status === 'wrong' && answer.correct) continue;
    if (input.category !== null && categorySlug !== input.category) continue;
    if (!matchesQuizQuery(textSearch, input.query)) continue;

    const day = input.dayKey(answer.answeredAt);
    if (day !== currentDay) {
      currentDay = day;
      items.push({ kind: 'header', key: `day-${day}`, label: input.dayLabel(answer.answeredAt) });
    }
    const options = question?.options ?? [];
    items.push({
      kind: 'row',
      key: answer.questionKey,
      questionKey: answer.questionKey,
      questionText: text,
      yourAnswer: optionText(options, answer.chosen),
      rightAnswer: options.find((option) => option.isRight)?.text ?? '',
      correct: answer.correct,
      position: 'only',
    });
  }
  return placeRows(items);
}
