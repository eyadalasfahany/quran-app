import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarUserDb } from '../../../../../jest/azkar-test-db';
import { openRewardsContentDb } from '../../data/__fixtures__/rewards-fixtures';
import { ActivityBuffer, FLUSH_DELAY_MS } from '../../recording/buffer';
import { MIN_PAGE_MS, PageTurnTracker, type ContentLookup } from '../../recording/page-turns';
import { RewardsEngine, type EngineDeps, type EngineSources } from '../engine';
import type { FlagStore } from '../flags';

/** The flags in memory. `failOn` makes the named method throw once, to test a crash at that step. */
export function memoryFlags(failOn?: keyof FlagStore): FlagStore & { values: Map<string, unknown> } {
  const values = new Map<string, unknown>();
  let armed = failOn !== undefined;
  const guard = <T>(name: keyof FlagStore, run: () => T): T => {
    if (armed && name === failOn) {
      armed = false;
      throw new Error(`injected failure at ${name}`);
    }
    return run();
  };
  return {
    values,
    isDone: () => guard('isDone', () => values.get('done') === true),
    markDone: () => guard('markDone', () => values.set('done', true)),
    getPending: () => guard('getPending', () => values.get('pending') as string[] | undefined),
    setPending: (ids) => guard('setPending', () => values.set('pending', [...ids])),
    clearPending: () => guard('clearPending', () => values.delete('pending')),
    getCount: () => (values.get('count') as number | undefined) ?? 0,
    setCount: (count) => guard('setCount', () => (count > 0 ? values.set('count', count) : values.delete('count'))),
  };
}

/** A user.db executor whose statements matching `pattern` throw, once when `once` is set. */
export function faultyExecutor(db: SqlExecutor, pattern: RegExp, once = true): SqlExecutor {
  let armed = true;
  const check = (sql: string) => {
    if (armed && pattern.test(sql)) {
      if (once) {
        armed = false;
      }
      throw new Error(`injected failure for ${pattern}`);
    }
  };
  return {
    exec: (sql) => db.exec(sql),
    run: (sql, params) => {
      check(sql);
      db.run(sql, params);
    },
    get: (sql, params) => {
      check(sql);
      return db.get(sql, params);
    },
    all: (sql, params) => {
      check(sql);
      return db.all(sql, params);
    },
    transaction: (fn) => db.transaction(fn),
  };
}

export type Harness = {
  database: DatabaseSync;
  db: SqlExecutor;
  contentDb: SqlExecutor;
  flags: ReturnType<typeof memoryFlags>;
  buffer: ActivityBuffer;
  tracker: PageTurnTracker;
  prayerOn: { value: boolean };
  /** Runs what a bell change runs in the app. */
  ringBellChange(): void;
  /** Runs what a recorded quiz answer runs in the app (ADR 0140). */
  ringQuizChange(): void;
  deps: EngineDeps;
  /** Reads `pages` in order, each on screen for the flown-past window. The last page stays open; the buffer then flushes. */
  readPages(pages: readonly number[]): void;
  /** Waits for the pending promises and the buffer, as the app does between taps. */
  settle(): Promise<void>;
  makeEngine(overrides?: Partial<EngineDeps>): RewardsEngine;
  /** Inserts a row straight into the activity log, as a past day. */
  setActivity(date: string, metric: string, value: number): void;
  /** Inserts the completed unit of a session category, in one period (the period's key is `periodKey`). */
  completeSession(categoryId: string, completedAt: number, periodKey: string): void;
  /** Inserts the session's «إتمام» marker for one period. */
  completeMarker(categoryId: string, completedAt: number, periodKey: string): void;
};

const LOOKUP: ContentLookup = {
  ayahsStartingOn: () => 1,
  surahPages: () => undefined,
};

/**
 * A harness on real in-memory databases, the real activity buffer and page tracker, and fake timers. The caller calls
 * `jest.useFakeTimers()` and sets the system time first.
 */
export function createHarness(options: { flagsFail?: keyof FlagStore } = {}): Harness {
  const user = openAzkarUserDb();
  const content = openRewardsContentDb();
  // The Azkar reads use the installed azkar resource (`activeAzkarResourceId`), and an entry's category join needs its
  // chapter; the shared fixture installs neither.
  content.executor.run(
    "INSERT INTO azkar_chapters (resource_id, id, source_chapter_id, number, title_ar, title_en) VALUES (1, 1, 'fixture', 1, 'fixture', 'fixture')",
  );
  content.executor.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor, name, name_ar,
       author_name, author_ar, language_code, direction)
     VALUES (1, 'azkar', 1, 'fixture', 0, NULL, 'fixture', 'fixture', 'fixture', 'fixture', 'ar', 'rtl')`,
  );
  const flags = memoryFlags(options.flagsFail);
  const prayerOn = { value: false };
  let bellListener: () => void = () => undefined;
  let quizListener: () => void = () => undefined;
  let pageHook: ((page: number, store: { db?: SqlExecutor; now?: () => number }) => void) | null = null;
  const buffer = new ActivityBuffer({ store: { db: user.executor, now: () => Date.now() }, clock: () => Date.now() });
  const tracker = new PageTurnTracker({
    buffer,
    content: () => LOOKUP,
    onPageCounted: (page, store) => pageHook?.(page, store),
  });

  const sources: EngineSources = {
    subscribeActivity: (listener) => buffer.subscribe(listener),
    subscribePauses: () => () => undefined,
    subscribeForeground: () => () => undefined,
    subscribePrayerBells: (listener) => {
      bellListener = listener;
      return () => undefined;
    },
    subscribeQuiz: (listener) => {
      quizListener = listener;
      return () => undefined;
    },
    setPageHook: (hook) => {
      pageHook = hook;
    },
  };

  const deps: EngineDeps = {
    db: user.executor,
    contentDb: content.executor,
    now: () => Date.now(),
    sources,
    flags,
    readPrayerNotifications: async () => prayerOn.value,
    coords: () => null,
    hijriOf: () => null,
    afterInteractions: (run) => run(),
    schedule: (run, ms) => setTimeout(run, ms),
    cancel: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  };

  return {
    database: user.database,
    db: user.executor,
    contentDb: content.executor,
    flags,
    buffer,
    tracker,
    prayerOn,
    ringBellChange: () => bellListener(),
    ringQuizChange: () => quizListener(),
    deps,
    readPages(pages) {
      tracker.notePersonScroll();
      for (const page of pages) {
        tracker.reportPage(page);
        // A page counts only after the minimum time on screen (page-turns.ts).
        jest.advanceTimersByTime(MIN_PAGE_MS);
      }
      jest.advanceTimersByTime(FLUSH_DELAY_MS);
    },
    async settle() {
      await Promise.resolve();
      await Promise.resolve();
    },
    makeEngine: (overrides = {}) => new RewardsEngine({ ...deps, ...overrides }),
    setActivity(date, metric, value) {
      user.executor.run(
        'INSERT INTO activity_days (date, metric, value, updated_at) VALUES (?, ?, ?, ?)',
        [date, metric, value, Date.now()],
      );
    },
    completeSession(categoryId, completedAt, periodKey) {
      user.executor.run(
        `INSERT INTO azkar_progress (scope_key, period_key, item_key, current_count, completed_at, updated_at)
         VALUES (?, ?, 'ITEM-COUNTED', 3, ?, ?)`,
        [`category:${categoryId}`, periodKey, completedAt, completedAt],
      );
    },
    completeMarker(categoryId, completedAt, periodKey) {
      user.executor.run(
        `INSERT INTO azkar_progress (scope_key, period_key, item_key, current_count, completed_at, updated_at)
         VALUES (?, ?, '__session__', 0, ?, ?)`,
        [`category:${categoryId}`, periodKey, completedAt, completedAt],
      );
    },
  };
}

export function rowsOf(database: DatabaseSync, sql: string): Record<string, unknown>[] {
  return database.prepare(sql).all() as Record<string, unknown>[];
}
