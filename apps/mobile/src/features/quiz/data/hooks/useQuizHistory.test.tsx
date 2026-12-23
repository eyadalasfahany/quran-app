import type { DatabaseSync } from 'node:sqlite';

import { renderHook } from '@testing-library/react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarUserDb } from '../../../../../jest/azkar-test-db';
import { recordAnswer } from '../answers-repository';
import { useQuizHistory } from './useQuizHistory';

let mockUserExecutor: SqlExecutor;

jest.mock('@/core/db/user/open', () => ({ openUserDb: () => ({ executor: mockUserExecutor }) }));

describe('useQuizHistory', () => {
  let database: DatabaseSync;

  beforeEach(() => {
    const opened = openAzkarUserDb();
    database = opened.database;
    mockUserExecutor = opened.executor;
  });

  afterEach(() => {
    database.close();
  });

  it('lists every answer, newest first', async () => {
    recordAnswer({ questionKey: 'fixture/1/1', category: 'fixture-alpha', climbId: null, chosen: 0, correct: true, answeredAt: 100 }, { db: mockUserExecutor });
    recordAnswer({ questionKey: 'fixture/1/2', category: 'fixture-alpha', climbId: null, chosen: 1, correct: false, answeredAt: 200 }, { db: mockUserExecutor });

    const { result } = await renderHook(() => useQuizHistory());
    expect(result.current.map((answer) => answer.questionKey)).toEqual(['fixture/1/2', 'fixture/1/1']);
  });
});
