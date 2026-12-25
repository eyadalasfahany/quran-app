import { act, cleanup, renderHook } from '@testing-library/react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { useClockValue } from '@/core/time/useClockValue';
import { toLocalDateString } from '@/features/khatma/data/plan';
import { timesFor } from '@/features/salah/data/prayer-times';

import { azkarPeriodKey } from './azkar-period';
import { completedUnitsIn } from './progress';

const MAKKAH = { lat: 21.4225, lng: 39.8262 };
const MIN = 60_000;
// Dhuhr is past, Asr is still ahead in the same day; the prayer times come from the same place the keys use.
const DAY = new Date(2026, 11, 17, 12, 0, 0);
const times = timesFor(DAY, MAKKAH);
const tomorrowFajr = timesFor(new Date(2026, 11, 18, 12, 0, 0), MAKKAH).fajr;

function setManualPlace(): void {
  storage.set(storageKeys.salah.locationSource, 'manual');
  storage.set(storageKeys.salah.manualLat, MAKKAH.lat);
  storage.set(storageKeys.salah.manualLng, MAKKAH.lng);
}

const keyAt = (date: Date) => azkarPeriodKey('per_prayer', date);

describe('azkarPeriodKey for after-prayer azkar', () => {
  beforeEach(() => {
    storage.clearAll();
    setManualPlace();
  });

  afterEach(async () => {
    await act(async () => {
      jest.runOnlyPendingTimers();
      cleanup();
    });
    jest.useRealTimers();
    storage.clearAll();
  });

  it('keys by the last prayer, and the stored place is the one used', () => {
    expect(keyAt(new Date(times.dhuhr.getTime() + MIN))).toBe(`${toLocalDateString(times.dhuhr)}:dhuhr`);
  });

  it('a dhuhr period is empty after asr, by the timers alone', async () => {
    jest.useFakeTimers({ now: new Date(times.dhuhr.getTime() + MIN) });
    const { result } = await renderHook(() => useClockValue((now) => azkarPeriodKey('per_prayer', now)));
    const summaries = [{ scopeKey: 'category:after_prayer', periodKey: result.current, completedUnits: 1, updatedAt: 1 }];
    expect(completedUnitsIn(summaries, 'category:after_prayer', result.current)).toBe(1);

    act(() => {
      jest.advanceTimersByTime(times.asr.getTime() - times.dhuhr.getTime() + 2 * MIN);
    });

    expect(result.current).toBe(`${toLocalDateString(times.asr)}:asr`);
    expect(completedUnitsIn(summaries, 'category:after_prayer', result.current)).toBe(0);
  });

  it('sunrise does not reset the period that began at fajr', () => {
    expect(keyAt(new Date(times.sunrise.getTime() + MIN))).toBe(keyAt(new Date(times.fajr.getTime() + MIN)));
  });

  it('stays the same period from isha past midnight until fajr', () => {
    const isha = keyAt(new Date(times.isha.getTime() + MIN));
    expect(keyAt(new Date(2026, 11, 18, 0, 0))).toBe(isha);
    expect(keyAt(new Date(tomorrowFajr.getTime() - MIN))).toBe(isha);
    expect(keyAt(new Date(tomorrowFajr.getTime() + MIN))).not.toBe(isha);
  });

  it('without a stored place it resets at midnight', () => {
    storage.clearAll();

    expect(keyAt(new Date(2026, 11, 17, 10, 0))).toBe(keyAt(new Date(2026, 11, 17, 23, 0)));
    expect(keyAt(new Date(2026, 11, 17, 23, 59))).not.toBe(keyAt(new Date(2026, 11, 18, 0, 1)));
  });
});
