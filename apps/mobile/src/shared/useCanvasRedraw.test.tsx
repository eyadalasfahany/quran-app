import type { CanvasRef } from '@shopify/react-native-skia';
import { act, renderHook } from '@testing-library/react-native';

import { useCanvasRedraw } from './useCanvasRedraw';

function fakeCanvas() {
  return { redraw: jest.fn() } as unknown as CanvasRef & { redraw: jest.Mock };
}

describe('useCanvasRedraw', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('redraws every canvas on the next frame and once more after things settle', async () => {
    const a = fakeCanvas();
    const b = fakeCanvas();
    const hook = await renderHook(() => useCanvasRedraw('page-1'));
    hook.result.current(0)(a);
    hook.result.current(1)(b);

    await act(async () => {
      jest.advanceTimersByTime(1000);
    });

    expect(a.redraw).toHaveBeenCalledTimes(2);
    expect(b.redraw).toHaveBeenCalledTimes(2);
  });

  it('redraws again when the content changes, and never a canvas that unmounted', async () => {
    const a = fakeCanvas();
    const b = fakeCanvas();
    const hook = await renderHook(({ content }: { content: string }) => useCanvasRedraw(content), { initialProps: { content: 'one' } });
    hook.result.current(0)(a);
    hook.result.current(1)(b);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    hook.result.current(1)(null);

    await hook.rerender({ content: 'two' });
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });

    expect(a.redraw).toHaveBeenCalledTimes(4);
    expect(b.redraw).toHaveBeenCalledTimes(2);
  });

  it('gives the same ref for the same canvas across renders', async () => {
    const hook = await renderHook(({ content }: { content: string }) => useCanvasRedraw(content), { initialProps: { content: 'one' } });
    const first = hook.result.current(0);
    await hook.rerender({ content: 'two' });

    expect(hook.result.current(0)).toBe(first);
  });
});
