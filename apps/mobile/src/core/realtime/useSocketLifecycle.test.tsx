import { renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { useOnline } from '@/core/network/useOnline';

import type { SocketClient } from './socket-types';
import { useSocketLifecycle } from './useSocketLifecycle';

jest.mock('@/core/network/useOnline', () => ({ useOnline: jest.fn() }));

const online = jest.mocked(useOnline);

function fakeClient() {
  return { reconnectNow: jest.fn(), getState: jest.fn(() => 'connected') } as unknown as SocketClient & {
    reconnectNow: jest.Mock;
    getState: jest.Mock;
  };
}

let appListener: ((state: string) => void) | undefined;

function emit(state: string): void {
  appListener?.(state);
}
const remove = jest.fn();

beforeEach(() => {
  appListener = undefined;
  remove.mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appListener = listener as (state: string) => void;
    return { remove } as never;
  });
  online.mockReturnValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useSocketLifecycle', () => {
  it('dials again on return from the background, and not when it goes to the background', async () => {
    const client = fakeClient();
    await renderHook(() => useSocketLifecycle(client));
    emit('background');
    expect(client.reconnectNow).not.toHaveBeenCalled();
    emit('active');
    expect(client.reconnectNow).toHaveBeenCalledTimes(1);
  });

  it('does not redial a connected socket after a brief inactive (active, inactive, active)', async () => {
    const client = fakeClient();
    client.getState.mockReturnValue('connected');
    await renderHook(() => useSocketLifecycle(client));
    emit('inactive');
    emit('active');
    expect(client.reconnectNow).not.toHaveBeenCalled();
  });

  it.each(['waiting', 'failed'] as const)('redials a %s socket on return from a brief inactive, not on the way out', async (state) => {
    const client = fakeClient();
    client.getState.mockReturnValue(state);
    await renderHook(() => useSocketLifecycle(client));
    emit('inactive');
    expect(client.reconnectNow).not.toHaveBeenCalled();
    emit('active');
    expect(client.reconnectNow).toHaveBeenCalledTimes(1);
  });

  it('redials once after a background round trip, however many inactive events came with it', async () => {
    const client = fakeClient();
    client.getState.mockReturnValue('connected');
    await renderHook(() => useSocketLifecycle(client));
    emit('inactive');
    emit('background');
    emit('inactive');
    emit('active');
    expect(client.reconnectNow).toHaveBeenCalledTimes(1);
  });

  it('resets after the redial, so a later brief inactive does not redial', async () => {
    const client = fakeClient();
    client.getState.mockReturnValue('connected');
    await renderHook(() => useSocketLifecycle(client));
    emit('background');
    emit('active');
    expect(client.reconnectNow).toHaveBeenCalledTimes(1);
    emit('inactive');
    emit('active');
    expect(client.reconnectNow).toHaveBeenCalledTimes(1);
  });

  it('dials again when the network comes back, and not when it goes away', async () => {
    const client = fakeClient();
    online.mockReturnValue(true);
    const hook = await renderHook((socket: SocketClient) => useSocketLifecycle(socket), { initialProps: client });
    expect(client.reconnectNow).not.toHaveBeenCalled();

    online.mockReturnValue(false);
    await hook.rerender(client);
    expect(client.reconnectNow).not.toHaveBeenCalled();

    online.mockReturnValue(true);
    await hook.rerender(client);
    expect(client.reconnectNow).toHaveBeenCalledTimes(1);
  });

  it('does nothing while there is no client yet, even when the network changes', async () => {
    online.mockReturnValue(true);
    const hook = await renderHook((socket: SocketClient | null) => useSocketLifecycle(socket), { initialProps: null });
    online.mockReturnValue(false);
    await hook.rerender(null);
    online.mockReturnValue(true);
    await expect(hook.rerender(null)).resolves.toBeUndefined();
  });

  it('removes its app listener on unmount', async () => {
    const client = fakeClient();
    const hook = await renderHook(() => useSocketLifecycle(client));
    await hook.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
