import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaFrameContext, SafeAreaInsetsContext, type EdgeInsets, type Rect } from 'react-native-safe-area-context';

import { useStableReaderInsets } from './useStableReaderInsets';

type Metrics = { frame: Rect; insets: EdgeInsets };

const portrait: Rect = { height: 1194, width: 834, x: 0, y: 0 };
const landscape: Rect = { height: 834, width: 1194, x: 0, y: 0 };
const shown: EdgeInsets = { bottom: 20, left: 0, right: 0, top: 24 };
const hidden: EdgeInsets = { bottom: 0, left: 0, right: 0, top: 0 };

async function setup(initial: Metrics) {
  let metrics = initial;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaFrameContext.Provider value={metrics.frame}>
      <SafeAreaInsetsContext.Provider value={metrics.insets}>{children}</SafeAreaInsetsContext.Provider>
    </SafeAreaFrameContext.Provider>
  );
  const hook = await renderHook(() => useStableReaderInsets(), { wrapper });
  return {
    result: hook.result,
    async update(next: Metrics) {
      metrics = next;
      await hook.rerender(undefined);
    },
  };
}

describe('useStableReaderInsets', () => {
  it('starts from the live insets', async () => {
    const { result } = await setup({ frame: portrait, insets: shown });

    expect(result.current).toEqual({ bottom: 20, top: 24 });
  });

  it('keeps the larger insets when the bars hide at the same size', async () => {
    const view = await setup({ frame: portrait, insets: shown });

    await view.update({ frame: portrait, insets: hidden });
    expect(view.result.current).toEqual({ bottom: 20, top: 24 });

    await view.update({ frame: portrait, insets: shown });
    expect(view.result.current).toEqual({ bottom: 20, top: 24 });
  });

  it('rises when a larger inset arrives at the same size', async () => {
    const view = await setup({ frame: portrait, insets: hidden });

    await view.update({ frame: portrait, insets: shown });
    expect(view.result.current).toEqual({ bottom: 20, top: 24 });

    await view.update({ frame: portrait, insets: hidden });
    expect(view.result.current).toEqual({ bottom: 20, top: 24 });
  });

  it('starts over from the live insets at a new size', async () => {
    const view = await setup({ frame: portrait, insets: { bottom: 34, left: 0, right: 0, top: 59 } });

    await view.update({ frame: landscape, insets: { bottom: 21, left: 59, right: 59, top: 0 } });
    expect(view.result.current).toEqual({ bottom: 21, top: 0 });

    // Back to the first size: the earlier insets are not remembered.
    await view.update({ frame: portrait, insets: hidden });
    expect(view.result.current).toEqual({ bottom: 0, top: 0 });
  });
});
