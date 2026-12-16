import type { ContentManifestResource } from '@quran/api-contract';
import { NetworkStateType, getNetworkStateAsync, type NetworkState } from 'expo-network';

import { openContentDb } from '@/core/db/content/open';
import { getWifiOnlyDownloads } from '@/features/audio/settings';

import { getManifest, packUrl } from '../api/content';
import { bumpCatalogVersion } from '../sync/catalog-version';
import { writeCatalog } from '../sync/content-sync';
import { downloadPack } from '../sync/device-sync';
import { deviceSvgMushafFiles, fileName, type SvgMushafInstallDeps, type SvgMushafFiles } from './install-svg-mushaf';
import { sha256File } from './hash-file';
import { closeSvgMushafTajweedPack, openSvgMushafTajweedPackAt } from './open-pack';
import { getInstalledSvgMushafTajweed, setInstalledSvgMushafTajweed } from './installed-store';
import { svgMushafPackDirectory, svgMushafTajweedPackPath, svgMushafTajweedPartPath } from './paths';
import type { SvgMushafTajweedReader } from './SvgMushafTajweedReader';
import { SVG_MUSHAF_TAJWEED_GROUP, type SvgMushafInstallResult, type SvgMushafKey } from './types';

/** The mushaf installer's deps, with the tajweed reader opened in place of the mushaf reader (ADR 0121 Part B). */
export type SvgMushafTajweedInstallDeps = Omit<SvgMushafInstallDeps, 'openPack'> & {
  openPack: (path: string) => SvgMushafTajweedReader;
};

export type SvgMushafTajweedInstallOptions = {
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
  /** Downloads over cellular for this one call, even when Wi-Fi only is on. */
  allowCellular?: boolean;
};

// Download is 0..0.9 of the progress; hashing sits at 0.92; the switch is 1.
const DOWNLOAD_SHARE = 0.9;
const VERIFYING_FRACTION = 0.92;

// One install per riwayah at a time. A second caller gets the same promise.
const inFlight = new Map<SvgMushafKey, Promise<SvgMushafInstallResult>>();

/**
 * Installs the tajweed colour pack of one riwayah (ADR 0121 Part B): the same flow as the mushaf pack's install, for the
 * manifest resource of group `svg_mushaf_tajweed`. A failure never touches the mushaf pack or its record.
 */
export function installSvgMushafTajweedWith(
  deps: SvgMushafTajweedInstallDeps,
  key: SvgMushafKey,
  options: SvgMushafTajweedInstallOptions = {},
): Promise<SvgMushafInstallResult> {
  const running = inFlight.get(key);
  if (running !== undefined) {
    return running;
  }
  const promise = runInstall(deps, key, options).finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, promise);
  return promise;
}

/** The device install: expo-file-system, expo-sqlite, expo-network and the Wi-Fi setting. */
export function installSvgMushafTajweed(key: SvgMushafKey, options: SvgMushafTajweedInstallOptions = {}): Promise<SvgMushafInstallResult> {
  return installSvgMushafTajweedWith(
    {
      api: { getManifest, downloadPack },
      db: openContentDb().executor,
      files: deviceSvgMushafFiles(),
      sha256File,
      openPack: openSvgMushafTajweedPackAt,
      network: getNetworkStateAsync,
      wifiOnly: getWifiOnlyDownloads,
      now: Date.now,
    },
    key,
    options,
  );
}

async function runInstall(
  deps: SvgMushafTajweedInstallDeps,
  key: SvgMushafKey,
  options: SvgMushafTajweedInstallOptions,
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
    resource = manifest.manifest.resources.find((item) => item.group === SVG_MUSHAF_TAJWEED_GROUP && item.key === key);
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
  if (deps.wifiOnly() && options.allowCellular !== true && state.type !== NetworkStateType.WIFI) {
    return { status: 'waiting_wifi' };
  }

  const finalPath = svgMushafTajweedPackPath(key, resource.version);
  const installed = getInstalledSvgMushafTajweed(key);
  if (
    installed !== undefined &&
    installed.version === resource.version &&
    installed.sha256 === resource.pack.sha256 &&
    deps.files.exists(finalPath)
  ) {
    return { status: 'installed' };
  }

  const partPath = svgMushafTajweedPartPath(key, resource.version);
  try {
    deps.files.ensureDirectory(svgMushafPackDirectory());
    deps.files.remove(partPath);
    return await downloadVerifyAndSwitch(deps, key, resource, { onProgress, signal }, partPath, finalPath);
  } catch {
    // An unexpected failure in the filesystem or the hash is reported as a storage failure, never thrown to the caller.
    return signal?.aborted ? { status: 'cancelled' } : { status: 'failed', reason: 'storage' };
  } finally {
    // Whatever the outcome, no .part survives this call.
    deps.files.remove(partPath);
  }
}

async function downloadVerifyAndSwitch(
  deps: SvgMushafTajweedInstallDeps,
  key: SvgMushafKey,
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

  try {
    const reader = deps.openPack(finalPath);
    try {
      reader.verify({ key, resourceId: resource.id, version: resource.version });
    } finally {
      reader.close();
    }
  } catch {
    deps.files.remove(finalPath);
    return { status: 'failed', reason: 'import' };
  }

  // The record moves first. Only then is the old file deleted, so a crash never leaves the record pointing at nothing.
  setInstalledSvgMushafTajweed({
    key,
    resourceId: resource.id,
    version: resource.version,
    sha256: resource.pack.sha256,
    sizeBytes: resource.pack.size_bytes,
    installedAt: deps.now(),
  });
  closeSvgMushafTajweedPack(key);
  removeOtherTajweedVersions(deps.files, key, finalPath);

  onProgress?.(1);
  return { status: 'installed' };
}

/** Deletes the other tajweed files of this riwayah. The mushaf pattern (`svg-mushaf-<key>-<n>.db`) never matches these names. */
function removeOtherTajweedVersions(files: SvgMushafFiles, key: SvgMushafKey, keepPath: string): void {
  const keep = fileName(keepPath);
  const pattern = new RegExp(`^svg-mushaf-tajweed-${key}-\\d+\\.db(-wal|-shm|-journal)?$`);
  let listed: string[] = [];
  try {
    listed = files.list(svgMushafPackDirectory());
  } catch (error) {
    logDev('The SVG mushaf directory could not be listed.', error);
    return;
  }
  for (const path of listed) {
    const name = fileName(path);
    if (name === keep || !pattern.test(name)) {
      continue;
    }
    try {
      files.remove(path);
    } catch (error) {
      logDev('An old SVG mushaf tajweed pack could not be deleted.', error);
    }
  }
}

function logDev(message: string, error: unknown): void {
  if (__DEV__) {
    console.warn(message, error);
  }
}
