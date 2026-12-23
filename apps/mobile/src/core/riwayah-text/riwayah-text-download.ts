import { File } from 'expo-file-system';
import { create } from 'zustand';

import { openContentDb } from '@/core/db/content/open';
import type { SvgMushafInstallResult } from '@/core/mushaf-pack/types';

import { getInstalledRiwayahText } from './installed-store';
import { installRiwayahText } from './install-riwayah-text';
import { RIWAYAH_TEXT_GROUP, type RiwayahTextKey } from './types';
import { riwayahTextNeeded, type FileExists } from './usable';

const fileExists: FileExists = (path) => new File(path).exists;

type RiwayahTextDownloadState = {
  /** Bumped when a text pack lands or is removed, so every hook re-reads the record and the reader. */
  revision: number;
  bump: () => void;
};

export const useRiwayahTextDownloadStore = create<RiwayahTextDownloadState>((set) => ({
  revision: 0,
  bump: () => set((state) => ({ revision: state.revision + 1 })),
}));

const runningDownloads = new Map<RiwayahTextKey, Promise<SvgMushafInstallResult>>();

/** Starts one riwayah's text download, or returns the running one. The auto-download and the UI both come here. */
export function startRiwayahTextDownload(key: RiwayahTextKey): Promise<SvgMushafInstallResult> {
  const running = runningDownloads.get(key);
  if (running !== undefined) {
    return running;
  }
  const promise = installRiwayahText(key)
    .then((result) => {
      // A landed pack makes the hooks re-read the record and open the reader; a failure only clears «downloading».
      return result;
    })
    .finally(() => {
      runningDownloads.delete(key);
      useRiwayahTextDownloadStore.getState().bump();
    });
  runningDownloads.set(key, promise);
  useRiwayahTextDownloadStore.getState().bump();
  return promise;
}

export function isRiwayahTextDownloadRunning(key: RiwayahTextKey): boolean {
  return runningDownloads.has(key);
}

/** The catalogue lists a text pack for this riwayah that is not installed and usable at its version (ADR 0100). */
export function isRiwayahTextNeeded(key: RiwayahTextKey): boolean {
  try {
    const row = openContentDb().executor.get<{ version: number }>(
      'SELECT version FROM catalog_resources WHERE "group" = ? AND source_key = ?',
      [RIWAYAH_TEXT_GROUP, key],
    );
    return riwayahTextNeeded(key, getInstalledRiwayahText(key), row?.version, fileExists);
  } catch {
    // The catalogue is not open yet (first launch); nothing is needed until it is.
    return false;
  }
}
