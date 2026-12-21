import type { SqlExecutor } from '@/core/db/sql-executor';

import { parseSegments, type WordSegment } from './timings';

/** One ayah of a non-Hafs recitation. `ayah` 0 is the unnumbered basmala (plan N7). */
export type RiwayahTiming = {
  ayah: number;
  startMs: number;
  endMs: number;
  segments: WordSegment[] | null;
};

type RiwayahTimingRow = Omit<RiwayahTiming, 'segments'> & { segments: string | null };

/**
 * The riwayah timings of one audio file, ordered by ayah. Returns [] (no highlight, ADR 0052) when there are no rows,
 * a row has start >= end, the ayah numbers are not strictly increasing, or a row starts before the previous one ends.
 */
export function riwayahTimingsFor(db: SqlExecutor, audioFileId: number): RiwayahTiming[] {
  const rows = db.all<RiwayahTimingRow>(
    `SELECT ayah, start_ms AS startMs, end_ms AS endMs, segments
     FROM riwayah_timings
     WHERE audio_file_id = ?
     ORDER BY ayah`,
    [audioFileId],
  );
  // shortcut: the device cannot check the ayah count (chapters.verses_count is Hafs); the API importer already did, upgrade by reading the mushaf pack's per-surah count.
  const timings = rows.map((row) => ({ ayah: row.ayah, startMs: row.startMs, endMs: row.endMs, segments: parseSegments(row.segments) }));
  let previous: RiwayahTiming | undefined;
  for (const timing of timings) {
    if (timing.startMs >= timing.endMs || (previous !== undefined && (timing.ayah <= previous.ayah || timing.startMs < previous.endMs))) {
      return [];
    }
    previous = timing;
  }
  return timings;
}

/**
 * The riwayah key of a catalogue recitation (`recitations.riwayah_key`, pack step 13), or null when the row is
 * absent, the column is null or empty, or the key is 'hafs': a Hafs reciter never uses riwayah timings.
 */
export function riwayahKeyOfReciter(db: SqlExecutor, resourceId: number): string | null {
  const row = db.get<{ riwayahKey: string | null }>(
    'SELECT riwayah_key AS riwayahKey FROM recitations WHERE resource_id = ?',
    [resourceId],
  );
  const key = row?.riwayahKey ?? null;
  return key === null || key === '' || key === 'hafs' ? null : key;
}
