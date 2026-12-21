import type { ContentManifestResource } from '@quran/api-contract';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { NetworkStateType, type NetworkState } from 'expo-network';

import { openNodeSqlite } from '../../../jest/node-sqlite-executor';
import { buildSvgMushafTajweedPackFile } from '../../../jest/svg-mushaf-tajweed-pack-fixture';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';

import type { SvgMushafFiles } from './install-svg-mushaf';
import { installSvgMushafTajweedWith, type SvgMushafTajweedInstallDeps } from './install-svg-mushaf-tajweed';
import { SvgMushafTajweedReader } from './SvgMushafTajweedReader';

// The installer's paths start at the fake document directory (`file:///documents`). The adapter maps them onto a temp root.
const DOCUMENTS = 'file:///documents';

process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8000';

let root: string;
let fixtures: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'svg-mushaf-tajweed-install-'));
  fixtures = join(root, 'fixtures');
  mkdirSync(fixtures);
  storage.remove(storageKeys.svgMushaf.tajweedInstalled('hafs'));
});

// Every database a test opens, closed before the temp root is removed (Windows cannot delete an open SQLite file).
const openDatabases: DatabaseSync[] = [];

function open(path: string): ReturnType<typeof openNodeSqlite> {
  const opened = openNodeSqlite(path);
  openDatabases.push(opened.database);
  return opened;
}

afterEach(() => {
  for (const database of openDatabases.splice(0)) {
    try {
      database.close();
    } catch {
      // Already closed by the reader.
    }
  }
  rmSync(root, { recursive: true, force: true });
});

function local(path: string): string {
  return join(root, 'docs', path.replace(`${DOCUMENTS}/`, ''));
}

function sha256Of(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/** A tajweed pack file for the given version, and the manifest entry that describes it. */
function packFixture(version: number, options: { key?: string; sha?: string; size?: number; resourceId?: number } = {}) {
  const file = join(fixtures, `tajweed-${version}-${options.key ?? 'hafs'}.db`);
  buildSvgMushafTajweedPackFile(file, { key: options.key ?? 'hafs', resourceId: options.resourceId ?? 21, version });
  const resource: ContentManifestResource = {
    id: options.resourceId ?? 21,
    group: 'svg_mushaf_tajweed',
    riwayah_key: null,
    key: 'hafs',
    name: 'Hafs tajweed',
    name_ar: 'تجويد حفص',
    author_name: null,
    author_ar: null,
    is_default: false,
    has_word_boxes: false,
    style: null,
    language_code: 'ar',
    direction: 'rtl',
    version,
    pack: {
      url: `/api/v1/content/packs/21/${version}`,
      size_bytes: options.size ?? statSync(file).size,
      sha256: options.sha ?? sha256Of(file),
    },
    changes_since_min_version: version,
  };
  return { file, resource };
}

type Setup = {
  deps: SvgMushafTajweedInstallDeps;
  files: SvgMushafFiles & { remove: jest.Mock };
  downloadPack: jest.Mock;
  setResources: (resources: ContentManifestResource[]) => void;
  setNetwork: (state: NetworkState) => void;
  setWifiOnly: (on: boolean) => void;
};

function setup(): Setup {
  const { database, executor } = open(join(root, 'catalog.db'));
  database.exec(
    `CREATE TABLE catalog_resources (resource_id INTEGER PRIMARY KEY, "group" TEXT NOT NULL, name TEXT, name_ar TEXT, author_name TEXT,
      author_ar TEXT, language_code TEXT, direction TEXT, version INTEGER NOT NULL, pack_size_bytes INTEGER NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0, style TEXT, source_key TEXT, riwayah_key TEXT);
     CREATE TABLE installed_resources (resource_id INTEGER PRIMARY KEY, name TEXT, name_ar TEXT, author_name TEXT, author_ar TEXT,
      language_code TEXT, direction TEXT);`,
  );
  const db: SqlExecutor = executor;

  let resources: ContentManifestResource[] = [];
  let network: NetworkState = { isConnected: true, type: NetworkStateType.WIFI, isInternetReachable: true };
  let wifiOnly = false;

  const files = {
    exists: (path: string) => existsSync(local(path)),
    size: (path: string) => statSync(local(path)).size,
    move: (from: string, to: string) => renameSync(local(from), local(to)),
    remove: jest.fn((path: string) => rmSync(local(path), { force: true })),
    list: (directory: string) => (existsSync(local(directory)) ? readdirSync(local(directory)).map((name) => `${directory}/${name}`) : []),
    ensureDirectory: (directory: string) => mkdirSync(local(directory), { recursive: true }),
  };

  const downloadPack = jest.fn(async (_url: string, _toPath: string, _options?: { onProgress?: (f: number) => void }) => undefined);

  const deps: SvgMushafTajweedInstallDeps = {
    api: {
      getManifest: jest.fn(async () => ({
        status: 200 as const,
        etag: '"etag"',
        manifest: { generated_at: '2026-12-16T00:00:00.000Z', pack_schema_version: 1, resources },
      })),
      downloadPack,
    },
    db,
    files,
    sha256File: (path) => Promise.resolve(sha256Of(local(path))),
    openPack: (path) => {
      const opened = open(local(path));
      return new SvgMushafTajweedReader(opened.executor, () => opened.database.close());
    },
    network: () => Promise.resolve(network),
    wifiOnly: () => wifiOnly,
    now: () => 1_700_000_000_000,
  };

  return {
    deps,
    files,
    downloadPack,
    setResources: (next) => {
      resources = next;
    },
    setNetwork: (next) => {
      network = next;
    },
    setWifiOnly: (on) => {
      wifiOnly = on;
    },
  };
}

/** The manifest lists this resource, and the download delivers this pack file. */
function useDownloads(s: Setup, entry: { file: string; resource: ContentManifestResource }): void {
  s.setResources([entry.resource]);
  s.downloadPack.mockImplementation(async (_url: string, toPath: string, options?: { onProgress?: (f: number) => void }) => {
    options?.onProgress?.(0.5);
    copyFileSync(entry.file, local(toPath));
    options?.onProgress?.(1);
  });
}

describe('installSvgMushafTajweedWith', () => {
  it('downloads, checks, records and reports progress to 1; a second call for the same version does not download', async () => {
    const s = setup();
    const pack = packFixture(1);
    useDownloads(s, pack);
    const progress: number[] = [];

    const result = await installSvgMushafTajweedWith(s.deps, 'hafs', { onProgress: (f) => progress.push(f) });

    expect(result).toEqual({ status: 'installed' });
    expect(progress.at(-1)).toBe(1);
    expect(existsSync(local(`${DOCUMENTS}/packs/svg-mushaf-tajweed-hafs-1.db`))).toBe(true);
    expect(storage.getString(storageKeys.svgMushaf.tajweedInstalled('hafs'))).toContain('"resourceId":21');

    s.downloadPack.mockClear();
    expect(await installSvgMushafTajweedWith(s.deps, 'hafs')).toEqual({ status: 'installed' });
    expect(s.downloadPack).not.toHaveBeenCalled();
  });

  it('fails as unavailable, quietly, when the manifest lists no tajweed resource for the riwayah', async () => {
    const s = setup();
    s.setResources([]);

    expect(await installSvgMushafTajweedWith(s.deps, 'hafs')).toEqual({ status: 'failed', reason: 'unavailable' });
    expect(s.downloadPack).not.toHaveBeenCalled();
  });

  it('waits for Wi-Fi when only Wi-Fi downloads are allowed and the network is cellular', async () => {
    const s = setup();
    useDownloads(s, packFixture(1));
    s.setWifiOnly(true);
    s.setNetwork({ isConnected: true, type: NetworkStateType.CELLULAR, isInternetReachable: true });

    expect(await installSvgMushafTajweedWith(s.deps, 'hafs')).toEqual({ status: 'waiting_wifi' });
    expect(s.downloadPack).not.toHaveBeenCalled();
  });

  it('refuses a download whose checksum does not match, and records nothing', async () => {
    const s = setup();
    const pack = packFixture(1, { sha: 'f'.repeat(64) });
    useDownloads(s, pack);

    expect(await installSvgMushafTajweedWith(s.deps, 'hafs')).toEqual({ status: 'failed', reason: 'checksum' });
    expect(storage.getString(storageKeys.svgMushaf.tajweedInstalled('hafs'))).toBeUndefined();
    expect(existsSync(local(`${DOCUMENTS}/packs/svg-mushaf-tajweed-hafs-1.db.part`))).toBe(false);
  });

  it('removes a file that does not verify as its record and reports an import failure', async () => {
    const s = setup();
    // A pack of the other riwayah under a hafs manifest entry: the checksum matches, the verification does not.
    const wrongKey = packFixture(1, { key: 'warsh' });
    useDownloads(s, wrongKey);

    expect(await installSvgMushafTajweedWith(s.deps, 'hafs')).toEqual({ status: 'failed', reason: 'import' });
    expect(existsSync(local(`${DOCUMENTS}/packs/svg-mushaf-tajweed-hafs-1.db`))).toBe(false);
    expect(storage.getString(storageKeys.svgMushaf.tajweedInstalled('hafs'))).toBeUndefined();
  });

  it('removes the other tajweed versions after the switch, and leaves the mushaf pack files alone', async () => {
    const s = setup();
    const packs = local(`${DOCUMENTS}/packs`);
    mkdirSync(packs, { recursive: true });
    writeFileSync(join(packs, 'svg-mushaf-tajweed-hafs-1.db'), 'old');
    writeFileSync(join(packs, 'svg-mushaf-tajweed-hafs-1.db-wal'), 'old');
    writeFileSync(join(packs, 'svg-mushaf-hafs-7.db'), 'mushaf');
    writeFileSync(join(packs, 'svg-mushaf-warsh-1.db'), 'other riwayah');
    useDownloads(s, packFixture(2));

    expect(await installSvgMushafTajweedWith(s.deps, 'hafs')).toEqual({ status: 'installed' });

    expect(existsSync(join(packs, 'svg-mushaf-tajweed-hafs-2.db'))).toBe(true);
    expect(existsSync(join(packs, 'svg-mushaf-tajweed-hafs-1.db'))).toBe(false);
    expect(existsSync(join(packs, 'svg-mushaf-tajweed-hafs-1.db-wal'))).toBe(false);
    expect(existsSync(join(packs, 'svg-mushaf-hafs-7.db'))).toBe(true);
    expect(existsSync(join(packs, 'svg-mushaf-warsh-1.db'))).toBe(true);
  });

  it('shares one running install per riwayah', async () => {
    const s = setup();
    useDownloads(s, packFixture(1));

    const first = installSvgMushafTajweedWith(s.deps, 'hafs');
    const second = installSvgMushafTajweedWith(s.deps, 'hafs');

    expect(second).toBe(first);
    expect(await first).toEqual({ status: 'installed' });
  });
});
