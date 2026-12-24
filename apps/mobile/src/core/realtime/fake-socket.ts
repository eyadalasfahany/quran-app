import type { WebSocketLike } from './socket-types';

/** A test double for one socket: the test plays the server by calling `serverSend` and `serverClose`. */
export type FakeSocket = WebSocketLike & {
  url: string;
  sent: string[];
  closedByClient: boolean;
  serverSend(frame: unknown): void;
  serverSendRaw(raw: unknown): void;
  serverClose(code?: number): void;
  serverError(): void;
};

/** Makes fake sockets and keeps them in order, so a test can reach the newest one or an older one. */
export function createFakeSockets() {
  const sockets: FakeSocket[] = [];

  const create = (url: string): FakeSocket => {
    const fake: FakeSocket = {
      url,
      sent: [],
      closedByClient: false,
      onopen: null,
      onmessage: null,
      onerror: null,
      onclose: null,
      send(data: string) {
        fake.sent.push(data);
      },
      close() {
        fake.closedByClient = true;
      },
      serverSend(frame: unknown) {
        fake.onmessage?.({ data: JSON.stringify(frame) });
      },
      serverSendRaw(raw: unknown) {
        fake.onmessage?.({ data: raw });
      },
      serverClose(code?: number) {
        fake.onclose?.({ code });
      },
      serverError() {
        fake.onerror?.();
      },
    };
    sockets.push(fake);
    return fake;
  };

  return {
    create,
    sockets,
    /** The newest socket. A test that asks for one has dialled it, so it is there. */
    latest: (): FakeSocket => sockets[sockets.length - 1] as FakeSocket,
    /** The frames the client sent on one socket, parsed. */
    sentFrames: (socket: FakeSocket) => socket.sent.map((text) => JSON.parse(text) as { event: string; data?: unknown }),
  };
}

/** A `pusher:connection_established` frame, with its data as Pusher sends it: a JSON string. */
export function establishedFrame(socketId: string, activityTimeout = 30) {
  return { event: 'pusher:connection_established', data: JSON.stringify({ socket_id: socketId, activity_timeout: activityTimeout }) };
}

/** Lets pending promise callbacks (such as an authorize answer) run. */
export async function flushPromises(): Promise<void> {
  for (let step = 0; step < 6; step += 1) {
    await Promise.resolve();
  }
}
