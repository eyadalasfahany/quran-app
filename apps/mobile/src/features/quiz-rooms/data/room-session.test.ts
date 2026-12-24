import type { ChannelAuth } from '@/core/realtime/socket-types';

import { parseJoinedRoom, parseOptions, parseRoomView } from './parse';
import { RoomError } from './room-error';
import { createRoomSession, WAITING_POLL_MS, type RoomApi, type RoomSession } from './room-session';
import { clearPlace, readPlace, type KeyValue } from './local-store';
import type { ServerClock } from './server-clock';
import { fakeSocketClient, type FakeSocketClient } from './__fixtures__/fake-socket-client';
import { gameWire, joinedWire, memberWire, OPTIONS_WIRE, resultsWire, roomWire, START_MS, viewWire } from './__fixtures__/room-wire';
import { storageKeys } from '@/core/storage/mmkv';
import type { Room, RoomView } from './types';

const CHANNEL = 'presence-quiz-room.room-1.1';
const OPTIONS = parseOptions(OPTIONS_WIRE) as NonNullable<ReturnType<typeof parseOptions>>;

function memoryKv(): KeyValue & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getString: (key) => map.get(key),
    set: (key, value) => {
      map.set(key, value);
    },
    remove: (key) => {
      map.delete(key);
    },
  };
}

async function flush(): Promise<void> {
  for (let step = 0; step < 12; step += 1) {
    await Promise.resolve();
  }
}

function viewOf(wire: Record<string, unknown>, me?: Record<string, unknown>): RoomView {
  const view = parseRoomView(viewWire(wire, me));
  if (view === null) {
    throw new Error('fixture view does not parse');
  }
  return view;
}

type Harness = {
  session: RoomSession;
  api: { [K in keyof RoomApi]: jest.Mock };
  clients: FakeSocketClient[];
  kv: ReturnType<typeof memoryKv>;
};

function harness(kv = memoryKv(), clock?: ServerClock): Harness {
  const api = {
    createRoom: jest.fn(),
    joinRoom: jest.fn(),
    previewRoom: jest.fn(),
    getRoom: jest.fn(),
    peekRoom: jest.fn(),
    awayFromRoom: jest.fn(),
    getGameAnswers: jest.fn(),
    updateOptions: jest.fn(),
    updateMe: jest.fn(),
    startGame: jest.fn(),
    rematch: jest.fn(),
    answerRoom: jest.fn(),
    leaveRoom: jest.fn(),
    removeMember: jest.fn(),
    closeRoom: jest.fn(),
    socketAuth: jest.fn(),
  };
  const clients: FakeSocketClient[] = [];
  const session = createRoomSession({
      api: api as unknown as RoomApi,
      createSocket: (authorize: (socketId: string, channel: string) => Promise<ChannelAuth>) => {
        const client = fakeSocketClient(authorize);
        clients.push(client);
        return client;
      },
      now: () => Date.now(),
      kv,
    makePhoneId: () => 'phone-fixture-1',
    clock,
  });
  api.getRoom.mockImplementation(async () => viewOf(roomWire()));
  api.peekRoom.mockImplementation(async () => viewOf(roomWire()));
  api.awayFromRoom.mockResolvedValue(undefined);
  api.getGameAnswers.mockResolvedValue({ gameNumber: 1, questions: [] });
  api.createRoom.mockImplementation(async () => parseJoinedRoom(joinedWire(roomWire())));
  api.joinRoom.mockImplementation(async () => parseJoinedRoom(joinedWire(roomWire())));
  api.answerRoom.mockImplementation(async (_room: string, _token: string, body: { position: number }) => ({
    accepted: true,
    position: body.position,
    correct: null,
  }));
  api.leaveRoom.mockResolvedValue(undefined);
  api.closeRoom.mockResolvedValue(undefined);
  return { session, api, clients, kv };
}

/** Creates a room as the host, with the default fixture (lobby, seq 1). */
async function openRoom(h: Harness): Promise<void> {
  const result = await h.session.create({ visibility: 'private', options: OPTIONS });
  expect(result).toEqual({ ok: true });
  await flush();
}

function socket(h: Harness): FakeSocketClient {
  const client = h.clients[h.clients.length - 1];
  if (client === undefined) {
    throw new Error('no socket was made');
  }
  return client;
}

describe('room session: the room with the highest seq', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('keeps the room with the highest seq and ignores an equal or lower one without a store change', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    channel.emit(CHANNEL, 'room', roomWire({ seq: 5, status: 'lobby' }));
    const before = h.session.store.getState();
    expect(before.room?.seq).toBe(5);

    channel.emit(CHANNEL, 'room', roomWire({ seq: 4, status: 'finished' }));
    channel.emit(CHANNEL, 'room', roomWire({ seq: 5, status: 'finished' }));

    expect(h.session.store.getState()).toBe(before);
    expect(h.session.store.getState().room?.status).toBe('lobby');
  });

  it('applies events that arrive out of order: the newest wins', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    channel.emit(CHANNEL, 'room', roomWire({ seq: 3, status: 'question', game: gameWire(1, 0) }));
    channel.emit(CHANNEL, 'room', roomWire({ seq: 2, status: 'lobby' }));
    expect(h.session.store.getState().room?.seq).toBe(3);
    expect(h.session.store.getState().room?.status).toBe('question');
  });

  it('shares unchanged members, question and options by identity so selectors do not re-render', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    channel.emit(CHANNEL, 'room', roomWire({ seq: 2, status: 'question', game: gameWire(1, 0) }));
    const first = h.session.store.getState().room as Room;
    const firstMember = first.members[0];
    const firstQuestion = first.game?.question;
    const firstOptions = first.options;

    channel.emit(
      CHANNEL,
      'room',
      roomWire({
        seq: 3,
        status: 'question',
        game: gameWire(1, 0, { answered_seats: [2] }),
        members: [memberWire(1), memberWire(2, { score: 1 })],
      }),
    );
    const second = h.session.store.getState().room as Room;

    expect(second.seq).toBe(3);
    expect(second.members[0]).toBe(firstMember);
    expect(second.members[1]).not.toBe(first.members[1]);
    expect(second.game?.question).toBe(firstQuestion);
    expect(second.options).toBe(firstOptions);
  });
});

describe('room session: answered events', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('updates answeredSeats only for the same game and question, and only grows', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    channel.emit(CHANNEL, 'room', roomWire({ seq: 2, status: 'question', game: gameWire(1, 0) }));

    channel.emit(CHANNEL, 'answered', { game_number: 1, question_index: 0, seats: [2] });
    expect(h.session.store.getState().room?.game?.answeredSeats).toEqual([2]);

    channel.emit(CHANNEL, 'answered', { game_number: 1, question_index: 0, seats: [1, 2] });
    expect(h.session.store.getState().room?.game?.answeredSeats).toEqual([1, 2]);

    const before = h.session.store.getState();
    channel.emit(CHANNEL, 'answered', { game_number: 1, question_index: 0, seats: [1] });
    expect(h.session.store.getState()).toBe(before);
  });

  it('ignores an answered event for another game or question', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    channel.emit(CHANNEL, 'room', roomWire({ seq: 2, status: 'question', game: gameWire(1, 0) }));
    const before = h.session.store.getState();

    channel.emit(CHANNEL, 'answered', { game_number: 2, question_index: 0, seats: [2] });
    channel.emit(CHANNEL, 'answered', { game_number: 1, question_index: 3, seats: [2] });

    expect(h.session.store.getState()).toBe(before);
  });
});

describe('room session: socket and channel', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('subscribes to the room channel and asks for the room when the subscription succeeds', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    expect(channel.subscribed).toContain(CHANNEL);
    const getsBefore = h.api.getRoom.mock.calls.length;

    channel.succeed(CHANNEL);
    await flush();

    expect(h.api.getRoom.mock.calls.length).toBe(getsBefore + 1);
  });

  it('asks for the room again when the subscription is refused', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    const getsBefore = h.api.getRoom.mock.calls.length;

    channel.refuse(CHANNEL);
    await flush();

    expect(h.api.getRoom.mock.calls.length).toBe(getsBefore + 1);
  });

  it('asks for the room on «moved»', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    const getsBefore = h.api.getRoom.mock.calls.length;

    channel.emit(CHANNEL, 'moved', {});
    await flush();

    expect(h.api.getRoom.mock.calls.length).toBe(getsBefore + 1);
  });

  it('moves to a new channel name: subscribes the new one and drops the old', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    const next = 'presence-quiz-room.room-1.2';

    channel.emit(CHANNEL, 'room', roomWire({ seq: 2, channel: next }));

    expect(channel.subscribed).toContain(next);
    expect(channel.unsubscribed).toContain(CHANNEL);
    expect(channel.listenerCount(CHANNEL)).toBe(0);
    expect(channel.listenerCount(next)).toBe(1);
  });

  it('signs the channel with the member token through the API', async () => {
    const h = harness();
    h.api.socketAuth.mockResolvedValue({ auth: 'FIXTURE-auth', channelData: '{"user_id":"1"}' });
    await openRoom(h);
    const channel = socket(h);

    const signed = await channel.authorize('sock-1', CHANNEL);

    expect(h.api.socketAuth).toHaveBeenCalledWith('room-1', 'FIXTURE-token-1', { socketId: 'sock-1', channelName: CHANNEL });
    expect(signed).toEqual({ auth: 'FIXTURE-auth', channelData: '{"user_id":"1"}' });
  });
});

describe('room session: the clock after a reconnect', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  function fakeClock(): ServerClock & { reset: jest.Mock; observe: jest.Mock } {
    return {
      observe: jest.fn(),
      serverNow: () => Date.now(),
      localTimeOf: (serverTimeMs: number) => serverTimeMs,
      reset: jest.fn(),
      sampleCount: 0,
    };
  }

  it('drops the samples when the connection comes back after a long pause', async () => {
    const clock = fakeClock();
    const h = harness(memoryKv(), clock);
    await openRoom(h);

    socket(h).setState('waiting');
    jest.advanceTimersByTime(60_000);
    socket(h).setState('connected');

    expect(clock.reset).toHaveBeenCalledTimes(1);
  });

  it('keeps the samples after a short pause', async () => {
    const clock = fakeClock();
    const h = harness(memoryKv(), clock);
    await openRoom(h);

    socket(h).setState('waiting');
    jest.advanceTimersByTime(5_000);
    socket(h).setState('connected');

    expect(clock.reset).not.toHaveBeenCalled();
  });

  it('takes a sample from every answer that carries the server time', async () => {
    const clock = fakeClock();
    const h = harness(memoryKv(), clock);
    await openRoom(h);

    expect(clock.observe).toHaveBeenCalledWith(START_MS, expect.any(Number), expect.any(Number));
  });
});

describe('room session: answers to a GET', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    ['quiz_room_removed', 'removed'],
    ['quiz_room_member_required', 'removed'],
    ['quiz_room_not_found', 'closed'],
  ] as const)('%s ends the room as %s', async (code, reason) => {
    const h = harness();
    await openRoom(h);
    h.api.getRoom.mockRejectedValueOnce(new RoomError(code));

    socket(h).emit(CHANNEL, 'moved', {});
    await flush();

    expect(h.session.store.getState()).toMatchObject({ phase: 'gone', goneReason: reason });
    expect(socket(h).closed).toBe(true);
    expect(readPlace(h.kv)).toBeNull();
  });

  it('a network error keeps everything, and the socket asks again when it subscribes', async () => {
    const h = harness();
    await openRoom(h);
    const roomBefore = h.session.store.getState().room;
    h.api.getRoom.mockRejectedValueOnce(new RoomError('offline'));

    socket(h).emit(CHANNEL, 'moved', {});
    await flush();

    expect(h.session.store.getState()).toMatchObject({ phase: 'in', goneReason: null });
    expect(h.session.store.getState().room).toBe(roomBefore);

    const getsBefore = h.api.getRoom.mock.calls.length;
    socket(h).succeed(CHANNEL);
    await flush();
    expect(h.api.getRoom.mock.calls.length).toBe(getsBefore + 1);
  });
});

describe('room session: closing', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('a closed event ends the room, keeps the results, and forgets the place', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    const results = resultsWire([{ rank: 1, seat: 1, icon: 'crescent', name: null, team: null, score: 3, answer_ms: 900 }]);
    channel.emit(CHANNEL, 'room', roomWire({ seq: 2, status: 'finished', results }));

    channel.emit(CHANNEL, 'closed', { reason: 'host' });

    const state = h.session.store.getState();
    expect(state).toMatchObject({ phase: 'gone', goneReason: 'closed' });
    expect(state.lastResults?.ranking[0]?.score).toBe(3);
    expect(channel.closed).toBe(true);
    expect(readPlace(h.kv)).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('removes the place when the phone leaves, and nothing keeps running', async () => {
    const h = harness();
    await openRoom(h);
    h.api.getRoom.mockClear();

    await h.session.leave();

    expect(h.api.leaveRoom).toHaveBeenCalledWith('room-1', 'FIXTURE-token-1');
    expect(h.session.store.getState()).toMatchObject({ phase: 'gone', goneReason: 'left' });
    expect(socket(h).closed).toBe(true);
    expect(readPlace(h.kv)).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('leaves at once even when the server cannot be reached', async () => {
    const h = harness();
    await openRoom(h);
    h.api.leaveRoom.mockRejectedValueOnce(new RoomError('offline'));

    await h.session.leave();
    await flush();

    expect(h.session.store.getState().phase).toBe('gone');
    expect(readPlace(h.kv)).toBeNull();
  });

  it('a removal by the host (a view that drops my seat) is followed by «moved» and ends the room', async () => {
    const h = harness();
    await openRoom(h);
    h.api.removeMember.mockResolvedValue(viewOf(roomWire({ seq: 3 })));
    h.api.getRoom.mockRejectedValueOnce(new RoomError('quiz_room_removed'));

    socket(h).emit(CHANNEL, 'moved', {});
    await flush();

    expect(h.session.store.getState()).toMatchObject({ phase: 'gone', goneReason: 'removed' });
  });
});

describe('room session: safety net', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('heals a lost room event: 2 s after the question closes it asks for the room', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    // Closes at START + 11 000; the net asks at closes + 500 + 2 000.
    channel.emit(CHANNEL, 'room', roomWire({ seq: 2, status: 'question', game: gameWire(1, 0) }));
    h.api.getRoom.mockResolvedValueOnce(viewOf(roomWire({ seq: 3, status: 'reveal', game: gameWire(1, 0, { reveal: { right_position: 1, answers: [] } }) })));
    h.api.getRoom.mockClear();

    jest.advanceTimersByTime(START_MS + 13_499 - Date.now());
    await flush();
    expect(h.api.getRoom).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    await flush();
    expect(h.api.getRoom).toHaveBeenCalledTimes(1);
    expect(h.session.store.getState().room?.seq).toBe(3);
    expect(h.session.store.getState().room?.status).toBe('reveal');
  });

  it('keeps asking every 3 s while no newer room arrives', async () => {
    const h = harness();
    await openRoom(h);
    socket(h).emit(CHANNEL, 'room', roomWire({ seq: 2, status: 'question', game: gameWire(1, 0) }));
    h.api.getRoom.mockClear();

    jest.advanceTimersByTime(START_MS + 13_500 - Date.now());
    await flush();
    jest.advanceTimersByTime(3_000);
    await flush();
    jest.advanceTimersByTime(3_000);
    await flush();

    expect(h.api.getRoom).toHaveBeenCalledTimes(3);
    expect(jest.getTimerCount()).toBe(1);
  });

  it('a reveal asks at its next time plus 2 s', async () => {
    const h = harness();
    await openRoom(h);
    socket(h).emit(
      CHANNEL,
      'room',
      roomWire({ seq: 2, status: 'reveal', game: gameWire(1, 0, { next_at_ms: START_MS + 4_000, reveal: { right_position: 0, answers: [] } }) }),
    );
    h.api.getRoom.mockClear();

    jest.advanceTimersByTime(START_MS + 5_999 - Date.now());
    await flush();
    expect(h.api.getRoom).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    await flush();
    expect(h.api.getRoom).toHaveBeenCalledTimes(1);
  });

  it('no timer runs in the lobby while the channel is live', async () => {
    const h = harness();
    await openRoom(h);
    socket(h).succeed(CHANNEL);
    await flush();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('a lobby whose channel is not live is asked for every few seconds, and stops when the channel comes', async () => {
    const h = harness();
    await openRoom(h);
    h.api.getRoom.mockClear();
    await jest.advanceTimersByTimeAsync(WAITING_POLL_MS * 2);
    expect(h.api.getRoom).toHaveBeenCalledTimes(2);

    socket(h).succeed(CHANNEL);
    await flush();
    h.api.getRoom.mockClear();
    await jest.advanceTimersByTimeAsync(WAITING_POLL_MS * 3);
    expect(h.api.getRoom).not.toHaveBeenCalled();

    socket(h).setState('waiting');
    await jest.advanceTimersByTimeAsync(WAITING_POLL_MS);
    expect(h.api.getRoom).toHaveBeenCalledTimes(1);
  });

  it('a refused channel is tried again while the phone is still in the room', async () => {
    const h = harness();
    await openRoom(h);
    expect(socket(h).subscribed).toEqual([CHANNEL]);
    socket(h).refuse(CHANNEL);
    await jest.advanceTimersByTimeAsync(WAITING_POLL_MS);
    expect(socket(h).subscribed).toEqual([CHANNEL, CHANNEL]);
    expect(socket(h).listenerCount(CHANNEL)).toBe(1);

    socket(h).refuse(CHANNEL);
    await h.session.leave();
    await jest.advanceTimersByTimeAsync(WAITING_POLL_MS * 2);
    expect(socket(h).subscribed).toHaveLength(2);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('room session: answering', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  async function inQuestion(h: Harness): Promise<void> {
    socket(h).emit(CHANNEL, 'room', roomWire({ seq: 2, status: 'question', game: gameWire(1, 0) }));
    await flush();
  }

  it('shows the choice at once, then keeps the server position', async () => {
    const h = harness();
    await openRoom(h);
    await inQuestion(h);

    const pending = h.session.answer(2);
    expect(h.session.store.getState().me).toMatchObject({ answerPosition: 2, answerState: 'sending' });
    await pending;

    expect(h.api.answerRoom).toHaveBeenCalledWith('room-1', 'FIXTURE-token-1', { gameNumber: 1, questionIndex: 0, position: 2 });
    expect(h.session.store.getState().me).toMatchObject({ answerPosition: 2, answerState: 'saved' });
  });

  it('a second tap on the same question does nothing', async () => {
    const h = harness();
    await openRoom(h);
    await inQuestion(h);
    await h.session.answer(1);

    await h.session.answer(0);

    expect(h.api.answerRoom).toHaveBeenCalledTimes(1);
    expect(h.session.store.getState().me?.answerPosition).toBe(1);
  });

  it('a network failure is sent again with the same body, every 700 ms', async () => {
    const h = harness();
    await openRoom(h);
    await inQuestion(h);
    h.api.answerRoom.mockRejectedValueOnce(new RoomError('offline')).mockRejectedValueOnce(new RoomError('offline'));

    const pending = h.session.answer(1);
    await flush();
    expect(h.api.answerRoom).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(700);
    await flush();
    jest.advanceTimersByTime(700);
    await flush();
    await pending;

    expect(h.api.answerRoom).toHaveBeenCalledTimes(3);
    for (const call of h.api.answerRoom.mock.calls) {
      expect(call[2]).toEqual({ gameNumber: 1, questionIndex: 0, position: 1 });
    }
    expect(h.session.store.getState().me).toMatchObject({ answerPosition: 1, answerState: 'saved' });
  });

  it('stops retrying after the deadline (closes_at + 500) and marks the answer late', async () => {
    const h = harness();
    await openRoom(h);
    await inQuestion(h);
    h.api.answerRoom.mockRejectedValue(new RoomError('offline'));

    const pending = h.session.answer(0);
    jest.advanceTimersByTime(START_MS + 12_000 - Date.now());
    await flush();
    await pending;
    const calls = h.api.answerRoom.mock.calls.length;
    jest.advanceTimersByTime(5_000);
    await flush();

    expect(h.api.answerRoom.mock.calls.length).toBe(calls);
    expect(h.session.store.getState().me).toMatchObject({ answerPosition: 0, answerState: 'late' });
  });

  it('quiz_answer_closed keeps the choice on screen and marks it late', async () => {
    const h = harness();
    await openRoom(h);
    await inQuestion(h);
    h.api.answerRoom.mockRejectedValueOnce(new RoomError('quiz_answer_closed'));

    await h.session.answer(2);

    expect(h.session.store.getState().me).toMatchObject({ answerPosition: 2, answerState: 'late' });
  });

  it('fastest: the correctness of my own answer comes back and is cleared on the next question', async () => {
    const h = harness();
    await openRoom(h);
    await inQuestion(h);
    h.api.answerRoom.mockResolvedValueOnce({ accepted: true, position: 1, correct: true });

    await h.session.answer(1);
    expect(h.session.store.getState().me?.answerCorrect).toBe(true);

    socket(h).emit(CHANNEL, 'room', roomWire({ seq: 3, status: 'question', game: gameWire(1, 1) }));
    expect(h.session.store.getState().me).toMatchObject({ answerPosition: null, answerCorrect: null, answerState: 'none' });
  });

  it('a new game clears the answer too', async () => {
    const h = harness();
    await openRoom(h);
    await inQuestion(h);
    await h.session.answer(1);

    socket(h).emit(CHANNEL, 'room', roomWire({ seq: 3, status: 'question', game: gameWire(2, 0) }));

    expect(h.session.store.getState().me).toMatchObject({ answerPosition: null, answerCorrect: null });
  });

  it('a late view that shows my answer adopts the server answer and its correctness', async () => {
    const h = harness();
    await openRoom(h);
    h.api.getRoom.mockResolvedValue(viewOf(roomWire({ seq: 4, status: 'question', game: gameWire(1, 0) }), { answer_position: 1, answer_correct: false }));

    await h.session.refresh();

    expect(h.session.store.getState().me).toMatchObject({ answerPosition: 1, answerCorrect: false, answerState: 'saved' });
  });
});

describe('room session: keeping the place', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('saves the room, token, phone id and seat, and the remembered icon and name', async () => {
    const h = harness();
    await h.session.create({ visibility: 'private', options: OPTIONS, name: 'FIXTURE name' });
    await flush();

    expect(readPlace(h.kv)).toEqual({ roomId: 'room-1', token: 'FIXTURE-token-1', phoneId: 'phone-fixture-1', seat: 1, channel: CHANNEL, socketKey: 'FIXTURE-socket-key' });
    expect(h.kv.map.get(storageKeys.quizRooms.phoneId)).toBe('phone-fixture-1');
  });

  it('after a restart, restore() comes back to the same seat and question', async () => {
    const kv = memoryKv();
    const first = harness(kv);
    await openRoom(first);
    socket(first).emit(CHANNEL, 'room', roomWire({ seq: 2, status: 'question', game: gameWire(1, 0) }));
    await first.session.answer(2);
    first.session.dispose();

    const second = harness(kv);
    second.api.getRoom.mockResolvedValue(
      viewOf(roomWire({ seq: 2, status: 'question', game: gameWire(1, 0) }), { seat: 1, answer_position: 2, answer_correct: null }),
    );
    await second.session.restore();
    await flush();

    expect(second.api.getRoom).toHaveBeenCalledWith('room-1', 'FIXTURE-token-1');
    expect(second.session.store.getState()).toMatchObject({ phase: 'in' });
    expect(second.session.store.getState().me).toMatchObject({ seat: 1, answerPosition: 2, answerState: 'saved' });
    expect(second.session.store.getState().room?.game?.question.key).toBe('fixture-q-0');
  });

  it('restore() on a removed place forgets it', async () => {
    const kv = memoryKv();
    const first = harness(kv);
    await openRoom(first);
    first.session.dispose();

    const second = harness(kv);
    second.api.getRoom.mockRejectedValue(new RoomError('quiz_room_removed'));
    await second.session.restore();

    expect(second.session.store.getState()).toMatchObject({ phase: 'gone', goneReason: 'removed' });
    expect(readPlace(kv)).toBeNull();
  });

  it('restore() during a network outage keeps the place and tries again with the socket', async () => {
    const kv = memoryKv();
    const first = harness(kv);
    await openRoom(first);
    first.session.dispose();

    const second = harness(kv);
    second.api.getRoom.mockRejectedValueOnce(new RoomError('offline'));
    await second.session.restore();
    await flush();

    expect(second.session.store.getState()).toMatchObject({ phase: 'in', room: null });
    expect(readPlace(kv)).not.toBeNull();

    second.api.getRoom.mockResolvedValue(viewOf(roomWire({ seq: 2 })));
    socket(second).succeed('presence-quiz-room.room-1.1');
    await flush();
    expect(second.session.store.getState().room?.seq).toBe(2);
  });

  it('clearPlace removes the saved place (used by «مسح البيانات»)', async () => {
    const h = harness();
    await openRoom(h);
    clearPlace(h.kv);
    expect(readPlace(h.kv)).toBeNull();
  });
});

describe('room session: one room at a time', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('creating while in a room returns already-in-room and makes no request', async () => {
    const h = harness();
    await openRoom(h);

    const result = await h.session.create({ visibility: 'public', options: OPTIONS });

    expect(result).toEqual({ ok: false, failure: 'already-in-room' });
    expect(h.api.createRoom).toHaveBeenCalledTimes(1);
  });

  it('joining the same room again just opens it, without a new token', async () => {
    const h = harness();
    await openRoom(h);

    const result = await h.session.join({ roomId: 'room-1' });

    expect(result).toEqual({ ok: true });
    expect(h.api.joinRoom).not.toHaveBeenCalled();
  });

  it('joining another room while in one returns already-in-room', async () => {
    const h = harness();
    await openRoom(h);
    h.api.previewRoom.mockResolvedValue({ kind: 'room', challenge: null, room: { id: 'room-2' } });

    const result = await h.session.join({ code: '123456' });

    expect(result).toEqual({ ok: false, failure: 'already-in-room' });
    expect(h.api.joinRoom).not.toHaveBeenCalled();
  });

  it('a join failure from the server is returned as its code', async () => {
    const h = harness();
    h.api.joinRoom.mockRejectedValueOnce(new RoomError('quiz_room_full'));

    const result = await h.session.join({ code: '123456' });

    expect(result).toEqual({ ok: false, failure: 'quiz_room_full' });
    expect(h.session.store.getState().phase).toBe('idle');
  });
});

describe('room session: a whole game', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('plays lobby, five questions, results and a rematch through the store', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    const seen: string[] = [];
    h.session.store.subscribe((state) => {
      if (state.room !== null) {
        seen.push(`${state.room.status}:${state.room.game?.questionIndex ?? '-'}`);
      }
    });

    let seq = 2;
    channel.emit(CHANNEL, 'room', roomWire({ seq: seq++, status: 'question', game: gameWire(1, 0) }));
    for (let index = 0; index < 5; index += 1) {
      if (index > 0) {
        channel.emit(CHANNEL, 'room', roomWire({ seq: seq++, status: 'question', game: gameWire(1, index) }));
      }
      channel.emit(CHANNEL, 'answered', { game_number: 1, question_index: index, seats: [1, 2] });
      channel.emit(
        CHANNEL,
        'room',
        roomWire({ seq: seq++, status: 'reveal', game: gameWire(1, index, { answered_seats: [1, 2], next_at_ms: START_MS + 4_000, reveal: { right_position: 0, answers: [] } }) }),
      );
    }
    const results = resultsWire([{ rank: 1, seat: 1, icon: 'crescent', name: null, team: null, score: 5, answer_ms: 1200 }]);
    channel.emit(CHANNEL, 'room', roomWire({ seq: seq++, status: 'finished', game: gameWire(1, 4), results }));
    expect(h.session.store.getState().lastResults?.winnerSeats).toEqual([1]);

    h.api.rematch.mockResolvedValue(viewOf(roomWire({ seq: seq++, status: 'lobby', game: null })));
    const rematch = await h.session.rematch();

    expect(rematch).toEqual({ ok: true });
    expect(h.session.store.getState().room).toMatchObject({ status: 'lobby', game: null });
    expect(seen).toContain('question:4');
    expect(seen).toContain('finished:4');
    expect(seen[seen.length - 1]).toBe('lobby:-');
  });

  it('structural sharing: a score change in one member keeps the other member and the question', async () => {
    const h = harness();
    await openRoom(h);
    const channel = socket(h);
    channel.emit(CHANNEL, 'room', roomWire({ seq: 2, status: 'question', game: gameWire(1, 0) }));
    const first = h.session.store.getState().room as Room;
    channel.emit(
      CHANNEL,
      'room',
      roomWire({ seq: 3, status: 'reveal', game: gameWire(1, 0, { reveal: { right_position: 0, answers: [] } }), members: [memberWire(1), memberWire(2, { score: 1 })] }),
    );
    const second = h.session.store.getState().room as Room;
    expect(second.members[0]).toBe(first.members[0]);
    expect(second.game?.question).toBe(first.game?.question);
  });
});

describe('room session: store contract', () => {
  it('exposes the room view types as the parser produces them', () => {
    const view = viewOf(roomWire());
    expect(view.me).toEqual({ seat: 1, answerPosition: null, answerCorrect: null });
  });
});

describe('room session: found in review', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const openQuestion = (seq: number, over: Record<string, unknown> = {}) =>
    roomWire({ seq, status: 'question', game: { ...gameWire(1, 0), starts_at_ms: Date.now() - 1_000, closes_at_ms: Date.now() + 9_000 }, ...over });

  it('sends the answer again after a passing server fault, not only when offline', async () => {
    const h = harness();
    await openRoom(h);
    socket(h).emit(CHANNEL, 'room', openQuestion(2));
    h.api.answerRoom.mockRejectedValueOnce(new RoomError('unknown')).mockRejectedValueOnce(new RoomError('quiz_rooms_busy'));

    const sent = h.session.answer(1);
    await jest.advanceTimersByTimeAsync(2_000);
    await sent;

    expect(h.api.answerRoom).toHaveBeenCalledTimes(3);
    expect(h.session.store.getState().me).toMatchObject({ answerPosition: 1, answerState: 'saved' });
  });

  it('an answer in flight is saved even when someone leaves and the channel changes', async () => {
    const h = harness();
    await openRoom(h);
    const question = openQuestion(2);
    socket(h).emit(CHANNEL, 'room', question);
    let reply: (value: unknown) => void = () => undefined;
    h.api.answerRoom.mockImplementationOnce(() => new Promise((resolve) => (reply = resolve)));

    const sent = h.session.answer(1);
    socket(h).emit(CHANNEL, 'room', { ...question, seq: 3, channel: `${CHANNEL}x` });
    reply({ accepted: true, position: 1, correct: null });
    await sent;

    expect(h.session.store.getState().me).toMatchObject({ answerPosition: 1, answerState: 'saved' });
  });

  it('a view made before my answer does not take the answer away', async () => {
    const h = harness();
    await openRoom(h);
    const question = openQuestion(2);
    socket(h).emit(CHANNEL, 'room', question);
    await h.session.answer(2);
    h.api.getRoom.mockResolvedValue(viewOf({ ...question, seq: 3 }));

    await h.session.refresh();

    expect(h.session.store.getState().me).toMatchObject({ answerPosition: 2, answerState: 'saved' });
  });

  it('a question that starts again after a server restart can be answered again', async () => {
    const h = harness();
    await openRoom(h);
    const question = openQuestion(2);
    socket(h).emit(CHANNEL, 'room', question);
    await h.session.answer(2);
    socket(h).emit(CHANNEL, 'room', { ...question, seq: 3, game: { ...gameWire(1, 0), starts_at_ms: Date.now() + 2_000, closes_at_ms: Date.now() + 12_000 } });

    expect(h.session.store.getState().me).toMatchObject({ answerPosition: null, answerState: 'none' });
  });

  it('a tap just before the question opens is kept, and sent when it opens', async () => {
    const h = harness();
    await openRoom(h);
    const opensAt = Date.now() + 700;
    socket(h).emit(CHANNEL, 'room', openQuestion(2, { game: { ...gameWire(1, 0), starts_at_ms: opensAt, closes_at_ms: opensAt + 10_000 } }));

    void h.session.answer(1);
    await flush();
    expect(h.session.store.getState().me).toMatchObject({ answerPosition: 1, answerState: 'sending' });
    expect(h.api.answerRoom).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(699);
    expect(h.api.answerRoom).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(h.api.answerRoom).toHaveBeenCalledTimes(1);
    expect(h.session.store.getState().me?.answerState).toBe('saved');
  });

  it('a tap kept for a question that was replaced is never sent', async () => {
    const h = harness();
    await openRoom(h);
    const opensAt = Date.now() + 700;
    socket(h).emit(CHANNEL, 'room', openQuestion(2, { game: { ...gameWire(1, 0), starts_at_ms: opensAt, closes_at_ms: opensAt + 10_000 } }));
    void h.session.answer(1);
    socket(h).emit(CHANNEL, 'room', openQuestion(3, { game: { ...gameWire(1, 0), starts_at_ms: opensAt + 5_000, closes_at_ms: opensAt + 15_000 } }));
    await jest.advanceTimersByTimeAsync(800);
    expect(h.api.answerRoom).not.toHaveBeenCalled();
    expect(h.session.store.getState().me?.answerPosition).toBeNull();
  });

  it('a place kept from before the app closed counts as being in a room', async () => {
    const first = harness();
    await openRoom(first);
    const h = harness(first.kv);

    expect(await h.session.create({ visibility: 'private', options: OPTIONS })).toEqual({ ok: false, failure: 'already-in-room' });
    expect(h.api.createRoom).not.toHaveBeenCalled();
    expect(h.clients).toHaveLength(0);
  });

  it('a kept place whose room is gone is forgotten, and a new room can be made', async () => {
    const first = harness();
    await openRoom(first);
    const h = harness(first.kv);
    h.api.peekRoom.mockRejectedValueOnce(new RoomError('quiz_room_not_found'));

    expect(await h.session.create({ visibility: 'private', options: OPTIONS })).toEqual({ ok: true });
  });

  it('peekSaved shows the kept room without a socket, and leave gives up the kept place', async () => {
    const first = harness();
    await openRoom(first);
    const h = harness(first.kv);

    expect(await h.session.peekSaved()).toMatchObject({ id: 'room-1' });
    expect(h.clients).toHaveLength(0);
    await h.session.leave();

    expect(h.api.leaveRoom).toHaveBeenCalledWith('room-1', 'FIXTURE-token-1');
    expect(readPlace(h.kv)).toBeNull();
  });

  it('joining a public room does not forget the name typed before', async () => {
    const h = harness();
    h.kv.set(storageKeys.quizRooms.lastName, 'اسم');
    h.api.joinRoom.mockResolvedValue(parseJoinedRoom(joinedWire(roomWire({ visibility: 'public', code: null }))));

    await h.session.join({ roomId: 'room-1' });

    expect(h.kv.getString(storageKeys.quizRooms.lastName)).toBe('اسم');
  });
});

describe('room session: leaving the app and coming back', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('pause closes the socket and tells the server once; nothing is asked until the return', async () => {
    const h = harness();
    await openRoom(h);
    h.api.getRoom.mockClear();
    h.session.pause();
    h.session.pause();
    expect(socket(h).suspends).toBe(1);
    expect(h.api.awayFromRoom.mock.calls).toEqual([['room-1', 'FIXTURE-token-1']]);
    await jest.advanceTimersByTimeAsync(60_000);
    expect(h.api.getRoom).not.toHaveBeenCalled();
  });

  it('«جاهز» still on its way when the app is left: «away» is said again after it, unless the player is back', async () => {
    const h = harness();
    await openRoom(h);
    let arrive: () => void = () => undefined;
    h.api.updateMe.mockImplementation(() => new Promise((resolve) => (arrive = () => resolve(viewOf(roomWire({ seq: 2 }))))));
    void h.session.updateMe({ ready: true });
    h.session.pause();
    await flush();
    expect(h.api.awayFromRoom).toHaveBeenCalledTimes(1);
    arrive();
    await flush();
    expect(h.api.awayFromRoom).toHaveBeenCalledTimes(2);

    h.session.resume();
    await flush();
    void h.session.updateMe({ ready: true });
    h.session.pause();
    h.session.resume();
    arrive();
    await flush();
    expect(h.api.awayFromRoom).toHaveBeenCalledTimes(3);
  });

  it('resume dials and asks for the room, and asks again behind an «away» that was still on its way', async () => {
    const h = harness();
    await openRoom(h);
    let sent: () => void = () => undefined;
    h.api.awayFromRoom.mockImplementation(() => new Promise<void>((resolve) => (sent = resolve)));
    h.session.pause();
    const connects = socket(h).connects;
    h.api.getRoom.mockClear();
    h.session.resume();
    expect(socket(h).connects).toBe(connects + 1);
    await flush();
    expect(h.api.getRoom).toHaveBeenCalledTimes(1);
    sent();
    await flush();
    expect(h.api.getRoom).toHaveBeenCalledTimes(2);
  });

  it('does nothing outside a room, and an «away» that fails is let go', async () => {
    const h = harness();
    h.session.pause();
    h.session.resume();
    expect(h.api.awayFromRoom).not.toHaveBeenCalled();
    await openRoom(h);
    h.api.awayFromRoom.mockRejectedValue(new RoomError('offline'));
    h.session.pause();
    await flush();
    h.session.resume();
    await flush();
    expect(h.session.store.getState().phase).toBe('in');
  });
});

describe('room session: everyone’s answers', () => {
  const finished = (extra: Record<string, unknown> = {}) => roomWire({ seq: 5, status: 'finished', game: gameWire(1, 4), results: resultsWire(), ...extra });
  beforeEach(() => {
    jest.useFakeTimers({ now: START_MS });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('are asked for once when the game finishes, and go when another round begins', async () => {
    const h = harness();
    await openRoom(h);
    socket(h).emit(CHANNEL, 'room', finished());
    socket(h).emit(CHANNEL, 'room', finished({ seq: 6 }));
    await flush();
    expect(h.api.getGameAnswers).toHaveBeenCalledTimes(1);
    expect(h.session.store.getState().gameAnswers).toEqual({ gameNumber: 1, questions: [] });
    socket(h).emit(CHANNEL, 'room', roomWire({ seq: 7 }));
    expect(h.session.store.getState().gameAnswers).toBeNull();
  });

  it('are asked for again after a passing failure, four times at most', async () => {
    const h = harness();
    await openRoom(h);
    h.api.getGameAnswers.mockRejectedValue(new RoomError('offline'));
    socket(h).emit(CHANNEL, 'room', finished());
    await jest.advanceTimersByTimeAsync(60_000);
    expect(h.api.getGameAnswers).toHaveBeenCalledTimes(4);
    expect(h.session.store.getState().gameAnswers).toBeNull();
  });

  it('of another round are not taken', async () => {
    const h = harness();
    await openRoom(h);
    h.api.getGameAnswers.mockResolvedValue({ gameNumber: 9, questions: [] });
    socket(h).emit(CHANNEL, 'room', finished());
    await flush();
    expect(h.session.store.getState().gameAnswers).toBeNull();
  });
});
