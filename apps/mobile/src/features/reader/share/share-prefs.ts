import { shareCardBackgroundKeys, defaultShareCardBackground, type ShareCardBackgroundKey } from '@quran/design-tokens';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { DEFAULT_SHARE_SHAPE, SHARE_SHAPES, type ShareShape } from './ayah-image-fit';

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

/** Whether the Taybah logo is shown on the card. On by default: only a stored false turns it off. */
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

/** The image shape the person chose (ADR 0120 item 14). An unreadable store or an unknown value reads as 9:16. */
export function readShareShape(): ShareShape {
  try {
    const stored = storage.getString(storageKeys.shareImage.shape);
    return SHARE_SHAPES.find((shape) => shape === stored) ?? DEFAULT_SHARE_SHAPE;
  } catch {
    return DEFAULT_SHARE_SHAPE;
  }
}

/** Saves the shape. Returns the value stored. */
export function saveShareShape(shape: ShareShape): ShareShape {
  try {
    storage.set(storageKeys.shareImage.shape, shape);
  } catch {
    // Storage can be unavailable; the in-memory value still applies for this session.
  }
  return shape;
}
