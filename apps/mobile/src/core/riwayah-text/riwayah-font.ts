import * as Font from 'expo-font';
import { File } from 'expo-file-system';

import { riwayahTextFontPath } from './paths';
import { RIWAYAH_TEXT_FAMILY, type RiwayahTextKey } from './types';

/** Whether a riwayah's font is already registered in this session, read without waiting. Never throws. */
export function isRiwayahFontLoaded(key: RiwayahTextKey): boolean {
  try {
    return Font.isLoaded(RIWAYAH_TEXT_FAMILY[key]);
  } catch {
    return false;
  }
}

/**
 * Loads an installed riwayah's font with expo-font, exactly as the runtime mushaf fonts are loaded (features/reader/mushaf).
 * True when the family is registered. Never throws: a failure means Hafs is drawn instead (ADR 0100).
 */
export async function ensureRiwayahFont(key: RiwayahTextKey, version: number): Promise<boolean> {
  const family = RIWAYAH_TEXT_FAMILY[key];
  try {
    if (Font.isLoaded(family)) {
      return true;
    }
    const file = new File(riwayahTextFontPath(key, version));
    if (!file.exists) {
      return false;
    }
    await Font.loadAsync({ [family]: file.uri });
    return Font.isLoaded(family);
  } catch {
    return false;
  }
}
