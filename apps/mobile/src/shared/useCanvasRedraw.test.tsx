import { act, renderHook } from '@testing-library/react-native';

import { useCanvasRedraw } from './useCanvasRedraw';

describe('useCanvasRedraw', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('moves to a new pass on the next frame and once more after things settle, then stops', async () => {
    const hook = await renderHook(() => useCanvasRedraw('page-1'));
    const first = hook.result.current;

    await act(async () => {
      jest.advanceTimersByTime(20);
    });
    expect(hook.result.current).toBe(first + 1);

    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(hook.result.current).toBe(first + 2);
  });

  it('starts two more passes when the content changes', async () => {
    const hook = await renderHook(({ content }: { content: string }) => useCanvasRedraw(content), {
      initialProps: { content: 'one' },
    });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    const settled = hook.result.current;

    await hook.rerender({ content: 'two' });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });

    expect(hook.result.current).toBe(settled + 2);
  });

  it('stops its timers when the component unmounts', async () => {
    const cancelFrame = jest.spyOn(globalThis, 'cancelAnimationFrame');
    const cancelTimeout = jest.spyOn(globalThis, 'clearTimeout');
    const hook = await renderHook(() => useCanvasRedraw('page-1'));
    await hook.unmount();

    expect(cancelFrame).toHaveBeenCalled();
    expect(cancelTimeout).toHaveBeenCalled();
    cancelFrame.mockRestore();
    cancelTimeout.mockRestore();
  });
});
