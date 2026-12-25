import { renderHook } from '@testing-library/react-native';
import { I18nManager } from 'react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { TabRailContext } from './TabRailContext';
import { useSideClear } from './useSideClear';

function wrapper({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={{ frame: { height: 411, width: 900, x: 0, y: 0 }, insets: { bottom: 0, left: 44, right: 12, top: 0 } }}>
      <TabRailContext.Provider value={100}>{children}</TabRailContext.Provider>
    </SafeAreaProvider>
  );
}

describe('useSideClear', () => {
  const wasRtl = I18nManager.isRTL;
  afterEach(() => {
    I18nManager.isRTL = wasRtl;
  });

  it.each([
    ['Arabic', true, { paddingEnd: 44, paddingStart: 112 }],
    ['English', false, { paddingEnd: 12, paddingStart: 144 }],
  ])('clears the rail on the start side and the notch on its own side in %s', async (_, rtl, expected) => {
    I18nManager.isRTL = rtl;
    const { result } = await renderHook(() => useSideClear(), { wrapper });
    expect(result.current).toEqual(expected);
  });
});
