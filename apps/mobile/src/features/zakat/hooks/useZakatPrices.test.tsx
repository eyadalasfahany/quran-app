import { act, renderHook, waitFor } from '@testing-library/react-native';

import { getZakatPrices } from '@/core/api/zakat';
import { storage, storageKeys } from '@/core/storage/mmkv';
import type { PriceSnapshot } from '@/features/zakat/data/types';

import { useZakatPrices } from './useZakatPrices';

jest.mock('@/core/api/zakat', () => ({
  getZakatPrices: jest.fn(),
}));

const mockGetPrices = getZakatPrices as jest.MockedFunction<typeof getZakatPrices>;

const saved: PriceSnapshot = {
  fetchedAt: '2026-12-21T06:00:00Z',
  goldUsdPerGram: 100,
  silverUsdPerGram: 1,
  usdRates: { EGP: 53.95 },
};

const fetched: PriceSnapshot = {
  fetchedAt: '2026-12-21T09:00:00Z',
  goldUsdPerGram: 101.5,
  silverUsdPerGram: 1.25,
  usdRates: { EGP: 54 },
};

describe('useZakatPrices', () => {
  beforeEach(() => {
    storage.remove(storageKeys.zakat.prices);
    mockGetPrices.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the saved prices first, then the fetched ones, and saves them', async () => {
    storage.set(storageKeys.zakat.prices, JSON.stringify(saved));
    let finishFetch: (value: PriceSnapshot) => void = () => undefined;
    mockGetPrices.mockReturnValue(new Promise((resolve) => (finishFetch = resolve)));

    const { result } = await renderHook(() => useZakatPrices());
    expect(result.current.prices).toEqual(saved);

    await act(async () => {
      finishFetch(fetched);
    });
    expect(result.current.prices).toEqual(fetched);
    expect(JSON.parse(storage.getString(storageKeys.zakat.prices) ?? 'null')).toEqual(fetched);
    expect(mockGetPrices).toHaveBeenCalledTimes(1);
  });

  it('keeps the saved prices when the network fails', async () => {
    // Saved an hour ago by the real clock, so the test does not turn stale a day after the fixture's date.
    const recent: PriceSnapshot = { ...saved, fetchedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString() };
    storage.set(storageKeys.zakat.prices, JSON.stringify(recent));
    mockGetPrices.mockRejectedValue(new Error('offline'));

    const { result } = await renderHook(() => useZakatPrices());
    await waitFor(() => expect(mockGetPrices).toHaveBeenCalled());

    expect(result.current.prices).toEqual(recent);
    expect(result.current.status).toBe('fresh');
    await waitFor(() => expect(result.current.offline).toBe(true));
  });

  it('reports none with no saved prices and a 204', async () => {
    mockGetPrices.mockResolvedValue(null);

    const { result } = await renderHook(() => useZakatPrices());
    await waitFor(() => expect(mockGetPrices).toHaveBeenCalled());

    expect(result.current.prices).toBeNull();
    expect(result.current.status).toBe('none');
  });

  it('refresh fetches again and updates the prices', async () => {
    mockGetPrices.mockResolvedValueOnce(null).mockResolvedValueOnce(fetched);

    const { result } = await renderHook(() => useZakatPrices());
    await waitFor(() => expect(mockGetPrices).toHaveBeenCalledTimes(1));

    await act(async () => {
      await result.current.refresh();
    });
    expect(mockGetPrices).toHaveBeenCalledTimes(2);
    expect(result.current.prices).toEqual(fetched);
  });

  it('reports offline after a failed fetch and clears it when a refresh succeeds', async () => {
    storage.set(storageKeys.zakat.prices, JSON.stringify(saved));
    mockGetPrices.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(fetched);

    const { result } = await renderHook(() => useZakatPrices());
    await waitFor(() => expect(result.current.offline).toBe(true));
    expect(result.current.prices).toEqual(saved);

    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.offline).toBe(false);
    expect(result.current.prices).toEqual(fetched);
  });

  it('marks the prices stale after 24 hours', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-21T07:00:00Z') });
    storage.set(storageKeys.zakat.prices, JSON.stringify(saved));
    mockGetPrices.mockRejectedValue(new Error('offline'));

    const { result } = await renderHook(() => useZakatPrices());
    expect(result.current.status).toBe('fresh');

    await act(async () => {
      jest.setSystemTime(new Date('2026-12-22T06:00:01Z'));
      jest.advanceTimersByTime(60 * 1000);
    });
    expect(result.current.status).toBe('stale');
  });
});
