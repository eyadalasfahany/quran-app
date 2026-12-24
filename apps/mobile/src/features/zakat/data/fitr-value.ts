import { storage, storageKeys } from '@/core/storage/mmkv';

import { parseAmount } from '../utils/parse-amount';

import { FITR_RULES, type FitrFood } from './fitr';
import type { Madhhab } from './types';

/**
 * The announced value per person, by currency, shown until the user types their own (ADR 0151 §3). EGP: Dar al-Ifta
 * al-Misriyya's minimum for 1447 AH, https://www.dar-alifta.org/ar/articles/details/11042. When a new year is announced,
 * change it here together with the year in `zakatFitr.value.defaultNote`.
 */
const ANNOUNCED_VALUES: Record<string, number> = { EGP: 35 };

/** The announced value, or null when there is none. It is the price of wheat, so it does not cover the other foods. */
export function announcedFitrValue(currency: string, madhhab: Madhhab, food: FitrFood): number | null {
  if (FITR_RULES[madhhab].hasFoodChoice && food === 'other') {
    return null;
  }
  return ANNOUNCED_VALUES[currency] ?? null;
}

const keyFor = (currency: string) => `${storageKeys.zakat.fitrValue}.${currency}`;

/** The value the user typed for this currency, or null when they have not typed one. */
export function readFitrValue(currency: string): string | null {
  return storage.getString(keyFor(currency)) ?? null;
}

/** Remembers the typed value. An empty or invalid one is forgotten, so the announced value comes back next time. */
export function saveFitrValue(currency: string, text: string): void {
  if (parseAmount(text) > 0) {
    storage.set(keyFor(currency), text);
  } else {
    storage.remove(keyFor(currency));
  }
}
