import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { at, openAzkarUserDb } from '../../../../jest/azkar-test-db';
import {
  getProgressRows,
  isSessionComplete,
  lastActiveScope,
  listScopeSummaries,
  completeUnits,
  markSessionComplete,
  recordTap,
  resetScope,
  resetUnit,
  uncompleteUnits,
} from './progress-repository';
import { SESSION_UNIT_KEY, TAP_GUARD_MS } from './progress';

const SCOPE = 'category:morning';
const PERIOD = '2026-10-31';

type Opened = { database: DatabaseSync; executor: SqlExecutor };

function clockOf(values: number[]) {
  let index = 0;
  return () => at(values, Math.min(index++, values.length - 1));
}

describe('progress repository', () => {
  let opened: Opened;

  beforeEach(() => {
    opened = openAzkarUserDb();
  });

  afterEach(() => {
    opened.database.close();
  });

  it('persists an accepted tap and returns completedNow for haptics', () => {
    const store = { db: opened.executor, now: clockOf([1_000, 2_000]) };

    const first = recordTap(SCOPE, PERIOD, 'fixture:item-001', 2, store);
    expect(first).toMatchObject({ accepted: true, completedNow: false });

    const second = recordTap(SCOPE, PERIOD, 'fixture:item-001', 2, store);
    expect(second).toMatchObject({ accepted: true, completedNow: true });

    expect(getProgressRows(SCOPE, PERIOD, { db: opened.executor })).toEqual([
      {
        scopeKey: SCOPE,
        periodKey: PERIOD,
        itemKey: 'fixture:item-001',
        currentCount: 2,
        completedAt: 2_000,
        updatedAt: 2_000,
      },
    ]);
  });

  it('keeps the double-tap guard across calls, using the stored updated_at', () => {
    const store = { db: opened.executor, now: clockOf([1_000, 1_000 + TAP_GUARD_MS - 1]) };

    recordTap(SCOPE, PERIOD, 'fixture:item-002', 33, store);
    const ignored = recordTap(SCOPE, PERIOD, 'fixture:item-002', 33, store);

    expect(ignored).toMatchObject({ accepted: false, completedNow: false });
    expect(getProgressRows(SCOPE, PERIOD, { db: opened.executor })[0]).toMatchObject({
      currentCount: 1,
      updatedAt: 1_000,
    });
  });

  it('marks a null-count unit done in one tap and writes nothing for a rejected tap', () => {
    const store = { db: opened.executor, now: () => 7_000 };

    recordTap(SCOPE, PERIOD, 'fixture:item-003', null, store);
    const after = recordTap(SCOPE, PERIOD, 'fixture:item-003', null, store);

    expect(after.accepted).toBe(false);
    expect(getProgressRows(SCOPE, PERIOD, { db: opened.executor })).toEqual([
      {
        scopeKey: SCOPE,
        periodKey: PERIOD,
        itemKey: 'fixture:item-003',
        currentCount: 0,
        completedAt: 7_000,
        updatedAt: 7_000,
      },
    ]);
  });

  it('keeps progress per period: a new day starts from zero', () => {
    const store = { db: opened.executor, now: clockOf([1_000]) };
    recordTap(SCOPE, PERIOD, 'fixture:item-001', 3, store);

    expect(getProgressRows(SCOPE, '2026-11-01', { db: opened.executor })).toEqual([]);
  });

  it('resets one unit and a whole scope for one period only', () => {
    const store = { db: opened.executor, now: clockOf([1_000, 2_000, 3_000, 4_000]) };
    recordTap(SCOPE, PERIOD, 'fixture:item-001', 3, store);
    recordTap(SCOPE, PERIOD, 'fixture:item-002', 3, store);
    recordTap(SCOPE, '2026-11-01', 'fixture:item-001', 3, store);

    resetUnit(SCOPE, PERIOD, 'fixture:item-001', { db: opened.executor });
    expect(getProgressRows(SCOPE, PERIOD, { db: opened.executor }).map((row) => row.itemKey)).toEqual([
      'fixture:item-002',
    ]);

    resetScope(SCOPE, PERIOD, { db: opened.executor });
    expect(getProgressRows(SCOPE, PERIOD, { db: opened.executor })).toEqual([]);
    expect(getProgressRows(SCOPE, '2026-11-01', { db: opened.executor })).toHaveLength(1);
  });

  it('finds the scope to continue: newest activity with an incomplete unit', () => {
    const store = { db: opened.executor, now: clockOf([1_000, 2_000, 3_000]) };
    recordTap('entry:fixture:entry-001', 'session', 'fixture:item-001', null, store);
    recordTap(SCOPE, PERIOD, 'fixture:item-001', 3, store);
    recordTap('category:travel', 'session', 'fixture:item-007', 5, store);

    const resolve = (scopeKey: string) => {
      if (scopeKey === SCOPE) {
        return { periodKey: PERIOD, total: 3 };
      }
      if (scopeKey === 'category:travel') {
        return { periodKey: 'session', total: 1 };
      }
      if (scopeKey === 'entry:fixture:entry-001') {
        return { periodKey: 'session', total: 1 };
      }
      return null;
    };

    // travel has the newest activity but its one unit is not complete; it still counts as incomplete.
    expect(lastActiveScope(resolve, { db: opened.executor })).toEqual({
      scopeKey: 'category:travel',
      periodKey: 'session',
    });

    // When the newest scope's period is no longer current, it is skipped for the next incomplete scope.
    const travelStale = (scopeKey: string) =>
      scopeKey === 'category:travel' ? { periodKey: 'session-next', total: 1 } : resolve(scopeKey);
    expect(lastActiveScope(travelStale, { db: opened.executor })).toEqual({ scopeKey: SCOPE, periodKey: PERIOD });
  });

  describe('session completion marker («إتمام»)', () => {
    it('is not complete until marked, then stays complete for its scope and period only', () => {
      const store = { db: opened.executor, now: () => 5_000 };
      expect(isSessionComplete(SCOPE, PERIOD, store)).toBe(false);

      markSessionComplete(SCOPE, PERIOD, store);

      expect(isSessionComplete(SCOPE, PERIOD, store)).toBe(true);
      expect(isSessionComplete(SCOPE, '2026-11-01', store)).toBe(false);
      expect(isSessionComplete('category:other', PERIOD, store)).toBe(false);
    });

    it('stores the marker under the reserved key, so it is not a unit', () => {
      markSessionComplete(SCOPE, PERIOD, { db: opened.executor, now: () => 5_000 });

      expect(getProgressRows(SCOPE, PERIOD, { db: opened.executor }).map((row) => row.itemKey)).toEqual([SESSION_UNIT_KEY]);
    });

    it('does not count the marker as a completed unit in the scope summaries', () => {
      recordTap(SCOPE, PERIOD, 'fixture:item-1', 1, { db: opened.executor, now: () => 1_000 });
      markSessionComplete(SCOPE, PERIOD, { db: opened.executor, now: () => 2_000 });

      const summary = listScopeSummaries({ db: opened.executor }).find((row) => row.scopeKey === SCOPE);
      expect(summary?.completedUnits).toBe(1);
    });

    it('is cleared with the rest of the scope by a reset', () => {
      const store = { db: opened.executor, now: () => 5_000 };
      markSessionComplete(SCOPE, PERIOD, store);

      resetScope(SCOPE, PERIOD, store);

      expect(isSessionComplete(SCOPE, PERIOD, store)).toBe(false);
    });

    it('moves its time when marked again, without a second row', () => {
      let clock = 5_000;
      const store = { db: opened.executor, now: () => clock };
      markSessionComplete(SCOPE, PERIOD, store);
      clock = 9_000;
      markSessionComplete(SCOPE, PERIOD, store);

      const rows = getProgressRows(SCOPE, PERIOD, store);
      expect(rows).toHaveLength(1);
      expect(rows[0]?.updatedAt).toBe(9_000);
    });
  });

  describe('marking units by hand', () => {
    const UNITS = [
      { unitKey: 'fixture:item-1', requiredCount: 3 },
      { unitKey: 'fixture:item-2', requiredCount: null },
    ];

    it('completes counted and uncounted units, filling a count in full', () => {
      const store = { db: opened.executor, now: () => 4_000 };
      completeUnits(SCOPE, PERIOD, UNITS, store);

      expect(getProgressRows(SCOPE, PERIOD, store)).toEqual([
        { scopeKey: SCOPE, periodKey: PERIOD, itemKey: 'fixture:item-1', currentCount: 3, completedAt: 4_000, updatedAt: 4_000 },
        { scopeKey: SCOPE, periodKey: PERIOD, itemKey: 'fixture:item-2', currentCount: 0, completedAt: 4_000, updatedAt: 4_000 },
      ]);
    });

    it('keeps the time of a unit that is already completed', () => {
      completeUnits(SCOPE, PERIOD, UNITS, { db: opened.executor, now: () => 4_000 });
      completeUnits(SCOPE, PERIOD, UNITS, { db: opened.executor, now: () => 9_000 });

      const rows = getProgressRows(SCOPE, PERIOD, { db: opened.executor });
      expect(rows.map((row) => row.completedAt)).toEqual([4_000, 4_000]);
    });

    it('counts every unit in the scope summaries once all are completed', () => {
      markSessionComplete(SCOPE, PERIOD, { db: opened.executor, now: () => 2_000 });
      completeUnits(SCOPE, PERIOD, UNITS, { db: opened.executor, now: () => 4_000 });

      const summary = listScopeSummaries({ db: opened.executor }).find((row) => row.scopeKey === SCOPE);
      expect(summary?.completedUnits).toBe(UNITS.length);
    });

    it('clears the session marker and the named units, and leaves the other units', () => {
      const store = { db: opened.executor, now: () => 4_000 };
      completeUnits(SCOPE, PERIOD, UNITS, store);
      markSessionComplete(SCOPE, PERIOD, store);

      uncompleteUnits(SCOPE, PERIOD, ['fixture:item-1'], store);

      expect(isSessionComplete(SCOPE, PERIOD, store)).toBe(false);
      expect(getProgressRows(SCOPE, PERIOD, store).map((row) => row.itemKey)).toEqual(['fixture:item-2']);
    });
  });
});
