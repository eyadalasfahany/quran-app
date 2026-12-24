import type { ChannelAuth, SocketClient, SocketEvent, SocketState } from '@/core/realtime/socket-types';

/** A socket client the test drives by hand: it records what the session subscribes to and emits what the test asks. */
export type FakeSocketClient = SocketClient & {
  state: SocketState;
  connects: number;
  suspends: number;
  closed: boolean;
  subscribed: string[];
  unsubscribed: string[];
  authorize: (socketId: string, channel: string) => Promise<ChannelAuth>;
  emit(channel: string, event: string, data: unknown): void;
  setState(next: SocketState): void;
  succeed(channel: string): void;
  refuse(channel: string): void;
  listenerCount(channel: string): number;
};

export function fakeSocketClient(authorize: (socketId: string, channel: string) => Promise<ChannelAuth>): FakeSocketClient {
  const eventListeners = new Map<string, Set<(event: SocketEvent) => void>>();
  const subscribedListeners = new Map<string, Set<() => void>>();
  const errorListeners = new Map<string, Set<(error: Error) => void>>();
  const stateListeners = new Set<(state: SocketState) => void>();

  const client: FakeSocketClient = {
    state: 'idle',
    connects: 0,
    suspends: 0,
    closed: false,
    subscribed: [],
    unsubscribed: [],
    authorize,
    getState: () => client.state,
    onState(listener) {
      stateListeners.add(listener);
      return () => {
        stateListeners.delete(listener);
      };
    },
    connect() {
      client.connects += 1;
      client.state = 'connected';
    },
    close() {
      client.closed = true;
      client.state = 'closed';
    },
    reconnectNow() {
      client.connects += 1;
    },
    suspend() {
      client.suspends += 1;
    },
    subscribe(channel, onEvent) {
      let set = eventListeners.get(channel);
      if (set === undefined) {
        set = new Set();
        eventListeners.set(channel, set);
        client.subscribed.push(channel);
      }
      set.add(onEvent);
      return () => {
        const current = eventListeners.get(channel);
        if (current?.delete(onEvent) === true && current.size === 0) {
          eventListeners.delete(channel);
          client.unsubscribed.push(channel);
        }
      };
    },
    onSubscribed(channel, listener) {
      const set = subscribedListeners.get(channel) ?? new Set<() => void>();
      set.add(listener);
      subscribedListeners.set(channel, set);
      return () => {
        subscribedListeners.get(channel)?.delete(listener);
      };
    },
    onSubscribeError(channel, listener) {
      const set = errorListeners.get(channel) ?? new Set<(error: Error) => void>();
      set.add(listener);
      errorListeners.set(channel, set);
      return () => {
        errorListeners.get(channel)?.delete(listener);
      };
    },
    measureRoundTrip: () => Promise.reject(new Error('not used')),
    emit(channel, event, data) {
      for (const listener of [...(eventListeners.get(channel) ?? [])]) {
        listener({ event, data });
      }
    },
    setState(next) {
      client.state = next;
      for (const listener of [...stateListeners]) {
        listener(next);
      }
    },
    succeed(channel) {
      for (const listener of [...(subscribedListeners.get(channel) ?? [])]) {
        listener();
      }
    },
    refuse(channel) {
      for (const listener of [...(errorListeners.get(channel) ?? [])]) {
        listener(new Error('refused'));
      }
    },
    listenerCount: (channel) => eventListeners.get(channel)?.size ?? 0,
  };
  return client;
}
