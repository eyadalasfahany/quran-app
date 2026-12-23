import { File } from 'expo-file-system';
import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';
import { useCatalogVersion } from '@/core/sync/catalog-version';

import { installSvgMushafTajweed } from './install-svg-mushaf-tajweed';
import { clearInstalledSvgMushafTajweed, getInstalledSvgMushafTajweed } from './installed-store';
import { openSvgMushafTajweedPack } from './open-pack';
import { svgMushafTajweedPackPath } from './paths';
import type { SvgMushafTajweedReader } from './SvgMushafTajweedReader';
import { useSvgMushafPackStore } from './svg-mushaf-pack-store';
import { SVG_MUSHAF_TAJWEED_GROUP, type InstalledSvgMushafTajweed, type SvgMushafInstallResult, type SvgMushafKey } from './types';

// One tajweed install per riwayah at a time (the installer dedupes too; this map lets the auto-download ask).
const runningDownloads = new Map<SvgMushafKey, Promise<SvgMushafInstallResult>>();

/**
 * The opened tajweed colour pack of one riwayah (ADR 0121 Part B): installed, opened and verified, or null. Re-renders when
 * an install finishes (the shared pack revision) or the catalogue changes. The mushaf pack's own hook is unchanged.
 */
export function useSvgMushafTajweedPack(key: SvgMushafKey): SvgMushafTajweedReader | null {
  // The reads below must run every render (they follow the store subscriptions above); the React Compiler would cache them by argument.
  'use no memo';
  useCatalogVersion((state) => state.version);
  useSvgMushafPackStore((state) => state.revision);

  const installed = readInstalledSvgMushafTajweed(key);
  const version = installed?.version ?? null;
  return useMemo(() => (version === null ? null : readTajweedReader(key)), [key, version]);
}

/** Starts one riwayah's tajweed download, or returns the running one. A finished install re-renders the pack's readers. */
export function startSvgMushafTajweedDownload(key: SvgMushafKey): Promise<SvgMushafInstallResult> {
  const running = runningDownloads.get(key);
  if (running !== undefined) {
    return running;
  }
  const promise = installSvgMushafTajweed(key)
    .then((result) => {
      if (result.status === 'installed') {
        useSvgMushafPackStore.getState().bumpRevision();
      }
      return result;
    })
    .finally(() => {
      runningDownloads.delete(key);
    });
  runningDownloads.set(key, promise);
  return promise;
}

export function isSvgMushafTajweedDownloadRunning(key: SvgMushafKey): boolean {
  return runningDownloads.has(key);
}

/** The catalogue lists a tajweed pack for the riwayah and it is not installed at that version (or not installed at all). */
export function isSvgMushafTajweedNeeded(key: SvgMushafKey): boolean {
  const available = readCatalogTajweedVersion(key);
  if (available === null) {
    return false;
  }
  const installed = readInstalledSvgMushafTajweed(key);
  return installed === undefined || available > installed.version;
}

/** The installed tajweed record, when its file is still there. A record whose file is gone is cleared and reads as absent. */
export function readInstalledSvgMushafTajweed(key: SvgMushafKey): InstalledSvgMushafTajweed | undefined {
  const record = getInstalledSvgMushafTajweed(key);
  if (record === undefined) {
    return undefined;
  }
  if (!new File(svgMushafTajweedPackPath(key, record.version)).exists) {
    clearInstalledSvgMushafTajweed(key);
    return undefined;
  }
  return record;
}

function readCatalogTajweedVersion(key: SvgMushafKey): number | null {
  try {
    const row = openContentDb().executor.get<{ version: number }>(
      'SELECT version FROM catalog_resources WHERE "group" = ? AND source_key = ?',
      [SVG_MUSHAF_TAJWEED_GROUP, key],
    );
    return row === undefined ? null : row.version;
  } catch {
    // The catalogue is not open yet (first launch); nothing is offered until it is.
    return null;
  }
}

function readTajweedReader(key: SvgMushafKey): SvgMushafTajweedReader | null {
  try {
    return openSvgMushafTajweedPack(key);
  } catch {
    return null;
  }
}
