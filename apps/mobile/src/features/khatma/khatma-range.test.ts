import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { i18n } from '@/core/i18n';

import { createNodeSqliteExecutor } from '../../../jest/node-sqlite-executor';
import { rangeLabel, rangeUnits, unitRange } from './khatma-range';

describe('khatma ranges', () => {
  let seed: DatabaseSync;
  let executor: SqlExecutor;

  beforeAll(() => {
    seed = new DatabaseSync(join(process.cwd(), 'assets/db/tanzil-seed.db'), { readOnly: true });
    executor = createNodeSqliteExecutor(seed);
  });

  afterAll(() => {
    seed.close();
  });

  const label = (startVerseId: number, endVerseId: number, locale: 'ar' | 'en' = 'ar') =>
    rangeLabel(executor, { startVerseId, endVerseId }, i18n.getFixedT(locale), locale);

  it('resolves juz and surahs to their first and last verse', () => {
    expect(unitRange(executor, 'juz', 30, 30)).toEqual({ startVerseId: 5673, endVerseId: 6236 });
    expect(unitRange(executor, 'surah', 2, 2)).toEqual({ startVerseId: 8, endVerseId: 293 });
    expect(unitRange(executor, 'juz', 1, 30)).toEqual({ startVerseId: 1, endVerseId: 6236 });
    expect(unitRange(executor, 'juz', 31, 31)).toBeNull();
  });

  it('finds the units of an exact range only', () => {
    expect(rangeUnits(executor, 'surah', { startVerseId: 8, endVerseId: 293 })).toEqual({ from: 2, to: 2 });
    expect(rangeUnits(executor, 'juz', { startVerseId: 8, endVerseId: 293 })).toBeNull();
  });

  it('labels the whole mushaf, juz, surahs and any other range', () => {
    expect(label(1, 6236)).toBe('المصحف كاملًا');
    expect(label(5673, 6236)).toBe('الجزء ٣٠');
    expect(label(5673, 6236, 'en')).toBe('Juz 30');
    expect(label(8, 293)).toBe('البقرة');
    expect(label(1, 293)).toBe('الفاتحة – البقرة');
    expect(label(262, 6236)).toBe('من البقرة ٢٥٥ إلى الناس ٦');
  });
});
