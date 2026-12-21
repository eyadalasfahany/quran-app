import { storage, storageKeys } from '@/core/storage/mmkv';

import type { PriceSnapshot } from './types';

/** The last fetched prices, or null when none is saved or the saved value is corrupt. */
export function readCachedPrices(): PriceSnapshot | null {
  const raw = storage.getString(storageKeys.zakat.prices);
  if (raw === undefined) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPriceSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeCachedPrices(prices: PriceSnapshot): void {
  storage.set(storageKeys.zakat.prices, JSON.stringify(prices));
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isPriceSnapshot(value: unknown): value is PriceSnapshot {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  const rates = candidate.usdRates;
  if (typeof rates !== 'object' || rates === null || Array.isArray(rates)) {
    return false;
  }
  return (
    typeof candidate.fetchedAt === 'string' &&
    !Number.isNaN(Date.parse(candidate.fetchedAt)) &&
    isPositiveNumber(candidate.goldUsdPerGram) &&
    isPositiveNumber(candidate.silverUsdPerGram) &&
    Object.values(rates).every(isPositiveNumber)
  );
}
