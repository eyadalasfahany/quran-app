import { DatabaseSync } from 'node:sqlite';
import { rmSync } from 'node:fs';

// A tiny riwayah text pack (ADR 0100), written with node:sqlite. Its verses are FIXTURE placeholders, not Quran text, and
// the font is FIXTURE bytes, not a font. The verse count is the riwayah's real count so verify passes.

export type RiwayahTextPackFixtureOptions = {
  key: string;
  resourceId: number;
  version: number;
  /** The verse count to write (default: the riwayah's real count). */
  ayahCount?: number;
  /** Overrides any meta value, for the refusal cases. */
  meta?: Record<string, string>;
  /** Writes no font row, for the refusal case. */
  withoutFont?: boolean;
};

export const FIXTURE_RIWAYAH_AYAH_COUNT: Record<string, number> = { shubah: 6236, warsh: 6214, qalun: 6214 };

/** The font bytes of the fixture (not a font). */
export const FIXTURE_FONT_BYTES = new TextEncoder().encode('FIXTURE font bytes 1 - not a font');

export function buildRiwayahTextPackFile(path: string, options: RiwayahTextPackFixtureOptions): void {
  rmSync(path, { force: true });
  const database = new DatabaseSync(path);
  try {
    const count = options.ayahCount ?? FIXTURE_RIWAYAH_AYAH_COUNT[options.key] ?? 6236;
    database.exec(`
      CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE verses (
        surah INTEGER NOT NULL, ayah INTEGER NOT NULL,
        text TEXT NOT NULL, mark TEXT NOT NULL,
        page INTEGER NOT NULL, juz INTEGER NOT NULL,
        hafs_first INTEGER NOT NULL, hafs_last INTEGER NOT NULL, hafs_words TEXT NOT NULL,
        PRIMARY KEY (surah, ayah)
      ) WITHOUT ROWID;
      CREATE TABLE font (name TEXT PRIMARY KEY, bytes BLOB NOT NULL);
    `);
    const meta: Record<string, string> = {
      pack_schema_version: '1',
      resource_id: String(options.resourceId),
      group: 'riwayah_text',
      version: String(options.version),
      built_at: '2026-12-23T00:00:00.000Z',
      riwayah: options.key,
      ayah_count: String(count),
      text_sha256: 'FIXTURE',
      font_sha256: 'FIXTURE',
      content_digest: 'FIXTURE',
      ...options.meta,
    };
    const insertMeta = database.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');
    for (const [key, value] of Object.entries(meta)) {
      insertMeta.run(key, value);
    }
    database.exec('BEGIN');
    const insertVerse = database.prepare(
      'INSERT INTO verses (surah, ayah, text, mark, page, juz, hafs_first, hafs_last, hafs_words) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );
    // FIXTURE layout: every verse sits in surah 1 with its own number, mapped one to one onto Hafs.
    for (let ayah = 1; ayah <= count; ayah += 1) {
      insertVerse.run(1, ayah, `FIXTURE verse ${ayah} - not Quran`, '', 1, 1, ayah, ayah, '[]');
    }
    if (options.withoutFont !== true) {
      database.prepare('INSERT INTO font (name, bytes) VALUES (?, ?)').run(options.key, FIXTURE_FONT_BYTES);
    }
    database.exec('COMMIT');
  } finally {
    database.close();
  }
}
