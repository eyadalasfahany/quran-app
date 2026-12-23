import { getNetworkStateAsync } from 'expo-network';

import { openContentDb } from '@/core/db/content/open';
import { getWifiOnlyDownloads } from '@/features/audio/settings';

import { getManifest } from '../api/content';
import type { ContentApi } from '../sync/content-sync';
import { downloadPack } from '../sync/device-sync';
import { devicePackFiles, installPackWith, type PackFiles, type PackInstallOptions, type PackInstallDeps, type PackSpec } from './install-pack';
import { sha256File } from './hash-file';
import { getInstalledSvgMushaf, setInstalledSvgMushaf } from './installed-store';
import { closeSvgMushafPack, openSvgMushafPackAt } from './open-pack';
import { svgMushafPackDirectory, svgMushafPackPath, svgMushafPartPath } from './paths';
import type { SvgMushafPackReader } from './SvgMushafPackReader';
import { SVG_MUSHAF_PAGE_FORMAT, type InstalledSvgMushaf, type SvgMushafInstallResult, type SvgMushafKey } from './types';

export { fileName } from './install-pack';

/** Filesystem seam: the device wraps expo-file-system, the tests wrap a temporary directory. */
export type SvgMushafFiles = PackFiles;

export type SvgMushafInstallDeps = PackInstallDeps<SvgMushafPackReader> & {
  api: Pick<ContentApi, 'getManifest' | 'downloadPack'>;
  wifiOnly: () => boolean;
};

export type SvgMushafInstallOptions = PackInstallOptions;

// One install per riwayah at a time. A second caller gets the same promise.
const inFlight = new Map<SvgMushafKey, Promise<SvgMushafInstallResult>>();

/** What the mushaf pack family stores and checks (ADR 0090). */
export const svgMushafSpec: PackSpec<SvgMushafKey, SvgMushafPackReader, InstalledSvgMushaf> = {
  group: 'svg_mushafs',
  inFlight,
  directory: () => svgMushafPackDirectory(),
  packPath: (key, version) => svgMushafPackPath(key, version),
  partPath: (key, version) => svgMushafPartPath(key, version),
  otherFilePattern: (key) => new RegExp(`^svg-mushaf-${key}-\\d+\\.db(-wal|-shm|-journal)?$`),
  installed: (key) => getInstalledSvgMushaf(key),
  setInstalled: (record) => setInstalledSvgMushaf(record),
  closeReader: (key) => closeSvgMushafPack(key),
  record: (base, reader) => ({
    ...base,
    hasWordBoxes: reader.hasWordBoxes,
    pageFormat: SVG_MUSHAF_PAGE_FORMAT,
  }),
  label: 'SVG mushaf',
};

export function installSvgMushafWith(
  deps: SvgMushafInstallDeps,
  key: SvgMushafKey,
  options: SvgMushafInstallOptions = {},
): Promise<SvgMushafInstallResult> {
  return installPackWith(svgMushafSpec, deps, key, options);
}

/** The device install: expo-file-system, expo-sqlite, expo-network and the Wi-Fi setting. */
export function installSvgMushaf(key: SvgMushafKey, options: SvgMushafInstallOptions = {}): Promise<SvgMushafInstallResult> {
  return installSvgMushafWith(
    {
      api: { getManifest, downloadPack },
      db: openContentDb().executor,
      files: deviceSvgMushafFiles(),
      sha256File,
      openPack: openSvgMushafPackAt,
      network: getNetworkStateAsync,
      wifiOnly: getWifiOnlyDownloads,
      now: Date.now,
    },
    key,
    options,
  );
}

/** The expo-file-system adapter. Paths may carry the `file://` prefix. */
export function deviceSvgMushafFiles(): SvgMushafFiles {
  return devicePackFiles();
}
