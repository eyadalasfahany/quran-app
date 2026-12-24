import { act, renderHook, waitFor } from '@testing-library/react-native';

import { parseRoom } from '../data/parse';
import { roomWire } from '../data/__fixtures__/room-wire';

import { useSavedRoom } from './useSavedRoom';

const mockPeekSaved = jest.fn();
jest.mock('../data/instance', () => ({
  getRoomSession: () => ({ peekSaved: mockPeekSaved }),
}));

// The screen's focus effect runs at once here, as it does when the screen comes into view.
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
  };
});

function savedRoom() {
  const room = parseRoom(roomWire());
  if (room === null) {
    throw new Error('the fixture room must parse');
  }
  return room;
}

beforeEach(() => {
  mockPeekSaved.mockReset();
});

describe('useSavedRoom', () => {
  it('is null while the saved room is being asked for', async () => {
    mockPeekSaved.mockReturnValue(new Promise(() => undefined));
    const hook = await renderHook(() => useSavedRoom());
    expect(mockPeekSaved).toHaveBeenCalledTimes(1);
    expect(hook.result.current.room).toBeNull();
  });

  it('is the room this phone still has a place in, once it is known', async () => {
    const room = savedRoom();
    mockPeekSaved.mockResolvedValue(room);
    const hook = await renderHook(() => useSavedRoom());
    await waitFor(() => expect(hook.result.current.room).toEqual(room));
  });

  it('is null when there is no room saved', async () => {
    mockPeekSaved.mockResolvedValue(null);
    const hook = await renderHook(() => useSavedRoom());
    await waitFor(() => expect(mockPeekSaved).toHaveBeenCalled());
    await act(async () => undefined);
    expect(hook.result.current.room).toBeNull();
  });

  it('is null when there is no connection, not an error', async () => {
    mockPeekSaved.mockResolvedValue('offline');
    const hook = await renderHook(() => useSavedRoom());
    await waitFor(() => expect(mockPeekSaved).toHaveBeenCalled());
    await act(async () => undefined);
    expect(hook.result.current.room).toBeNull();
  });

  it('forgets the room at once when forget is called', async () => {
    mockPeekSaved.mockResolvedValue(savedRoom());
    const hook = await renderHook(() => useSavedRoom());
    await waitFor(() => expect(hook.result.current.room).not.toBeNull());
    await act(async () => {
      hook.result.current.forget();
    });
    expect(hook.result.current.room).toBeNull();
  });

  it('ignores an answer that arrives after the screen has left', async () => {
    const seen: unknown[] = [];
    let answer: (value: unknown) => void = () => undefined;
    mockPeekSaved.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const hook = await renderHook(() => {
      const state = useSavedRoom();
      seen.push(state.room);
      return state;
    });
    await act(async () => {
      hook.unmount();
    });
    await act(async () => {
      answer(savedRoom());
    });
    expect(seen.every((value) => value === null)).toBe(true);
  });
});
