import type { ContentManifestResource } from '@quran/api-contract';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { NetworkStateType, type NetworkState } from 'expo-network';

import { openNodeSqlite } from '../../../jest/node-sqlite-executor';
import { buildRiwayahTextPackFile, FIXTURE_FONT_BYTES } from '../../../jest/riwayah-text-pack-fixture';
import type { SqlExecutor } from '@/core/db/sql-executor';
import type { PackFiles } from '@/core/mushaf-pack/install-pack';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { installRiwayahTextWith, type RiwayahTextInstallDeps } from './install-riwayah-text';
import { RiwayahTextReader } from './RiwayahTextReader';

// The installer's paths start at the fake document directory. The adapter maps them onto a temp root.
const DOCUMENTS = 'file:///documents';
process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8000';

let root: string;
let fixtures: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'riwayah-text-install-'));
  fixtures = join(root, 'fixtures');
  mkdirSync(fixtures);
  storage.remove(storageKeys.riwayahText.installed('warsh'));
});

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

/** A text pack file for the given version, and the manifest entry that describes it. */
function packFixture(version: number, options: { key?: string; sha?: string; size?: number; meta?: Record<string, string>; withoutFont?: boolean } = {}) {
  const key = options.key ?? 'warsh';
  const file = join(fixtures, `riwayah-${version}-${key}-${Math.random()}.db`);
  buildRiwayahTextPackFile(file, { key, resourceId: 31, version, meta: options.meta, withoutFont: options.withoutFont });
  const resource: ContentManifestResource = {
    id: 31,
    group: 'riwayah_text',
    riwayah_key: key,
    key,
    name: 'Warsh text',
    name_ar: 'نص ورش',
    author_name: null,
    author_ar: null,
    is_default: false,
    has_word_boxes: false,
    style: null,
    language_code: 'ar',
    direction: 'rtl',
    version,
    pack: {
      url: `/api/v1/content/packs/31/${version}`,
      size_bytes: options.size ?? statSync(file).size,
      sha256: options.sha ?? sha256Of(file),
    },
    changes_since_min_version: version,
  } as ContentManifestResource;
  return { file, resource };
}

type Setup = {
  deps: RiwayahTextInstallDeps;
  downloadPack: jest.Mock;
  setResources: (resources: ContentManifestResource[]) => void;
  setNetwork: (state: NetworkState) => void;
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
  let network: NetworkState = { isConnected: true, type: NetworkStateType.CELLULAR, isInternetReachable: true };

  const files: PackFiles = {
    exists: (path: string) => existsSync(local(path)),
    size: (path: string) => statSync(local(path)).size,
    move: (from: string, to: string) => renameSync(local(from), local(to)),
    remove: (path: string) => rmSync(local(path), { force: true }),
    list: (directory: string) => (existsSync(local(directory)) ? readdirSync(local(directory)).map((name) => `${directory}/${name}`) : []),
    ensureDirectory: (directory: string) => mkdirSync(local(directory), { recursive: true }),
  };

  const downloadPack = jest.fn(async (_url: string, _toPath: string, _options?: { onProgress?: (f: number) => void }) => undefined);

  const deps: RiwayahTextInstallDeps = {
    api: {
      getManifest: jest.fn(async () => ({
        status: 200 as const,
        etag: '"etag"',
        manifest: { generated_at: '2026-12-23T00:00:00.000Z', pack_schema_version: 1, resources },
      })),
      downloadPack,
    },
    db,
    files,
    sha256File: (path) => Promise.resolve(sha256Of(local(path))),
    openPack: (path) => {
      const opened = open(local(path));
      return new RiwayahTextReader(opened.executor, () => opened.database.close());
    },
    network: () => Promise.resolve(network),
    now: () => 1_700_000_000_000,
    writeFont: (path, bytes) => writeFileSync(local(path), bytes),
  };

  return {
    deps,
    downloadPack,
    setResources: (next) => {
      resources = next;
    },
    setNetwork: (next) => {
      network = next;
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

describe('installRiwayahTextWith', () => {
  it('installs the pack, writes its font beside it and records the version', async () => {
    const s = setup();
    const entry = packFixture(1);
    useDownloads(s, entry);

    const progress: number[] = [];
    const result = await installRiwayahTextWith(s.deps, 'warsh', { onProgress: (f) => progress.push(f) });

    expect(result).toEqual({ status: 'installed' });
    expect(progress.at(-1)).toBe(1);
    expect(existsSync(local(`${DOCUMENTS}/packs/riwayah-text-warsh-1.db`))).toBe(true);
    expect(readFileSync(local(`${DOCUMENTS}/packs/riwayah-text-warsh-1.ttf`))).toEqual(Buffer.from(FIXTURE_FONT_BYTES));
    expect(storage.getString(storageKeys.riwayahText.installed('warsh'))).toContain('"version":1');
  });

  it('reports installed without downloading again when the same version is there', async () => {
    const s = setup();
    useDownloads(s, packFixture(1));
    await installRiwayahTextWith(s.deps, 'warsh');
    s.downloadPack.mockClear();

    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'installed' });
    expect(s.downloadPack).not.toHaveBeenCalled();
  });

  it('downloads again when the font file of the recorded version is gone', async () => {
    const s = setup();
    useDownloads(s, packFixture(1));
    await installRiwayahTextWith(s.deps, 'warsh');
    rmSync(local(`${DOCUMENTS}/packs/riwayah-text-warsh-1.ttf`));
    s.downloadPack.mockClear();

    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'installed' });
    expect(s.downloadPack).toHaveBeenCalledTimes(1);
  });

  it('fails as unavailable when the manifest does not list the riwayah', async () => {
    const s = setup();
    s.setResources([]);
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'failed', reason: 'unavailable' });
  });

  it('fails as network when the manifest cannot be read', async () => {
    const s = setup();
    s.deps.api.getManifest = jest.fn(async () => {
      throw new Error('offline');
    });
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'failed', reason: 'network' });
  });

  it('fails as network with no connection, and leaves nothing behind', async () => {
    const s = setup();
    useDownloads(s, packFixture(1));
    s.setNetwork({ isConnected: false, type: NetworkStateType.NONE, isInternetReachable: false });
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'failed', reason: 'network' });
    expect(s.downloadPack).not.toHaveBeenCalled();
  });

  it('downloads over cellular: the riwayah texts do not wait for Wi-Fi', async () => {
    const s = setup();
    useDownloads(s, packFixture(1));
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'installed' });
  });

  it('fails as network when the download is cut, and removes the part file', async () => {
    const s = setup();
    useDownloads(s, packFixture(1));
    s.downloadPack.mockRejectedValueOnce(new Error('connection reset'));
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'failed', reason: 'network' });
    expect(existsSync(local(`${DOCUMENTS}/packs/riwayah-text-warsh-1.db.part`))).toBe(false);
  });

  it('fails as size when the downloaded file has the wrong size', async () => {
    const s = setup();
    const entry = packFixture(1, { size: 1 });
    useDownloads(s, entry);
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'failed', reason: 'size' });
  });

  it('fails as checksum when the downloaded file has the wrong hash', async () => {
    const s = setup();
    const entry = packFixture(1, { sha: 'f'.repeat(64) });
    useDownloads(s, entry);
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'failed', reason: 'checksum' });
    expect(storage.getString(storageKeys.riwayahText.installed('warsh'))).toBeUndefined();
  });

  it('fails as import when the pack has no font, and keeps no file', async () => {
    const s = setup();
    useDownloads(s, packFixture(1, { withoutFont: true }));
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'failed', reason: 'import' });
    expect(existsSync(local(`${DOCUMENTS}/packs/riwayah-text-warsh-1.db`))).toBe(false);
  });

  it('fails as import when the pack belongs to another riwayah', async () => {
    const s = setup();
    useDownloads(s, packFixture(1, { meta: { riwayah: 'qalun' } }));
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'failed', reason: 'import' });
  });

  it('fails as import when the verse count is wrong for the riwayah', async () => {
    const s = setup();
    const file = join(fixtures, 'short-warsh.db');
    buildRiwayahTextPackFile(file, { key: 'warsh', resourceId: 31, version: 1, ayahCount: 6236 });
    const resource = { ...packFixture(1).resource, pack: { url: '/x', size_bytes: statSync(file).size, sha256: sha256Of(file) } };
    useDownloads(s, { file, resource: resource as ContentManifestResource });
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'failed', reason: 'import' });
  });

  it('keeps the installed version when a newer one fails to verify', async () => {
    const s = setup();
    useDownloads(s, packFixture(1));
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'installed' });

    useDownloads(s, packFixture(2, { meta: { resource_id: '99' } }));
    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'failed', reason: 'import' });

    expect(storage.getString(storageKeys.riwayahText.installed('warsh'))).toContain('"version":1');
    expect(existsSync(local(`${DOCUMENTS}/packs/riwayah-text-warsh-1.db`))).toBe(true);
  });

  it('replaces the old version once the new one is verified, and removes its files', async () => {
    const s = setup();
    useDownloads(s, packFixture(1));
    await installRiwayahTextWith(s.deps, 'warsh');
    useDownloads(s, packFixture(2));

    expect(await installRiwayahTextWith(s.deps, 'warsh')).toEqual({ status: 'installed' });
    expect(existsSync(local(`${DOCUMENTS}/packs/riwayah-text-warsh-1.db`))).toBe(false);
    expect(existsSync(local(`${DOCUMENTS}/packs/riwayah-text-warsh-1.ttf`))).toBe(false);
    expect(existsSync(local(`${DOCUMENTS}/packs/riwayah-text-warsh-2.db`))).toBe(true);
  });

  it('runs one install per riwayah at a time', async () => {
    const s = setup();
    useDownloads(s, packFixture(1));
    const first = installRiwayahTextWith(s.deps, 'warsh');
    const second = installRiwayahTextWith(s.deps, 'warsh');
    expect(await first).toEqual(await second);
    expect(s.downloadPack).toHaveBeenCalledTimes(1);
  });
});
