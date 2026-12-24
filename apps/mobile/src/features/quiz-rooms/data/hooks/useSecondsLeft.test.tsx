import { renderHook, act } from '@testing-library/react-native';

import { setRoomSession } from '../instance';
import { useSecondsLeft } from './useSecondsLeft';

function fakeSession(serverNow: () => number) {
  return { serverNow, dispose: () => undefined } as unknown as Parameters<typeof setRoomSession>[0];
}

describe('useSecondsLeft', () => {
  afterEach(() => {
    setRoomSession(null);
    jest.useRealTimers();
  });

  it('counts whole seconds on the server clock and stops at zero', async () => {
    jest.useFakeTimers();
    let serverNow = 1_000_000;
    setRoomSession(fakeSession(() => serverNow));

    const hook = await renderHook(() => useSecondsLeft(1_000_000 + 3_500));
    expect(hook.result.current).toBe(4);

    // The number changes exactly when the second does (half a second in, here), not a second after mounting.
    await act(async () => {
      serverNow += 500;
      jest.advanceTimersByTime(500);
    });
    expect(hook.result.current).toBe(3);

    await act(async () => {
      serverNow += 10_000;
      jest.advanceTimersByTime(1_000);
    });
    expect(hook.result.current).toBe(0);
  });

  it('is null without a target and sets no timer', async () => {
    jest.useFakeTimers();
    setRoomSession(fakeSession(() => 0));

    const interval = jest.spyOn(globalThis, 'setTimeout');
    const hook = await renderHook(() => useSecondsLeft(null));

    expect(hook.result.current).toBeNull();
    expect(interval).not.toHaveBeenCalled();
  });

  it('clears its timer on unmount', async () => {
    jest.useFakeTimers();
    setRoomSession(fakeSession(() => 0));

    const clear = jest.spyOn(globalThis, 'clearTimeout');
    const hook = await renderHook(() => useSecondsLeft(5_000));
    await hook.unmount();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('shows a new target at once', async () => {
    jest.useFakeTimers();
    setRoomSession(fakeSession(() => 0));

    const hook = await renderHook(({ target }: { target: number }) => useSecondsLeft(target), { initialProps: { target: 2_000 } });
    expect(hook.result.current).toBe(2);
    await hook.rerender({ target: 9_000 });
    expect(hook.result.current).toBe(9);
  });
});
