import { Platform } from 'react-native';
import { renderHook } from '@testing-library/react-native';

import { useNativeSeparateTab } from './useNativeSeparateTab';
import { useWidthClass } from './useWindowClass';

jest.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    Version: '26.4',
  },
}));

jest.mock('./useWindowClass', () => ({
  useWidthClass: jest.fn(),
}));

const mockUseWidthClass = useWidthClass as jest.MockedFunction<typeof useWidthClass>;

function setPlatform(os: string, version: string) {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  Object.defineProperty(Platform, 'Version', { value: version, configurable: true });
}

describe('useNativeSeparateTab', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns search on a compact window on iOS 26.1', async () => {
    mockUseWidthClass.mockReturnValue('compact');
    setPlatform('ios', '26.1');

    const { result } = await renderHook(() => useNativeSeparateTab());
    expect(result.current).toBe('search');
  });

  it('returns prominent on a compact window on iOS 27', async () => {
    mockUseWidthClass.mockReturnValue('compact');
    setPlatform('ios', '27.0');

    const { result } = await renderHook(() => useNativeSeparateTab());
    expect(result.current).toBe('prominent');
  });

  it('returns null on a medium window on iOS 26.1 (iPad portrait)', async () => {
    mockUseWidthClass.mockReturnValue('medium');
    setPlatform('ios', '26.1');

    const { result } = await renderHook(() => useNativeSeparateTab());
    expect(result.current).toBe(null);
  });

  it('returns null on an expanded window on iOS 26.1', async () => {
    mockUseWidthClass.mockReturnValue('expanded');
    setPlatform('ios', '26.1');

    const { result } = await renderHook(() => useNativeSeparateTab());
    expect(result.current).toBe(null);
  });

  it('returns null on a compact window on iOS 18', async () => {
    mockUseWidthClass.mockReturnValue('compact');
    setPlatform('ios', '18.4');

    const { result } = await renderHook(() => useNativeSeparateTab());
    expect(result.current).toBe(null);
  });

  it('returns null on a compact window on Android', async () => {
    mockUseWidthClass.mockReturnValue('compact');
    setPlatform('android', '15');

    const { result } = await renderHook(() => useNativeSeparateTab());
    expect(result.current).toBe(null);
  });
});
