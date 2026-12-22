import type { SqlExecutor, SqlValue } from '@/core/db/sql-executor';

import { createHarness, type Harness } from './__fixtures__/engine-harness';
import { buildStreaks, nextBoundary, streakMonth } from './streak-view';

const NOON = new Date(2026, 0, 8, 12, 0).getTime();

/** The executor with every statement it runs written to `log`. */
function recording(db: SqlExecutor, log: string[]): SqlExecutor {
  return {
    exec: (sql) => {
      log.push(sql);
      db.exec(sql);
    },
    run: (sql, params) => {
      log.push(sql);
      db.run(sql, params);
    },
    get: <T,>(sql: string, params?: readonly SqlValue[]) => {
      log.push(sql);
      return db.get<T>(sql, params);
    },
    all: <T,>(sql: string, params?: readonly SqlValue[]) => {
      log.push(sql);
      return db.all<T>(sql, params);
    },
    transaction: (fn) => db.transaction(fn),
  };
}

describe('buildStreaks', () => {
  let h: Harness;

  beforeEach(() => {
    jest.useFakeTimers({ now: NOON });
    h = createHarness();
  });

  afterEach(() => {
    h.database.close();
    jest.useRealTimers();
  });

  it('reads no badge table, so Home never pays for the badge snapshot', () => {
    const log: string[] = [];
    buildStreaks({ db: recording(h.db, log), now: NOON, coords: null });
    expect(log.length).toBeGreaterThan(0);
    expect(log.filter((sql) => /badges_earned|read_pages|khatma|bookmarks/.test(sql))).toEqual([]);
  });

  it('counts an Azkar day only when both the morning and the evening are done that day', () => {
    h.setActivity('2026-01-07', 'azkar_session:morning', 1);
    h.setActivity('2026-01-07', 'azkar_session:evening', 1);
    h.setActivity('2026-01-08', 'azkar_session:morning', 1);
    const first = buildStreaks({ db: h.db, now: NOON, coords: null });
    expect(first.view.azkar.total).toBe(1);
    expect(first.view.azkar.todayDone).toBe(false);
    expect(first.view.azkarToday).toEqual({ morning: true, evening: false });

    h.setActivity('2026-01-08', 'azkar_session:evening', 1);
    const second = buildStreaks({ db: h.db, now: NOON, coords: null });
    expect(second.view.azkar.total).toBe(2);
    expect(second.view.azkar.current).toBe(2);
    expect(second.longest.azkarLongest).toBe(2);
  });

  it('keeps the reading streak and its longest run', () => {
    h.setActivity('2026-01-01', 'reading_day', 1);
    h.setActivity('2026-01-02', 'reading_day', 1);
    h.setActivity('2026-01-08', 'reading_day', 1);
    const result = buildStreaks({ db: h.db, now: NOON, coords: null });
    expect(result.view.reading.current).toBe(1);
    expect(result.view.reading.longest).toBe(2);
    expect(result.longest.readingLongest).toBe(2);
  });
});

describe('nextBoundary', () => {
  it('is Dhuhr while it has not passed, and midnight after it', () => {
    expect(nextBoundary(new Date(2026, 0, 8, 11, 0), null)).toEqual(new Date(2026, 0, 8, 12, 0));
    expect(nextBoundary(new Date(2026, 0, 8, 12, 30), null)).toEqual(new Date(2026, 0, 9, 0, 0));
  });
});

describe('streakMonth', () => {
  let h: Harness;

  beforeEach(() => {
    jest.useFakeTimers({ now: NOON });
    h = createHarness();
  });

  afterEach(() => {
    h.database.close();
    jest.useRealTimers();
  });

  it('marks a read day, a missed day after the first read, a day before it as none, and today', () => {
    h.setActivity('2026-01-05', 'reading_day', 1);
    h.setActivity('2026-01-06', 'reading_day', 1);
    const month = streakMonth({ db: h.db, now: NOON, streak: 'reading', year: 2026, month: 1 });
    expect(month.states.get('2026-01-04')).toBe('none');
    expect(month.states.get('2026-01-05')).toBe('read');
    expect(month.states.get('2026-01-07')).toBe('missed');
    expect(month.states.get('2026-01-08')).toBe('today');
    expect(month.states.get('2026-01-09')).toBe('none');
  });
});
