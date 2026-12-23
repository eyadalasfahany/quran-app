import { File } from 'expo-file-system';
import { getNetworkStateAsync } from 'expo-network';

import { openContentDb } from '@/core/db/content/open';
import { getManifest } from '@/core/api/content';
import { sha256File } from '@/core/mushaf-pack/hash-file';
import { devicePackFiles, installPackWith, type PackInstallDeps, type PackInstallOptions, type PackSpec } from '@/core/mushaf-pack/install-pack';
import type { SvgMushafInstallResult } from '@/core/mushaf-pack/types';
import { downloadPack } from '@/core/sync/device-sync';

import { getInstalledRiwayahText, setInstalledRiwayahText } from './installed-store';
import { isRiwayahTextVersionUsable } from './usable';
import { closeRiwayahText, openRiwayahTextAt } from './open-pack';
import { riwayahTextDirectory, riwayahTextFontPath, riwayahTextPackPath, riwayahTextPartPath } from './paths';
import type { RiwayahTextReader } from './RiwayahTextReader';
import { RIWAYAH_TEXT_GROUP, type InstalledRiwayahText, type RiwayahTextKey } from './types';

export type RiwayahTextInstallDeps = PackInstallDeps<RiwayahTextReader> & {
  /** Writes the font bytes, unmodified, to a file beside the pack. Throws on failure, which is an import failure. */
  writeFont: (path: string, bytes: Uint8Array) => void;
};

const inFlight = new Map<RiwayahTextKey, Promise<SvgMushafInstallResult>>();

/**
 * What the riwayah text family stores and checks (ADR 0100). The pack is a SQLite file of its own; the font it carries is
 * written beside it when the pack verifies, and an installed version whose font file is missing counts as not installed.
 */
export function riwayahTextSpec(deps: Pick<RiwayahTextInstallDeps, 'writeFont' | 'files'>): PackSpec<RiwayahTextKey, RiwayahTextReader, InstalledRiwayahText> {
  return {
    group: RIWAYAH_TEXT_GROUP,
    inFlight,
    directory: riwayahTextDirectory,
    packPath: riwayahTextPackPath,
    partPath: riwayahTextPartPath,
    otherFilePattern: (key) => new RegExp(`^riwayah-text-${key}-\\d+\\.(db|ttf)(-wal|-shm|-journal)?$`),
    installed: (key) => {
      const record = getInstalledRiwayahText(key);
      // A record whose pack or font file is gone is not installed: the version is downloaded again.
      return record !== undefined && isRiwayahTextVersionUsable(key, record.version, deps.files.exists) ? record : undefined;
    },
    setInstalled: setInstalledRiwayahText,
    closeReader: closeRiwayahText,
    record: (base, reader) => {
      deps.writeFont(riwayahTextFontPath(base.key, base.version), reader.fontBytes());
      return base;
    },
    companionNames: (key, version) => [`riwayah-text-${key}-${version}.ttf`],
    label: 'riwayah text',
  };
}

export function installRiwayahTextWith(
  deps: RiwayahTextInstallDeps,
  key: RiwayahTextKey,
  options: PackInstallOptions = {},
): Promise<SvgMushafInstallResult> {
  return installPackWith(riwayahTextSpec(deps), deps, key, options);
}

/** The device install. Text packs download on any network (ADR 0100): the Wi-Fi-only rule does not apply to them. */
export function installRiwayahText(key: RiwayahTextKey, options: PackInstallOptions = {}): Promise<SvgMushafInstallResult> {
  return installRiwayahTextWith(
    {
      api: { getManifest, downloadPack },
      db: openContentDb().executor,
      files: devicePackFiles(),
      sha256File,
      openPack: openRiwayahTextAt,
      network: getNetworkStateAsync,
      now: Date.now,
      writeFont: (path, bytes) => {
        const file = new File(path);
        if (file.exists) {
          file.delete();
        }
        file.create({ intermediates: true, overwrite: true });
        file.write(bytes);
      },
    },
    key,
    options,
  );
}
