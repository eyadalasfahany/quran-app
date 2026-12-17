import { importDatabaseFromAssetAsync, openDatabaseAsync } from 'expo-sqlite';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

// Relative, not '@/assets': Jest maps '@/' to src/ only (the seed's import in open.ts is mocked in jest.setup.ts).
import tajweedAsset from '../../../../assets/db/tajweed.db';

import { useReaderSettings } from '../settings';
import { parseTajweedRuns, visibleRuns, type TajweedRun } from './tajweed-runs';

// The bundled tajweed colour data (ADR 0121), read once into memory. One row per ayah, keyed by the seed's verse id.
// Copied over on every launch's first read, so an update that ships new data is never shadowed by an older copy.
const TAJWEED_DATABASE = 'tajweed.db';

type VerseColourRow = { verse_id: number; runs: string };

let rawByVerse: Map<number, string> | null = null;
let loading: Promise<void> | null = null;
const parsedByVerse = new Map<number, TajweedRun[]>();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

async function readTajweed(): Promise<Map<number, string>> {
  await importDatabaseFromAssetAsync(TAJWEED_DATABASE, { assetId: tajweedAsset, forceOverwrite: true });
  const db = await openDatabaseAsync(TAJWEED_DATABASE);
  try {
    const rows = await db.getAllAsync<VerseColourRow>('SELECT verse_id, runs FROM verse_colours');
    return new Map(rows.map((row) => [row.verse_id, row.runs]));
  } finally {
    await db.closeAsync();
  }
}

/**
 * Reads the tajweed colour data, once. Concurrent and repeated calls share one in-flight read; a failed read is
 * retried on the next call. The reader calls it on mount, not at app start.
 */
export function loadTajweed(): Promise<void> {
  loading ??= readTajweed()
    .then((map) => {
      rawByVerse = map;
      notify();
    })
    .catch((error: unknown) => {
      loading = null;
      throw error;
    });
  return loading;
}

function runsOf(verseId: number): TajweedRun[] | null {
  if (rawByVerse === null) {
    return null;
  }
  const cached = parsedByVerse.get(verseId);
  if (cached !== undefined) {
    return cached;
  }
  const parsed = parseTajweedRuns(rawByVerse.get(verseId) ?? '');
  parsedByVerse.set(verseId, parsed);
  return parsed;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The colour runs of one ayah, or null while they are off, the verse is unknown, or the data is not loaded yet. The
 * parsed runs are cached per verse, and the runs of colours switched off in the settings (ADR 0121) are dropped, so the
 * same array comes back on every render until a setting changes.
 */
export function useTajweedRuns(verseId: number | null | undefined, enabled: boolean): TajweedRun[] | null {
  const hidden = useReaderSettings((state) => state.tajweedHidden);
  const getSnapshot = useCallback(
    () => (enabled && verseId !== null && verseId !== undefined ? runsOf(verseId) : null),
    [enabled, verseId],
  );
  const runs = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  // Nothing hidden hands back the cached runs themselves, so every hook on the verse shares one array.
  return useMemo(() => (runs === null || hidden.length === 0 ? runs : visibleRuns(runs, hidden)), [runs, hidden]);
}
