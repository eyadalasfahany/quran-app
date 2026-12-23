import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createNodeSqliteExecutor } from '../../../jest/node-sqlite-executor';
import { buildRiwayahTextPackFile, FIXTURE_FONT_BYTES } from '../../../jest/riwayah-text-pack-fixture';

import { RiwayahTextReader } from './RiwayahTextReader';

let root: string;
const databases: DatabaseSync[] = [];

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'riwayah-reader-'));
});

afterEach(() => {
  for (const database of databases.splice(0)) {
    database.close();
  }
  rmSync(root, { recursive: true, force: true });
});

function openReader(file: string): RiwayahTextReader {
  const database = new DatabaseSync(file, { readOnly: true });
  databases.push(database);
  return new RiwayahTextReader(createNodeSqliteExecutor(database), () => database.close());
}

const expected = { key: 'warsh' as const, resourceId: 31, version: 1 };

describe('RiwayahTextReader', () => {
  it('verifies a pack of its record and reads its ayah count and font', () => {
    const file = join(root, 'warsh.db');
    buildRiwayahTextPackFile(file, { key: 'warsh', resourceId: 31, version: 1 });
    const reader = openReader(file);

    expect(() => reader.verify(expected)).not.toThrow();
    expect(reader.key).toBe('warsh');
    expect(reader.ayahCount).toBe(6214);
    expect(Buffer.from(reader.fontBytes())).toEqual(Buffer.from(FIXTURE_FONT_BYTES));
  });

  it.each([
    ['another riwayah', { key: 'qalun' as const }],
    ['another resource', { resourceId: 99 }],
    ['another version', { version: 2 }],
  ])('refuses a pack of %s', (_label, change) => {
    const file = join(root, 'warsh.db');
    buildRiwayahTextPackFile(file, { key: 'warsh', resourceId: 31, version: 1 });
    const reader = openReader(file);
    expect(() => reader.verify({ ...expected, ...change })).toThrow('does not match its record');
  });

  it('refuses a pack of another schema', () => {
    const file = join(root, 'warsh.db');
    buildRiwayahTextPackFile(file, { key: 'warsh', resourceId: 31, version: 1, meta: { pack_schema_version: '2' } });
    expect(() => openReader(file).verify(expected)).toThrow();
  });

  it('refuses a pack whose ayah count is not the riwayah count', () => {
    const file = join(root, 'warsh.db');
    buildRiwayahTextPackFile(file, { key: 'warsh', resourceId: 31, version: 1, ayahCount: 6236 });
    expect(() => openReader(file).verify(expected)).toThrow();
  });

  it('refuses a pack without its font', () => {
    const file = join(root, 'warsh.db');
    buildRiwayahTextPackFile(file, { key: 'warsh', resourceId: 31, version: 1, withoutFont: true });
    expect(() => openReader(file).verify(expected)).toThrow();
  });

  it('builds the groups of a surah from its verses (fixture: one ayah to one Hafs ayah)', () => {
    const file = join(root, 'warsh.db');
    buildRiwayahTextPackFile(file, { key: 'warsh', resourceId: 31, version: 1 });
    const reader = openReader(file);
    expect(reader.groups(1)).toHaveLength(6214);
    expect(reader.groupOf(1, 7)?.ayahs[0]?.number).toBe(7);
    expect(reader.groupOf(2, 1)).toBeUndefined();
  });
});
