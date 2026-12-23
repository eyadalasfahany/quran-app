import { useCallback, useEffect, useState } from 'react';

import { getZakatPrices } from '@/core/api/zakat';
import { readCachedPrices, writeCachedPrices } from '@/features/zakat/data/price-cache';
import type { PriceSnapshot } from '@/features/zakat/data/types';

const STALE_AFTER_MS = 24 * 60 * 60 * 1000;
/** The clock is read again this often, so a screen left open turns stale on time. */
const CLOCK_TICK_MS = 60 * 1000;

export type ZakatPricesStatus = 'fresh' | 'stale' | 'none';

export type ZakatPricesState = {
  prices: PriceSnapshot | null;
  status: ZakatPricesStatus;
  /** True after the latest fetch attempt failed; the saved prices are still shown. */
  offline: boolean;
  refresh: () => Promise<void>;
};

function statusOf(prices: PriceSnapshot | null, now: number): ZakatPricesStatus {
  if (prices === null) {
    return 'none';
  }
  return now - Date.parse(prices.fetchedAt) > STALE_AFTER_MS ? 'stale' : 'fresh';
}

/** Fetches and saves the prices. A 204 keeps the saved prices; an error keeps them too and reports offline. */
async function loadPrices(
  onLoaded: (prices: PriceSnapshot) => void,
  onOffline: (offline: boolean) => void,
): Promise<void> {
  try {
    const next = await getZakatPrices();
    onOffline(false);
    if (next === null) {
      return;
    }
    writeCachedPrices(next);
    onLoaded(next);
  } catch {
    // Keep the saved prices; the status shows how old they are.
    onOffline(true);
  }
}

/** Shows the saved prices at once, fetches in the background, and keeps the saved prices on any error. */
export function useZakatPrices(): ZakatPricesState {
  const [prices, setPrices] = useState<PriceSnapshot | null>(() => readCachedPrices());
  // Date.now() in render is cached by React Compiler, so the clock lives in state.
  const [now, setNow] = useState(() => Date.now());
  const [offline, setOffline] = useState(false);

  const refresh = useCallback(() => loadPrices(setPrices, setOffline), []);

  useEffect(() => {
    void loadPrices(setPrices, setOffline);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return { prices, status: statusOf(prices, now), offline, refresh };
}
