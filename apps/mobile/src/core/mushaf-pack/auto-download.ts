import { isRiwayahTextKey, type RiwayahTextKey } from '@/core/riwayah-text/types';
import { isRiwayahTextDownloadRunning, isRiwayahTextNeeded, startRiwayahTextDownload } from '@/core/riwayah-text/riwayah-text-download';
import { useReaderSettings } from '@/features/reader/settings';

import type { SvgMushafInstallResult, SvgMushafKey } from './types';
import { isSvgMushafDownloadRunning, isSvgMushafUpdateAvailable, readInstalled, startSvgMushafDownload } from './useSvgMushafPack';
import {
  isSvgMushafTajweedDownloadRunning,
  isSvgMushafTajweedNeeded,
  startSvgMushafTajweedDownload,
} from './useSvgMushafTajweedPack';

export type AutoDownloadDeps = {
  selectedKey: () => SvgMushafKey;
  isInstalled: (key: SvgMushafKey) => boolean;
  /** The catalogue has a newer version than the installed one. */
  updateAvailable: (key: SvgMushafKey) => boolean;
  isRunning: (key: SvgMushafKey) => boolean;
  start: (key: SvgMushafKey) => Promise<SvgMushafInstallResult>;
  /** The tajweed colour pack (ADR 0121 Part B). Absent when a caller does not cover it. */
  tajweed?: {
    /** The tajweed setting is on, and the riwayah has a tajweed pack. */
    wanted: (key: SvgMushafKey) => boolean;
    /** The catalogue lists a tajweed pack that is not installed at its version. */
    needed: (key: SvgMushafKey) => boolean;
    running: (key: SvgMushafKey) => boolean;
    start: (key: SvgMushafKey) => Promise<unknown>;
  };
  /** The riwayah text pack of Shu'bah, Warsh and Qalun (ADR 0100). Downloads on any network. Absent when a caller does not cover it. */
  riwayahText?: {
    /** The chosen riwayah is not Hafs. */
    wanted: (key: SvgMushafKey) => boolean;
    /** The catalogue lists a text pack that is not installed at its version. */
    needed: (key: RiwayahTextKey) => boolean;
    running: (key: RiwayahTextKey) => boolean;
    start: (key: RiwayahTextKey) => Promise<unknown>;
  };
};

const defaultDeps: AutoDownloadDeps = {
  // The reader's riwayah keys are the same five as the pack keys (ADR 0090), so no mapping is needed.
  selectedKey: () => useReaderSettings.getState().mushaf,
  isInstalled: (key) => readInstalled(key) !== undefined,
  updateAvailable: isSvgMushafUpdateAvailable,
  isRunning: isSvgMushafDownloadRunning,
  start: (key) => startSvgMushafDownload(key),
  tajweed: {
    // Only Hafs has a tajweed pack so far (ADR 0121 Part B); the setting decides whether the reader wants it.
    wanted: (key) => key === 'hafs' && useReaderSettings.getState().tajweed,
    needed: isSvgMushafTajweedNeeded,
    running: isSvgMushafTajweedDownloadRunning,
    start: (key) => startSvgMushafTajweedDownload(key),
  },
  riwayahText: {
    wanted: (key) => isRiwayahTextKey(key),
    needed: isRiwayahTextNeeded,
    running: isRiwayahTextDownloadRunning,
    start: (key) => startRiwayahTextDownload(key),
  },
};

/**
 * Starts the download of the selected riwayah when it is not installed, or when the catalogue has a newer version, and
 * it is not already downloading (ADR 0090 amendment items 5 and 13). An update replaces the old file only once it is
 * verified; until then the installed version keeps drawing. Then the riwayah's tajweed colour pack, once the mushaf pack
 * is installed and the tajweed setting is on (ADR 0121 Part B).
 * Not awaited by the caller: the mushaf install waits for Wi-Fi itself when the Wi-Fi-only setting is on; the colours
 * download on any network (ADR 0121, amended 22 Dec 2026). Never throws.
 */
export async function ensureSelectedMushafDownloaded(deps: AutoDownloadDeps = defaultDeps): Promise<void> {
  try {
    const key = deps.selectedKey();
    const mushafReady = deps.isInstalled(key) && !deps.updateAvailable(key);
    if (!mushafReady && !deps.isRunning(key)) {
      deps.start(key).catch(logDev);
    }
    startTajweed(deps, key);
    startRiwayahText(deps, key);
  } catch (error) {
    logDev(error);
  }
}

/** Only the tajweed colours, for the moment a mushaf pack finishes installing: they do not wait for the next launch. */
export function ensureTajweedDownloaded(deps: AutoDownloadDeps = defaultDeps): void {
  try {
    startTajweed(deps, deps.selectedKey());
  } catch (error) {
    logDev(error);
  }
}

/** The riwayah text of a non-Hafs riwayah, when it is missing or outdated. Not gated on the mushaf pack: its text is shown first. */
function startRiwayahText(deps: AutoDownloadDeps, key: SvgMushafKey): void {
  const riwayahText = deps.riwayahText;
  if (riwayahText === undefined || !riwayahText.wanted(key) || !isRiwayahTextKey(key)) {
    return;
  }
  if (!riwayahText.needed(key) || riwayahText.running(key)) {
    return;
  }
  Promise.resolve(riwayahText.start(key)).catch(logDev);
}

function startTajweed(deps: AutoDownloadDeps, key: SvgMushafKey): void {
  const tajweed = deps.tajweed;
  if (tajweed === undefined || !tajweed.wanted(key) || !deps.isInstalled(key)) {
    return;
  }
  if (!tajweed.needed(key) || tajweed.running(key)) {
    return;
  }
  Promise.resolve(tajweed.start(key)).catch(logDev);
}

function logDev(error: unknown): void {
  if (__DEV__) {
    console.warn('The selected SVG mushaf could not be downloaded.', error);
  }
}
