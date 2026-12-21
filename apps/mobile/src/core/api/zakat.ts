import type { ZakatPrices, paths } from '@quran/api-contract';

import type { PriceSnapshot } from '@/features/zakat/data/types';

import { apiError, apiGet } from './client';

const PRICES_PATH = '/zakat/prices' satisfies keyof paths;

/** Null when no snapshot exists yet (204). Other failures throw; the caller keeps its cache. */
export async function getZakatPrices(): Promise<PriceSnapshot | null> {
  const response = await apiGet(PRICES_PATH);
  if (response.status === 204) {
    return null;
  }
  if (!response.ok) {
    throw await apiError(response);
  }
  const body = (await response.json()) as ZakatPrices;
  return {
    fetchedAt: body.fetched_at,
    goldUsdPerGram: body.gold_usd_per_gram,
    silverUsdPerGram: body.silver_usd_per_gram,
    usdRates: body.usd_rates,
  };
}
