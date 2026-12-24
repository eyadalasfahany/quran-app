import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { answersOf, listAnswers, quizTotals, recordAnswer, recordAnswerOnce } from './answers-repository';
import { notifyQuiz, subscribeQuiz } from './quiz-store';
import { EMPTY_QUIZ_TOTALS } from './types';

const DAY = Date.UTC(2026, 0, 5, 12);

describe('quiz answers repository', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;
  let counter: number;

  beforeEach(() => {
    const opened = openAzkarUserDb();
    database = opened.database;
    executor = opened.executor;
    counter = 0;
  });

  afterEach(() => {
    database.close();
  });

  const store = () => ({
    db: executor,
    now: () => DAY,
    newId: () => {
      counter += 1;
      return `answer-${counter}`;
    },
  });

  function record(questionKey: string, correct: boolean, climbId: string | null, answeredAt = DAY, category = 'fixture-alpha') {
    return recordAnswer({ questionKey, category, climbId, chosen: correct ? 0 : 1, correct, answeredAt }, store());
  }

  it('writes an answer with a fixed id once', () => {
    const input = { id: 'room:r1:1:0', questionKey: 'fixture/1/1', category: 'fixture-alpha', climbId: null, chosen: 0, correct: true };
    expect(recordAnswerOnce(input, store())).toMatchObject({ id: 'room:r1:1:0', correct: true });
    expect(recordAnswerOnce(input, store())).toBeNull();
    expect(listAnswers(store())).toHaveLength(1);
  });

  it('counts a game’s right answer among the previous answers, and never toward the medals', () => {
    const game = { questionKey: 'fixture/1/1', category: 'fixture-alpha', climbId: null, chosen: 0, correct: true };
    recordAnswerOnce({ ...game, id: 'room:r1:1:0' }, store());
    recordAnswerOnce({ ...game, id: 'challenge:c1:0', questionKey: 'fixture/1/2' }, store());
    expect(quizTotals(store())).toMatchObject({ answered: 2, right: 2, wrong: 0, bestRun: 0, rightTotal: 0, rightByCategory: new Map() });
    record('fixture/1/1', true, 'climb-1');
    expect(quizTotals(store())).toMatchObject({ answered: 2, rightTotal: 1 });
  });

  it('writes one row with the local day and returns it', () => {
    const answer = record('fixture/1/1', true, 'climb-1');

    expect(answer).toEqual({
      id: 'answer-1',
      questionKey: 'fixture/1/1',
      category: 'fixture-alpha',
      climbId: 'climb-1',
      chosen: 0,
      correct: true,
      answeredAt: DAY,
      date: '2026-01-05',
    });
    expect(database.prepare('SELECT correct, chosen FROM quiz_answers').get()).toEqual({ correct: 1, chosen: 0 });
  });

  it('tells the quiz hub after each write', () => {
    const listener = jest.fn();
    const unsubscribe = subscribeQuiz(listener);

    record('fixture/1/1', false, null);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    notifyQuiz();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('lists answers newest first and reads the answers of one question', () => {
    record('fixture/1/1', true, 'climb-1', DAY);
    record('fixture/1/2', false, 'climb-1', DAY + 1000);
    record('fixture/1/1', false, null, DAY + 2000);

    expect(listAnswers(store()).map((answer) => answer.questionKey)).toEqual(['fixture/1/1', 'fixture/1/2', 'fixture/1/1']);
    expect(answersOf('fixture/1/1', store()).map((answer) => answer.correct)).toEqual([false, true]);
    expect(answersOf('fixture/none', store())).toEqual([]);
  });

  it('reads empty totals with no answers', () => {
    expect(quizTotals(store())).toEqual(EMPTY_QUIZ_TOTALS);
  });

  it('keeps the best run, the distinct counts and the hard climbs', () => {
    // Climb A: 3 right, then wrong. Climb B: 26 right (it reached question 26).
    for (let index = 1; index <= 3; index += 1) {
      record(`fixture/a/${index}`, true, 'climb-a', DAY + index);
    }
    record('fixture/a/4', false, 'climb-a', DAY + 4);
    for (let index = 1; index <= 26; index += 1) {
      record(`fixture/b/${index}`, true, 'climb-b', DAY + index, index % 2 === 0 ? 'fixture-alpha' : 'fixture-beta');
    }

    const totals = quizTotals(store());
    expect(totals.bestRun).toBe(26);
    expect(totals.hardClimbs).toBe(1);
    expect(totals.answered).toBe(30);
    expect(totals.right).toBe(29);
    expect(totals.wrong).toBe(1);
    expect(totals.rightTotal).toBe(29);
  });

  it('counts a question by its latest answer for right and wrong', () => {
    record('fixture/1/1', false, 'climb-1', DAY);
    record('fixture/1/1', true, null, DAY + 5000);
    record('fixture/1/2', true, 'climb-1', DAY + 1);
    record('fixture/1/2', false, null, DAY + 9000);

    const totals = quizTotals(store());
    expect(totals.answered).toBe(2);
    expect(totals.right).toBe(1);
    expect(totals.wrong).toBe(1);
    // Ever right: both questions, each once, however many times they were answered.
    expect(totals.rightTotal).toBe(2);
  });

  it('counts the distinct questions ever right per category', () => {
    record('fixture/1/1', true, 'climb-1', DAY, 'fixture-alpha');
    record('fixture/1/1', true, null, DAY + 1, 'fixture-alpha');
    record('fixture/1/2', true, 'climb-1', DAY + 2, 'fixture-alpha');
    record('fixture/2/1', false, 'climb-1', DAY + 3, 'fixture-beta');
    record('fixture/2/2', true, null, DAY + 4, 'fixture-beta');

    const totals = quizTotals(store());
    expect(totals.rightByCategory).toEqual(
      new Map([
        ['fixture-alpha', 2],
        ['fixture-beta', 1],
      ]),
    );
    expect(totals.rightTotal).toBe(3);
  });

  it('does not count a climb of fewer than 25 right answers as a hard climb', () => {
    for (let index = 1; index <= 24; index += 1) {
      record(`fixture/c/${index}`, true, 'climb-c', DAY + index);
    }
    expect(quizTotals(store()).hardClimbs).toBe(0);
    expect(quizTotals(store()).bestRun).toBe(24);
  });

  it('ignores answers from the list when it counts the best run', () => {
    record('fixture/l/1', true, null, DAY);
    record('fixture/l/2', true, null, DAY + 1);
    expect(quizTotals(store()).bestRun).toBe(0);
    expect(quizTotals(store()).rightTotal).toBe(2);
  });

  it('returns empty totals when the table is missing', () => {
    database.exec('DROP TABLE quiz_answers');
    expect(quizTotals(store())).toEqual(EMPTY_QUIZ_TOTALS);
  });
});
