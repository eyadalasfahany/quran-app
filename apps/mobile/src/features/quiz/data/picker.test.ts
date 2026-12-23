import { pickQuestion } from './picker';
import type { QuizAnswer, QuizQuestionSummary } from './types';

function summary(key: string, difficulty: 1 | 2 | 3): QuizQuestionSummary {
  return { key, text: `سؤال تجريبي ${key}`, textSearch: key, categorySlug: 'fixture-alpha', categoryName: 'فئة تجريبية ١', difficulty };
}

function answer(questionKey: string, correct: boolean, answeredAt: number): QuizAnswer {
  return { id: `${questionKey}-${answeredAt}`, questionKey, category: 'fixture-alpha', climbId: null, chosen: 0, correct, answeredAt, date: '2026-01-05' };
}

const first = () => 0;
const last = () => 0.999999;

describe('pickQuestion', () => {
  const easy = [summary('e1', 1), summary('e2', 1), summary('e3', 1)];
  const medium = [summary('m1', 2), summary('m2', 2)];
  const hard = [summary('h1', 3), summary('h2', 3)];
  const all = [...easy, ...medium, ...hard];

  it('takes the difficulty of the number', () => {
    expect(pickQuestion({ summaries: all, answers: [], usedInClimb: [], number: 1, random: first })?.difficulty).toBe(1);
    expect(pickQuestion({ summaries: all, answers: [], usedInClimb: [], number: 11, random: first })?.difficulty).toBe(2);
    expect(pickQuestion({ summaries: all, answers: [], usedInClimb: [], number: 26, random: first })?.difficulty).toBe(3);
  });

  it('picks a random question among those never answered, from the random source', () => {
    expect(pickQuestion({ summaries: easy, answers: [], usedInClimb: [], number: 1, random: first })?.key).toBe('e1');
    expect(pickQuestion({ summaries: easy, answers: [], usedInClimb: [], number: 1, random: last })?.key).toBe('e3');
  });

  it('never picks a question already used in this climb', () => {
    const picked = pickQuestion({ summaries: easy, answers: [], usedInClimb: ['e1', 'e2'], number: 2, random: first });
    expect(picked?.key).toBe('e3');
  });

  it('prefers never answered questions over answered ones', () => {
    const answers = [answer('e1', true, 100), answer('e2', false, 50)];
    expect(pickQuestion({ summaries: easy, answers, usedInClimb: [], number: 1, random: first })?.key).toBe('e3');
  });

  it('then takes the wrong ones, longest ago first, before the right ones', () => {
    const answers = [answer('e1', false, 300), answer('e2', false, 100), answer('e3', true, 10)];
    expect(pickQuestion({ summaries: easy, answers, usedInClimb: [], number: 1, random: first })?.key).toBe('e2');

    const onlyRightLeft = [answer('e1', true, 300), answer('e2', false, 400), answer('e3', true, 10)];
    expect(pickQuestion({ summaries: easy, answers: onlyRightLeft, usedInClimb: ['e2'], number: 1, random: first })?.key).toBe('e3');
  });

  it('judges a question by its latest answer', () => {
    const answers = [answer('e1', false, 100), answer('e1', true, 200), answer('e2', false, 150), answer('e3', true, 10)];
    // e1 is right now; the wrong one is e2.
    expect(pickQuestion({ summaries: easy, answers, usedInClimb: [], number: 1, random: first })?.key).toBe('e2');
  });

  it('takes the right ones, longest ago first, when nothing else is left', () => {
    const answers = [answer('e1', true, 300), answer('e2', true, 100), answer('e3', true, 200)];
    expect(pickQuestion({ summaries: easy, answers, usedInClimb: [], number: 1, random: first })?.key).toBe('e2');
  });

  it('takes the nearest difficulty when the number\'s difficulty is used up in this climb', () => {
    // Hard questions 26 onward: both used, so the medium ones come next.
    const picked = pickQuestion({ summaries: all, answers: [], usedInClimb: ['h1', 'h2'], number: 26, random: first });
    expect(picked?.difficulty).toBe(2);

    // Medium used up for number 11: the easy ones are the nearest, then hard.
    expect(pickQuestion({ summaries: all, answers: [], usedInClimb: ['m1', 'm2'], number: 11, random: first })?.difficulty).toBe(1);

    // Easy used up for number 1: medium first.
    expect(pickQuestion({ summaries: all, answers: [], usedInClimb: ['e1', 'e2', 'e3'], number: 1, random: first })?.difficulty).toBe(2);
  });

  it('falls back to hard when the easy and medium questions are used up', () => {
    const picked = pickQuestion({ summaries: all, answers: [], usedInClimb: ['e1', 'e2', 'e3', 'm1', 'm2'], number: 1, random: first });
    expect(picked?.difficulty).toBe(3);
  });

  it('returns null only when every question was used in this climb', () => {
    expect(pickQuestion({ summaries: all, answers: [], usedInClimb: all.map((question) => question.key), number: 1, random: first })).toBeNull();
    expect(pickQuestion({ summaries: [], answers: [], usedInClimb: [], number: 1, random: first })).toBeNull();
  });
});
