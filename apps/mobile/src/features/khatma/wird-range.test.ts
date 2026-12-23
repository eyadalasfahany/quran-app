import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { getVerseRange, verseKeyToId } from '@/features/reader/data/verses';

import { createNodeSqliteExecutor } from '../../../jest/node-sqlite-executor';
import { resolveWirdRange } from './wird-range';

// The bundled seed is opened read-only: the range is computed from real Tanzil page and verse data.
const seedPath = join(process.cwd(), 'assets/db/tanzil-seed.db');

const base = {
  startVerseId: 1,
  startPage: 1,
  endVerseId: 6236,
  endPage: 604,
  logs: [],
  today: '2026-01-12',
  todayTarget: 21,
};

describe('resolveWirdRange', () => {
  let seed: DatabaseSync;
  let executor: SqlExecutor;

  beforeAll(() => {
    seed = new DatabaseSync(seedPath, { readOnly: true });
    executor = createNodeSqliteExecutor(seed);
  });

  afterAll(() => {
    seed.close();
  });

  it('starts at the start verse and ends on the last ayah of the target page when nothing was read', () => {
    const range = resolveWirdRange(executor, base);

    expect(range?.from.verseKey).toBe('1:1');
    expect(range?.to.verseKey).toBe('2:141');
    expect(range?.ayahCount).toBe(148);
  });

  it('continues after the furthest earlier ayah for the earlier pages', () => {
    const range = resolveWirdRange(executor, {
      ...base,
      logs: [{ date: '2026-01-10', pagesRead: 224, lastVerseId: 1501 }],
      todayTarget: 20,
    });

    expect(range?.from.verseKey).toBe('11:29');
    expect(range?.to.verseKey).toBe('12:78');
    expect(range?.ayahCount).toBe(173);
  });

  it('ignores today log, so the range stays fixed during the day', () => {
    const earlierOnly = resolveWirdRange(executor, {
      ...base,
      logs: [{ date: '2026-01-10', pagesRead: 224, lastVerseId: 1501 }],
      todayTarget: 20,
    });
    const withToday = resolveWirdRange(executor, {
      ...base,
      logs: [
        { date: '2026-01-10', pagesRead: 224, lastVerseId: 1501 },
        { date: '2026-01-12', pagesRead: 10, lastVerseId: 1600 },
      ],
      todayTarget: 20,
    });

    expect(withToday).toEqual(earlierOnly);
  });

  it('clamps the end page to the last page of the mushaf and ends on 114:6', () => {
    const range = resolveWirdRange(executor, {
      ...base,
      startVerseId: verseKeyToId(executor, '113:1') ?? 0,
      startPage: 600,
      todayTarget: 20,
    });

    expect(range?.from.verseKey).toBe('113:1');
    expect(range?.to.verseKey).toBe('114:6');
  });

  it('starts after a marker that sits mid-page', () => {
    const range = resolveWirdRange(executor, {
      ...base,
      logs: [{ date: '2026-01-10', pagesRead: 5, lastVerseId: verseKeyToId(executor, '2:50') ?? 0 }],
    });

    expect(range?.from.verseKey).toBe('2:51');
  });

  it('stops at the plan end verse when it sits mid-page', () => {
    const endVerseId = verseKeyToId(executor, '2:50') ?? 0;
    const endPage = getVerseRange(executor, endVerseId, endVerseId)[0]?.page ?? 0;
    const range = resolveWirdRange(executor, { ...base, endVerseId, endPage, todayTarget: 40 });

    expect(range?.from.verseKey).toBe('1:1');
    expect(range?.to.verseKey).toBe('2:50');
  });

  it('reads Juz 30 from 78:1 to the end of the mushaf', () => {
    const range = resolveWirdRange(executor, {
      ...base,
      startVerseId: 5673,
      startPage: 582,
      todayTarget: 100,
    });

    expect(range?.from.verseKey).toBe('78:1');
    expect(range?.to.verseKey).toBe('114:6');
  });

  it('returns null when earlier logs already reached the last verse', () => {
    const range = resolveWirdRange(executor, {
      ...base,
      logs: [{ date: '2026-01-10', pagesRead: 604, lastVerseId: 6236 }],
    });

    expect(range).toBeNull();
  });
});
