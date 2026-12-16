import { DatabaseSync } from 'node:sqlite';
import { tajweedColorNames } from '@quran/design-tokens';

import { emptyPageBlob, tqpBlobFor } from '../src/features/reader/mushaf-svg/__fixtures__/tqp/blob';

// A tiny SVG mushaf tajweed pack (ADR 0121 Part B), written with node:sqlite. Page 1 holds a real TQP1 page of two
// subpaths (FIXTURE geometry, not artwork); page 2 is empty. Runs point at those subpaths. No Quran text or artwork.

export type SvgMushafTajweedPackFixtureOptions = {
  key: string;
  resourceId: number;
  version: number;
  /** Overrides any meta value, for the refusal cases. */
  meta?: Record<string, string>;
  /** Writes a pages table without origin_x and origin_y, for the refusal test. */
  withoutOrigins?: boolean;
  /** The runs to write (default: DEFAULT_TAJWEED_RUNS). */
  runs?: readonly { page: number; first: number; count: number; colour: number; surah: number; ayah: number; position: number }[];
};

/** Page 1: subpath 0 is a triangle, subpath 1 a segment 64 grid units right (grid units, 1/32 of a page unit). */
export function tajweedFixturePage1(): Uint8Array {
  return tqpBlobFor([0, 1, 1, 4, 0, 1, 4], [0, 0, 32, 0, 0, 32, 64, 0, 32, 0]);
}

/** Two runs on page 1, one subpath each (the two words of ayah 1); page 2 has none. */
export const DEFAULT_TAJWEED_RUNS: NonNullable<SvgMushafTajweedPackFixtureOptions['runs']> = [
  { page: 1, first: 0, count: 1, colour: 0, surah: 1, ayah: 1, position: 1 },
  { page: 1, first: 1, count: 1, colour: 3, surah: 1, ayah: 1, position: 2 },
];

export function buildSvgMushafTajweedPackFile(path: string, options: SvgMushafTajweedPackFixtureOptions): void {
  const database = new DatabaseSync(path);
  try {
    database.exec('PRAGMA journal_mode = DELETE');
    database.exec(`
      CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE pages (page INTEGER PRIMARY KEY, tqp BLOB NOT NULL${
        options.withoutOrigins === true ? '' : ', origin_x REAL NOT NULL, origin_y REAL NOT NULL'
      });
      CREATE TABLE runs (
        page INTEGER NOT NULL, first INTEGER NOT NULL, count INTEGER NOT NULL, colour INTEGER NOT NULL,
        surah INTEGER NOT NULL, ayah INTEGER NOT NULL, position INTEGER NOT NULL,
        PRIMARY KEY (page, first)
      ) WITHOUT ROWID;
    `);
    const meta: Record<string, string> = {
      pack_schema_version: '1',
      group: 'svg_mushaf_tajweed',
      resource_id: String(options.resourceId),
      version: String(options.version),
      built_at: '2026-12-16T00:00:00.000Z',
      mushaf_key: options.key,
      page_count: '2',
      page_format: 'tqp1-deflate-n32',
      colours: JSON.stringify(tajweedColorNames),
      ...options.meta,
    };
    const insertMeta = database.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');
    for (const [key, value] of Object.entries(meta)) {
      insertMeta.run(key, value);
    }

    if (options.withoutOrigins === true) {
      const insertPage = database.prepare('INSERT INTO pages (page, tqp) VALUES (?, ?)');
      insertPage.run(1, tajweedFixturePage1());
      insertPage.run(2, emptyPageBlob());
    } else {
      const insertPage = database.prepare('INSERT INTO pages (page, tqp, origin_x, origin_y) VALUES (?, ?, 0, 0)');
      insertPage.run(1, tajweedFixturePage1());
      insertPage.run(2, emptyPageBlob());
    }

    const insertRun = database.prepare('INSERT INTO runs (page, first, count, colour, surah, ayah, position) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const run of options.runs ?? DEFAULT_TAJWEED_RUNS) {
      insertRun.run(run.page, run.first, run.count, run.colour, run.surah, run.ayah, run.position);
    }
  } finally {
    database.close();
  }
}
