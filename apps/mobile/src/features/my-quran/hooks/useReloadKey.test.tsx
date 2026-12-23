import { act, renderHook } from '@testing-library/react-native';

import { notifyViews } from '@/features/rewards/state/hub';

import { msUntilMidnight, useReloadKey } from './useReloadKey';

const mockFocus = jest.fn();

jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => mockFocus(effect),
}));

describe('msUntilMidnight', () => {
  it('counts to the next local midnight', () => {
    const at = new Date(2026, 2, 31, 23, 0, 0, 0).getTime();
    expect(msUntilMidnight(at)).toBe(60 * 60 * 1000);
  });

  it('is a full day at midnight itself', () => {
    const at = new Date(2026, 2, 31, 0, 0, 0, 0).getTime();
    expect(msUntilMidnight(at)).toBe(24 * 60 * 60 * 1000);
  });
});

describe('useReloadKey', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockFocus.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('changes when the rewards store publishes a change', async () => {
    const hook = await renderHook(() => useReloadKey());
    await act(async () => undefined);
    const before = hook.result.current;
    await act(async () => {
      notifyViews();
    });
    expect(hook.result.current).toBeGreaterThan(before);
  });

  it('changes on focus', async () => {
    const hook = await renderHook(() => useReloadKey());
    await act(async () => undefined);
    const before = hook.result.current;
    await act(async () => {
      mockFocus.mock.calls[0]?.[0]();
    });
    expect(hook.result.current).toBeGreaterThan(before);
  });

  it('changes at local midnight', async () => {
    const midnightIn = msUntilMidnight(Date.now());
    const hook = await renderHook(() => useReloadKey());
    await act(async () => undefined);
    const before = hook.result.current;
    await act(async () => {
      jest.advanceTimersByTime(midnightIn);
    });
    expect(hook.result.current).toBeGreaterThan(before);
  });

  it('stops listening to the rewards store on unmount', async () => {
    const hook = await renderHook(() => useReloadKey());
    await act(async () => undefined);
    const before = hook.result.current;
    hook.unmount();
    await act(async () => {
      notifyViews();
    });
    expect(hook.result.current).toBe(before);
  });
});
