import type { DatabaseSync } from 'node:sqlite';

import { act, renderHook } from '@testing-library/react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { openAzkarContentDb, openAzkarUserDb } from '../../../../../jest/azkar-test-db';
import { fixtureQuestions, loadQuizFixture } from '../__fixtures__/quiz-pack';
import { useAnswerFromList } from './useAnswerFromList';
import { useClimb } from './useClimb';
import { useQuizQuestions } from './useQuizQuestions';
import { useQuizReady } from './useQuizReady';
import { useQuizTotals } from './useQuizTotals';

let mockContentExecutor: SqlExecutor;
let mockUserExecutor: SqlExecutor;

jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ executor: mockContentExecutor }) }));
jest.mock('@/core/db/user/open', () => ({ openUserDb: () => ({ executor: mockUserExecutor }) }));

describe('quiz hooks', () => {
  let contentDb: DatabaseSync;
  let userDb: DatabaseSync;

  beforeEach(() => {
    const content = openAzkarContentDb();
    const user = openAzkarUserDb();
    contentDb = content.database;
    userDb = user.database;
    mockContentExecutor = content.executor;
    mockUserExecutor = user.executor;
    loadQuizFixture(mockContentExecutor, fixtureQuestions(1, 3, 1));
    storage.remove(storageKeys.quiz.climb);
  });

  afterEach(() => {
    storage.remove(storageKeys.quiz.climb);
    contentDb.close();
    userDb.close();
  });

  it('reports the quiz as ready once the pack is installed', async () => {
    const { result } = await renderHook(() => useQuizReady());
    expect(result.current).toBe(true);
  });

  it('starts, answers and moves on a climb, and shows the best run', async () => {
    const { result } = await renderHook(() => useClimb());
    expect(result.current.question).toBeNull();

    await act(async () => result.current.restart());
    expect(result.current.question).not.toBeNull();
    expect(result.current.number).toBe(1);
    expect(result.current.phase).toBe('asking');

    await act(async () => result.current.answer(0));
    expect(result.current.phase).toBe('right');
    expect(result.current.chosen).toBe(0);

    await act(async () => result.current.next());
    expect(result.current.number).toBe(2);
    expect(result.current.best).toBe(1);
  });

  it('shows a wrong answer and restarts from question 1', async () => {
    const { result } = await renderHook(() => useClimb());
    await act(async () => result.current.restart());
    await act(async () => result.current.answer(2));
    expect(result.current.phase).toBe('wrong');

    await act(async () => result.current.restart());
    expect(result.current.number).toBe(1);
    expect(result.current.phase).toBe('asking');
  });

  it('counts the totals and lists every question with its state', async () => {
    const totals = await renderHook(() => useQuizTotals());
    expect(totals.result.current.answered).toBe(0);

    const answering = await renderHook(() => useAnswerFromList('fixture/1/1'));
    await act(async () => {
      expect(answering.result.current.answer(0)).toBe(true);
    });
    expect(answering.result.current.answers).toHaveLength(1);
    expect(answering.result.current.question?.key).toBe('fixture/1/1');

    const list = await renderHook(() => useQuizQuestions());
    const states = Object.fromEntries(list.result.current.map((item) => [item.key, item.state]));
    expect(states).toEqual({ 'fixture/1/1': 'right', 'fixture/1/2': 'new', 'fixture/1/3': 'new' });
    expect(totals.result.current.answered).toBe(1);
  });

  it('refuses a second answer from the list and reads the question as missing when the key is unknown', async () => {
    const { result } = await renderHook(() => useAnswerFromList('fixture/unknown/0'));
    expect(result.current.question).toBeNull();

    const once = await renderHook(() => useAnswerFromList('fixture/1/2'));
    await act(async () => {
      expect(once.result.current.answer(0)).toBe(true);
    });
    await act(async () => {
      expect(once.result.current.answer(1)).toBe(false);
    });
  });
});
