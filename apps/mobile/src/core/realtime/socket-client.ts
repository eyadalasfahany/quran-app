import { SocketAuthorizeRefused } from './socket-authorize-refused';
import { retryDelayMs, retryWaitMs } from './socket-backoff';
import { retryPolicyFor } from './socket-close-policy';
import { encodeFrame, isInternalEvent, isRecord, parseFrame } from './socket-frame';
import { socketUrl } from './socket-url';
import type { SocketClient, SocketClientOptions, SocketEvent, SocketState, WebSocketLike } from './socket-types';

/** A socket that has not reached connection_established within this long is dead. */
const DIAL_LIMIT_MS = 10_000;
/** A connection that has lasted this long resets the retry count. */
const HEALTHY_MS = 10_000;
/** After a keepalive ping, no frame within this long means the socket is dead. */
const PONG_LIMIT_MS = 5_000;
/** `measureRoundTrip` gives up after this long. */
const ROUND_TRIP_LIMIT_MS = 5_000;
/** An error frame's code applies to a close only if the close follows within this long. */
const ERROR_CODE_WINDOW_MS = 2_000;
/** A foreground or network event closer than this to the last dial is ignored. */
const RECONNECT_DEBOUNCE_MS = 1_000;
/** Times `authorize` is tried for one channel on one socket. */
const AUTHORIZE_TRIES = 3;
/** The server's activity_timeout is capped at this many seconds, and this is used when it sends none. */
const MAX_ACTIVITY_TIMEOUT_S = 30;
const DEFAULT_ACTIVITY_TIMEOUT_S = 15;
/** Reverb's error for a refused subscription. */
const SUBSCRIPTION_REFUSED_CODE = 4009;

type Timer = ReturnType<typeof setTimeout>;

type Waiter = {
  startedAt: number;
  resolve: (ms: number) => void;
  reject: (error: Error) => void;
  timer: Timer | null;
};

const defaultCreateSocket = (url: string): WebSocketLike => new WebSocket(url) as unknown as WebSocketLike;

const noop = () => undefined;

function stop(timer: Timer | null): null {
  if (timer !== null) {
    clearTimeout(timer);
  }
  return null;
}

/** Private and presence channels are signed by the server before they are joined. */
function isAuthorizedChannel(channel: string): boolean {
  return channel.startsWith('private-') || channel.startsWith('presence-');
}

function codeOf(data: unknown): number | undefined {
  return isRecord(data) && typeof data.code === 'number' ? data.code : undefined;
}

/**
 * The Pusher protocol 7 client for Laravel Reverb, on React Native's own WebSocket. One socket at a time: every new
 * dial closes the one before it. `close()` is final.
 */
export function createSocketClient(options: SocketClientOptions): SocketClient {
  const { authorize, now = Date.now, random = Math.random, appKey, url } = options;
  const createSocket = options.createSocket ?? defaultCreateSocket;

  let state: SocketState = 'idle';
  let finished = false;
  let socket: WebSocketLike | null = null;
  let socketId: string | null = null;
  let attempts = 0;
  let connectedAt: number | null = null;
  let dialStartedAt = Number.NEGATIVE_INFINITY;
  let pendingError: { code: number; atMs: number } | undefined;
  let activityMs = DEFAULT_ACTIVITY_TIMEOUT_S * 1000;
  let dialTimer: Timer | null = null;
  let retryTimer: Timer | null = null;
  let activityTimer: Timer | null = null;
  let pongTimer: Timer | null = null;

  const stateListeners = new Set<(next: SocketState) => void>();
  const eventListeners = new Map<string, Set<(event: SocketEvent) => void>>();
  const subscribedListeners = new Map<string, Set<() => void>>();
  const subscribeErrorListeners = new Map<string, Set<(error: Error) => void>>();
  /** Channels the server has confirmed on the current socket. */
  const subscribed = new Set<string>();
  const authTimers = new Set<Timer>();
  const waiters: Waiter[] = [];

  function setState(next: SocketState): void {
    if (state === next) {
      return;
    }
    state = next;
    for (const listener of [...stateListeners]) {
      listener(next);
    }
  }

  function rejectWaiters(message: string): void {
    for (const waiter of waiters.splice(0)) {
      if (waiter.timer !== null) {
        clearTimeout(waiter.timer);
      }
      waiter.reject(new Error(message));
    }
  }

  function clearAuthTimers(): void {
    for (const timer of authTimers) {
      clearTimeout(timer);
    }
    authTimers.clear();
  }

  /** Forgets the current socket, stops its timers and closes it. Its handlers are detached first, so late events are ignored. */
  function detachSocket(reason: string): void {
    const current = socket;
    socket = null;
    socketId = null;
    subscribed.clear();
    dialTimer = stop(dialTimer);
    activityTimer = stop(activityTimer);
    pongTimer = stop(pongTimer);
    clearAuthTimers();
    if (current !== null) {
      current.onopen = null;
      current.onmessage = null;
      current.onerror = null;
      current.onclose = null;
      try {
        current.close();
      } catch {
        // Already closed: nothing to do.
      }
    }
    rejectWaiters(reason);
  }

  function sendFrame(event: string, data?: unknown): void {
    const current = socket;
    if (current === null) {
      return;
    }
    try {
      current.send(encodeFrame(event, data));
    } catch {
      drop(undefined);
    }
  }

  /** The socket is gone (closed, errored, timed out or dead). Decide whether and when to retry. */
  function drop(code: number | undefined): void {
    if (finished) {
      return;
    }
    detachSocket('The socket dropped.');
    // An error frame names the reason for a close that follows it soon; an old one is forgotten.
    const recent = pendingError !== undefined && now() - pendingError.atMs <= ERROR_CODE_WINDOW_MS ? pendingError.code : undefined;
    pendingError = undefined;
    const effective = recent !== undefined && (code === undefined || code < 4000) ? recent : code;
    if (connectedAt !== null && now() - connectedAt >= HEALTHY_MS) {
      attempts = 0;
    }
    connectedAt = null;
    if (retryPolicyFor(effective) === 'stop') {
      setState('failed');
      return;
    }
    const wait = retryDelayMs(attempts, effective, random());
    attempts += 1;
    setState('waiting');
    retryTimer = setTimeout(() => {
      retryTimer = null;
      dial();
    }, wait);
  }

  function dial(): void {
    if (finished) {
      return;
    }
    detachSocket('The socket was replaced.');
    dialStartedAt = now();
    setState('connecting');
    let current: WebSocketLike;
    try {
      current = createSocket(socketUrl(url, appKey));
    } catch {
      drop(undefined);
      return;
    }
    socket = current;
    dialTimer = setTimeout(() => {
      dialTimer = null;
      if (socket === current) {
        drop(undefined);
      }
    }, DIAL_LIMIT_MS);
    current.onmessage = (message) => {
      if (socket === current) {
        handleRaw(message.data);
      }
    };
    current.onerror = () => {
      if (socket === current) {
        drop(undefined);
      }
    };
    current.onclose = (close) => {
      if (socket === current) {
        drop(close.code);
      }
    };
  }

  function armActivity(): void {
    activityTimer = stop(activityTimer);
    activityTimer = setTimeout(onActivityTimeout, activityMs);
  }

  function onActivityTimeout(): void {
    activityTimer = null;
    if (finished || state !== 'connected') {
      return;
    }
    sendFrame('pusher:ping', {});
    pongTimer = stop(pongTimer);
    pongTimer = setTimeout(() => {
      pongTimer = null;
      drop(undefined);
    }, PONG_LIMIT_MS);
  }

  function onEstablished(data: unknown): void {
    if (state === 'connected' || !isRecord(data) || typeof data.socket_id !== 'string') {
      return;
    }
    const timeout =
      typeof data.activity_timeout === 'number' && data.activity_timeout > 0 ? data.activity_timeout : DEFAULT_ACTIVITY_TIMEOUT_S;
    socketId = data.socket_id;
    activityMs = Math.min(timeout, MAX_ACTIVITY_TIMEOUT_S) * 1000;
    dialTimer = stop(dialTimer);
    connectedAt = now();
    setState('connected');
    armActivity();
    for (const channel of eventListeners.keys()) {
      requestSubscribe(channel, 0);
    }
  }

  function notifySubscribeError(channel: string | undefined, error: Error): void {
    const targets =
      channel !== undefined
        ? [channel]
        : [...eventListeners.keys()].filter((name) => !subscribed.has(name));
    for (const target of targets) {
      for (const listener of [...(subscribeErrorListeners.get(target) ?? [])]) {
        listener(error);
      }
    }
  }

  /**
   * Subscribes a channel on the current socket. A private channel is signed first. A late answer for an older socket is
   * dropped. A failed authorize is tried again on the same socket, up to AUTHORIZE_TRIES in all, then reported.
   */
  function requestSubscribe(channel: string, attempt: number): void {
    if (!isAuthorizedChannel(channel)) {
      sendFrame('pusher:subscribe', { channel });
      return;
    }
    const current = socket;
    const id = socketId;
    if (current === null || id === null) {
      return;
    }
    if (authorize === undefined) {
      notifySubscribeError(channel, new SocketAuthorizeRefused('No authorize function for a private channel.'));
      return;
    }
    const stillCurrent = () => socket === current && socketId === id && state === 'connected' && eventListeners.has(channel);
    Promise.resolve()
      .then(() => authorize(id, channel))
      .then(
        (auth) => {
          if (stillCurrent()) {
            sendFrame('pusher:subscribe', auth.channelData === undefined ? { channel, auth: auth.auth } : { channel, auth: auth.auth, channel_data: auth.channelData });
          }
        },
        (error: unknown) => {
          if (!stillCurrent()) {
            return;
          }
          const failure = error instanceof Error ? error : new Error('The channel authorization failed.');
          if (error instanceof SocketAuthorizeRefused || attempt + 1 >= AUTHORIZE_TRIES) {
            notifySubscribeError(channel, failure);
            return;
          }
          const timer = setTimeout(() => {
            authTimers.delete(timer);
            if (stillCurrent()) {
              requestSubscribe(channel, attempt + 1);
            }
          }, retryWaitMs(attempt, random()));
          authTimers.add(timer);
        },
      );
  }

  function onSubscriptionSucceeded(channel: string | undefined): void {
    if (channel === undefined) {
      return;
    }
    subscribed.add(channel);
    for (const listener of [...(subscribedListeners.get(channel) ?? [])]) {
      listener();
    }
  }

  function resolveWaiter(): void {
    const waiter = waiters.shift();
    if (waiter === undefined) {
      return;
    }
    if (waiter.timer !== null) {
      clearTimeout(waiter.timer);
    }
    waiter.resolve(now() - waiter.startedAt);
  }

  function handleRaw(raw: unknown): void {
    const frame = parseFrame(raw);
    if (frame === null) {
      return;
    }
    pongTimer = stop(pongTimer);
    if (state === 'connected') {
      armActivity();
    }
    switch (frame.event) {
      case 'pusher:connection_established':
        onEstablished(frame.data);
        return;
      case 'pusher:ping':
        sendFrame('pusher:pong', {});
        return;
      case 'pusher:pong':
        resolveWaiter();
        return;
      case 'pusher:error': {
        const code = codeOf(frame.data);
        if (code !== undefined) {
          pendingError = { code, atMs: now() };
        }
        if (code === SUBSCRIPTION_REFUSED_CODE) {
          notifySubscribeError(undefined, new Error('The subscription was refused.'));
        }
        return;
      }
      case 'pusher:subscription_error': {
        const channel = isRecord(frame.data) && typeof frame.data.channel === 'string' ? frame.data.channel : undefined;
        notifySubscribeError(channel, new Error('The subscription was refused.'));
        return;
      }
      case 'pusher_internal:subscription_succeeded':
        onSubscriptionSucceeded(frame.channel);
        return;
      default:
        break;
    }
    if (isInternalEvent(frame.event) || state !== 'connected' || frame.channel === undefined) {
      return;
    }
    for (const listener of [...(eventListeners.get(frame.channel) ?? [])]) {
      listener({ event: frame.event, data: frame.data });
    }
  }

  return {
    getState: () => state,

    onState(listener) {
      if (finished) {
        return noop;
      }
      stateListeners.add(listener);
      return () => {
        stateListeners.delete(listener);
      };
    },

    connect() {
      if (finished || state !== 'idle') {
        return;
      }
      dial();
    },

    close() {
      if (finished) {
        return;
      }
      finished = true;
      retryTimer = stop(retryTimer);
      pendingError = undefined;
      detachSocket('The client was closed.');
      setState('closed');
      stateListeners.clear();
      eventListeners.clear();
      subscribedListeners.clear();
      subscribeErrorListeners.clear();
    },

    suspend() {
      if (finished || state === 'idle') {
        return;
      }
      retryTimer = stop(retryTimer);
      pendingError = undefined;
      connectedAt = null;
      detachSocket('The client was suspended.');
      setState('waiting');
    },

    reconnectNow() {
      if (finished || state === 'idle') {
        return;
      }
      const sinceDial = now() - dialStartedAt;
      // A dial that is still running is not repeated within the debounce window: it is already doing the job.
      if ((state === 'connecting' || state === 'connected') && sinceDial < RECONNECT_DEBOUNCE_MS) {
        return;
      }
      retryTimer = stop(retryTimer);
      attempts = 0;
      if (sinceDial >= RECONNECT_DEBOUNCE_MS) {
        dial();
        return;
      }
      // Waiting or failed, and the last dial is too recent: dial once the debounce window has passed. Repeated calls
      // reschedule the same single timer, so they still give one dial.
      setState('waiting');
      retryTimer = setTimeout(() => {
        retryTimer = null;
        dial();
      }, RECONNECT_DEBOUNCE_MS - sinceDial);
    },

    subscribe(channel, onEvent) {
      if (finished) {
        return noop;
      }
      let listeners = eventListeners.get(channel);
      const isNew = listeners === undefined;
      if (listeners === undefined) {
        listeners = new Set();
        eventListeners.set(channel, listeners);
      }
      listeners.add(onEvent);
      if (isNew && state === 'connected') {
        requestSubscribe(channel, 0);
      }
      return () => {
        const current = eventListeners.get(channel);
        if (current === undefined || !current.delete(onEvent) || current.size > 0) {
          return;
        }
        eventListeners.delete(channel);
        subscribed.delete(channel);
        if (state === 'connected') {
          sendFrame('pusher:unsubscribe', { channel });
        }
      };
    },

    onSubscribed(channel, listener) {
      if (finished) {
        return noop;
      }
      let listeners = subscribedListeners.get(channel);
      if (listeners === undefined) {
        listeners = new Set();
        subscribedListeners.set(channel, listeners);
      }
      listeners.add(listener);
      return () => {
        const current = subscribedListeners.get(channel);
        current?.delete(listener);
        if (current !== undefined && current.size === 0) {
          subscribedListeners.delete(channel);
        }
      };
    },

    onSubscribeError(channel, listener) {
      if (finished) {
        return noop;
      }
      let listeners = subscribeErrorListeners.get(channel);
      if (listeners === undefined) {
        listeners = new Set();
        subscribeErrorListeners.set(channel, listeners);
      }
      listeners.add(listener);
      return () => {
        const current = subscribeErrorListeners.get(channel);
        current?.delete(listener);
        if (current !== undefined && current.size === 0) {
          subscribeErrorListeners.delete(channel);
        }
      };
    },

    measureRoundTrip() {
      if (finished || state !== 'connected') {
        return Promise.reject(new Error('The socket is not connected.'));
      }
      return new Promise<number>((resolve, reject) => {
        const waiter: Waiter = { startedAt: now(), resolve, reject, timer: null };
        waiter.timer = setTimeout(() => {
          const index = waiters.indexOf(waiter);
          if (index !== -1) {
            waiters.splice(index, 1);
          }
          reject(new Error('The ping timed out.'));
        }, ROUND_TRIP_LIMIT_MS);
        waiters.push(waiter);
        sendFrame('pusher:ping', {});
      });
    },
  };
}
