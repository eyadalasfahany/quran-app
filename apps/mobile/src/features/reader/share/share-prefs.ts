import { shareCardBackgroundKeys, defaultShareCardBackground, type ShareCardBackgroundKey } from '@quran/design-tokens';

import { storage, storageKeys } from '@/core/storage/mmkv';

/**
 * The card background the person chose for ayah images (ADR 0120): remembered, local only. An unreadable store, or a
 * stored value that is no longer a background, reads as the default green.
 */
export function readShareBackground(): ShareCardBackgroundKey {
  try {
    const stored = storage.getString(storageKeys.shareImage.background);
    return shareCardBackgroundKeys.find((key) => key === stored) ?? defaultShareCardBackground;
  } catch {
    return defaultShareCardBackground;
  }
}

/** Saves the background. Returns the value stored. */
export function saveShareBackground(key: ShareCardBackgroundKey): ShareCardBackgroundKey {
  try {
    storage.set(storageKeys.shareImage.background, key);
  } catch {
    // Storage can be unavailable; the in-memory value still applies for this session.
  }
  return key;
}

/** Whether «بواسطة تطبيق طيبة» is shown on the card. On by default: only a stored false turns it off. */
export function readShareMark(): boolean {
  try {
    return storage.getBoolean(storageKeys.shareImage.mark) !== false;
  } catch {
    return true;
  }
}

/** Saves the choice. Returns the value stored. */
export function saveShareMark(value: boolean): boolean {
  try {
    storage.set(storageKeys.shareImage.mark, value);
  } catch {
    // Storage can be unavailable; the in-memory value still applies for this session.
  }
  return value;
}
