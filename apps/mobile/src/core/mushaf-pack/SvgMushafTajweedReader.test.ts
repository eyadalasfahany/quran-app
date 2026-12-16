import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tajweedColorNames } from '@quran/design-tokens';

import { openNodeSqlite } from '../../../jest/node-sqlite-executor';
import { buildSvgMushafTajweedPackFile, DEFAULT_TAJWEED_RUNS } from '../../../jest/svg-mushaf-tajweed-pack-fixture';

import { SvgMushafTajweedReader } from './SvgMushafTajweedReader';

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'svg-mushaf-tajweed-reader-'));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

const EXPECTED = { key: 'hafs' as const, resourceId: 11, version: 3 };

function openReader(name: string, options: Parameters<typeof buildSvgMushafTajweedPackFile>[1] = { key: 'hafs', resourceId: 11, version: 3 }) {
  const path = join(directory, name);
  buildSvgMushafTajweedPackFile(path, options);
  const { database, executor } = openNodeSqlite(path);
  return { reader: new SvgMushafTajweedReader(executor, () => database.close()), close: () => database.close() };
}

describe('SvgMushafTajweedReader', () => {
  it('verifies a pack built for its record, and reads the colours and page count from meta', () => {
    const { reader, close } = openReader('ok.db');

    expect(() => reader.verify(EXPECTED)).not.toThrow();
    expect(reader.pageCount).toBe(2);
    expect([...reader.colours]).toEqual([...tajweedColorNames]);
    close();
  });

  it.each([
    ['another key', { key: 'warsh' as const }],
    ['another resource', { resourceId: 12 }],
    ['another version', { version: 4 }],
  ])('refuses a pack that names %s', (_label, change) => {
    const { reader, close } = openReader('mismatch.db');

    expect(() => reader.verify({ ...EXPECTED, ...change })).toThrow('does not match its record');
    close();
  });

  it('refuses a pack of another group, schema or page format', () => {
    const cases: Record<string, string>[] = [
      { group: 'svg_mushafs' },
      { pack_schema_version: '2' },
      { page_format: 'tqp1-raw' },
    ];
    for (const meta of cases) {
      const { reader, close } = openReader(`meta-${Object.keys(meta)[0]}.db`, { key: 'hafs', meta, resourceId: 11, version: 3 });
      expect(() => reader.verify(EXPECTED)).toThrow('does not match its record');
      close();
    }
  });

  it('refuses a pack whose colours are not this build’s colour names, in this build’s order', () => {
    const { reader, close } = openReader('colours.db', {
      key: 'hafs',
      meta: { colours: JSON.stringify([...tajweedColorNames].reverse()) },
      resourceId: 11,
      version: 3,
    });

    expect(() => reader.verify(EXPECTED)).toThrow('does not match its record');
    close();
  });

  it('reads malformed colours as none, which verify then refuses', () => {
    const { reader, close } = openReader('bad-colours.db', { key: 'hafs', meta: { colours: '{not json' }, resourceId: 11, version: 3 });

    expect(reader.colours).toEqual([]);
    expect(() => reader.verify(EXPECTED)).toThrow('does not match its record');
    close();
  });

  it('refuses a pages table without the origin columns', () => {
    const { reader, close } = openReader('no-origins.db', { key: 'hafs', withoutOrigins: true, resourceId: 11, version: 3 });

    expect(() => reader.verify(EXPECTED)).toThrow('does not match its record');
    close();
  });

  it('returns the page blob and origin, and null for a page the pack does not have', () => {
    const { reader, close } = openReader('pages.db');

    const page = reader.getPage(1);
    expect(page?.blob).toBeInstanceOf(Uint8Array);
    expect(new TextDecoder().decode(page!.blob.subarray(0, 4))).toBe('TQP1');
    expect(page?.origin).toEqual({ x: 0, y: 0 });
    expect(reader.getPage(3)).toBeNull();
    close();
  });

  it('returns the runs of a page in order of their first subpath, and none for a page without runs', () => {
    const { reader, close } = openReader('runs.db', { key: 'hafs', resourceId: 11, runs: [...DEFAULT_TAJWEED_RUNS].reverse(), version: 3 });

    expect(reader.runsForPage(1)).toEqual([
      { ayah: 1, colour: 0, count: 1, first: 0, position: 1, surah: 1 },
      { ayah: 1, colour: 3, count: 1, first: 1, position: 2, surah: 1 },
    ]);
    expect(reader.runsForPage(2)).toEqual([]);
    close();
  });
});
