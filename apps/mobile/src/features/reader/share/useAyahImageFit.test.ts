import { act, renderHook } from '@testing-library/react-native';
import type { LayoutChangeEvent } from 'react-native';

import { useAyahImageFit } from './useAyahImageFit';

// A layout event for a card `height` points tall. The hook converts with the card width, so 360 points is 1080 px.
function layout(height: number): LayoutChangeEvent {
  return { nativeEvent: { layout: { height, width: 360, x: 0, y: 0 } } } as LayoutChangeEvent;
}

describe('useAyahImageFit', () => {
  it('starts at the largest size and is measuring', async () => {
    const { result } = await renderHook(() => useAyahImageFit('a', 360, 'portrait'));

    expect(result.current.fontSize).toBe(76);
    expect(result.current.measuring).toBe(true);
    expect(result.current.overflow).toBe(false);
    expect(result.current.heightPx).toBeNull();
  });

  it('stops at the largest size when the card fits the tallest image', async () => {
    const { result } = await renderHook(() => useAyahImageFit('a', 360, 'portrait'));

    // 1500 px is 500 points at 360 points wide.
    await act(async () => { result.current.onLayout(layout(500)); });

    expect(result.current.fontSize).toBe(76);
    expect(result.current.measuring).toBe(false);
    expect(result.current.heightPx).toBe(1500);
  });

  it('accepts a card exactly at the tallest image', async () => {
    const { result } = await renderHook(() => useAyahImageFit('a', 540, 'portrait'));

    // 1920 px at 540 points wide is 960 points.
    await act(async () => { result.current.onLayout(layout(960)); });

    expect(result.current.measuring).toBe(false);
    expect(result.current.fontSize).toBe(76);
  });

  it('steps down one size when the card is too tall, and goes on measuring', async () => {
    const { result } = await renderHook(() => useAyahImageFit('a', 360, 'portrait'));

    // 2100 px: too tall at 76.
    await act(async () => { result.current.onLayout(layout(700)); });

    expect(result.current.fontSize).toBe(70);
    expect(result.current.measuring).toBe(true);
    expect(result.current.heightPx).toBe(2100);
  });

  it('stops at the first size that fits', async () => {
    const { result } = await renderHook(() => useAyahImageFit('a', 360, 'portrait'));

    await act(async () => { result.current.onLayout(layout(700)); });
    // 1700 px at 70: fits.
    await act(async () => { result.current.onLayout(layout(566.6666666666667)); });

    expect(result.current.fontSize).toBe(70);
    expect(result.current.measuring).toBe(false);
    expect(result.current.overflow).toBe(false);
  });

  it('reports overflow once the smallest size is still too tall', async () => {
    const { result } = await renderHook(() => useAyahImageFit('a', 360, 'portrait'));

    // Every size is too tall: 76, 70, 64, 58, 52, 46, 41, then 36 is the last one.
    for (let i = 0; i < 7; i += 1) {
      await act(async () => { result.current.onLayout(layout(700)); });
    }
    expect(result.current.fontSize).toBe(36);
    expect(result.current.measuring).toBe(true);

    await act(async () => { result.current.onLayout(layout(700)); });

    expect(result.current.fontSize).toBe(36);
    expect(result.current.overflow).toBe(true);
    expect(result.current.measuring).toBe(false);
  });

  it('starts again at the largest size when the content key changes', async () => {
    const { result, rerender } = await renderHook(({ key }: { key: string }) => useAyahImageFit(key, 360, 'portrait'), {
      initialProps: { key: 'a' },
    });
    await act(async () => { result.current.onLayout(layout(700)); });
    expect(result.current.fontSize).toBe(70);

    await rerender({ key: 'b' });

    expect(result.current.fontSize).toBe(76);
    expect(result.current.measuring).toBe(true);
    expect(result.current.heightPx).toBeNull();
  });

  it('keeps its size while the content key is the same', async () => {
    const { result, rerender } = await renderHook(({ key }: { key: string }) => useAyahImageFit(key, 360, 'portrait'), {
      initialProps: { key: 'a' },
    });
    await act(async () => { result.current.onLayout(layout(700)); });

    await rerender({ key: 'a' });

    expect(result.current.fontSize).toBe(70);
  });

  it('measures the wide image against its own height, down to its own smallest size', async () => {
    const { result } = await renderHook(() => useAyahImageFit('a', 640, 'landscape'));

    // 1080 px at 640 points wide (1920 px) is 360 points.
    await act(async () => { result.current.onLayout(layout(400)); });
    expect(result.current.measuring).toBe(true);
    await act(async () => { result.current.onLayout(layout(360)); });

    expect(result.current.measuring).toBe(false);
    expect(result.current.fontSize).toBe(70);
    expect(result.current.heightPx).toBe(1080);
  });
});
