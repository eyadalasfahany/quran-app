import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { openAzkarContentDb, openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { answerClimb, currentClimb, nextQuestion, startClimb, type ClimbDeps } from './climb';
import { answersOf, quizTotals } from './answers-repository';
import { notifyQuiz, subscribeQuiz } from './quiz-store';
import { fixtureQuestions, loadQuizFixture } from './__fixtures__/quiz-pack';

describe('climb', () => {
  let contentDb: DatabaseSync;
  let userDb: DatabaseSync;
  let content: SqlExecutor;
  let user: SqlExecutor;
  let counter: number;
  let clock: number;

  /** The fixture's right answer is always position 0 unless a test says otherwise. */
  function deps(overrides: Partial<ClimbDeps> = {}): Partial<ClimbDeps> {
    return {
      content,
      user,
      random: () => 0,
      now: () => clock,
      newId: () => {
        counter += 1;
        return `climb-${counter}`;
      },
      ...overrides,
    };
  }

  beforeEach(() => {
    const contentOpened = openAzkarContentDb();
    contentDb = contentOpened.database;
    content = contentOpened.executor;
    const userOpened = openAzkarUserDb();
    userDb = userOpened.database;
    user = userOpened.executor;
    counter = 0;
    clock = Date.UTC(2026, 0, 5, 12);
    storage.remove(storageKeys.quiz.climb);
  });

  afterEach(() => {
    storage.remove(storageKeys.quiz.climb);
    contentDb.close();
    userDb.close();
  });

  it('has no climb before one is started, and starts at question 1', () => {
    loadQuizFixture(content);
    expect(currentClimb(deps())).toBeNull();

    const view = startClimb(deps());
    expect(view?.state).toEqual({
      id: 'climb-1',
      number: 1,
      questionKey: 'fixture/1/1',
      used: ['fixture/1/1'],
      phase: 'asking',
      chosen: null,
    });
    expect(view?.question.key).toBe('fixture/1/1');
  });

  it('starts no climb without a pack', () => {
    expect(startClimb(deps())).toBeNull();
    expect(storage.contains(storageKeys.quiz.climb)).toBe(false);
  });

  it('keeps the same question after a restart of the app (the state is in storage)', () => {
    loadQuizFixture(content);
    startClimb(deps());
    const before = currentClimb(deps());
    const after = currentClimb(deps({ random: () => 0.9 }));
    expect(after?.state).toEqual(before?.state);
    expect(after?.question.key).toBe(before?.question.key);
  });

  it('writes the answer row first, then the right phase, and the answer shows the right one', () => {
    loadQuizFixture(content);
    startClimb(deps());

    const view = answerClimb(0, deps());
    expect(view?.state).toMatchObject({ phase: 'right', chosen: 0, number: 1 });
    expect(answersOf('fixture/1/1', { db: user })).toEqual([
      expect.objectContaining({ climbId: 'climb-1', correct: true, chosen: 0, category: 'fixture-alpha', date: '2026-01-05' }),
    ]);
  });

  it('ends the climb on a wrong answer, and restarts from question 1 with the same storage', () => {
    loadQuizFixture(content);
    startClimb(deps());

    const view = answerClimb(1, deps());
    expect(view?.state).toMatchObject({ phase: 'wrong', chosen: 1 });
    expect(nextQuestion(deps())?.state.phase).toBe('wrong');

    const restarted = startClimb(deps());
    expect(restarted?.state).toMatchObject({ number: 1, questionKey: 'fixture/1/2', phase: 'asking', chosen: null });
    expect(restarted?.state.id).not.toBe('climb-1');
  });

  it('ignores a second answer while the phase is no longer asking', () => {
    loadQuizFixture(content);
    startClimb(deps());
    answerClimb(0, deps());

    const again = answerClimb(1, deps());
    expect(again?.state).toMatchObject({ phase: 'right', chosen: 0 });
    expect(answersOf('fixture/1/1', { db: user })).toHaveLength(1);
  });

  it('ignores an option position the question does not have', () => {
    loadQuizFixture(content);
    startClimb(deps());
    const view = answerClimb(7, deps());
    expect(view?.state.phase).toBe('asking');
    expect(answersOf('fixture/1/1', { db: user })).toEqual([]);
  });

  it('moves to the next question only from right, one number on, never repeating in the climb', () => {
    loadQuizFixture(content);
    startClimb(deps());

    expect(nextQuestion(deps())?.state.phase).toBe('asking');
    expect(nextQuestion(deps())?.state.number).toBe(1);

    answerClimb(0, deps());
    const second = nextQuestion(deps());
    expect(second?.state).toEqual({
      id: 'climb-1',
      number: 2,
      questionKey: 'fixture/1/2',
      used: ['fixture/1/1', 'fixture/1/2'],
      phase: 'asking',
      chosen: null,
    });
  });

  it('asks the harder questions as the number rises', () => {
    loadQuizFixture(content, [...fixtureQuestions(1, 12, 1), ...fixtureQuestions(2, 16, 13), ...fixtureQuestions(3, 3, 29)]);
    startClimb(deps());
    let view = currentClimb(deps());
    for (let number = 2; number <= 26; number += 1) {
      answerClimb(0, deps());
      view = nextQuestion(deps());
      expect(view?.state.number).toBe(number);
      expect(view?.question.difficulty).toBe(number < 11 ? 1 : number < 26 ? 2 : 3);
    }
  });

  it('replaces a question the pack no longer holds with one of the same number, and keeps the climb', () => {
    loadQuizFixture(content);
    startClimb(deps());
    answerClimb(0, deps());
    nextQuestion(deps());
    content.run('DELETE FROM quiz_options WHERE question_id = 2');
    content.run('DELETE FROM quiz_questions WHERE id = 2');

    const view = currentClimb(deps());
    expect(view?.state.id).toBe('climb-1');
    expect(view?.state.number).toBe(2);
    expect(view?.state.questionKey).not.toBe('fixture/1/2');
    expect(view?.state.used).toEqual(['fixture/1/1', 'fixture/1/2', view?.state.questionKey]);
  });

  it('removes a corrupt stored climb and reads no climb', () => {
    loadQuizFixture(content);
    storage.set(storageKeys.quiz.climb, '{not json');
    expect(currentClimb(deps())).toBeNull();
    expect(storage.contains(storageKeys.quiz.climb)).toBe(false);

    storage.set(storageKeys.quiz.climb, JSON.stringify({ id: 'x', number: 0, questionKey: 'k', used: [], phase: 'asking', chosen: null }));
    expect(currentClimb(deps())).toBeNull();
    expect(storage.contains(storageKeys.quiz.climb)).toBe(false);
  });

  it('rejects a stored phase and choice that do not agree', () => {
    loadQuizFixture(content);
    storage.set(
      storageKeys.quiz.climb,
      JSON.stringify({ id: 'x', number: 1, questionKey: 'fixture/1/1', used: ['fixture/1/1'], phase: 'right', chosen: null }),
    );
    expect(currentClimb(deps())).toBeNull();
  });

  it('ends the climb and writes nothing when every question has been asked in it', () => {
    loadQuizFixture(content, fixtureQuestions(1, 2, 1));
    startClimb(deps());
    answerClimb(0, deps());
    expect(nextQuestion(deps())?.question.key).toBe('fixture/1/2');
    answerClimb(0, deps());

    expect(nextQuestion(deps())).toBeNull();
    expect(storage.contains(storageKeys.quiz.climb)).toBe(false);
    expect(quizTotals({ db: user }).bestRun).toBe(2);
  });

  it('tells the quiz hub after each change of the climb', () => {
    loadQuizFixture(content);
    const listener = jest.fn();
    const unsubscribe = subscribeQuiz(listener);

    startClimb(deps());
    answerClimb(0, deps());
    nextQuestion(deps());
    expect(listener).toHaveBeenCalledTimes(4);

    unsubscribe();
    notifyQuiz();
    expect(listener).toHaveBeenCalledTimes(4);
  });
});
