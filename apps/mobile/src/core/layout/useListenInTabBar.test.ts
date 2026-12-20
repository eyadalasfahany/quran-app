import { renderHook } from '@testing-library/react-native';

import { useListenInTabBar, useListenHref } from './useListenInTabBar';
import { useNativeSeparateTab } from './useNativeSeparateTab';
import { useTabRail } from './useTabRail';

jest.mock('./useTabRail', () => ({
  useTabRail: jest.fn(),
}));

jest.mock('./useNativeSeparateTab', () => ({
  useNativeSeparateTab: jest.fn(),
}));

const mockUseTabRail = useTabRail as jest.MockedFunction<typeof useTabRail>;
const mockUseNativeSeparateTab = useNativeSeparateTab as jest.MockedFunction<typeof useNativeSeparateTab>;

describe('useListenInTabBar (ADR 0116, decision 10)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // Skipped while Listen is out of the tab bar (useListenInTabBar.ts); unskip when it returns.
  it.skip('shows Listen when using the tab rail, even with the native circle', async () => {
    mockUseTabRail.mockReturnValue(true);
    mockUseNativeSeparateTab.mockReturnValue('search');

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(true);
  });

  it.skip('shows Listen when there is no native circle (iOS 18, Android, medium or expanded windows)', async () => {
    mockUseTabRail.mockReturnValue(false);
    mockUseNativeSeparateTab.mockReturnValue(null);

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(true);
  });

  it('hides Listen on a compact iOS 26.1+ window with the native circle (iOS may move it to More)', async () => {
    mockUseTabRail.mockReturnValue(false);
    mockUseNativeSeparateTab.mockReturnValue('prominent');

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(false);
  });

  it.skip('calls both hooks on every render, so the hook order is fixed', async () => {
    mockUseTabRail.mockReturnValue(true);
    mockUseNativeSeparateTab.mockReturnValue('search');

    await renderHook(() => useListenInTabBar());
    expect(mockUseTabRail).toHaveBeenCalledTimes(1);
    expect(mockUseNativeSeparateTab).toHaveBeenCalledTimes(1);
  });
});

describe('useListenHref', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.skip('returns the tab route when Listen is in the bar', async () => {
    mockUseTabRail.mockReturnValue(false);
    mockUseNativeSeparateTab.mockReturnValue(null);

    const { result } = await renderHook(() => useListenHref());
    expect(result.current).toBe('/(main)/(listen)');
  });

  it.skip('returns the tab route on the rail', async () => {
    mockUseTabRail.mockReturnValue(true);
    mockUseNativeSeparateTab.mockReturnValue('search');

    const { result } = await renderHook(() => useListenHref());
    expect(result.current).toBe('/(main)/(listen)');
  });

  it('returns root /listen route on a compact iOS 26.1+ window with the native circle', async () => {
    mockUseTabRail.mockReturnValue(false);
    mockUseNativeSeparateTab.mockReturnValue('search');

    const { result } = await renderHook(() => useListenHref());
    expect(result.current).toBe('/listen');
  });
});
