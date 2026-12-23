import type { SqlExecutor } from '@/core/db/sql-executor';

import { listReciters, recitationIdForResource, recitationStyle } from './reciters';
import { openAudioTestDb } from './test-db';

let executor: SqlExecutor;
let close: () => void;

beforeEach(() => {
  ({ executor, close } = openAudioTestDb());
  // Catalogue: Afasy (30) and Husary (31), plus a tafsir that must not show up as a reciter.
  executor.run(
    `INSERT INTO catalog_resources (resource_id, "group", name, name_ar, version, pack_size_bytes, is_default, style, riwayah_key) VALUES
     (30, 'chapter_recitations', 'Mishari', 'مشاري', 1, 1000, 1, 'Murattal', 'hafs'),
     (31, 'chapter_recitations', 'Husary', 'الحصري', 1, 2000, 0, 'Muallim', 'warsh'),
     (21, 'tafsirs', 'Tafsir', 'تفسير', 1, 3000, 0, NULL, NULL)`,
  );
  // Installed: Afasy (with a recitation and timings), a tafsir, and a recitation the catalogue doesn't list.
  executor.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, name, name_ar) VALUES
     (30, 'chapter_recitations', 1, 'a', 0, 'Mishari', 'مشاري'),
     (21, 'tafsirs', 1, 'b', 0, 'Tafsir', 'تفسير'),
     (50, 'chapter_recitations', 1, 'c', 0, 'Legacy', 'قديم')`,
  );
  executor.run(
    `INSERT INTO recitations (id, resource_id, reciter_name, reciter_name_ar, style, has_word_segments) VALUES
     (1, 30, 'Mishari', 'مشاري', 'Mujawwad', 1),
     (2, 50, 'Legacy', 'قديم', NULL, 0)`,
  );
  executor.run(`INSERT INTO chapter_audio_files (id, recitation_id, chapter_id, audio_url, duration_ms, format) VALUES
     (100, 1, 1, 'https://example.test/1.mp3', 60000, 'mp3')`);
  executor.run(`INSERT INTO recitation_timings (audio_file_id, verse_id, start_ms, end_ms) VALUES (100, 1, 0, 1000)`);
});

afterEach(() => {
  close();
});

describe('listReciters', () => {
  it('merges catalogue, installed and installed-but-unlisted recitations, sorted by resource id', () => {
    expect(listReciters(executor)).toEqual([
      {
        resourceId: 30,
        name: 'Mishari',
        nameAr: 'مشاري',
        installed: true,
        packSizeBytes: 1000,
        hasTimings: true,
        hasWordSegments: true,
        isDefault: true,
        style: 'Mujawwad',
        riwayahKey: 'hafs',
        audioFileCount: 1,
      },
      {
        resourceId: 31,
        name: 'Husary',
        nameAr: 'الحصري',
        installed: false,
        packSizeBytes: 2000,
        hasTimings: false,
        hasWordSegments: false,
        isDefault: false,
        style: 'Muallim',
        riwayahKey: 'warsh',
        audioFileCount: 0,
      },
      {
        resourceId: 50,
        name: 'Legacy',
        nameAr: 'قديم',
        installed: true,
        packSizeBytes: 0,
        hasTimings: false,
        hasWordSegments: false,
        isDefault: false,
        style: null,
        riwayahKey: null,
        audioFileCount: 0,
      },
    ]);
  });

  it('reads the style from the installed recitation once installed, and from the catalogue before that', () => {
    const styles = Object.fromEntries(listReciters(executor).map((reciter) => [reciter.resourceId, reciter.style]));
    expect(styles).toEqual({ 30: 'Mujawwad', 31: 'Muallim', 50: null });
  });

  it('keeps the catalogue style for an uninstalled reciter, so the Listen tab can filter it', () => {
    executor.run(`INSERT INTO catalog_resources (resource_id, "group", version, pack_size_bytes, style) VALUES (33, 'chapter_recitations', 1, 500, 'Murattal')`);
    const reciter = listReciters(executor).find((row) => row.resourceId === 33);
    expect(reciter).toMatchObject({ installed: false, style: 'Murattal' });
  });

  it('counts the installed audio files per reciter, and 0 for a reciter that is not installed', () => {
    executor.run(`INSERT INTO chapter_audio_files (id, recitation_id, chapter_id, audio_url, duration_ms, format) VALUES
     (101, 1, 2, 'https://example.test/2.mp3', 60000, 'mp3')`);
    const counts = Object.fromEntries(listReciters(executor).map((reciter) => [reciter.resourceId, reciter.audioFileCount]));
    expect(counts).toEqual({ 30: 2, 31: 0, 50: 0 });
  });

  it('reads isDefault from the catalogue flag, and gives installed-but-unlisted recitations false', () => {
    const flags = Object.fromEntries(listReciters(executor).map((reciter) => [reciter.resourceId, reciter.isDefault]));
    expect(flags).toEqual({ 30: true, 31: false, 50: false });
  });

  it('reports no timings for a catalogue-only reciter even when recitation rows exist for other resources', () => {
    const husary = listReciters(executor).find((reciter) => reciter.resourceId === 31);
    expect(husary?.hasTimings).toBe(false);
    expect(husary?.installed).toBe(false);
  });

  it('reports installed but timing-less recitations as having no timings', () => {
    const legacy = listReciters(executor).find((reciter) => reciter.resourceId === 50);
    expect(legacy?.installed).toBe(true);
    expect(legacy?.hasTimings).toBe(false);
  });
});

describe('recitationIdForResource', () => {
  it('maps an installed resource to its recitations.id', () => {
    expect(recitationIdForResource(executor, 30)).toBe(1);
  });

  it('returns undefined when the resource has no recitation row', () => {
    expect(recitationIdForResource(executor, 31)).toBeUndefined();
  });
});

describe('recitationStyle', () => {
  it('reads the style QF sends for an installed recitation', () => {
    executor.run(`UPDATE recitations SET style = 'Murattal' WHERE resource_id = 30`);
    expect(recitationStyle(executor, 30)).toBe('Murattal');
  });

  it('returns null when the style is not stored, or the resource has no recitation row', () => {
    expect(recitationStyle(executor, 50)).toBeNull();
    expect(recitationStyle(executor, 31)).toBeNull();
  });
});
