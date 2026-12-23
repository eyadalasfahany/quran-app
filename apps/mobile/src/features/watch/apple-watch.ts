import { Platform } from 'react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { addSibhaTodayTap } from '@/features/sibha/data/store';

import { mergeWatchMisbahaDeltas, type WatchMergeState } from './misbaha-delta';

const WATCH_MERGE_KEY = storageKeys.widgets.watchMerge;

type WatchConnectivityModule = {
  getIsPaired?: () => Promise<boolean>;
  updateApplicationContext: (context: Record<string, string>) => void;
  watchEvents: { addListener: (event: string, cb: (payload: unknown) => void) => () => void };
};

// undefined = not tried yet, null = unavailable. Metro caches a module whose factory threw and returns
// partial exports on a later require, so the package is required at most once per JS runtime.
let watchConnectivityCache: WatchConnectivityModule | null | undefined;

function loadWatchConnectivity(): WatchConnectivityModule | null {
  if (watchConnectivityCache !== undefined) {
    return watchConnectivityCache;
  }
  watchConnectivityCache = null;
  if (Platform.OS !== 'ios') {
    return null;
  }
  try {
    // Lazy require so Jest and non-iOS builds do not load the native module at import time.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-watch-connectivity') as Partial<WatchConnectivityModule> | undefined;
    if (typeof mod?.updateApplicationContext === 'function' && typeof mod.watchEvents?.addListener === 'function') {
      watchConnectivityCache = mod as WatchConnectivityModule;
    }
  } catch {
    // Native module missing from this binary: watch features stay off.
  }
  return watchConnectivityCache;
}

function readWatchMergeState(): WatchMergeState {
  const raw = storage.getString(WATCH_MERGE_KEY);
  if (raw === undefined) {
    return { lastSeqByInstallId: {} };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<WatchMergeState>;
    const map = parsed.lastSeqByInstallId;
    if (typeof map !== 'object' || map === null) {
      return { lastSeqByInstallId: {} };
    }
    return { lastSeqByInstallId: { ...map } };
  } catch {
    return { lastSeqByInstallId: {} };
  }
}

function writeWatchMergeState(state: WatchMergeState): void {
  storage.set(WATCH_MERGE_KEY, JSON.stringify(state));
}

/** Cleared with personal data (`clear.ts`). */
export function clearWatchMergeState(): void {
  storage.remove(WATCH_MERGE_KEY);
}

function sendWatchContext(wc: WatchConnectivityModule, snapshotJson: string): void {
  try {
    wc.updateApplicationContext({ snapshot: snapshotJson });
  } catch {
    // WatchConnectivity unavailable in tests or before activation.
  }
}

/** Pushes the widget snapshot JSON to the paired watch (ADR 0035 §3). No-op off iOS and when no watch is paired. */
export function pushWatchApplicationContext(snapshotJson: string): void {
  const wc = loadWatchConnectivity();
  if (wc === null) {
    return;
  }
  if (typeof wc.getIsPaired !== 'function') {
    sendWatchContext(wc, snapshotJson);
    return;
  }
  void wc.getIsPaired().then(
    (paired) => {
      if (paired) {
        sendWatchContext(wc, snapshotJson);
      }
    },
    () => undefined,
  );
}

/**
 * Pushes the stored snapshot JSON, if there is one, so a watch that was just paired or installed gets the context
 * without waiting for a rebuild. `updateApplicationContext` with an identical payload is cheap.
 */
export function pushStoredSnapshotToWatch(readJson: () => string | undefined): void {
  const json = readJson();
  if (json !== undefined) {
    pushWatchApplicationContext(json);
  }
}

/**
 * Applies queued watch misbaha deltas to today's total. Call on launch and when the app becomes active.
 */
export function intakeWatchMisbahaDeltas(now: Date, deltas: readonly unknown[]): number {
  const { mergeState, tapsToAdd } = mergeWatchMisbahaDeltas({
    deltas,
    mergeState: readWatchMergeState(),
    now,
  });
  writeWatchMergeState(mergeState);
  for (let index = 0; index < tapsToAdd; index += 1) {
    addSibhaTodayTap(now);
  }
  return tapsToAdd;
}

/**
 * Subscribes to live `user-info` events from the watch (iOS only). The library delivers an array of payloads per event;
 * a single object is wrapped. Returns an unsubscribe function.
 */
export function subscribeWatchUserInfo(onDeltas: (payloads: readonly unknown[]) => void): () => void {
  const wc = loadWatchConnectivity();
  if (wc === null) {
    return () => undefined;
  }
  return wc.watchEvents.addListener('user-info', (payload: unknown) => {
    onDeltas(Array.isArray(payload) ? payload : [payload]);
  });
}
