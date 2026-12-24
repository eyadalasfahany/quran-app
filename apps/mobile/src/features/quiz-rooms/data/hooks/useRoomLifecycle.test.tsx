import { act, renderHook } from '@testing-library/react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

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
