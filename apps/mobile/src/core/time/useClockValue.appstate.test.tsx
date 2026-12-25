import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useClockValue } from './useClockValue';

const readDay = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

describe('useClockValue app state', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 17, 23, 58, 0) });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('checks the clock again when the app returns to the front', async () => {
    let onAppState: ((state: AppStateStatus) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      onAppState = listener;
      return { remove: jest.fn() } as never;
    });
    const read = jest.fn(readDay);
    const view = await renderHook(() => useClockValue(read));
    jest.setSystemTime(new Date(2026, 11, 18, 0, 0, 30));
    const readsBefore = read.mock.calls.length;

    act(() => {
      onAppState?.('background');
    });
    expect(read.mock.calls.length).toBe(readsBefore);

    act(() => {
      onAppState?.('active');
    });
    expect(read.mock.calls.length).toBeGreaterThan(readsBefore);
    expect(read).toHaveLastReturnedWith('2026-12-18');
    view.unmount();
  });
});
