import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';
import { loadHadithDevFixtures } from './__fixtures__/dev-fixtures';
import { canSearchHadithAll, loadHadithHits, readHadithHitRows, searchHadith } from './search';

// The background reader runs the same statement on the test database, on the same thread.
const mockRead = jest.fn();

jest.mock('@/core/db/content/search-connection', () => ({
  readContentAsync: (sql: string, params: unknown[]) => Promise.resolve(mockRead(sql, params)),
}));

describe('app-wide hadith search (ADR 0159 §4)', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    loadHadithDevFixtures(executor);
    mockRead.mockReset();
    mockRead.mockImplementation((sql: string, params: unknown[]) => executor.all(sql, params as never[]));
  });

  afterEach(() => {
    database.close();
  });

  it('searches from two letters: a one-letter query or «ال» alone is not run', () => {
    expect(canSearchHadithAll(['ب'])).toBe(false);
    expect(canSearchHadithAll(['ال'])).toBe(false);
    expect(canSearchHadithAll(['ب', 'ج'])).toBe(false);
    expect(canSearchHadithAll(['تجريبي'])).toBe(true);
    expect(canSearchHadithAll(['ال', 'حج'])).toBe(true);
  });

  it('reads no rows for a short query, and does not touch the database', async () => {
    await expect(readHadithHitRows('ب', 4)).resolves.toEqual([]);
    expect(mockRead).not.toHaveBeenCalled();
  });

  it('returns the same hits, in the same order, as the synchronous search', async () => {
    const rows = await readHadithHitRows('FIXTURE', 4);
    const hits = loadHadithHits(executor, rows, 'FIXTURE');
    const reference = searchHadith(executor, 'FIXTURE', { limit: 4 }).hits;

    expect(hits.map((hit) => `${hit.collection.slug}:${hit.item.id}`)).toEqual(
      reference.map((hit) => `${hit.collection.slug}:${hit.item.id}`),
    );
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.ranges.length).toBeGreaterThan(0);
  });

  it('caps the rows at the limit it is given', async () => {
    const rows = await readHadithHitRows('FIXTURE', 2);
    expect(rows).toHaveLength(2);
  });

  it('returns no rows when nothing matches', async () => {
    await expect(readHadithHitRows('zzqqxx', 4)).resolves.toEqual([]);
  });
});
