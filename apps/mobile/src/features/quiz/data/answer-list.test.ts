import type { QuizAnswer, QuizQuestion, QuizQuestionListItem } from './types';
import { answerListItems, type AnswerListInput } from './answer-list';
import { normalizeQuizQuery } from './search';

const OPTIONS = [
  { position: 0, text: 'مئة', isRight: false },
  { position: 1, text: 'مئة وأربعة عشر', isRight: true },
];

function question(key: string, text: string, categorySlug = 'tafsir'): QuizQuestion {
  return { key, categorySlug, categoryName: categorySlug, difficulty: 1, text, options: OPTIONS, verseKey: null, explanation: null, explanationSource: null };
}

function summary(key: string, text: string, categorySlug = 'tafsir'): QuizQuestionListItem {
  return { key, text, textSearch: normalizeQuizQuery(text).replace(/[؟?]/g, ''), categorySlug, categoryName: categorySlug, difficulty: 1, state: 'new' };
}

function answer(questionKey: string, correct: boolean, answeredAt: number, chosen = 0): QuizAnswer {
  return { id: `${questionKey}-${answeredAt}`, questionKey, category: 'tafsir', climbId: null, chosen, correct, answeredAt, date: '' };
}

const DAY = (answeredAt: number) => (answeredAt < 1000 ? 'old' : answeredAt < 2000 ? 'today' : 'later');
const LABEL = (answeredAt: number) => DAY(answeredAt);

function input(over: Partial<AnswerListInput>): AnswerListInput {
  const questions = new Map([
    ['q1', question('q1', 'كم عدد سور القرآن الكريم؟')],
    ['q2', question('q2', 'ما أطول سورة؟', 'tafsir')],
  ]);
  return {
    history: [answer('q2', true, 2500, 1), answer('q1', false, 1500, 0), answer('q3', true, 500, 1)],
    summaries: new Map([['q1', summary('q1', 'كم عدد سور القرآن الكريم؟')], ['q2', summary('q2', 'ما أطول سورة؟')]]),
    questions,
    status: 'all',
    category: null,
    query: '',
    dayKey: DAY,
    dayLabel: LABEL,
    ...over,
  };
}

describe('answerListItems', () => {
  it('groups rows by day with a heading before each group, newest first', () => {
    const items = answerListItems(input({}));
    expect(items.map((item) => item.kind)).toEqual(['header', 'row', 'header', 'row']);
    expect(items[0]).toMatchObject({ kind: 'header', label: 'later' });
    expect(items[2]).toMatchObject({ kind: 'header', label: 'today' });
  });

  it('leaves out an answer whose question the pack no longer holds', () => {
    const keys = answerListItems(input({})).filter((item) => item.kind === 'row').map((item) => item.key);
    expect(keys).not.toContain('q3');
  });

  it('shows the reader’s answer and the right one for a wrong answer', () => {
    const row = answerListItems(input({})).find((item) => item.kind === 'row' && item.key === 'q1');
    expect(row).toMatchObject({ yourAnswer: 'مئة', rightAnswer: 'مئة وأربعة عشر', correct: false });
  });

  it('filters by right and by wrong', () => {
    expect(answerListItems(input({ status: 'right' })).filter((item) => item.kind === 'row').map((item) => item.key)).toEqual(['q2']);
    expect(answerListItems(input({ status: 'wrong' })).filter((item) => item.kind === 'row').map((item) => item.key)).toEqual(['q1']);
  });

  it('filters by category and by the normalised search', () => {
    expect(answerListItems(input({ category: 'hadith' })).filter((item) => item.kind === 'row')).toEqual([]);
    // The query is normalised like text_search, so أطول and اطول find the same question.
    const byText = answerListItems(input({ query: normalizeQuizQuery('أطول') })).filter((item) => item.kind === 'row');
    expect(byText.map((item) => item.key)).toEqual(['q2']);
    expect(answerListItems(input({ query: normalizeQuizQuery('اطول') })).filter((item) => item.kind === 'row')).toHaveLength(1);
  });

  it('keeps the question text as stored', () => {
    const row = answerListItems(input({})).find((item) => item.kind === 'row' && item.key === 'q2');
    expect(row).toMatchObject({ questionText: 'ما أطول سورة؟' });
  });
});
