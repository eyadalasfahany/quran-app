import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

import { configureUserDatabase } from '@/core/db/user/pragmas';
import type { SqlExecutor } from '@/core/db/sql-executor';

import { applyContentMigrations } from '../../../../jest/apply-content-migrations';
import { openNodeSqlite } from '../../../../jest/node-sqlite-executor';
import { listReadingDays, MUSHAF_PAGE_COUNT, setDayPages } from './repository';

const migrationsDir = join(process.cwd(), 'src/core/db/user/migrations');

function openUser(): { database: DatabaseSync; executor: SqlExecutor } {
  const opened = openNodeSqlite(':memory:');
  configureUserDatabase(opened.executor);
  applyContentMigrations(opened.executor, migrationsDir);
  return opened;
}

function rows(database: DatabaseSync): { date: string; pages: number; updated_at: number }[] {
  return database
    .prepare('SELECT date, pages, updated_at FROM reading_log ORDER BY date')
    .all() as { date: string; pages: number; updated_at: number }[];
}

describe('reading log repository', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    ({ database, executor } = openUser());
  });

  afterEach(() => {
    database.close();
  });

  it('exposes the 604 Madinah pages', () => {
    expect(MUSHAF_PAGE_COUNT).toBe(604);
  });

  it('sets the pages for a day', () => {
    setDayPages({ date: '2026-12-15', pages: 5, now: 1000 }, executor);

    expect(rows(database)).toEqual([{ date: '2026-12-15', pages: 5, updated_at: 1000 }]);
  });

  it('overwrites the day total instead of adding to it', () => {
    setDayPages({ date: '2026-12-15', pages: 5, now: 1000 }, executor);
    setDayPages({ date: '2026-12-15', pages: 12, now: 2000 }, executor);

    expect(rows(database)).toEqual([{ date: '2026-12-15', pages: 12, updated_at: 2000 }]);
  });

  it('deletes the day when set to 0', () => {
    setDayPages({ date: '2026-12-15', pages: 5, now: 1000 }, executor);
    setDayPages({ date: '2026-12-15', pages: 0, now: 2000 }, executor);

    expect(rows(database)).toEqual([]);
  });

  it('setting 0 on a day with no row does nothing', () => {
    setDayPages({ date: '2026-12-15', pages: 0, now: 2000 }, executor);

    expect(rows(database)).toEqual([]);
  });

  it('accepts the first and last page count', () => {
    setDayPages({ date: '2026-12-14', pages: 1, now: 1 }, executor);
    setDayPages({ date: '2026-12-15', pages: 604, now: 1 }, executor);

    expect(rows(database).map((row) => row.pages)).toEqual([1, 604]);
  });

  it('rejects page counts outside 0..604 and non-integers', () => {
    expect(() => setDayPages({ date: '2026-12-15', pages: -1, now: 1 }, executor)).toThrow();
    expect(() => setDayPages({ date: '2026-12-15', pages: 605, now: 1 }, executor)).toThrow();
    expect(() => setDayPages({ date: '2026-12-15', pages: 1.5, now: 1 }, executor)).toThrow();
    expect(() => setDayPages({ date: '2026-12-15', pages: Number.NaN, now: 1 }, executor)).toThrow();
    expect(rows(database)).toEqual([]);
  });

  it('rejects a bad date', () => {
    expect(() => setDayPages({ date: '15-12-2026', pages: 5, now: 1 }, executor)).toThrow();
    expect(() => setDayPages({ date: '2026-12-15T10:00', pages: 5, now: 1 }, executor)).toThrow();
    expect(rows(database)).toEqual([]);
  });

  it('lists the pages per day, oldest first', () => {
    setDayPages({ date: '2026-12-16', pages: 3, now: 1 }, executor);
    setDayPages({ date: '2026-12-14', pages: 7, now: 1 }, executor);

    expect(listReadingDays(executor)).toEqual([
      { date: '2026-12-14', pages: 7 },
      { date: '2026-12-16', pages: 3 },
    ]);
  });

  it('lists nothing for an empty history', () => {
    expect(listReadingDays(executor)).toEqual([]);
  });
});
