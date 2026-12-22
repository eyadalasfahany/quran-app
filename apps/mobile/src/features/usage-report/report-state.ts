import { storage, storageKeys } from '@/core/storage/mmkv';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The first day this phone reports: the local day reports first ran, set once. Days before it are never sent, because the
 * first launch fills in Azkar sessions from before the person had the version (and the privacy text) that reports. A
 * stored day after `today` means the clock was moved back, so it starts again from `today`.
 */
export function reportingSince(today: string): string {
  const value = storage.getString(storageKeys.usage.since);
  if (value !== undefined && DATE_PATTERN.test(value) && value <= today) {
    return value;
  }
  storage.set(storageKeys.usage.since, today);
  return today;
}

/** The 'YYYY-MM-DD' of the last day settled with the server, or null. A corrupt value reads as null. */
export function readLastReported(): string | null {
  const value = storage.getString(storageKeys.usage.lastReported);
  return value !== undefined && DATE_PATTERN.test(value) ? value : null;
}

export function writeLastReported(date: string): void {
  storage.set(storageKeys.usage.lastReported, date);
}

/** The pass the server last returned, or null. */
export function readReportPass(): string | null {
  const value = storage.getString(storageKeys.usage.pass);
  return value === undefined || value.length === 0 ? null : value;
}

export function writeReportPass(pass: string): void {
  storage.set(storageKeys.usage.pass, pass);
}
