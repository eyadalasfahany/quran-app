import { act, renderHook } from '@testing-library/react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { AppState, type AppStateStatus } from 'react-native';

import { enterRoom, startServer, stopServer } from '../__fixtures__/screen-harness';
import { useRoomLifecycle } from './useRoomLifecycle';

jest.mock('../api');
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

describe('useRoomLifecycle', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(async () => {
    await stopServer();
    jest.useRealTimers();
  });

  it('keeps the screen on only while in a room', async () => {
    const server = startServer();
    await renderHook(() => useRoomLifecycle());
    expect(activateKeepAwakeAsync).not.toHaveBeenCalled();

    await enterRoom(server);
    expect(activateKeepAwakeAsync).toHaveBeenCalledTimes(1);
    expect(deactivateKeepAwake).not.toHaveBeenCalled();

    await act(async () => {
      await server.session.leave();
    });
    expect(deactivateKeepAwake).toHaveBeenCalledTimes(1);
  });

  it('lets the screen sleep again when the room screen goes', async () => {
    const server = startServer();
    await enterRoom(server);
    const view = await renderHook(() => useRoomLifecycle());
    await view.unmount();
    expect(deactivateKeepAwake).toHaveBeenCalledTimes(1);
  });
});

describe('useRoomLifecycle and the app going to the background', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await stopServer();
    jest.useRealTimers();
  });

  it('tells the room on background and comes back on active; a brief inactive says nothing', async () => {
    const listeners = new Set<(state: AppStateStatus) => void>();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.add(listener as (state: AppStateStatus) => void);
      return { remove: () => listeners.delete(listener as (state: AppStateStatus) => void) } as ReturnType<typeof AppState.addEventListener>;
    });
    const go = (state: AppStateStatus) => act(async () => listeners.forEach((listener) => listener(state)));
    const server = startServer();
    await enterRoom(server);
    await renderHook(() => useRoomLifecycle());
    await go('inactive');
    await go('active');
    expect(server.api.awayFromRoom).not.toHaveBeenCalled();
    await go('background');
    expect(server.api.awayFromRoom).toHaveBeenCalledTimes(1);
    const asked = server.api.getRoom.mock.calls.length;
    await go('active');
    expect(server.api.getRoom.mock.calls.length).toBeGreaterThan(asked);
  });
});
