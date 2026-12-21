import type { PriceSnapshot } from '../data/types';

/** Gold and silver per gram in the chosen currency. An currency with no rate is shown in USD (the compute's fallback). */
export function gramPrices(prices: PriceSnapshot | null, currency: string): { gold: number; silver: number } | null {
  if (prices === null) {
    return null;
  }
  const rate = currency === 'USD' ? 1 : (prices.usdRates[currency] ?? 1);
  return { gold: prices.goldUsdPerGram * rate, silver: prices.silverUsdPerGram * rate };
}
