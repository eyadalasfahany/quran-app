import { storage, storageKeys } from '@/core/storage/mmkv';

import { readCachedPrices, writeCachedPrices } from './price-cache';
import type { PriceSnapshot } from './types';

const prices: PriceSnapshot = {
  fetchedAt: '2026-12-21T06:00:00Z',
  goldUsdPerGram: 101.5,
  silverUsdPerGram: 1.25,
  usdRates: { EGP: 53.95 },
};

describe('zakat price cache', () => {
  beforeEach(() => {
    storage.remove(storageKeys.zakat.prices);
  });

  it('returns null when nothing is saved', () => {
    expect(readCachedPrices()).toBeNull();
  });

  it('round-trips a snapshot', () => {
    writeCachedPrices(prices);
    expect(readCachedPrices()).toEqual(prices);
  });

  it('returns null for corrupt JSON', () => {
    storage.set(storageKeys.zakat.prices, '{not json');
    expect(readCachedPrices()).toBeNull();
  });

  it.each([
    ['a non-object', '42'],
    ['a missing price', JSON.stringify({ ...prices, goldUsdPerGram: undefined })],
    ['a zero price', JSON.stringify({ ...prices, silverUsdPerGram: 0 })],
    ['a negative price', JSON.stringify({ ...prices, goldUsdPerGram: -1 })],
    ['an unparseable date', JSON.stringify({ ...prices, fetchedAt: 'not a date' })],
    ['rates that are not an object', JSON.stringify({ ...prices, usdRates: [53.95] })],
    ['a rate that is not a number', JSON.stringify({ ...prices, usdRates: { EGP: 'x' } })],
    ['a rate that is zero', JSON.stringify({ ...prices, usdRates: { EGP: 0 } })],
  ])('returns null for %s', (_label, raw) => {
    storage.set(storageKeys.zakat.prices, raw);
    expect(readCachedPrices()).toBeNull();
  });
});
