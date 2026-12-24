/** Where the socket is in its life. `closed` is final: after `close()` nothing reconnects. */
export type SocketState = 'idle' | 'connecting' | 'connected' | 'waiting' | 'failed' | 'closed';

/** One application event on a subscribed channel. `data` is already parsed from its JSON string. */
export type SocketEvent = { event: string; data: unknown };

/** The part of the WebSocket API the client uses. React Native's global `WebSocket` fits it; tests pass a fake. */
export type WebSocketLike = {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onopen: ((event?: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event?: unknown) => void) | null;
  onclose: ((event: { code?: number; reason?: string }) => void) | null;
};

/** What the server returns for a private or presence channel. */
export type ChannelAuth = { auth: string; channelData?: string };

export type SocketClientOptions = {
  /** The WebSocket origin, e.g. `wss://api.example.com`. The client adds the `/app/<key>` path. */
  url: string;
  appKey: string;
  /**
   * Signs a private or presence channel. Called with the current socket id; its answer is dropped if the socket has changed.
   * `channelData` is sent exactly as received, because it is part of the signature.
   */
  authorize?: (socketId: string, channel: string) => Promise<ChannelAuth>;
  createSocket?: (url: string) => WebSocketLike;
  now?: () => number;
  random?: () => number;
};

export type SocketClient = {
  getState(): SocketState;
  onState(listener: (state: SocketState) => void): () => void;
  connect(): void;
  close(): void;
  reconnectNow(): void;
  /** Closes the socket and waits without retrying (the app is in the background), until `reconnectNow`. */
  suspend(): void;
  subscribe(channel: string, onEvent: (event: SocketEvent) => void): () => void;
  /** Runs after every successful subscription, including the ones after a reconnect. */
  onSubscribed(channel: string, listener: () => void): () => void;
  /** Runs when a channel cannot be subscribed: authorize refused, retries used up, or the server refused it. */
  onSubscribeError(channel: string, listener: (error: Error) => void): () => void;
  /** Sends a ping and resolves with the time until the pong, in ms. Rejects after 5 s or when the socket drops. */
  measureRoundTrip(): Promise<number>;
};
