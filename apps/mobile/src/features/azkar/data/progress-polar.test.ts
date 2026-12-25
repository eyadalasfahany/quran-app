import * as prayerTimes from '@/features/salah/data/prayer-times';

import { periodKey } from './progress';

// A polar day can have no prayer time. The mock gives one, so the fallback is tested without a real high latitude.
jest.mock('@/features/salah/data/prayer-times', () => {
  const actual = jest.requireActual<typeof import('@/features/salah/data/prayer-times')>('@/features/salah/data/prayer-times');
  return { ...actual, prevPrayer: jest.fn(actual.prevPrayer) };
});

describe('periodKey per_prayer on a polar day', () => {
  it('falls back to the local day when the prayer time is invalid, never a NaN key', () => {
    const now = new Date(2026, 5, 21, 15, 0);
    jest.mocked(prayerTimes.prevPrayer).mockReturnValueOnce({ name: 'dhuhr', time: new Date(Number.NaN) });

    expect(periodKey('per_prayer', now, { coords: { lat: 78, lng: 15 } })).toBe('2026-06-21');
  });
});
