import type { SqlExecutor } from '@/core/db/sql-executor';

import { riwayahKeyOfReciter, riwayahTimingsFor } from './riwayah-timings';
import { openAudioTestDb } from './test-db';

let executor: SqlExecutor;
let close: () => void;

beforeEach(() => {
  ({ executor, close } = openAudioTestDb());
});

afterEach(() => close());

function insertRow(audioFileId: number, ayah: number, startMs: number, endMs: number, segments: string | null = null) {
  executor.run('INSERT INTO riwayah_timings (audio_file_id, ayah, start_ms, end_ms, segments) VALUES (?, ?, ?, ?, ?)', [
    audioFileId,
    ayah,
    startMs,
    endMs,
    segments,
  ]);
}

function insertRecitation(id: number, resourceId: number, riwayahKey: string | null) {
  executor.run('INSERT INTO recitations (id, resource_id, has_word_segments, riwayah_key) VALUES (?, ?, 1, ?)', [
    id,
    resourceId,
    riwayahKey,
  ]);
}

describe('riwayahTimingsFor', () => {
  it('returns the rows ordered by ayah, with ayah 0 first', () => {
    insertRow(7, 2, 1_000, 2_000);
    insertRow(7, 0, 0, 900);
    insertRow(7, 1, 900, 1_000);
    expect(riwayahTimingsFor(executor, 7).map((row) => row.ayah)).toEqual([0, 1, 2]);
  });

  it('reads only the rows of its own audio file', () => {
    insertRow(7, 1, 0, 1_000);
    insertRow(8, 1, 0, 5_000);
    expect(riwayahTimingsFor(executor, 7)).toEqual([{ ayah: 1, endMs: 1_000, segments: null, startMs: 0 }]);
  });

  it('returns [] when there are no rows', () => {
    expect(riwayahTimingsFor(executor, 7)).toEqual([]);
  });

  it('returns [] when a row has start >= end', () => {
    insertRow(7, 1, 500, 500);
    expect(riwayahTimingsFor(executor, 7)).toEqual([]);
  });

  it('returns [] when a row starts before the previous one ends', () => {
    insertRow(7, 1, 0, 1_000);
    insertRow(7, 2, 900, 2_000);
    expect(riwayahTimingsFor(executor, 7)).toEqual([]);
  });

  it('accepts touching rows', () => {
    insertRow(7, 1, 0, 1_000);
    insertRow(7, 2, 1_000, 2_000);
    expect(riwayahTimingsFor(executor, 7)).toHaveLength(2);
  });

  it('keeps a row with malformed segments and sets its segments to null', () => {
    insertRow(7, 1, 0, 1_000, '{not json');
    expect(riwayahTimingsFor(executor, 7)).toEqual([{ ayah: 1, endMs: 1_000, segments: null, startMs: 0 }]);
  });

  it('parses well-formed segments', () => {
    insertRow(7, 1, 0, 1_000, '[[1,0,400],[2,400,1000]]');
    expect(riwayahTimingsFor(executor, 7)[0]?.segments).toEqual([
      [1, 0, 400],
      [2, 400, 1_000],
    ]);
  });
});

describe('riwayahKeyOfReciter', () => {
  it('returns the key of a non-Hafs recitation', () => {
    insertRecitation(1, 159, 'warsh');
    expect(riwayahKeyOfReciter(executor, 159)).toBe('warsh');
  });

  it('returns null for Hafs', () => {
    insertRecitation(1, 10, 'hafs');
    expect(riwayahKeyOfReciter(executor, 10)).toBeNull();
  });

  it('returns null for a missing key and an empty one', () => {
    insertRecitation(1, 11, null);
    insertRecitation(2, 12, '');
    expect(riwayahKeyOfReciter(executor, 11)).toBeNull();
    expect(riwayahKeyOfReciter(executor, 12)).toBeNull();
  });

  it('returns null for an absent recitation', () => {
    expect(riwayahKeyOfReciter(executor, 999)).toBeNull();
  });
});
