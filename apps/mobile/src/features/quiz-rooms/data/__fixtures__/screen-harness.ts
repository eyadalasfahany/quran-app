import { act, cleanup } from '@testing-library/react-native';

import type { ChannelAuth } from '@/core/realtime/socket-types';
import { storage } from '@/core/storage/mmkv';

import * as api from '../api';
import { createChallengeSession } from '../challenge-session';
import { setChallengeSession, setRoomSession } from '../instance';
import { parseChallengeAttemptView, parseJoinedRoom, parsePreviewResult, parseRoomView } from '../parse';
import { createRoomSession, type RoomSession } from '../room-session';
import { fakeSocketClient, type FakeSocketClient } from './fake-socket-client';
import { joinedWire, memberWire, OPTIONS_WIRE, questionWire, roomWire, START_MS, viewWire } from './room-wire';

export const CHANNEL = 'presence-quiz-room.room-1.1';

/** The parsed form, or a failed test: a fixture that does not parse would hide what it is meant to show. */
export function must<T>(value: T | null): T {
  if (value === null) {
    throw new Error('the fixture does not parse');
  }
  return value;
}

export type ScreenServer = {
  api: jest.Mocked<typeof api>;
  session: RoomSession;
  socket: () => FakeSocketClient;
  /** The room as the server holds it: the next request answers with it. */
  serve(room: Record<string, unknown>, me?: Record<string, unknown>): void;
  /** The server sends this room to the phone. */
  push(room: Record<string, unknown>, me?: Record<string, unknown>): Promise<void>;
  /** The server tells the phone that the room has closed. */
  closed(): Promise<void>;
};

/**
 * The app's real room session over a scripted server, for the screens' tests. The test file mocks `../data/api` and turns on
 * fake timers first. Two members are in the room; `me` is the seat this phone has.
 */
export function startServer(first: Record<string, unknown> = {}, me: Record<string, unknown> = {}): ScreenServer {
  const mocked = jest.mocked(api);
  const sockets: FakeSocketClient[] = [];
  let held = { room: roomWire(first), me };
  const session = createRoomSession({
    createSocket: (authorize: (socketId: string, channel: string) => Promise<ChannelAuth>) => {
      const client = fakeSocketClient(authorize);
      sockets.push(client);
      return client;
    },
    makePhoneId: () => 'phone-fixture-1',
  });
  setRoomSession(session);
  setChallengeSession(createChallengeSession({ makePhoneId: () => 'phone-fixture-1' }));

  const now = () => ({ ...held.room, server_time_ms: Date.now() });
  const view = async () => must(parseRoomView(viewWire(now(), held.me)));
  const joined = async () => must(parseJoinedRoom(joinedWire(now(), held.me)));
  mocked.getRoom.mockImplementation(view);
  mocked.peekRoom.mockImplementation(view);
  mocked.awayFromRoom.mockResolvedValue(undefined);
  mocked.getGameAnswers.mockResolvedValue({ gameNumber: 1, questions: [] });
  mocked.createRoom.mockImplementation(joined);
  mocked.joinRoom.mockImplementation(joined);
  for (const command of [mocked.updateMe, mocked.updateOptions, mocked.startGame, mocked.rematch, mocked.removeMember]) {
    (command as jest.Mock).mockImplementation(view);
  }
  mocked.leaveRoom.mockResolvedValue(undefined);
  mocked.closeRoom.mockResolvedValue(undefined);
  mocked.answerRoom.mockImplementation(async (_id, _token, body) => ({ accepted: true, position: body.position, correct: null }));
  mocked.listPublicRooms.mockResolvedValue([]);

  return {
    api: mocked,
    session,
    socket: () => sockets[sockets.length - 1] as FakeSocketClient,
    serve(room, nextMe = held.me) {
      held = { room: { ...held.room, seq: (held.room.seq as number) + 1, ...room }, me: nextMe };
    },
    async push(room, nextMe = held.me) {
      this.serve(room, nextMe);
      await act(async () => {
        this.socket().emit(held.room.channel as string, 'room', now());
      });
    },
    async closed() {
      await act(async () => {
        this.socket().emit(held.room.channel as string, 'closed', { reason: 'host' });
      });
    },
  };
}

/** Goes into the room before the screen is drawn, with a live channel. */
export async function enterRoom(server: ScreenServer): Promise<void> {
  await act(async () => {
    await server.session.join({ code: '482916' });
    server.socket().succeed(CHANNEL);
  });
}

/** Lets time pass: animations, sheets, timers and the replies that follow. */
export async function pass(ms = 1_000): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

export async function stopServer(): Promise<void> {
  await cleanup();
  setRoomSession(null);
  setChallengeSession(null);
  storage.clearAll();
}

export function previewWire(extra: Record<string, unknown> = {}) {
  return {
    kind: 'room',
    room: {
      id: 'room-1',
      visibility: 'private',
      host: { icon: 'crescent', name: 'عمر' },
      member_count: 2,
      member_limit: 10,
      taken_icons: ['crescent', 'star'],
      state: 'open',
      options: OPTIONS_WIRE,
      ...extra,
    },
    challenge: null,
  };
}

export const roomPreview = (extra: Record<string, unknown> = {}) => must(parsePreviewResult(previewWire(extra)));

export function attemptWire(attempt: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
  const status = attempt.status ?? 'question';
  return {
    token: 'FIXTURE-challenge-token',
    server_time_ms: Date.now(),
    challenge: {
      id: 'ch-1',
      code: '730528',
      invite_key: 'b'.repeat(32),
      host: { icon: 'compass', name: 'سارة' },
      player_count: 2,
      player_limit: 10,
      question_count: 10,
      seconds: 10,
      expires_at_ms: START_MS + 7 * 86_400_000,
    },
    attempt: {
      seat: 2,
      status,
      score: 0,
      answer_ms: 0,
      question_index: 0,
      starts_at_ms: status === 'ready' ? 0 : Date.now() + 700,
      closes_at_ms: status === 'ready' ? 0 : Date.now() + 10_700,
      question: status === 'ready' ? null : questionWire(0),
      reveal: null,
      ...attempt,
    },
    ranking: null,
    ...extra,
  };
}

export const attemptView = (attempt: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => must(parseChallengeAttemptView(attemptWire(attempt, extra)));

export { memberWire };
