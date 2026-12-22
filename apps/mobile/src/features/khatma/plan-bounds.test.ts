import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { getVerseRange, verseKeyToId } from '@/features/reader/data/verses';

import { createNodeSqliteExecutor } from '../../../jest/node-sqlite-executor';
import { resolvePlanBounds } from './plan-bounds';

// The bundled seed is opened read-only: the pages come from real Tanzil page data.
const seedPath = join(process.cwd(), 'assets/db/tanzil-seed.db');

describe('resolvePlanBounds', () => {
  let seed: DatabaseSync;
  let executor: SqlExecutor;

  beforeAll(() => {
    seed = new DatabaseSync(seedPath, { readOnly: true });
    executor = createNodeSqliteExecutor(seed);
  });

  afterAll(() => {
    seed.close();
  });

  it('spans the whole mushaf for a whole-mushaf range', () => {
    expect(resolvePlanBounds(executor, 1, 6236)).toEqual({ startPage: 1, endPage: 604, pagesTotal: 604 });
  });

  it('spans Juz 30 from its first page to the last page', () => {
    expect(resolvePlanBounds(executor, 5673, 6236)).toEqual({ startPage: 582, endPage: 604, pagesTotal: 23 });
  });

  it('ends on the page of a mid-page end verse', () => {
    const endVerseId = verseKeyToId(executor, '2:50') ?? 0;
    const endPage = getVerseRange(executor, endVerseId, endVerseId)[0]?.page ?? 0;

    expect(resolvePlanBounds(executor, 1, endVerseId)).toEqual({ startPage: 1, endPage, pagesTotal: endPage });
  });

  it('returns null when either verse is missing', () => {
    expect(resolvePlanBounds(executor, 0, 6236)).toBeNull();
    expect(resolvePlanBounds(executor, 1, 6237)).toBeNull();
  });
});
