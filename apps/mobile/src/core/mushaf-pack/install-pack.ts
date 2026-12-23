import type { ContentManifestResource } from '@quran/api-contract';
import { Directory, File } from 'expo-file-system';
import { NetworkStateType, type NetworkState } from 'expo-network';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { packUrl } from '../api/content';
import { bumpCatalogVersion } from '../sync/catalog-version';
import { writeCatalog, type ContentApi } from '../sync/content-sync';
import type { SvgMushafInstallResult } from './types';

/** Filesystem seam: the device wraps expo-file-system, the tests wrap a temporary directory. */
export type PackFiles = {
  exists(path: string): boolean;
  size(path: string): number;
  move(from: string, to: string): void;
  /** Deletes a file, or does nothing when it is absent. */
  remove(path: string): void;
  list(directory: string): string[];
  ensureDirectory(directory: string): void;
};

/** What an installed pack reader must offer: its verify against the record, and its close. */
export type PackReaderLike<K extends string> = {
  verify(expected: { key: K; resourceId: number; version: number }): void;
  close(): void;
};

/** The fields every installed record carries. A pack family may add its own (the mushaf record has `hasWordBoxes`). */
export type PackRecordBase<K extends string> = {
  key: K;
  resourceId: number;
  version: number;
  sha256: string;
  sizeBytes: number;
  installedAt: number;
};

export type PackInstallDeps<R> = {
  api: Pick<ContentApi, 'getManifest' | 'downloadPack'>;
  db: SqlExecutor;
  files: PackFiles;
  sha256File: (path: string) => Promise<string>;
  openPack: (path: string) => R;
  network: () => Promise<NetworkState>;
  /** The Wi-Fi-only setting. Absent for a pack that downloads on any network (the tajweed colours, the riwayah texts). */
  wifiOnly?: () => boolean;
  now: () => number;
};

export type PackInstallOptions = {
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
  /** Downloads over cellular for this one call, even when Wi-Fi only is on. */
  allowCellular?: boolean;
};

/** Everything that differs between two pack families: which manifest group, where the files live, and how the record is stored. */
export type PackSpec<K extends string, R extends PackReaderLike<K>, Rec extends PackRecordBase<K>> = {
  /** The manifest group of the pack (`svg_mushafs`, `svg_mushaf_tajweed`, `riwayah_text`). */
  group: string;
  /** One install per key at a time. A second caller gets the same promise. */
  inFlight: Map<K, Promise<SvgMushafInstallResult>>;
  directory: () => string;
  packPath: (key: K, version: number) => string;
  partPath: (key: K, version: number) => string;
  /** Matches this key's other files in the directory (sidecars included), so an old version can be removed. */
  otherFilePattern: (key: K) => RegExp;
  /** Extra files of the installed version, beside the pack (a riwayah text's font). Never removed with the old versions. */
  companionNames?: (key: K, version: number) => string[];
  installed: (key: K) => Rec | undefined;
  setInstalled: (record: Rec) => void;
  closeReader: (key: K) => void;
  /** Builds the record while the new reader is still open, so the pack's own fields can be read from it. */
  record: (base: PackRecordBase<K>, reader: R) => Rec;
  /** The name used in the developer log lines, e.g. `SVG mushaf`. */
  label: string;
};

// Download is 0..0.9 of the progress; hashing sits at 0.92; the switch is 1.
const DOWNLOAD_SHARE = 0.9;
const VERIFYING_FRACTION = 0.92;

export function installPackWith<K extends string, R extends PackReaderLike<K>, Rec extends PackRecordBase<K>>(
  spec: PackSpec<K, R, Rec>,
  deps: PackInstallDeps<R>,
  key: K,
  options: PackInstallOptions = {},
): Promise<SvgMushafInstallResult> {
  const running = spec.inFlight.get(key);
  if (running !== undefined) {
    return running;
  }
  const promise = runInstall(spec, deps, key, options).finally(() => {
    spec.inFlight.delete(key);
  });
  spec.inFlight.set(key, promise);
  return promise;
}

/** The expo-file-system adapter. Paths may carry the `file://` prefix. */
export function devicePackFiles(): PackFiles {
  return {
    exists: (path) => new File(path).exists,
    size: (path) => new File(path).size ?? 0,
    move: (from, to) => {
      // moveSync: `move` is async in expo-file-system 58, so the `.part` cleanup ran before the move and it failed.
      new File(from).moveSync(new File(to));
    },
    remove: (path) => {
      const file = new File(path);
      if (file.exists) {
        file.delete();
      }
    },
    list: (directory) => {
      const dir = new Directory(directory);
      return dir.exists ? dir.list().map((entry) => entry.uri) : [];
    },
    ensureDirectory: (directory) => {
      const dir = new Directory(directory);
      if (!dir.exists) {
        dir.create({ intermediates: true, idempotent: true });
      }
    },
  };
}

export function fileName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

async function runInstall<K extends string, R extends PackReaderLike<K>, Rec extends PackRecordBase<K>>(
  spec: PackSpec<K, R, Rec>,
  deps: PackInstallDeps<R>,
  key: K,
  options: PackInstallOptions,
): Promise<SvgMushafInstallResult> {
  const { onProgress, signal } = options;
  if (signal?.aborted) {
    return { status: 'cancelled' };
  }

  let resource: ContentManifestResource | undefined;
  try {
    const manifest = await deps.api.getManifest(undefined, signal);
    if (manifest.status !== 200) {
      return { status: 'failed', reason: 'network' };
    }
    writeCatalog(deps.db, manifest.manifest.resources);
    bumpCatalogVersion();
    resource = manifest.manifest.resources.find((item) => item.group === spec.group && item.key === key);
  } catch {
    return signal?.aborted ? { status: 'cancelled' } : { status: 'failed', reason: 'network' };
  }
  if (resource === undefined) {
    return { status: 'failed', reason: 'unavailable' };
  }

  let state: NetworkState;
  try {
    state = await deps.network();
  } catch {
    return { status: 'failed', reason: 'network' };
  }
  if (state.isConnected !== true) {
    return { status: 'failed', reason: 'network' };
  }
  if (deps.wifiOnly?.() === true && options.allowCellular !== true && state.type !== NetworkStateType.WIFI) {
    return { status: 'waiting_wifi' };
  }

  const finalPath = spec.packPath(key, resource.version);
  const installed = spec.installed(key);
  if (
    installed !== undefined &&
    installed.version === resource.version &&
    installed.sha256 === resource.pack.sha256 &&
    deps.files.exists(finalPath)
  ) {
    return { status: 'installed' };
  }

  const partPath = spec.partPath(key, resource.version);
  try {
    deps.files.ensureDirectory(spec.directory());
    deps.files.remove(partPath);
    return await downloadVerifyAndSwitch(spec, deps, key, resource, { onProgress, signal }, partPath, finalPath);
  } catch {
    // An unexpected failure in the filesystem or the hash is reported as a storage failure, never thrown to the caller.
    return signal?.aborted ? { status: 'cancelled' } : { status: 'failed', reason: 'storage' };
  } finally {
    // Whatever the outcome, no .part survives this call.
    deps.files.remove(partPath);
  }
}

async function downloadVerifyAndSwitch<K extends string, R extends PackReaderLike<K>, Rec extends PackRecordBase<K>>(
  spec: PackSpec<K, R, Rec>,
  deps: PackInstallDeps<R>,
  key: K,
  resource: ContentManifestResource,
  { onProgress, signal }: { onProgress?: (fraction: number) => void; signal?: AbortSignal },
  partPath: string,
  finalPath: string,
): Promise<SvgMushafInstallResult> {
  onProgress?.(0);
  try {
    await deps.api.downloadPack(packUrl(resource.pack.url), partPath, {
      signal,
      onProgress: onProgress === undefined ? undefined : (fraction) => onProgress(Math.min(DOWNLOAD_SHARE, fraction * DOWNLOAD_SHARE)),
    });
  } catch {
    return signal?.aborted ? { status: 'cancelled' } : { status: 'failed', reason: 'network' };
  }

  if (deps.files.size(partPath) !== resource.pack.size_bytes) {
    return { status: 'failed', reason: 'size' };
  }

  onProgress?.(VERIFYING_FRACTION);
  const hash = await deps.sha256File(partPath);
  if (signal?.aborted) {
    return { status: 'cancelled' };
  }
  if (hash !== resource.pack.sha256) {
    return { status: 'failed', reason: 'checksum' };
  }

  try {
    deps.files.remove(finalPath);
    deps.files.move(partPath, finalPath);
  } catch {
    return { status: 'failed', reason: 'storage' };
  }

  let record: Rec;
  try {
    const reader = deps.openPack(finalPath);
    try {
      reader.verify({ key, resourceId: resource.id, version: resource.version });
      record = spec.record(
        {
          key,
          resourceId: resource.id,
          version: resource.version,
          sha256: resource.pack.sha256,
          sizeBytes: resource.pack.size_bytes,
          installedAt: deps.now(),
        },
        reader,
      );
    } finally {
      reader.close();
    }
  } catch {
    deps.files.remove(finalPath);
    return { status: 'failed', reason: 'import' };
  }

  // The record moves first. Only then is the old file deleted, so a crash never leaves the record pointing at nothing.
  spec.setInstalled(record);
  spec.closeReader(key);
  removeOtherVersions(spec, deps.files, key, resource.version, finalPath);

  onProgress?.(1);
  return { status: 'installed' };
}

function removeOtherVersions<K extends string, R extends PackReaderLike<K>, Rec extends PackRecordBase<K>>(
  spec: PackSpec<K, R, Rec>,
  files: PackFiles,
  key: K,
  version: number,
  keepPath: string,
): void {
  const kept = new Set([fileName(keepPath), ...(spec.companionNames?.(key, version) ?? [])]);
  const pattern = spec.otherFilePattern(key);
  let listed: string[] = [];
  try {
    listed = files.list(spec.directory());
  } catch (error) {
    logDev(`The ${spec.label} directory could not be listed.`, error);
    return;
  }
  for (const path of listed) {
    const name = fileName(path);
    if (kept.has(name) || !pattern.test(name)) {
      continue;
    }
    try {
      files.remove(path);
    } catch (error) {
      logDev(`An old ${spec.label} pack could not be deleted.`, error);
    }
  }
}

function logDev(message: string, error: unknown): void {
  if (__DEV__) {
    console.warn(message, error);
  }
}
