import { act, cleanup, renderHook } from '@testing-library/react-native';
import type { DatabaseSync } from 'node:sqlite';

import { i18n } from '@/core/i18n';
import type { SqlExecutor } from '@/core/db/sql-executor';
import type { ScopeSummary } from './progress';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';
import { useSessionCategoryProgress } from './hooks';
import { loadAzkarDevFixtures } from './__fixtures__/dev-fixtures';
import { periodKey } from './progress';

// The content database and the progress summaries are injected per test. Names start with `mock` so the factories may use them.
let mockExecutor: SqlExecutor | null = null;
let mockRows: ScopeSummary[] = [];

jest.mock('@/core/db/content/open', () => ({
  useContentDb: () => ({ ready: true, error: null }),
  openContentDb: () => ({ executor: mockExecutor }),
}));

jest.mock('./progress-summary-store', () => ({
  azkarProgressSummaries: {
    subscribe: () => () => undefined,
    getSnapshot: () => mockRows,
  },
}));

describe('a session marked done by hand', () => {
  let database: DatabaseSync;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    mockExecutor = opened.executor;
    loadAzkarDevFixtures(opened.executor);
    i18n.changeLanguage('ar');
    jest.useFakeTimers({ now: new Date(2026, 10, 1, 9, 0, 0) });
  });

  afterEach(async () => {
    await act(async () => {
      jest.runOnlyPendingTimers();
      cleanup();
    });
    jest.useRealTimers();
    mockExecutor = null;
    mockRows = [];
    database.close();
  });

  it('makes its daily goal done once every dhikr of the session is marked', async () => {
    // Marking the session by hand completes its three units, so the scope summary counts all of them.
    mockRows = [{ completedUnits: 3, periodKey: periodKey('daily', new Date(2026, 10, 1, 9, 0)), scopeKey: 'category:morning', updatedAt: 1 }];

    const { result } = await renderHook(() => useSessionCategoryProgress('ar'));
    await act(async () => {});

    expect(result.current.find((session) => session.id === 'morning')).toMatchObject({ completed: 3, total: 3, done: true });
  });
});
