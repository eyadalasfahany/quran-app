import { act, renderHook } from '@testing-library/react-native';

import { createSocketClient, type SocketClient, type SocketState } from '@/core/realtime';

import { SHOW_EVENTS_EVERY_MS, SOCKET_CHECK_CHANNEL, useSocketCheck } from './useSocketCheck';

jest.mock('@/core/realtime', () => ({
  createSocketClient: jest.fn(),
  realtimeOrigin: () => 'ws://localhost:8000',
  useSocketLifecycle: jest.fn(),
}));

type Listener<T> = (value: T) => void;

function fakeClient() {
  const stateListeners = new Set<Listener<SocketState>>();
  const eventListeners = new Map<string, Listener<{ event: string; data: unknown }>>();
  const client = {
    onState: jest.fn((listener: Listener<SocketState>) => {
      stateListeners.add(listener);
      return () => stateListeners.delete(listener);
    }),
    subscribe: jest.fn((channel: string, listener: Listener<{ event: string; data: unknown }>) => {
      eventListeners.set(channel, listener);
      return () => eventListeners.delete(channel);
    }),
    connect: jest.fn(),
    close: jest.fn(),
    reconnectNow: jest.fn(),
    onSubscribed: jest.fn(() => () => undefined),
    onSubscribeError: jest.fn(() => () => undefined),
    measureRoundTrip: jest.fn(async () => 25),
    getState: jest.fn(() => 'idle' as SocketState),
  } as unknown as SocketClient & { connect: jest.Mock; close: jest.Mock; subscribe: jest.Mock; measureRoundTrip: jest.Mock };
  return {
    client,
    emitState: (state: SocketState) => stateListeners.forEach((listener) => listener(state)),
    emitEvent: (data: unknown) => eventListeners.get(SOCKET_CHECK_CHANNEL)?.({ event: 'tick', data }),
  };
}

const create = jest.mocked(createSocketClient);

afterEach(() => {
  jest.useRealTimers();
});

describe('useSocketCheck', () => {
  it('connects with the trimmed app key and listens to the test channel', async () => {
    const fake = fakeClient();
    create.mockReturnValue(fake.client);
    const hook = await renderHook(() => useSocketCheck('  key-1 '));

    await act(async () => hook.result.current.connect());

    expect(create).toHaveBeenCalledWith({ url: 'ws://localhost:8000', appKey: 'key-1' });
    expect(fake.client.subscribe).toHaveBeenCalledWith(SOCKET_CHECK_CHANNEL, expect.any(Function));
    expect(fake.client.connect).toHaveBeenCalledTimes(1);
  });

  it('shows events at most every half second, not as they arrive', async () => {
    const fake = fakeClient();
    create.mockReturnValue(fake.client);
    const hook = await renderHook(() => useSocketCheck('key'));
    jest.useFakeTimers();
    await act(async () => hook.result.current.connect());

    await act(async () => fake.emitEvent({ n: 1, count: 3, sent_at_ms: 100 }));
    await act(async () => fake.emitEvent({ n: 2, count: 3, sent_at_ms: 100 }));
    expect(hook.result.current.stats.received).toBe(0);

    await act(async () => {
      jest.advanceTimersByTime(SHOW_EVENTS_EVERY_MS);
    });
    expect(hook.result.current.stats.received).toBe(2);
  });

  it('counts the events that arrive and reports the missing numbers', async () => {
    const fake = fakeClient();
    create.mockReturnValue(fake.client);
    const hook = await renderHook(() => useSocketCheck('key'));
    jest.useFakeTimers();
    await act(async () => hook.result.current.connect());

    await act(async () => fake.emitEvent({ n: 1, count: 3, sent_at_ms: 100 }));
    await act(async () => fake.emitEvent({ n: 3, count: 3, sent_at_ms: 100 }));
    await act(async () => fake.emitEvent({ n: 'bad' }));
    await act(async () => {
      jest.advanceTimersByTime(SHOW_EVENTS_EVERY_MS);
    });

    expect(hook.result.current.stats.received).toBe(2);
    expect(hook.result.current.stats.missing).toEqual([2]);
  });

  it('follows the socket state and running flag', async () => {
    const fake = fakeClient();
    create.mockReturnValue(fake.client);
    const hook = await renderHook(() => useSocketCheck('key'));
    await act(async () => hook.result.current.connect());
    await act(async () => fake.emitState('connected'));

    expect(hook.result.current.socketState).toBe('connected');
    expect(hook.result.current.running).toBe(true);
  });

  it('runs ten pings and keeps the median', async () => {
    const fake = fakeClient();
    create.mockReturnValue(fake.client);
    const hook = await renderHook(() => useSocketCheck('key'));
    await act(async () => hook.result.current.connect());

    await act(async () => {
      await hook.result.current.measure();
    });

    expect(fake.client.measureRoundTrip).toHaveBeenCalledTimes(10);
    expect(hook.result.current.ping.answered).toHaveLength(10);
    expect(hook.result.current.ping.medianMs).toBe(25);
    expect(hook.result.current.ping.measuring).toBe(false);
  });

  it('closes the client and stops the timer on disconnect', async () => {
    const fake = fakeClient();
    create.mockReturnValue(fake.client);
    const hook = await renderHook(() => useSocketCheck('key'));
    jest.useFakeTimers();
    const clear = jest.spyOn(globalThis, 'clearInterval');
    await act(async () => hook.result.current.connect());
    await act(async () => hook.result.current.disconnect());

    expect(fake.client.close).toHaveBeenCalledTimes(1);
    expect(clear).toHaveBeenCalled();
    clear.mockRestore();
  });
});
