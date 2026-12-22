import { renderHook } from '@testing-library/react-native';

import { useViewReport, VIEW_REPORT_DELAY_MS } from './useViewReport';

// The screen's focus effect, run as a plain effect: it runs on mount and its cleanup runs on unmount.
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useFocusEffect: (effect: () => void | (() => void)) => {
      useEffect(effect, [effect]);
    },
  };
});

describe('useViewReport', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reports once the key has been on screen for 3 s', async () => {
    const report = jest.fn();
    await renderHook(() => useViewReport('dua:1', report));
    jest.advanceTimersByTime(VIEW_REPORT_DELAY_MS - 1);
    expect(report).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('counts nothing for a view shorter than 3 s, when the screen unmounts', async () => {
    const report = jest.fn();
    const { unmount } = await renderHook(() => useViewReport('dua:1', report));
    jest.advanceTimersByTime(2_000);
    await unmount();
    jest.advanceTimersByTime(5_000);
    expect(report).not.toHaveBeenCalled();
  });

  it('restarts the wait when the key changes, and reports the new key only', async () => {
    const report = jest.fn();
    const { rerender } = await renderHook(({ key }: { key: string }) => useViewReport(key, report), {
      initialProps: { key: 'hadith:1' },
    });
    jest.advanceTimersByTime(2_000);
    await rerender({ key: 'hadith:2' });
    jest.advanceTimersByTime(2_000);
    expect(report).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1_000);
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('counts nothing without a key', async () => {
    const report = jest.fn();
    await renderHook(() => useViewReport(null, report));
    jest.advanceTimersByTime(10_000);
    expect(report).not.toHaveBeenCalled();
  });
});
