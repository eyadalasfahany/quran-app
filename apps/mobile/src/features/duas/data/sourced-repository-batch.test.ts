import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';
import {
  DUAS_FIXTURE_RESOURCE_ID,
  seedDuasPackFixture,
  seedDuasV2Fixture,
  seedGroupQuranSpanFixture,
  seedQuranVerseFixtures,
} from '../../../../jest/duas-pack-fixtures';
import {
  existingDuaLinkKeys,
  getDuaGroupTitle,
  getSourcedDua,
  readDuaLinkEntries,
  readDuaLinkEntry,
  toAzkarSegments,
} from './sourced-repository';

const KEYS = ['masnun:fixture-2', 'masnun:fixture-3', 'sunnahhisn:fixture-1', 'hadeethenc:excerpt-1', 'masnun:fixture-span', 'sunnah-hisn:fixture-span', 'masnun:missing'];

describe('duas v2 sourced repository: batch readers', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    seedDuasPackFixture(executor);
    seedDuasV2Fixture(executor);
    seedGroupQuranSpanFixture(executor);
    seedQuranVerseFixtures(executor);
  });

  afterEach(() => {
    database.close();
  });

  it('reads the same entries as the one-key reader, and omits a key in neither table', () => {
    const batch = readDuaLinkEntries(executor, DUAS_FIXTURE_RESOURCE_ID, KEYS);

    for (const key of KEYS) {
      expect(batch.get(key)).toEqual(readDuaLinkEntry(executor, key));
    }
    expect(batch.has('masnun:missing')).toBe(false);
  });

  it('counts the same keys as existing without reading previews', () => {
    const existing = existingDuaLinkKeys(executor, DUAS_FIXTURE_RESOURCE_ID, KEYS);

    expect([...existing].sort()).toEqual(KEYS.filter((key) => key !== 'masnun:missing').sort());
  });

  it('returns nothing for an empty key list', () => {
    expect(readDuaLinkEntries(executor, DUAS_FIXTURE_RESOURCE_ID, []).size).toBe(0);
    expect(existingDuaLinkKeys(executor, DUAS_FIXTURE_RESOURCE_ID, []).size).toBe(0);
  });

  it('trims text segments for display, drops empty ones, and keeps the stored text and positions', () => {
    executor.run(`UPDATE dua_sourced_segments SET text_ar = ? WHERE item_id = 91 AND position = 1`, ['\n  FIXTURE block  \n']);
    executor.run(`INSERT INTO dua_sourced_segments (resource_id, item_id, position, kind, text_ar) VALUES (?, 91, 3, 'text', ' \n ')`, [
      DUAS_FIXTURE_RESOURCE_ID,
    ]);

    const dua = getSourcedDua(executor, 'masnun:fixture-2');
    expect(dua?.segments[0]?.textAr).toBe('\n  FIXTURE block  \n');

    const display = toAzkarSegments(91, DUAS_FIXTURE_RESOURCE_ID, dua?.segments ?? []);
    expect(display.map((segment) => [segment.position, segment.kind, segment.textAr])).toEqual([
      [1, 'text', 'FIXTURE block'],
      [2, 'quran', null],
    ]);
  });

  it('reads a group title, and gives null for a missing or blank one', () => {
    expect(getDuaGroupTitle(executor, 21)).toBe('FIXTURE sub 1');
    expect(getDuaGroupTitle(executor, null)).toBeNull();
    expect(getDuaGroupTitle(executor, 999)).toBeNull();
    executor.run(`UPDATE dua_groups SET title = '   ' WHERE id = 21`);
    expect(getDuaGroupTitle(executor, 21)).toBeNull();
  });
});
