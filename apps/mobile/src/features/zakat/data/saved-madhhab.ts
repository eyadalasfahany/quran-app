import { storage, storageKeys } from '@/core/storage/mmkv';

import { MADHHAB_ORDER } from './madhhab-view';
import type { Madhhab } from './types';

/** The saved madhhab, or null when none was picked yet (or the saved value is no longer one of the options). */
export function readSavedMadhhab(): Madhhab | null {
  const saved = storage.getString(storageKeys.zakat.madhhab);
  return MADHHAB_ORDER.find((madhhab) => madhhab === saved) ?? null;
}
