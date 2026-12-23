import { getNetworkStateAsync } from 'expo-network';

import { openContentDb } from '@/core/db/content/open';

import { getManifest } from '../api/content';
import { downloadPack } from '../sync/device-sync';
import { installPackWith, type PackInstallDeps, type PackInstallOptions, type PackSpec } from './install-pack';
import { deviceSvgMushafFiles, type SvgMushafFiles } from './install-svg-mushaf';
import { sha256File } from './hash-file';
import { getInstalledSvgMushafTajweed, setInstalledSvgMushafTajweed } from './installed-store';
import { closeSvgMushafTajweedPack, openSvgMushafTajweedPackAt } from './open-pack';
import { svgMushafPackDirectory, svgMushafTajweedPackPath, svgMushafTajweedPartPath } from './paths';
import type { SvgMushafTajweedReader } from './SvgMushafTajweedReader';
import { SVG_MUSHAF_TAJWEED_GROUP, type InstalledSvgMushafTajweed, type SvgMushafInstallResult, type SvgMushafKey } from './types';

export type { SvgMushafFiles };

/** The mushaf installer's deps, with the tajweed reader opened in place of the mushaf reader (ADR 0121 Part B). No Wi-Fi rule. */
export type SvgMushafTajweedInstallDeps = PackInstallDeps<SvgMushafTajweedReader>;

export type SvgMushafTajweedInstallOptions = PackInstallOptions;

const inFlight = new Map<SvgMushafKey, Promise<SvgMushafInstallResult>>();

/** What the tajweed colour pack family stores and checks. Its key is the riwayah key, as the mushaf pack's. */
export const svgMushafTajweedSpec: PackSpec<SvgMushafKey, SvgMushafTajweedReader, InstalledSvgMushafTajweed> = {
  group: SVG_MUSHAF_TAJWEED_GROUP,
  inFlight,
  directory: () => svgMushafPackDirectory(),
  packPath: (key, version) => svgMushafTajweedPackPath(key, version),
  partPath: (key, version) => svgMushafTajweedPartPath(key, version),
  // The mushaf pattern (`svg-mushaf-<key>-<n>.db`) never matches these names.
  otherFilePattern: (key) => new RegExp(`^svg-mushaf-tajweed-${key}-\\d+\\.db(-wal|-shm|-journal)?$`),
  installed: (key) => getInstalledSvgMushafTajweed(key),
  setInstalled: (record) => setInstalledSvgMushafTajweed(record),
  closeReader: (key) => closeSvgMushafTajweedPack(key),
  record: (base) => base,
  label: 'SVG mushaf tajweed',
};

/**
 * Installs the tajweed colour pack of one riwayah (ADR 0121 Part B): the same flow as the mushaf pack's install, for the
 * manifest resource of group `svg_mushaf_tajweed`. A failure never touches the mushaf pack or its record.
 */
export function installSvgMushafTajweedWith(
  deps: SvgMushafTajweedInstallDeps,
  key: SvgMushafKey,
  options: SvgMushafTajweedInstallOptions = {},
): Promise<SvgMushafInstallResult> {
  return installPackWith(svgMushafTajweedSpec, deps, key, options);
}

export function installSvgMushafTajweed(key: SvgMushafKey, options: SvgMushafTajweedInstallOptions = {}): Promise<SvgMushafInstallResult> {
  return installSvgMushafTajweedWith(
    {
      api: { getManifest, downloadPack },
      db: openContentDb().executor,
      files: deviceSvgMushafFiles(),
      sha256File,
      openPack: openSvgMushafTajweedPackAt,
      network: getNetworkStateAsync,
      now: Date.now,
    },
    key,
    options,
  );
}
