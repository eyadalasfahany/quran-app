import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { setAndroidNavigationBarHidden } from './android-navigation-bar';
import { useMushafControls } from './useMushafControls';

jest.mock('./android-navigation-bar', () => ({ setAndroidNavigationBarHidden: jest.fn() }));

describe('useMushafControls', () => {
  const setBar = jest.mocked(setAndroidNavigationBarHidden);

  beforeEach(() => {
    setBar.mockClear();
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('starts with the controls hidden in Mushaf', async () => {
    const { result } = await renderHook(() => useMushafControls('mushaf'));

    expect(result.current.hidden).toBe(true);
  });

  it('is never hidden in Reading or Focus', async () => {
    const reading = await renderHook(() => useMushafControls('reading'));
    const focus = await renderHook(() => useMushafControls('focus'));

    expect(reading.result.current.hidden).toBe(false);
    expect(focus.result.current.hidden).toBe(false);
  });

  it('toggles the controls shown and hidden', async () => {
    const { result } = await renderHook(() => useMushafControls('mushaf'));

    await act(async () => {
      result.current.toggle();
    });
    expect(result.current.hidden).toBe(false);

    await act(async () => {
      result.current.toggle();
    });
    expect(result.current.hidden).toBe(true);
  });

  it('hides the shown controls', async () => {
    const { result } = await renderHook(() => useMushafControls('mushaf'));
    await act(async () => {
      result.current.toggle();
    });

    await act(async () => {
      result.current.hide();
    });

    expect(result.current.hidden).toBe(true);
  });

  it('starts hidden again after the reader leaves and returns to Mushaf', async () => {
    const { result, rerender } = await renderHook(
      ({ mode }: { mode: 'mushaf' | 'reading' }) => useMushafControls(mode),
      { initialProps: { mode: 'mushaf' } },
    );
    await act(async () => {
      result.current.toggle();
    });
    expect(result.current.hidden).toBe(false);

    await act(async () => {
      rerender({ mode: 'reading' });
    });
    expect(result.current.hidden).toBe(false);

    await act(async () => {
      rerender({ mode: 'mushaf' });
    });
    expect(result.current.hidden).toBe(true);
  });

  it('is never hidden while a screen reader is on', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    const { result } = await renderHook(() => useMushafControls('mushaf'));

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.hidden).toBe(false);
  });

  it('hides the Android navigation bar while hidden, and shows it when the controls show', async () => {
    const { result } = await renderHook(() => useMushafControls('mushaf'));
    expect(setBar).toHaveBeenLastCalledWith(true);

    await act(async () => {
      result.current.toggle();
    });

    expect(setBar).toHaveBeenLastCalledWith(false);
  });

  it('shows the navigation bar when unmounted while hidden', async () => {
    const { unmount } = await renderHook(() => useMushafControls('mushaf'));
    setBar.mockClear();

    await act(async () => {
      unmount();
    });

    expect(setBar).toHaveBeenCalledTimes(1);
    expect(setBar).toHaveBeenCalledWith(false);
  });

  it('calls nothing outside Mushaf', async () => {
    await renderHook(() => useMushafControls('reading'));

    expect(setBar).not.toHaveBeenCalled();
  });
});
