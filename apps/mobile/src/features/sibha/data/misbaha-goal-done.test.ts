import { act, renderHook } from '@testing-library/react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { setMisbahaGoalDone, useMisbahaGoalDone } from './store';

describe('misbaha goal marked done by hand, across midnight', () => {
  beforeEach(() => {
    storage.remove(storageKeys.sibha.goalDone);
    jest.useFakeTimers({ now: new Date(2026, 10, 1, 23, 58, 0) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('goes back to not done at midnight by the timers alone', async () => {
    setMisbahaGoalDone(true, new Date(2026, 10, 1, 21, 0, 0));
    const { result } = await renderHook(() => useMisbahaGoalDone());
    await act(async () => {});
    expect(result.current).toBe(true);

    act(() => {
      jest.advanceTimersByTime(3 * 60_000);
    });

    expect(result.current).toBe(false);
  });

});
