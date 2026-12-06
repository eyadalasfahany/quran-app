import { Platform } from 'react-native';
import { renderHook } from '@testing-library/react-native';

import { useListenInTabBar, useListenHref } from './useListenInTabBar';
import { useFiqhStatusStore } from '@/features/fiqh/status/store';
import { useTabRail } from './useTabRail';

jest.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    Version: '26.4',
  },
}));

jest.mock('./useTabRail', () => ({
  useTabRail: jest.fn(),
}));

jest.mock('@/features/fiqh/status/store', () => ({
  useFiqhStatusStore: jest.fn(),
}));

const mockUseTabRail = useTabRail as jest.MockedFunction<typeof useTabRail>;
const mockUseFiqhStatusStore = useFiqhStatusStore as jest.MockedFunction<typeof useFiqhStatusStore>;

function setPlatform(os: string, version: string) {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  Object.defineProperty(Platform, 'Version', { value: version, configurable: true });
}

function setFiqh(enabled: boolean) {
  mockUseFiqhStatusStore.mockImplementation((selector) => selector({ enabled, setEnabled: jest.fn() }));
}

describe('useListenInTabBar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows Listen when fiqh is not enabled', async () => {
    mockUseTabRail.mockReturnValue(false);
    setFiqh(false);

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(true);
  });

  it('shows Listen when using the tab rail', async () => {
    mockUseTabRail.mockReturnValue(true);
    setFiqh(true);

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(true);
  });

  it('hides Listen on iOS 26.4 when fiqh is enabled and there is no rail', async () => {
    mockUseTabRail.mockReturnValue(false);
    setFiqh(true);
    setPlatform('ios', '26.4');

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(false);
  });

  it('hides Listen on iOS 18 when fiqh is enabled and there is no rail', async () => {
    mockUseTabRail.mockReturnValue(false);
    setFiqh(true);
    setPlatform('ios', '18.4');

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(false);
  });

  it('hides Listen on Android when fiqh is enabled and there is no rail', async () => {
    mockUseTabRail.mockReturnValue(false);
    setFiqh(true);
    setPlatform('android', '15');

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(false);
  });
});

describe('useListenHref', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns root /listen route when fiqh is shown outside the rail', async () => {
    mockUseTabRail.mockReturnValue(false);
    setFiqh(true);
    setPlatform('ios', '26.4');

    const { result } = await renderHook(() => useListenHref());
    expect(result.current).toBe('/listen');
  });

  it('returns tab route when fiqh is not enabled', async () => {
    mockUseTabRail.mockReturnValue(false);
    setFiqh(false);

    const { result } = await renderHook(() => useListenHref());
    expect(result.current).toBe('/(main)/(listen)');
  });

  it('returns tab route on Android when the rail is shown', async () => {
    mockUseTabRail.mockReturnValue(true);
    setFiqh(true);
    setPlatform('android', '15');

    const { result } = await renderHook(() => useListenHref());
    expect(result.current).toBe('/(main)/(listen)');
  });
});
