import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarContentDb, openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { answersOf } from './answers-repository';
import { answerFromList } from './list-answer';
import { fixtureQuestions, loadQuizFixture } from './__fixtures__/quiz-pack';

describe('answerFromList', () => {
  let contentDb: DatabaseSync;
  let userDb: DatabaseSync;
  let content: SqlExecutor;
  let user: SqlExecutor;

  beforeEach(() => {
    const contentOpened = openAzkarContentDb();
    contentDb = contentOpened.database;
    content = contentOpened.executor;
    const userOpened = openAzkarUserDb();
    userDb = userOpened.database;
    user = userOpened.executor;
    loadQuizFixture(content, [...fixtureQuestions(1, 2, 1)]);
  });

  afterEach(() => {
    contentDb.close();
    userDb.close();
  });

  const deps = () => ({ db: user, content, now: () => 1_700_000_000_000, newId: () => 'list-1' });

  it('records an answer with no climb, and it is right when the option is right', () => {
    const answer = answerFromList('fixture/1/1', 0, deps());
    expect(answer).toMatchObject({ questionKey: 'fixture/1/1', climbId: null, chosen: 0, correct: true, category: 'fixture-alpha' });
    expect(answersOf('fixture/1/1', { db: user })).toHaveLength(1);
  });

  it('records a wrong answer from the list as wrong', () => {
    expect(answerFromList('fixture/1/2', 2, deps())).toMatchObject({ correct: false, chosen: 2 });
  });

  it('refuses a second answer to a question that already has one', () => {
    answerFromList('fixture/1/1', 0, deps());
    expect(answerFromList('fixture/1/1', 1, deps())).toBeNull();
    expect(answersOf('fixture/1/1', { db: user })).toHaveLength(1);
  });

  it('refuses a question the pack does not hold, and a position that is not an option', () => {
    expect(answerFromList('fixture/unknown/0', 0, deps())).toBeNull();
    expect(answerFromList('fixture/1/1', 9, deps())).toBeNull();
    expect(answersOf('fixture/1/1', { db: user })).toEqual([]);
  });
});
