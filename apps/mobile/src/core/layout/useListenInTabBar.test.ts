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

describe('useListenInTabBar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows Listen when fiqh is not enabled', async () => {
    mockUseTabRail.mockReturnValue(false);
    mockUseFiqhStatusStore.mockImplementation((selector) =>
      selector({ enabled: false, setEnabled: jest.fn() })
    );

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(true);
  });

  it('shows Listen when using the tab rail', async () => {
    mockUseTabRail.mockReturnValue(true);
    mockUseFiqhStatusStore.mockImplementation((selector) =>
      selector({ enabled: true, setEnabled: jest.fn() })
    );

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(true);
  });

  it('hides Listen on iOS with native separate tab when fiqh is enabled', async () => {
    mockUseTabRail.mockReturnValue(false);
    mockUseFiqhStatusStore.mockImplementation((selector) =>
      selector({ enabled: true, setEnabled: jest.fn() })
    );

    // iOS 26.4 supports separate tab
    Object.defineProperty(Platform, 'OS', {
      value: 'ios',
      configurable: true,
    });
    Object.defineProperty(Platform, 'Version', {
      value: '26.4',
      configurable: true,
    });

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(false);
  });

  it('shows Listen on iOS below 26.1 even with fiqh enabled', async () => {
    mockUseTabRail.mockReturnValue(false);
    mockUseFiqhStatusStore.mockImplementation((selector) =>
      selector({ enabled: true, setEnabled: jest.fn() })
    );

    Object.defineProperty(Platform, 'OS', {
      value: 'ios',
      configurable: true,
    });
    Object.defineProperty(Platform, 'Version', {
      value: '26.0',
      configurable: true,
    });

    const { result } = await renderHook(() => useListenInTabBar());
    expect(result.current).toBe(true);
  });
});

describe('useListenHref', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns root /listen route when using native separate tab', async () => {
    mockUseTabRail.mockReturnValue(false);
    mockUseFiqhStatusStore.mockImplementation((selector) =>
      selector({ enabled: true, setEnabled: jest.fn() })
    );

    Object.defineProperty(Platform, 'OS', {
      value: 'ios',
      configurable: true,
    });
    Object.defineProperty(Platform, 'Version', {
      value: '26.4',
      configurable: true,
    });

    const { result } = await renderHook(() => useListenHref());
    expect(result.current).toBe('/listen');
  });

  it('returns tab route when fiqh is not enabled', async () => {
    mockUseTabRail.mockReturnValue(false);
    mockUseFiqhStatusStore.mockImplementation((selector) =>
      selector({ enabled: false, setEnabled: jest.fn() })
    );

    const { result } = await renderHook(() => useListenHref());
    expect(result.current).toBe('/(main)/(listen)');
  });

  it('returns tab route on Android even with fiqh enabled', async () => {
    mockUseTabRail.mockReturnValue(false);
    mockUseFiqhStatusStore.mockImplementation((selector) =>
      selector({ enabled: true, setEnabled: jest.fn() })
    );

    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });

    const { result } = await renderHook(() => useListenHref());
    expect(result.current).toBe('/(main)/(listen)');
  });
});
