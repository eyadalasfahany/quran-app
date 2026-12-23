import { gramPrices } from './gram-prices';
import type { PriceSnapshot } from '../data/types';

const prices: PriceSnapshot = {
  fetchedAt: '2026-12-21T11:30:00Z',
  goldUsdPerGram: 100,
  silverUsdPerGram: 1,
  usdRates: { EGP: 50 },
};

describe('gramPrices', () => {
  it('converts the USD prices into the chosen currency', () => {
    expect(gramPrices(prices, 'EGP')).toEqual({ gold: 5000, silver: 50 });
  });

  it('uses the USD prices for USD', () => {
    expect(gramPrices(prices, 'USD')).toEqual({ gold: 100, silver: 1 });
  });

  it('falls back to USD when the currency has no rate', () => {
    expect(gramPrices(prices, 'SAR')).toEqual({ gold: 100, silver: 1 });
  });

  it('gives null without a price', () => {
    expect(gramPrices(null, 'EGP')).toBeNull();
  });
});
