import { getZakatPrices } from '@/core/api/zakat';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: { version: '1.0.1' },
  },
}));

const body = {
  fetched_at: '2026-12-21T06:00:00Z',
  gold_usd_per_gram: 101.5,
  silver_usd_per_gram: 1.25,
  usd_rates: { EGP: 53.95, SAR: 3.75 },
};

describe('getZakatPrices', () => {
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8000';
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
    jest.restoreAllMocks();
  });

  it('maps the 200 body from snake_case', async () => {
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));

    await expect(getZakatPrices()).resolves.toEqual({
      fetchedAt: '2026-12-21T06:00:00Z',
      goldUsdPerGram: 101.5,
      silverUsdPerGram: 1.25,
      usdRates: { EGP: 53.95, SAR: 3.75 },
    });
    expect(String(fetch.mock.calls[0]?.[0])).toBe('http://localhost:8000/api/v1/zakat/prices');
  });

  it('returns null on 204', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));

    await expect(getZakatPrices()).resolves.toBeNull();
  });

  it('rejects on 500', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ type: 'about:blank', status: 500 }), { status: 500 }));

    await expect(getZakatPrices()).rejects.toThrow('HTTP 500');
  });
});
