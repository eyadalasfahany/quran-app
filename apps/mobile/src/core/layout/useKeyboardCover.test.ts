import { act, renderHook } from '@testing-library/react-native';
import { Keyboard, type HostInstance } from 'react-native';

import { useKeyboardCover } from './useKeyboardCover';

type Listener = (event?: { endCoordinates: { screenY: number } }) => void;

describe('useKeyboardCover', () => {
  let listeners: Record<string, Listener>;
  let frame: { height: number; y: number };
  const remove = jest.fn();
  const ref = {
    current: {
      measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) =>
        callback(0, frame.y, 390, frame.height),
    } as unknown as HostInstance,
  };

  beforeEach(() => {
    listeners = {};
    frame = { height: 760, y: 40 };
    remove.mockClear();
    (jest.spyOn(Keyboard, 'addListener') as jest.Mock).mockImplementation((name: string, listener: Listener) => {
      listeners[name] = listener;
      return { remove };
    });
  });
  afterEach(() => jest.restoreAllMocks());

  const show = (screenY: number) => act(async () => listeners.keyboardDidShow!({ endCoordinates: { screenY } }));

  it('is the part of the view the keyboard covers, wherever the view sits, and 0 once it closes', async () => {
    const { result } = await renderHook(() => useKeyboardCover(ref));
    expect(result.current.covered).toBe(0);

    await show(500);
    expect(result.current.covered).toBe(300);

    // A taller keyboard (the emoji panel) reports again.
    await show(450);
    expect(result.current.covered).toBe(350);

    await act(async () => listeners.keyboardDidHide!());
    expect(result.current.covered).toBe(0);
  });

  it('is 0 when the view ends above the keyboard', async () => {
    frame = { height: 200, y: 40 };
    const { result } = await renderHook(() => useKeyboardCover(ref));
    await show(500);
    expect(result.current.covered).toBe(0);
  });

  it('goes back to 0 when the window or an outer view then makes the room itself', async () => {
    const { result } = await renderHook(() => useKeyboardCover(ref));
    await show(500);
    frame = { height: 460, y: 40 };
    await act(async () => result.current.measure());
    expect(result.current.covered).toBe(0);
  });

  it('stops listening on unmount', async () => {
    const { unmount } = await renderHook(() => useKeyboardCover(ref));
    await act(async () => unmount());
    expect(remove).toHaveBeenCalledTimes(2);
  });
});
