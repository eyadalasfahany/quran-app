import { act, cleanup, renderHook } from '@testing-library/react-native';

import { useTimeOfDayAzkarCategory } from './use-time-of-day';

const mockFajr = new Date(2026, 11, 17, 5, 10);
const mockAsr = new Date(2026, 11, 17, 14, 40);

jest.mock('@/features/salah/hooks', () => ({
  usePrayerLocation: () => ({ coords: { lat: 21.4, lng: 39.8 } }),
  useTodayTimes: () => ({ fajr: mockFajr, asr: mockAsr }),
}));

describe('useTimeOfDayAzkarCategory', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 17, 14, 39, 0) });
  });

  afterEach(async () => {
    await act(async () => {
      jest.runOnlyPendingTimers();
      cleanup();
    });
    jest.useRealTimers();
  });

  it('flips from morning to evening at Asr, by the timers alone', async () => {
    const { result } = await renderHook(() => useTimeOfDayAzkarCategory());
    expect(result.current).toBe('morning');

    act(() => {
      jest.advanceTimersByTime(60_000);
    });

    expect(result.current).toBe('evening');
  });
});
