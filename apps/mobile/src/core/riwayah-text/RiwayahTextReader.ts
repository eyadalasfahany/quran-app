import type { SqlExecutor } from '@/core/db/sql-executor';

import { buildRiwayahGroups, groupOf, type RiwayahGroup, type RiwayahVerse } from './riwayah-groups';
import { RIWAYAH_TEXT_AYAH_COUNT, RIWAYAH_TEXT_GROUP, RIWAYAH_TEXT_PACK_SCHEMA, type RiwayahTextKey } from './types';

type VerseRow = {
  surah: number;
  ayah: number;
  text: string;
  mark: string;
  page: number;
  juz: number;
  hafs_first: number;
  hafs_last: number;
  hafs_words: string;
};

/**
 * Reads one installed riwayah text pack (ADR 0100). Every method is SELECT only: the connection is opened with
 * `PRAGMA query_only`. The text is returned exactly as stored; it is never normalised.
 */
export class RiwayahTextReader {
  readonly key: RiwayahTextKey;
  readonly ayahCount: number;
  private readonly meta: Record<string, string>;
  private readonly groupCache = new Map<number, RiwayahGroup[]>();
  private readonly countCache = new Map<number, number>();

  constructor(
    private readonly executor: SqlExecutor,
    private readonly closeConnection: () => void,
  ) {
    this.meta = Object.fromEntries(
      executor.all<{ key: string; value: string }>('SELECT key, value FROM meta').map((row) => [row.key, row.value]),
    );
    this.key = (this.meta.riwayah ?? '') as RiwayahTextKey;
    this.ayahCount = Number(this.meta.ayah_count ?? 0);
  }

  /**
   * Throws when the file is not the text pack this record names: schema, group, riwayah, resource, version, ayah count,
   * the verses table's row count, and exactly one font row named after the riwayah.
   */
  verify(expected: { key: RiwayahTextKey; resourceId: number; version: number }): void {
    const verseCount = this.executor.get<{ count: number }>('SELECT COUNT(*) AS count FROM verses')?.count ?? -1;
    const fontCount = this.executor.get<{ count: number }>('SELECT COUNT(*) AS count FROM font WHERE name = ?', [expected.key])?.count ?? -1;
    const totalFonts = this.executor.get<{ count: number }>('SELECT COUNT(*) AS count FROM font')?.count ?? -1;
    const matches =
      this.meta.pack_schema_version === RIWAYAH_TEXT_PACK_SCHEMA &&
      this.meta.group === RIWAYAH_TEXT_GROUP &&
      this.meta.riwayah === expected.key &&
      this.meta.resource_id === String(expected.resourceId) &&
      this.meta.version === String(expected.version) &&
      this.ayahCount === RIWAYAH_TEXT_AYAH_COUNT[expected.key] &&
      verseCount === this.ayahCount &&
      totalFonts === 1 &&
      fontCount === 1;
    if (!matches) {
      throw new Error('The riwayah text pack does not match its record.');
    }
  }

  /** The font the pack carries, exactly as released. */
  fontBytes(): Uint8Array {
    const row = this.executor.get<{ bytes: Uint8Array }>('SELECT bytes FROM font WHERE name = ?', [this.key]);
    if (row === undefined || !(row.bytes instanceof Uint8Array) || row.bytes.byteLength === 0) {
      throw new Error('The riwayah text pack has no font.');
    }
    return row.bytes;
  }

  /** The riwayah's verses of one surah, as the groups see them. */
  surahVerses(surah: number): RiwayahVerse[] {
    return this.executor
      .all<VerseRow>(
        'SELECT surah, ayah, text, mark, page, juz, hafs_first, hafs_last, hafs_words FROM verses WHERE surah = ? ORDER BY ayah',
        [surah],
      )
      .map(toVerse);
  }

  /** The number of ayahs this riwayah has in one surah (the Focus count and the surah header read it). Cached per surah. */
  surahAyahCount(surah: number): number {
    const cached = this.countCache.get(surah);
    if (cached !== undefined) {
      return cached;
    }
    const row = this.executor.get<{ count: number }>('SELECT COUNT(*) AS count FROM verses WHERE surah = ?', [surah]);
    const count = row?.count ?? 0;
    this.countCache.set(surah, count);
    return count;
  }

  /** The smallest groups of one surah (ADR 0100). Cached per surah for the life of the connection. */
  groups(surah: number): RiwayahGroup[] {
    const cached = this.groupCache.get(surah);
    if (cached !== undefined) {
      return cached;
    }
    const built = buildRiwayahGroups(this.surahVerses(surah));
    this.groupCache.set(surah, built);
    return built;
  }

  /** The group of one Hafs ayah of a surah, or undefined when no riwayah ayah covers it (the Fatiha basmala, Warsh and Qalun). */
  groupOf(surah: number, hafsAyah: number): RiwayahGroup | undefined {
    return groupOf(this.groups(surah), hafsAyah);
  }

  close(): void {
    this.groupCache.clear();
    this.countCache.clear();
    this.closeConnection();
  }
}

function toVerse(row: VerseRow): RiwayahVerse {
  return {
    surah: row.surah,
    ayah: row.ayah,
    text: row.text,
    mark: row.mark,
    page: row.page,
    juz: row.juz,
    hafsFirst: row.hafs_first,
    hafsLast: row.hafs_last,
    hafsWords: parseHafsWords(row.hafs_words),
  };
}

/** The JSON array of word values. A malformed value reads as no Hafs-spelled words. */
function parseHafsWords(raw: string): number[] {
  try {
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value) ? value.map((item) => (typeof item === 'number' ? item : 0)) : [];
  } catch {
    return [];
  }
}
