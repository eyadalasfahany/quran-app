import { renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { ReadingTimeTracker } from './reading-time';
import { useReadingTime } from './useReadingTime';

// The screen's focus effect, run as a plain effect: it runs on mount and its cleanup runs on unmount.
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useFocusEffect: (effect: () => void | (() => void)) => {
      useEffect(effect, [effect]);
    },
  };
});

describe('useReadingTime', () => {
  function trackerSpy() {
    const tracker = new ReadingTimeTracker({ buffer: { defer: jest.fn() } as never });
    return {
      tracker,
      setFocused: jest.spyOn(tracker, 'setFocused'),
      setActive: jest.spyOn(tracker, 'setActive'),
      stop: jest.spyOn(tracker, 'stop'),
    };
  }

  it("focuses the tracker on mount and stops it on unmount", async () => {
    const spies = trackerSpy();
    const { unmount } = await renderHook(() => useReadingTime(spies.tracker));
    expect(spies.setFocused).toHaveBeenLastCalledWith(true);
    await unmount();
    expect(spies.setFocused).toHaveBeenLastCalledWith(false);
    expect(spies.stop).toHaveBeenCalled();
  });

  it("follows the app state: background stops the tracker, active resumes its activity", async () => {
    const spies = trackerSpy();
    const listeners: ((state: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener as (state: string) => void);
      return { remove: jest.fn() } as never;
    });
    await renderHook(() => useReadingTime(spies.tracker));
    listeners.forEach((listener) => listener('background'));
    expect(spies.setActive).toHaveBeenLastCalledWith(false);
    listeners.forEach((listener) => listener('active'));
    expect(spies.setActive).toHaveBeenLastCalledWith(true);
    jest.restoreAllMocks();
  });
});
