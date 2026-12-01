import { storage, storageKeys } from '@/core/storage/mmkv';

/**
 * «Show Arabic» in the English Duas UI (ADR 0105 decision 5): remembered across duas, default off, local only. An
 * unreadable store reads as off, and a failed write still applies for the session.
 */
export function readShowArabic(): boolean {
  try {
    return storage.getBoolean(storageKeys.duas.showArabic) === true;
  } catch {
    return false;
  }
}

/** Saves the choice. Returns the value stored. */
export function saveShowArabic(value: boolean): boolean {
  try {
    storage.set(storageKeys.duas.showArabic, value);
  } catch {
    // Storage can be unavailable; the in-memory value still applies for this session.
  }
  return value;
}
