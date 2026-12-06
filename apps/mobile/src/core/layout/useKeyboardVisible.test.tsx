import { act, renderHook } from '@testing-library/react-native';
import { Keyboard, Platform } from 'react-native';

import { useKeyboardVisible } from './useKeyboardVisible';

describe('useKeyboardVisible', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('calls Keyboard.addListener on render', async () => {
    (jest.spyOn(Keyboard, 'addListener') as any).mockReturnValue({ remove: jest.fn() } as any);

    await renderHook(() => useKeyboardVisible());

    expect(Keyboard.addListener).toHaveBeenCalled();
  });

  it('starts with visible false', async () => {
    (jest.spyOn(Keyboard, 'addListener') as any).mockReturnValue({ remove: jest.fn() } as any);

    const hook = await renderHook(() => useKeyboardVisible());

    expect(hook.result.current).toBe(false);
  });

  it('toggles visible state when handlers fire', async () => {
    let showHandler: (() => void) | undefined;
    let hideHandler: (() => void) | undefined;

    (jest.spyOn(Keyboard, 'addListener') as any).mockImplementation((event: string, cb: () => void) => {
      if (event.includes('Show') || event.includes('show')) {
        showHandler = cb;
      } else if (event.includes('Hide') || event.includes('hide')) {
        hideHandler = cb;
      }
      return { remove: jest.fn() } as any;
    });

    const hook = await renderHook(() => useKeyboardVisible());

    if (showHandler) {
      await act(async () => {
        showHandler!();
      });
      expect(hook.result.current).toBe(true);
    }

    if (hideHandler) {
      await act(async () => {
        hideHandler!();
      });
      expect(hook.result.current).toBe(false);
    }
  });

  it('uses correct event names on iOS', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });

    (jest.spyOn(Keyboard, 'addListener') as any).mockReturnValue({ remove: jest.fn() } as any);

    await renderHook(() => useKeyboardVisible());

    const calls = (Keyboard.addListener as jest.Mock).mock.calls;
    const eventNames = calls.map((c) => c[0]);

    expect(eventNames).toContain('keyboardWillShow');
    expect(eventNames).toContain('keyboardWillHide');
  });

  it('uses correct event names on Android', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });

    (jest.spyOn(Keyboard, 'addListener') as any).mockReturnValue({ remove: jest.fn() } as any);

    await renderHook(() => useKeyboardVisible());

    const calls = (Keyboard.addListener as jest.Mock).mock.calls;
    const eventNames = calls.map((c) => c[0]);

    expect(eventNames).toContain('keyboardDidShow');
    expect(eventNames).toContain('keyboardDidHide');
  });
});
