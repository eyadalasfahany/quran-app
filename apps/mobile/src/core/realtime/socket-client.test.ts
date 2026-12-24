import { createFakeSockets, establishedFrame, flushPromises, type FakeSocket } from './fake-socket';
import { SocketAuthorizeRefused } from './socket-authorize-refused';
import { createSocketClient } from './socket-client';
import type { ChannelAuth, SocketClient, SocketClientOptions, SocketState } from './socket-types';

const ORIGIN = 'wss://api.example.com';
const SOCKET_URL = 'wss://api.example.com/app/appkey?protocol=7&client=taybah&version=1';

let fake: ReturnType<typeof createFakeSockets>;
let client: SocketClient | undefined;

function make(overrides: Partial<SocketClientOptions> = {}): SocketClient {
  client = createSocketClient({
    url: ORIGIN,
    appKey: 'appkey',
    createSocket: fake.create,
    random: () => 0,
    ...overrides,
  });
  return client;
}

/** Lets promise callbacks and zero-delay retry timers run. */
async function settle(): Promise<void> {
  for (let step = 0; step < 4; step += 1) {
    await flushPromises();
    jest.advanceTimersByTime(0);
  }
}

/** Connects a client and lets the server say hello on the newest socket. */
function connectEstablished(socketId = 'sock-1', activityTimeout = 30): FakeSocket {
  make().connect();
  const socket = fake.latest();
  socket.serverSend(establishedFrame(socketId, activityTimeout));
  return socket;
}

beforeEach(() => {
  jest.useFakeTimers();
  fake = createFakeSockets();
  client = undefined;
});

afterEach(() => {
  client?.close();
  jest.useRealTimers();
});

describe('dialling', () => {
  it('dials the Pusher protocol 7 address on the origin', () => {
    make().connect();
    expect(fake.latest().url).toBe(SOCKET_URL);
    expect(fake.sockets).toHaveLength(1);
  });

  it('is connecting until connection_established, then connected', () => {
    const states: SocketState[] = [];
    make().onState((state) => states.push(state));
    client?.connect();
    expect(client?.getState()).toBe('connecting');
    fake.latest().serverSend(establishedFrame('sock-1'));
    expect(client?.getState()).toBe('connected');
    expect(states).toEqual(['connecting', 'connected']);
  });

  it('does not dial again while a socket is already open', () => {
    make().connect();
    client?.connect();
    expect(fake.sockets).toHaveLength(1);
  });

  it('closes a socket that does not say hello within 10 seconds, then dials again', () => {
    make().connect();
    jest.advanceTimersByTime(9_999);
    expect(fake.sockets).toHaveLength(1);
    jest.advanceTimersByTime(1);
    jest.advanceTimersByTime(1);
    expect((fake.sockets[0] as FakeSocket).closedByClient).toBe(true);
    expect(fake.sockets).toHaveLength(2);
    expect(client?.getState()).toBe('connecting');
  });
});

describe('subscriptions', () => {
  it('sends a public subscribe once connected, and delivers parsed application events', () => {
    const socket = connectEstablished();
    const received: unknown[] = [];
    client?.subscribe('quiz-socket-test', (event) => received.push(event));

    expect(fake.sentFrames(socket)).toContainEqual({ event: 'pusher:subscribe', data: { channel: 'quiz-socket-test' } });

    socket.serverSend({ event: 'tick', channel: 'quiz-socket-test', data: JSON.stringify({ n: 1, sent_at_ms: 5 }) });
    expect(received).toEqual([{ event: 'tick', data: { n: 1, sent_at_ms: 5 } }]);
  });

  it('subscribes channels that were asked for before connecting', () => {
    make().subscribe('quiz-socket-test', () => undefined);
    client?.connect();
    fake.latest().serverSend(establishedFrame('sock-1'));
    expect(fake.sentFrames(fake.latest())).toContainEqual({ event: 'pusher:subscribe', data: { channel: 'quiz-socket-test' } });
  });

  it('never passes pusher: or pusher_internal: frames to a subscriber', () => {
    const socket = connectEstablished();
    const received: unknown[] = [];
    client?.subscribe('ch', (event) => received.push(event));
    socket.serverSend({ event: 'pusher_internal:subscription_succeeded', channel: 'ch', data: '{}' });
    socket.serverSend({ event: 'pusher:ping', channel: 'ch' });
    expect(received).toEqual([]);
  });

  it('delivers only the events of the channel that was subscribed', () => {
    const socket = connectEstablished();
    const received: unknown[] = [];
    client?.subscribe('one', (event) => received.push(event));
    socket.serverSend({ event: 'x', channel: 'two', data: '{}' });
    socket.serverSend({ event: 'x', channel: 'one', data: '{}' });
    expect(received).toEqual([{ event: 'x', data: {} }]);
  });

  it('reports a refused private channel at once, without retrying', async () => {
    const authorize = jest.fn(async () => {
      throw new SocketAuthorizeRefused();
    });
    make({ authorize });
    client?.connect();
    fake.latest().serverSend(establishedFrame('sock-1'));
    const refused = jest.fn();
    client?.onSubscribeError('private-room.1', refused);
    client?.subscribe('private-room.1', () => undefined);
    await settle();
    expect(authorize).toHaveBeenCalledTimes(1);
    expect(refused).toHaveBeenCalledTimes(1);
    expect(refused.mock.calls[0][0]).toBeInstanceOf(SocketAuthorizeRefused);
  });

  it('tries a failed authorize three times on the same socket, then reports it', async () => {
    const authorize = jest.fn(async () => {
      throw new Error('network');
    });
    make({ authorize });
    client?.connect();
    fake.latest().serverSend(establishedFrame('sock-1'));
    const failed = jest.fn();
    client?.onSubscribeError('private-room.1', failed);
    client?.subscribe('private-room.1', () => undefined);
    await settle();
    expect(authorize).toHaveBeenCalledTimes(3);
    expect(fake.sockets).toHaveLength(1);
    expect(failed).toHaveBeenCalledTimes(1);
  });

  it('succeeds on a later authorize try and subscribes', async () => {
    const authorize = jest.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValue({ auth: 'auth-ok' });
    make({ authorize });
    client?.connect();
    const socket = fake.latest();
    socket.serverSend(establishedFrame('sock-1'));
    client?.subscribe('private-room.1', () => undefined);
    await settle();
    expect(fake.sentFrames(socket)).toContainEqual({ event: 'pusher:subscribe', data: { channel: 'private-room.1', auth: 'auth-ok' } });
  });

  it('reports every unconfirmed channel when the server refuses a subscription with 4009', () => {
    const socket = connectEstablished();
    const onError = jest.fn();
    client?.onSubscribeError('ch', onError);
    client?.subscribe('ch', () => undefined);
    socket.serverSend({ event: 'pusher:error', data: JSON.stringify({ code: 4009, message: 'refused' }) });
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('reports only the named channel for a pusher:subscription_error frame', () => {
    const socket = connectEstablished();
    const one = jest.fn();
    const two = jest.fn();
    client?.onSubscribeError('one', one);
    client?.onSubscribeError('two', two);
    client?.subscribe('one', () => undefined);
    client?.subscribe('two', () => undefined);
    socket.serverSend({ event: 'pusher:subscription_error', data: JSON.stringify({ channel: 'two', status: 403 }) });
    expect(one).not.toHaveBeenCalled();
    expect(two).toHaveBeenCalledTimes(1);
  });

  it('runs onSubscribed after each successful subscription, and stops after its unsubscribe', () => {
    const socket = connectEstablished();
    const seen: string[] = [];
    client?.subscribe('ch', () => undefined);
    const stop = client?.onSubscribed('ch', () => seen.push('done')) ?? (() => undefined);
    socket.serverSend({ event: 'pusher_internal:subscription_succeeded', channel: 'ch', data: '{}' });
    expect(seen).toEqual(['done']);
    stop();
    socket.serverSend({ event: 'pusher_internal:subscription_succeeded', channel: 'ch', data: '{}' });
    expect(seen).toEqual(['done']);
  });

  it('sends an unsubscribe only when the last listener of a channel goes', () => {
    const socket = connectEstablished();
    const first = client?.subscribe('ch', () => undefined) ?? (() => undefined);
    const second = client?.subscribe('ch', () => undefined) ?? (() => undefined);
    first();
    expect(fake.sentFrames(socket).some((frame) => frame.event === 'pusher:unsubscribe')).toBe(false);
    second();
    expect(fake.sentFrames(socket)).toContainEqual({ event: 'pusher:unsubscribe', data: { channel: 'ch' } });
  });

  it('signs a private channel with the socket id before subscribing', async () => {
    const authorize = jest.fn(async (socketId: string, channel: string) => ({ auth: `auth:${socketId}:${channel}` }));
    make({ authorize });
    client?.connect();
    fake.latest().serverSend(establishedFrame('sock-1'));
    client?.subscribe('private-room.1', () => undefined);
    await flushPromises();
    expect(authorize).toHaveBeenCalledWith('sock-1', 'private-room.1');
    expect(fake.sentFrames(fake.latest())).toContainEqual({
      event: 'pusher:subscribe',
      data: { channel: 'private-room.1', auth: 'auth:sock-1:private-room.1' },
    });
  });

  it('drops a late authorize answer that belongs to an older socket', async () => {
    let answerOld: (value: ChannelAuth) => void = () => undefined;
    const authorize = jest
      .fn<Promise<ChannelAuth>, [string, string]>()
      .mockImplementationOnce(() => new Promise<ChannelAuth>((resolve) => { answerOld = resolve; }))
      .mockResolvedValue({ auth: 'auth-new' });
    make({ authorize });
    client?.connect();
    const first = fake.latest();
    first.serverSend(establishedFrame('sock-1'));
    client?.subscribe('private-room.1', () => undefined);
    await flushPromises();

    first.serverClose(1006);
    jest.advanceTimersByTime(0);
    fake.latest().serverSend(establishedFrame('sock-2'));
    await flushPromises();

    answerOld({ auth: 'auth-old' });
    await flushPromises();

    const sentAuths = [...fake.sockets].flatMap((socket) => fake.sentFrames(socket)).map((frame) => frame.data);
    expect(sentAuths).not.toContainEqual({ channel: 'private-room.1', auth: 'auth-old' });
    expect(sentAuths).toContainEqual({ channel: 'private-room.1', auth: 'auth-new' });
  });

  it('subscribes again after a reconnect, and runs onSubscribed again', () => {
    const socket = connectEstablished();
    const subscribed = jest.fn();
    client?.subscribe('ch', () => undefined);
    client?.onSubscribed('ch', subscribed);
    socket.serverSend({ event: 'pusher_internal:subscription_succeeded', channel: 'ch', data: '{}' });

    socket.serverClose(1006);
    jest.advanceTimersByTime(0);
    const next = fake.latest();
    next.serverSend(establishedFrame('sock-2'));
    expect(fake.sentFrames(next)).toContainEqual({ event: 'pusher:subscribe', data: { channel: 'ch' } });

    next.serverSend({ event: 'pusher_internal:subscription_succeeded', channel: 'ch', data: '{}' });
    expect(subscribed).toHaveBeenCalledTimes(2);
  });

  it('stops delivering events after the subscriber unsubscribes', () => {
    const socket = connectEstablished();
    const received: unknown[] = [];
    const stop = client?.subscribe('ch', (event) => received.push(event)) ?? (() => undefined);
    stop();
    socket.serverSend({ event: 'x', channel: 'ch', data: '{}' });
    expect(received).toEqual([]);
  });
});

describe('pings and keepalive', () => {
  it('answers the server ping with a pong', () => {
    const socket = connectEstablished();
    socket.serverSend({ event: 'pusher:ping', data: '{}' });
    expect(fake.sentFrames(socket)).toContainEqual({ event: 'pusher:pong', data: {} });
  });

  it('pings after activity_timeout seconds of silence', () => {
    const socket = connectEstablished('sock-1', 10);
    jest.advanceTimersByTime(9_999);
    expect(fake.sentFrames(socket).some((frame) => frame.event === 'pusher:ping')).toBe(false);
    jest.advanceTimersByTime(1);
    expect(fake.sentFrames(socket)).toContainEqual({ event: 'pusher:ping', data: {} });
  });

  it('caps the activity timeout at 30 seconds', () => {
    const socket = connectEstablished('sock-1', 120);
    jest.advanceTimersByTime(29_999);
    expect(fake.sentFrames(socket).some((frame) => frame.event === 'pusher:ping')).toBe(false);
    jest.advanceTimersByTime(1);
    expect(fake.sentFrames(socket).some((frame) => frame.event === 'pusher:ping')).toBe(true);
  });

  it('treats the socket as dead when no frame answers the ping within 5 seconds, and reconnects', () => {
    const socket = connectEstablished('sock-1', 10);
    jest.advanceTimersByTime(10_000);
    jest.advanceTimersByTime(4_999);
    expect(socket.closedByClient).toBe(false);
    jest.advanceTimersByTime(1);
    jest.advanceTimersByTime(1);
    expect(socket.closedByClient).toBe(true);
    expect(fake.sockets).toHaveLength(2);
  });

  it('keeps the socket when any frame arrives within 5 seconds of the ping', () => {
    const socket = connectEstablished('sock-1', 10);
    for (let round = 0; round < 3; round += 1) {
      jest.advanceTimersByTime(10_000);
      expect(fake.sentFrames(socket).at(-1)?.event).toBe('pusher:ping');
      socket.serverSend({ event: 'pusher:pong', data: '{}' });
    }
    expect(socket.closedByClient).toBe(false);
    expect(fake.sockets).toHaveLength(1);
  });
});

describe('round trip', () => {
  it('resolves with the time until the pong', async () => {
    const socket = connectEstablished();
    const measured = client?.measureRoundTrip();
    jest.advanceTimersByTime(42);
    socket.serverSend({ event: 'pusher:pong', data: '{}' });
    await expect(measured).resolves.toBe(42);
  });

  it('rejects after 5 seconds without a pong', async () => {
    connectEstablished();
    const measured = client?.measureRoundTrip();
    const outcome = expect(measured).rejects.toThrow();
    jest.advanceTimersByTime(5_000);
    await outcome;
  });

  it('rejects when the socket drops before the pong', async () => {
    const socket = connectEstablished();
    const measured = client?.measureRoundTrip();
    const outcome = expect(measured).rejects.toThrow();
    socket.serverClose(1006);
    await outcome;
  });

  it('rejects at once when the socket is not connected', async () => {
    make();
    await expect(client?.measureRoundTrip()).rejects.toThrow();
  });
});

describe('retries and close codes', () => {
  it('retries at once after the first drop', () => {
    make().connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(0);
    expect(fake.sockets).toHaveLength(2);
  });

  it('waits for the window of each attempt: up to 0.5 s, then up to 1 s', () => {
    make({ random: () => 0.9999 }).connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(499);
    expect(fake.sockets).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(fake.sockets).toHaveLength(2);
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(999);
    expect(fake.sockets).toHaveLength(2);
    jest.advanceTimersByTime(1);
    expect(fake.sockets).toHaveLength(3);
  });

  it('takes a random point inside the window (full jitter)', () => {
    make({ random: () => 0.5 }).connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(249);
    expect(fake.sockets).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(fake.sockets).toHaveLength(2);
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(499);
    expect(fake.sockets).toHaveLength(2);
    jest.advanceTimersByTime(1);
    expect(fake.sockets).toHaveLength(3);
  });

  it('resets the retry count once a connection has lasted 10 seconds', () => {
    make({ random: () => 0.9999 }).connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(500);
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(1_000);
    fake.latest().serverSend(establishedFrame('sock-3'));
    jest.advanceTimersByTime(10_000);
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(499);
    expect(fake.sockets).toHaveLength(3);
    jest.advanceTimersByTime(1);
    expect(fake.sockets).toHaveLength(4);
  });

  it('does not reset the retry count for a connection shorter than 10 seconds', () => {
    make({ random: () => 0.9999 }).connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(500);
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(1_000);
    fake.latest().serverSend(establishedFrame('sock-3'));
    jest.advanceTimersByTime(9_000);
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(1_999);
    expect(fake.sockets).toHaveLength(3);
    jest.advanceTimersByTime(1);
    expect(fake.sockets).toHaveLength(4);
  });

  it('fails without any retry for a 4000 to 4099 close', () => {
    make().connect();
    fake.latest().serverClose(4001);
    expect(client?.getState()).toBe('failed');
    jest.advanceTimersByTime(60_000);
    expect(fake.sockets).toHaveLength(1);
  });

  it('fails when the server sends a 4000 range error frame before a plain close', () => {
    make().connect();
    fake.latest().serverSend({ event: 'pusher:error', data: JSON.stringify({ code: 4001, message: 'no app' }) });
    fake.latest().serverClose(1006);
    expect(client?.getState()).toBe('failed');
  });

  it('waits at least 1 second for a 4100 to 4199 close', () => {
    make().connect();
    fake.latest().serverClose(4100);
    jest.advanceTimersByTime(999);
    expect(fake.sockets).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(fake.sockets).toHaveLength(2);
    fake.latest().serverClose(4100);
    jest.advanceTimersByTime(999);
    expect(fake.sockets).toHaveLength(2);
    jest.advanceTimersByTime(1);
    expect(fake.sockets).toHaveLength(3);
  });

  it('retries at once for a 4200 to 4299 close, even after the waits began', () => {
    make().connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(0);
    fake.latest().serverClose(4200);
    jest.advanceTimersByTime(0);
    expect(fake.sockets).toHaveLength(3);
  });

  it('retries after an error event', () => {
    make().connect();
    fake.latest().serverError();
    jest.advanceTimersByTime(0);
    expect(fake.sockets).toHaveLength(2);
  });

  it('ignores malformed frames without throwing, and keeps delivering good ones', () => {
    const socket = connectEstablished();
    const received: unknown[] = [];
    client?.subscribe('ch', (event) => received.push(event));
    expect(() => {
      socket.serverSendRaw('not json {');
      socket.serverSendRaw('"text"');
      socket.serverSendRaw(new ArrayBuffer(4));
      socket.serverSendRaw(JSON.stringify({ channel: 'ch', data: '{}' }));
      socket.serverSendRaw(JSON.stringify({ event: 'x', channel: 'ch', data: '{broken' }));
    }).not.toThrow();
    expect(client?.getState()).toBe('connected');
    socket.serverSend({ event: 'ok', channel: 'ch', data: '{}' });
    expect(received).toEqual([{ event: 'ok', data: {} }]);
  });
  it('uses an error code only when the close follows within 2 seconds', () => {
    make().connect();
    fake.latest().serverSend(establishedFrame('sock-1'));
    fake.latest().serverSend({ event: 'pusher:error', data: JSON.stringify({ code: 4001 }) });
    jest.advanceTimersByTime(10_000);
    fake.latest().serverClose(1006);
    expect(client?.getState()).toBe('waiting');
  });

  it('keeps the socket after error frames 4009, 4200 and 4301, which do not close it', () => {
    const socket = connectEstablished();
    socket.serverSend({ event: 'pusher:error', data: JSON.stringify({ code: 4009 }) });
    socket.serverSend({ event: 'pusher:error', data: JSON.stringify({ code: 4200 }) });
    socket.serverSend({ event: 'pusher:error', data: JSON.stringify({ code: 4301 }) });
    expect(socket.closedByClient).toBe(false);
    expect(client?.getState()).toBe('connected');
  });

  it('pings after 15 seconds when the server sends no activity_timeout', () => {
    make().connect();
    const socket = fake.latest();
    socket.serverSend({ event: 'pusher:connection_established', data: JSON.stringify({ socket_id: 'sock-1' }) });
    jest.advanceTimersByTime(14_999);
    expect(fake.sentFrames(socket).some((frame) => frame.event === 'pusher:ping')).toBe(false);
    jest.advanceTimersByTime(1);
    expect(fake.sentFrames(socket).some((frame) => frame.event === 'pusher:ping')).toBe(true);
  });

});

describe('close and reconnectNow', () => {
  it('close during dialling stops the socket and leaves no timer behind', () => {
    make().connect();
    client?.close();
    expect((fake.sockets[0] as FakeSocket).closedByClient).toBe(true);
    jest.advanceTimersByTime(120_000);
    expect(fake.sockets).toHaveLength(1);
    expect(client?.getState()).toBe('closed');
  });

  it('close during a retry wait cancels the retry', () => {
    make().connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(0);
    fake.latest().serverClose(1006);
    expect(client?.getState()).toBe('waiting');
    client?.close();
    jest.advanceTimersByTime(60_000);
    expect(fake.sockets).toHaveLength(2);
    expect(client?.getState()).toBe('closed');
  });

  it('close is final: connect and reconnectNow do nothing afterwards', () => {
    make().connect();
    client?.close();
    client?.connect();
    client?.reconnectNow();
    expect(fake.sockets).toHaveLength(1);
  });

  it('after close, listeners are not kept and the returned unsubscribes are harmless', () => {
    const listener = jest.fn();
    const unsubscribe = make().onState(listener);
    client?.close();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith('closed');
    expect(() => unsubscribe()).not.toThrow();
    client?.onState(listener);
    expect(client?.getState()).toBe('closed');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('reconnectNow drops a stale connected socket and dials at once', () => {
    const socket = connectEstablished();
    jest.advanceTimersByTime(1_000);
    client?.reconnectNow();
    expect(socket.closedByClient).toBe(true);
    expect(fake.sockets).toHaveLength(2);
    expect(client?.getState()).toBe('connecting');
  });

  it('ignores a reconnectNow less than 1 second after the last dial', () => {
    connectEstablished();
    client?.reconnectNow();
    expect(fake.sockets).toHaveLength(1);
    jest.advanceTimersByTime(1_000);
    client?.reconnectNow();
    expect(fake.sockets).toHaveLength(2);
  });

  it('two reconnects in quick succession leave only one live socket', () => {
    connectEstablished();
    jest.advanceTimersByTime(1_000);
    client?.reconnectNow();
    jest.advanceTimersByTime(1_000);
    client?.reconnectNow();
    const live = fake.sockets.filter((socket) => !socket.closedByClient);
    expect(fake.sockets).toHaveLength(3);
    expect(live).toHaveLength(1);
    expect(live[0]).toBe(fake.latest());
    expect((fake.sockets[0] as FakeSocket).onmessage).toBeNull();
    expect((fake.sockets[1] as FakeSocket).onclose).toBeNull();
  });

  it('connecting within 1 second of the last dial is still ignored', () => {
    make().connect();
    jest.advanceTimersByTime(300);
    client?.reconnectNow();
    expect(fake.sockets).toHaveLength(1);
  });

  it('waiting within 1 second of a failed dial dials once, at the 1 second mark, not later', () => {
    make({ random: () => 0.9999 }).connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(500);
    expect(fake.sockets).toHaveLength(2);
    fake.latest().serverClose(1006);
    expect(client?.getState()).toBe('waiting');
    jest.advanceTimersByTime(100);
    client?.reconnectNow();
    jest.advanceTimersByTime(899);
    expect(fake.sockets).toHaveLength(2);
    jest.advanceTimersByTime(1);
    expect(fake.sockets).toHaveLength(3);
    jest.advanceTimersByTime(5_000);
    expect(fake.sockets).toHaveLength(3);
  });

  it('two reconnectNow calls within the window give one dial', () => {
    make({ random: () => 0.9999 }).connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(500);
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(100);
    client?.reconnectNow();
    client?.reconnectNow();
    jest.advanceTimersByTime(1_000);
    expect(fake.sockets).toHaveLength(3);
    expect(fake.sockets.filter((socket) => !socket.closedByClient)).toHaveLength(1);
  });

  it('waiting after the 1 second window dials at once', () => {
    make({ random: () => 0.9999 }).connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(500);
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(1_000);
    expect(fake.sockets).toHaveLength(3);
    fake.latest().serverClose(1006);
    expect(client?.getState()).toBe('waiting');
    jest.advanceTimersByTime(1_100);
    client?.reconnectNow();
    expect(fake.sockets).toHaveLength(4);
  });

  it('failed dials at once when the last dial is over 1 second old', () => {
    make().connect();
    jest.advanceTimersByTime(1_000);
    fake.latest().serverClose(4001);
    expect(client?.getState()).toBe('failed');
    client?.reconnectNow();
    expect(fake.sockets).toHaveLength(2);
    expect(client?.getState()).toBe('connecting');
  });

  it('failed within 1 second of the dial dials at the 1 second mark', () => {
    make().connect();
    fake.latest().serverClose(4001);
    jest.advanceTimersByTime(400);
    client?.reconnectNow();
    expect(fake.sockets).toHaveLength(1);
    jest.advanceTimersByTime(599);
    expect(fake.sockets).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(fake.sockets).toHaveLength(2);
  });

  it('close before the delayed dial means no dial', () => {
    make({ random: () => 0.9999 }).connect();
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(500);
    fake.latest().serverClose(1006);
    jest.advanceTimersByTime(100);
    client?.reconnectNow();
    client?.close();
    jest.advanceTimersByTime(60_000);
    expect(fake.sockets).toHaveLength(2);
    expect(client?.getState()).toBe('closed');
  });

  it('reconnectNow does nothing before connect', () => {
    make().reconnectNow();
    expect(fake.sockets).toHaveLength(0);
    expect(client?.getState()).toBe('idle');
  });

  it('a stale socket event after a reconnect is ignored', () => {
    const socket = connectEstablished();
    jest.advanceTimersByTime(1_000);
    client?.reconnectNow();
    socket.serverClose(1006);
    expect(client?.getState()).toBe('connecting');
    expect(fake.sockets).toHaveLength(2);
  });

});

describe('presence channels', () => {
  it('signs a presence channel and sends channel_data exactly as received', async () => {
    const channelData = '{"user_id":"x","user_info":{"n":1}}';
    const authorize = jest.fn(async () => ({ auth: 'key:sig', channelData }));
    make({ authorize });
    client?.connect();
    const socket = fake.latest();
    socket.serverSend(establishedFrame('sock-1'));
    client?.subscribe('presence-quiz-room.1', () => undefined);
    await flushPromises();
    expect(fake.sentFrames(socket)).toContainEqual({
      event: 'pusher:subscribe',
      data: { channel: 'presence-quiz-room.1', auth: 'key:sig', channel_data: channelData },
    });
  });

  it('omits channel_data when the answer has none', async () => {
    const authorize = jest.fn(async () => ({ auth: 'key:sig' }));
    make({ authorize });
    client?.connect();
    const socket = fake.latest();
    socket.serverSend(establishedFrame('sock-1'));
    client?.subscribe('private-room.2', () => undefined);
    await flushPromises();
    expect(fake.sentFrames(socket)).toContainEqual({ event: 'pusher:subscribe', data: { channel: 'private-room.2', auth: 'key:sig' } });
  });

  it('keeps member_added and member_removed internal, so they never reach a subscriber', () => {
    const socket = connectEstablished();
    const received: unknown[] = [];
    client?.subscribe('presence-quiz-room.1', (event) => received.push(event));
    socket.serverSend({ event: 'pusher_internal:member_added', channel: 'presence-quiz-room.1', data: '{"user_id":"x"}' });
    socket.serverSend({ event: 'pusher_internal:member_removed', channel: 'presence-quiz-room.1', data: '{"user_id":"x"}' });
    expect(received).toEqual([]);
  });

  it('sends nothing and sets no timer while only listeners are added to an idle client', () => {
    const listener = jest.fn();
    make().onState(listener);
    client?.subscribe('ch', () => undefined);
    expect(jest.getTimerCount()).toBe(0);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('listeners', () => {
  it('stops telling a state listener after it unsubscribes', () => {
    const listener = jest.fn();
    const unsubscribe = make().onState(listener);
    unsubscribe();
    client?.connect();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('suspend', () => {
  it('closes the socket, says waiting, and dials only when asked to', () => {
    const socket = connectEstablished();
    client?.suspend();
    expect(socket.closedByClient).toBe(true);
    expect(client?.getState()).toBe('waiting');
    jest.advanceTimersByTime(60_000);
    expect(fake.sockets).toHaveLength(1);
    client?.reconnectNow();
    expect(fake.sockets).toHaveLength(2);
  });

  it('stops a retry that was on its way, and does nothing after close', () => {
    const socket = connectEstablished();
    socket.serverClose(1006);
    client?.suspend();
    jest.advanceTimersByTime(60_000);
    expect(fake.sockets).toHaveLength(1);
    client?.close();
    client?.suspend();
    expect(client?.getState()).toBe('closed');
  });
});
