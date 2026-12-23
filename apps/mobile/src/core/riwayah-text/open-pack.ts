import { File } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';

import { createExpoSqlExecutor } from '@/core/db/expo-sql-executor';

import { clearInstalledRiwayahText, getInstalledRiwayahText } from './installed-store';
import { RiwayahTextReader } from './RiwayahTextReader';
import { isRiwayahTextVersionUsable } from './usable';
import { databaseLocation } from '@/core/mushaf-pack/paths';

import { riwayahTextPackPath } from './paths';
import type { RiwayahTextKey } from './types';

const readers = new Map<RiwayahTextKey, RiwayahTextReader>();

const fileExists = (path: string): boolean => new File(path).exists;

/**
 * A new, uncached, read-only connection to one text pack file. The installer uses it to check a fresh download and closes
 * it. expo-sqlite creates an empty database for a missing file, so the file must exist first. `query_only` is the guard.
 */
export function openRiwayahTextAt(path: string): RiwayahTextReader {
  if (!new File(path).exists) {
    throw new Error(`The riwayah text pack is missing: ${path}`);
  }
  const { name, directory } = databaseLocation(path);
  const database = openDatabaseSync(name, { useNewConnection: true }, directory);
  try {
    database.execSync('PRAGMA query_only = ON');
    return new RiwayahTextReader(createExpoSqlExecutor(database), () => database.closeSync());
  } catch (error) {
    database.closeSync();
    throw error;
  }
}

/** The cached reader of the recorded version only. Null when nothing is recorded, a file is gone, or the pack does not open. Never throws. */
export function openRiwayahText(key: RiwayahTextKey): RiwayahTextReader | null {
  const cached = readers.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const record = getInstalledRiwayahText(key);
  if (record === undefined || !isRiwayahTextVersionUsable(key, record.version, fileExists)) {
    return null;
  }
  try {
    const reader = openRiwayahTextAt(riwayahTextPackPath(key, record.version));
    readers.set(key, reader);
    return reader;
  } catch {
    // A damaged or unreadable pack counts as not installed: its record is cleared, so the next auto-download check fetches
    // it again and renders stop reopening the file.
    clearInstalledRiwayahText(key);
    return null;
  }
}

export function closeRiwayahText(key: RiwayahTextKey): void {
  const reader = readers.get(key);
  if (reader !== undefined) {
    reader.close();
    readers.delete(key);
  }
}
