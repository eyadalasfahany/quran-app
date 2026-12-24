import { createStore, type StoreApi } from 'zustand/vanilla';

import type { SocketClient } from '@/core/realtime';
import type { ChannelAuth, SocketState } from '@/core/realtime/socket-types';

import * as roomApi from './api';
import type { RoomKey } from './api';
import { failureOf } from './room-error';
import { parseRoomEvent } from './parse';
import { clearPlace, mmkvKeyValue, phoneIdFor, readPlace, rememberedIdentity, rememberIdentity, writePlace, type KeyValue, type RoomPlace } from './local-store';
import { createServerClock, LONG_AWAY_MS, type ServerClock } from './server-clock';
import type { GameAnswers, JoinedRoom, RoomFailure, RoomIcon, RoomOptions, RoomResults, Room, RoomMember, RoomView, RoomEvent } from './types';

/** The room's stored form of its state, as the store shows it. */
export type RoomPhase = 'idle' | 'joining' | 'in' | 'gone';
export type GoneReason = 'removed' | 'closed' | 'left';
export type Connection = 'online' | 'reconnecting';
export type AnswerState = 'none' | 'sending' | 'saved' | 'late' | 'failed';

export type RoomMe = {
  seat: number;
  answerPosition: number | null;
  answerState: AnswerState;
  /** `${gameNumber}:${questionIndex}:${startsAtMs}` of the question (a question that starts again is a new one) the answer belongs to, or null in the lobby. */
  answerKey: string | null;
  /** Right or wrong for my answer: known at once in `fastest`, null in `timed` until the reveal. Cleared on a new question. */
  answerCorrect: boolean | null;
};

export type RoomSessionState = {
  phase: RoomPhase;
  room: Room | null;
  me: RoomMe | null;
  goneReason: GoneReason | null;
  connection: Connection;
  /** The last results seen, kept after the room closes so a results screen can stay. */
  lastResults: RoomResults | null;
  /** Everyone's answers in the finished game, once they are here («إجابات الجميع»). Kept with the last results. */
  gameAnswers: GameAnswers | null;
  /** The socket of the current room, or null outside a room. */
  socket: SocketClient | null;
  /** The reason of the last failed request, for the screens. */
  lastFailure: RoomFailure | null;
};

export type ActionFailure = RoomFailure | 'already-in-room';
export type ActionResult = { ok: true } | { ok: false; failure: ActionFailure };

/** The part of the room API the session uses. Tests pass fakes. */
export type RoomApi = Pick<
  typeof roomApi,
  | 'createRoom'
  | 'joinRoom'
  | 'previewRoom'
  | 'getRoom'
  | 'updateOptions'
  | 'updateMe'
  | 'startGame'
  | 'rematch'
  | 'answerRoom'
  | 'leaveRoom'
  | 'removeMember'
  | 'closeRoom'
  | 'socketAuth'
  | 'peekRoom'
  | 'awayFromRoom'
  | 'getGameAnswers'
>;

export type RoomSessionDeps = {
  api?: RoomApi;
  /** Makes the socket. The session passes the signing function, which needs its own token. */
  createSocket: (authorize: (socketId: string, channel: string) => Promise<ChannelAuth>, appKey: string) => SocketClient;
  now?: () => number;
  kv?: KeyValue;
  makePhoneId?: () => string;
  clock?: ServerClock;
};

export type CreateInput = {
  visibility: 'private' | 'public';
  options: RoomOptions;
  icon?: RoomIcon;
  name?: string;
};

export type Identity = { icon?: RoomIcon; name?: string };

export type RoomSession = {
  store: StoreApi<RoomSessionState>;
  /** The server's clock now, for the screens' countdowns. */
  serverNow(): number;
  create(input: CreateInput): Promise<ActionResult>;
  join(key: RoomKey, identity?: Identity): Promise<ActionResult>;
  /** Comes back to the place kept on this phone, if any (after the app was closed). */
  restore(): Promise<void>;
  /** The kept room as it is now, without going in (the card on the quiz home). Null when there is none or it is gone. */
  peekSaved(): Promise<Room | 'offline' | null>;
  refresh(): Promise<void>;
  answer(position: number): Promise<void>;
  leave(): Promise<void>;
  /** The app went to the background: the others see this phone as offline, and it asks for nothing until `resume`. */
  pause(): void;
  /** The app is in front again. */
  resume(): void;
  start(): Promise<ActionResult>;
  rematch(): Promise<ActionResult>;
  updateOptions(options: RoomOptions): Promise<ActionResult>;
  updateMe(patch: Parameters<typeof roomApi.updateMe>[2]): Promise<ActionResult>;
  removeMember(seat: number): Promise<ActionResult>;
  closeRoom(): Promise<ActionResult>;
  /** Drops everything in memory and cancels every timer and socket. Storage is left alone. */
  dispose(): void;
};

/** How often the safety net asks for the room while nothing new comes (ours; the contract's 2 s start). */
export const SAFETY_LAG_MS = 2_000;
export const SAFETY_POLL_MS = 3_000;
/** How often a room that waits (the lobby, the results) is asked for while its channel is not live, and the channel tried again (ours). */
export const WAITING_POLL_MS = 5_000;
/** The answer is sent again this often while the network is down (ours). */
export const ANSWER_RETRY_MS = 700;
/** «إجابات الجميع» is asked for this many times, this far apart (ours). */
export const ANSWERS_TRIES = 4;
export const ANSWERS_RETRY_MS = 3_000;
/** The grace after a question's deadline (the contract, §5). */
export const ANSWER_GRACE_MS = 500;

const INITIAL_STATE: RoomSessionState = {
  phase: 'idle',
  room: null,
  me: null,
  goneReason: null,
  connection: 'reconnecting',
  lastResults: null,
  gameAnswers: null,
  socket: null,
  lastFailure: null,
};

/** Equal JSON means equal content: small, plain objects only. */
function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Keeps the old object when the new one has the same content, so selectors and memo see no change. */
function keepSame<T>(previous: T | undefined, next: T): T {
  return previous !== undefined && sameJson(previous, next) ? previous : next;
}

/** Structural sharing for a new room: unchanged members, question, options and results keep their identity. */
function shareStructure(previous: Room | null, next: Room): Room {
  if (previous === null) {
    return next;
  }
  const previousBySeat = new Map<number, RoomMember>(previous.members.map((member) => [member.seat, member]));
  const members = next.members.map((member) => keepSame(previousBySeat.get(member.seat), member));
  const sameMembers = members.length === previous.members.length && members.every((member, index) => member === previous.members[index]);
  const game = next.game === null ? null : { ...next.game };
  if (game !== null && previous.game !== null) {
    game.question = keepSame(previous.game.question, game.question);
    game.answeredSeats = keepSame(previous.game.answeredSeats, game.answeredSeats);
    game.reveal = game.reveal === null ? null : keepSame(previous.game.reveal ?? undefined, game.reveal);
  }
  return {
    ...next,
    options: keepSame(previous.options, next.options),
    members: sameMembers ? previous.members : members,
    game,
    results: next.results === null ? null : keepSame(previous.results ?? undefined, next.results),
  };
}

function questionKeyOf(room: Room | null): string | null {
  return room?.game ? `${room.game.number}:${room.game.questionIndex}:${room.game.startsAtMs}` : null;
}

/** The answer state of the question the view shows. The server's answer wins, except while a local tap is in flight or late. */
function mergeMe(
  previous: RoomMe | null,
  view: { seat: number; answerPosition: number | null; answerCorrect: boolean | null },
  key: string | null,
): RoomMe {
  if (previous !== null && previous.answerKey === key && (previous.answerState === 'sending' || previous.answerState === 'late')) {
    return { ...previous, seat: view.seat };
  }
  if (view.answerPosition !== null) {
    return { seat: view.seat, answerPosition: view.answerPosition, answerState: 'saved', answerKey: key, answerCorrect: view.answerCorrect };
  }
  if (previous !== null && previous.answerKey === key && previous.answerPosition !== null) {
    // This view was made before my answer reached the server: the answer stands.
    return { ...previous, seat: view.seat };
  }
  return { seat: view.seat, answerPosition: null, answerState: 'none', answerKey: key, answerCorrect: null };
}

/** Worth sending again until the deadline: no answer from the server, or a passing fault on its side. */
export function isPassing(failure: RoomFailure | null): boolean {
  return failure === 'offline' || failure === 'unknown' || failure === 'quiz_rooms_busy';
}

export function createRoomSession(deps: RoomSessionDeps): RoomSession {
  const api: RoomApi = deps.api ?? roomApi;
  const now = deps.now ?? Date.now;
  const kv = deps.kv ?? mmkvKeyValue;
  const clock = deps.clock ?? createServerClock({ now });
  const store = createStore<RoomSessionState>()(() => ({ ...INITIAL_STATE }));

  /** The place in a room, or null outside one. Everything below reads this, so a stale answer finds nothing to do. */
  let place: RoomPlace | null = null;
  let socket: SocketClient | null = null;
  let channelDisposers: (() => void)[] = [];
  let currentChannel: string | null = null;
  /** The server confirmed the channel on the socket that is open now: events reach this phone. */
  let live = false;
  let socketDisposers: (() => void)[] = [];
  let disconnectedSince: number | null = null;
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let resubscribeTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingJoin: Promise<ActionResult> | null = null;
  /** The app is in the background: no request and no timer, or the server would show this phone as back. */
  let paused = false;
  let awaySent: Promise<void> | null = null;

  function patch(next: Partial<RoomSessionState>): void {
    store.setState(next);
  }

  function inRoom(): boolean {
    return place !== null;
  }

  // ——— clock ———

  /** Runs a request that returns a room view and keeps its server time as a clock sample. */
  /** Requests that tell the server this phone is here. `pause` must have the last word after them. */
  const inFlight = new Set<Promise<unknown>>();
  function tracked<T>(request: Promise<T>): Promise<T> {
    inFlight.add(request);
    const done = () => void inFlight.delete(request);
    request.then(done, done);
    return request;
  }

  async function observed<T extends { room: Room }>(call: () => Promise<T>): Promise<T> {
    const sent = now();
    const view = await tracked(call());
    clock.observe(view.room.serverTimeMs, sent, now());
    return view;
  }

  // ——— timers ———

  function cancelPoll(): void {
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  }

  /** One timer at a time. It asks for the room, then again every few seconds while the same room (seq) stays. */
  function armPoll(delayMs: number, seqAtArm: number | null, everyMs: number = SAFETY_POLL_MS): void {
    cancelPoll();
    if (paused) {
      return;
    }
    pollTimer = setTimeout(() => {
      pollTimer = null;
      if (!inRoom() || (store.getState().room?.seq ?? null) !== seqAtArm) {
        return;
      }
      void refresh().finally(() => {
        // A refresh that brought a newer room, or a channel that came back, has set its own timer or needs none.
        if (inRoom() && pollTimer === null && (store.getState().room?.seq ?? null) === seqAtArm && !(live && isWaiting(store.getState().room))) {
          armPoll(everyMs, seqAtArm, everyMs);
        }
      });
    }, Math.max(0, delayMs));
  }

  /** A room in which nothing is timed: only an event changes it. */
  function isWaiting(room: Room | null): boolean {
    return room !== null && (room.status === 'lobby' || room.status === 'finished');
  }

  /** Whether events reach this phone. A waiting room starts or stops its own asking when that changes. */
  function setLive(next: boolean): void {
    if (live === next) {
      return;
    }
    live = next;
    const room = store.getState().room;
    if (room !== null && isWaiting(room)) {
      scheduleSafetyNet(room);
    }
  }

  /** The safety net (§5): 2 s after a question closes or a reveal's next time, with no newer room, ask for the room. */
  function scheduleSafetyNet(room: Room): void {
    const game = room.game;
    let due: number | null = null;
    if (room.status === 'question' && game !== null) {
      due = game.closesAtMs + ANSWER_GRACE_MS;
    } else if (room.status === 'reveal' && game !== null && game.nextAtMs !== null) {
      due = game.nextAtMs;
    }
    if (due === null) {
      // The lobby and the results only wait for events. Without a live channel they are asked for instead.
      if (live) {
        cancelPoll();
      } else {
        armPoll(WAITING_POLL_MS, room.seq, WAITING_POLL_MS);
      }
      return;
    }
    const delay = clock.localTimeOf(due + SAFETY_LAG_MS) - now();
    armPoll(delay, room.seq);
  }

  // ——— socket ———

  function disposeSocket(): void {
    for (const dispose of channelDisposers) {
      dispose();
    }
    channelDisposers = [];
    currentChannel = null;
    live = false;
    if (resubscribeTimer !== null) {
      clearTimeout(resubscribeTimer);
      resubscribeTimer = null;
    }
    for (const dispose of socketDisposers) {
      dispose();
    }
    socketDisposers = [];
    const current = socket;
    socket = null;
    current?.close();
  }

  function onConnection(state: SocketState): void {
    if (state === 'connected') {
      if (disconnectedSince !== null && now() - disconnectedSince >= LONG_AWAY_MS) {
        clock.reset();
      }
      disconnectedSince = null;
      patch({ connection: 'online' });
      return;
    }
    if (disconnectedSince === null) {
      disconnectedSince = now();
    }
    patch({ connection: 'reconnecting' });
    setLive(false);
  }

  function onRoomEvent(event: { event: string; data: unknown }): void {
    if (!inRoom()) {
      return;
    }
    const parsed: RoomEvent | null = parseRoomEvent(event.event, event.data);
    if (parsed === null) {
      return;
    }
    switch (parsed.kind) {
      case 'room':
        acceptRoom(parsed.room, null);
        return;
      case 'answered':
        applyAnswered(parsed.gameNumber, parsed.questionIndex, parsed.seats);
        return;
      case 'moved':
        void refresh();
        return;
      case 'closed':
        finish('closed');
        return;
    }
  }

  function subscribeChannel(channel: string): void {
    if (socket === null || channel === currentChannel) {
      return;
    }
    const previous = channelDisposers;
    const current = socket;
    const subscription = current.subscribe(channel, onRoomEvent);
    const subscribed = current.onSubscribed(channel, () => {
      if (channel === currentChannel) {
        setLive(true);
      }
      void refresh();
    });
    const refused = current.onSubscribeError(channel, () => {
      // Refused after the socket's own tries. The room may have moved or removed this phone (the refresh says so); if not, it
      // was the network, and the same channel is tried again.
      void refresh();
      if (channel !== currentChannel || socket !== current) {
        return;
      }
      setLive(false);
      if (resubscribeTimer !== null) {
        clearTimeout(resubscribeTimer);
      }
      resubscribeTimer = setTimeout(() => {
        resubscribeTimer = null;
        if (inRoom() && socket === current && currentChannel === channel) {
          for (const dispose of channelDisposers) {
            dispose();
          }
          channelDisposers = [];
          currentChannel = null;
          subscribeChannel(channel);
        }
      }, WAITING_POLL_MS);
    });
    channelDisposers = [subscription, subscribed, refused];
    currentChannel = channel;
    setLive(false);
    // The new channel is in place before the old one goes, so no event falls between them.
    for (const dispose of previous) {
      dispose();
    }
  }

  /** Dials the socket for the current place. Its channel is the one the place holds now (a room view may have moved it). */
  function startSocket(): void {
    const active = place;
    if (active === null) {
      return;
    }
    const { roomId, token } = active;
    const client = deps.createSocket(
      (socketId, channel) => tracked(api.socketAuth(roomId, token, { socketId, channelName: channel })),
      active.socketKey,
    );
    socket = client;
    socketDisposers = [client.onState(onConnection)];
    patch({ socket: client, connection: client.getState() === 'connected' ? 'online' : 'reconnecting' });
    client.connect();
    if (active.channel !== null) {
      subscribeChannel(active.channel);
    }
  }

  // ——— room state ———

  function persistPlace(): void {
    if (place !== null) {
      writePlace(kv, place);
    }
  }

  /**
   * Accepts a room only when its seq is higher than the one held (an equal or lower one changes nothing). `view` carries
   * my seat and answer when the room came from a request; a socket event leaves them as they are.
   */
  function acceptRoom(room: Room, view: RoomView['me'] | null): boolean {
    const current = store.getState().room;
    if (current !== null && room.seq <= current.seq) {
      const me = store.getState().me;
      if (view !== null && room.seq === current.seq && !sameJson(me, mergeMe(me, view, questionKeyOf(current)))) {
        patch({ me: mergeMe(me, view, questionKeyOf(current)) });
      }
      return false;
    }
    const next = shareStructure(current, room);
    const key = questionKeyOf(next);
    const previousMe = store.getState().me;
    let me: RoomMe | null = previousMe;
    if (view !== null) {
      me = mergeMe(previousMe, view, key);
    } else if (previousMe !== null && previousMe.answerKey !== key) {
      // A new question or game: the last one's answer and its correctness no longer apply.
      me = { ...previousMe, answerPosition: null, answerState: 'none', answerKey: key, answerCorrect: null };
    } else if (previousMe === null && place !== null && place.seat !== null) {
      // An event before the first reply (a place restored on a bad network): the seat is known from the kept place.
      me = { seat: place.seat, answerPosition: null, answerState: 'none', answerKey: key, answerCorrect: null };
    }
    patch({ room: next, me, lastResults: next.results ?? store.getState().lastResults, gameAnswers: next.status === 'finished' ? store.getState().gameAnswers : null });
    if (next.status === 'finished' && (current?.status !== 'finished' || current.game?.number !== next.game?.number)) {
      void loadGameAnswers();
    }
    if (place !== null) {
      const seat = me?.seat ?? place.seat;
      if (place.channel !== next.channel || place.seat !== seat) {
        // Changed in place: a request in flight compares the object to know it is still the same stay in the room.
        Object.assign(place, { channel: next.channel, seat });
        persistPlace();
      }
      subscribeChannel(next.channel);
    }
    scheduleSafetyNet(next);
    return true;
  }

  /** Everyone's answers, asked for once a game is over and kept after the room closes. A failure only leaves them out. */
  async function loadGameAnswers(): Promise<void> {
    const active = place;
    for (let tries = 0; tries < ANSWERS_TRIES; tries += 1) {
      if (tries > 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, ANSWERS_RETRY_MS));
      }
      const wanted = () => active !== null && place === active && !paused && store.getState().room?.status === 'finished';
      if (active === null || !wanted()) {
        return;
      }
      try {
        const answers = await api.getGameAnswers(active.roomId, active.token);
        // The room may have closed while they came: they still belong to the results on screen.
        if (store.getState().room?.id === active.roomId && store.getState().room?.game?.number === answers.gameNumber) {
          patch({ gameAnswers: answers });
        }
        return;
      } catch (error) {
        if (!isPassing(failureOf(error))) {
          return;
        }
      }
    }
  }

  function applyAnswered(gameNumber: number, questionIndex: number, seats: number[]): void {
    const room = store.getState().room;
    const game = room?.game;
    if (room === null || game === null || game === undefined) {
      return;
    }
    if (game.number !== gameNumber || game.questionIndex !== questionIndex) {
      return;
    }
    const merged = [...new Set([...game.answeredSeats, ...seats])].sort((a, b) => a - b);
    if (merged.length === game.answeredSeats.length) {
      return;
    }
    patch({ room: { ...room, game: { ...game, answeredSeats: merged } } });
  }

  /** Ends the room for this phone: the socket, the timers and the saved place go. `lastResults` stays. */
  function finish(reason: GoneReason): void {
    cancelPoll();
    disposeSocket();
    place = null;
    clearPlace(kv);
    patch({ phase: 'gone', goneReason: reason, socket: null, connection: 'reconnecting', lastFailure: null });
  }

  /** Maps a failed room request: a removal or a closed room ends the room here; the failure is returned for the caller. */
  function handleFailure(error: unknown): RoomFailure {
    const failure = failureOf(error) ?? 'unknown';
    patch({ lastFailure: failure });
    if (failure === 'quiz_room_removed' || failure === 'quiz_room_member_required') {
      finish('removed');
    } else if (failure === 'quiz_room_not_found') {
      finish('closed');
    }
    return failure;
  }

  async function refresh(): Promise<void> {
    const active = place;
    if (active === null || paused) {
      return;
    }
    try {
      const view = await observed(() => api.getRoom(active.roomId, active.token));
      if (place !== active) {
        return;
      }
      acceptRoom(view.room, view.me);
    } catch (error) {
      if (place === active) {
        handleFailure(error);
      }
    }
  }

  /** Three samples of the server's clock, taken at once, when a place starts (the contract's «3 quick samples»). */
  function takeClockSamples(): void {
    void refresh();
    void refresh();
  }

  function enter(joined: JoinedRoom, identityFallback: { icon: RoomIcon | null; name: string | null }): void {
    paused = false;
    place = {
      roomId: joined.room.id,
      token: joined.token,
      phoneId: phoneIdFor(kv),
      seat: joined.me.seat,
      channel: joined.room.channel,
      socketKey: joined.socketKey,
    };
    persistPlace();
    const member = joined.room.members.find((entry) => entry.seat === joined.me.seat);
    rememberIdentity(kv, {
      icon: member?.icon ?? identityFallback.icon,
      // A public room shows no typed names, so its null says nothing about the name to remember.
      name: member === undefined || joined.room.visibility === 'public' ? identityFallback.name : member.name,
    });
    patch({ phase: 'in', room: null, me: null, goneReason: null, lastResults: null, gameAnswers: null, lastFailure: null });
    acceptRoom(joined.room, joined.me);
    startSocket();
    takeClockSamples();
  }

  /** Runs a request for a joined room and applies its view. A failure ends the room when the server says so. */
  async function command(run: (active: RoomPlace) => Promise<RoomView>): Promise<ActionResult> {
    const active = place;
    if (active === null) {
      return { ok: false, failure: 'unknown' };
    }
    try {
      const view = await observed(() => run(active));
      if (place === active) {
        acceptRoom(view.room, view.me);
      }
      return { ok: true };
    } catch (error) {
      if (place !== active) {
        return { ok: false, failure: 'unknown' };
      }
      return { ok: false, failure: handleFailure(error) };
    }
  }

  // ——— answers ———

  async function answer(position: number): Promise<void> {
    const active = place;
    const state = store.getState();
    const room = state.room;
    const game = room?.game;
    if (active === null || room === null || game === null || game === undefined || room.status !== 'question' || state.me === null) {
      return;
    }
    const key = questionKeyOf(room);
    if (state.me.answerKey === key && state.me.answerPosition !== null) {
      return;
    }
    const body = { gameNumber: game.number, questionIndex: game.questionIndex, position };
    const deadline = game.closesAtMs + ANSWER_GRACE_MS;
    patch({ me: { ...state.me, answerPosition: position, answerState: 'sending', answerKey: key, answerCorrect: null } });

    const stillHere = () => place === active && store.getState().me?.answerKey === key;

    // The question is on screen a moment before it opens: a tap then is kept and sent when it does.
    const early = game.startsAtMs - clock.serverNow();
    if (early > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, early));
      if (!stillHere()) {
        return;
      }
    }

    for (;;) {
      try {
        const accepted = await api.answerRoom(active.roomId, active.token, body);
        if (stillHere()) {
          const me = store.getState().me as RoomMe;
          patch({ me: { ...me, answerPosition: accepted.position, answerState: 'saved', answerCorrect: accepted.correct } });
        }
        return;
      } catch (error) {
        if (!stillHere()) {
          return;
        }
        const failure = failureOf(error);
        if (isPassing(failure) && clock.serverNow() < deadline) {
          await new Promise<void>((resolve) => setTimeout(resolve, ANSWER_RETRY_MS));
          if (!stillHere()) {
            return;
          }
          continue;
        }
        if (failure === 'quiz_answer_closed' || isPassing(failure)) {
          const me = store.getState().me as RoomMe;
          patch({ me: { ...me, answerState: 'late' } });
          return;
        }
        handleFailure(error);
        if (stillHere()) {
          const me = store.getState().me as RoomMe;
          patch({ me: { ...me, answerState: 'failed' } });
        }
        return;
      }
    }
  }

  // ——— actions ———

  /** One join or create at a time: a second press gets the first one's result. */
  function once(run: () => Promise<ActionResult>): Promise<ActionResult> {
    pendingJoin ??= run().finally(() => {
      pendingJoin = null;
    });
    return pendingJoin;
  }

  async function enterWith(call: () => Promise<JoinedRoom>): Promise<ActionResult> {
    const remembered = rememberedIdentity(kv);
    patch({ phase: 'joining', lastFailure: null });
    try {
      enter(await observed(call), remembered);
      return { ok: true };
    } catch (error) {
      const failure = failureOf(error) ?? 'unknown';
      patch({ phase: 'idle', lastFailure: failure });
      return { ok: false, failure };
    }
  }

  /**
   * A place kept from before the app was closed still counts as being in a room. Null when it is free to go on: there is
   * none, or its room is gone (then it is forgotten).
   */
  async function refusedBySavedPlace(): Promise<ActionResult | null> {
    if (inRoom()) {
      return { ok: false, failure: 'already-in-room' };
    }
    const saved = await peekSaved();
    if (saved === null) {
      return null;
    }
    return { ok: false, failure: saved === 'offline' ? 'offline' : 'already-in-room' };
  }

  async function isHeldRoom(key: RoomKey, held: RoomPlace): Promise<boolean> {
    if ('roomId' in key) {
      return key.roomId === held.roomId;
    }
    try {
      const preview = await api.previewRoom(key, held.phoneId);
      return preview.kind === 'room' && preview.room.id === held.roomId;
    } catch {
      return false;
    }
  }

  function create(input: CreateInput): Promise<ActionResult> {
    return once(async () => {
      const refused = await refusedBySavedPlace();
      if (refused !== null) {
        return refused;
      }
      const remembered = rememberedIdentity(kv);
      return enterWith(() =>
        api.createRoom({
          visibility: input.visibility,
          options: input.options,
          icon: input.icon ?? remembered.icon ?? undefined,
          name: input.name ?? remembered.name ?? undefined,
          phoneId: phoneIdFor(kv, deps.makePhoneId),
        }),
      );
    });
  }

  function join(key: RoomKey, identity: Identity = {}): Promise<ActionResult> {
    return once(async () => {
      const held = place ?? readPlace(kv);
      const same = held !== null && (await isHeldRoom(key, held));
      if (same && inRoom()) {
        return { ok: true };
      }
      if (!same) {
        const refused = await refusedBySavedPlace();
        if (refused !== null) {
          return refused;
        }
      }
      const remembered = rememberedIdentity(kv);
      return enterWith(() =>
        api.joinRoom(key, {
          icon: identity.icon ?? remembered.icon ?? undefined,
          name: identity.name ?? remembered.name ?? undefined,
          phoneId: phoneIdFor(kv, deps.makePhoneId),
        }),
      );
    });
  }

  /** Asks about the kept place without going in: no socket and no timer. A room that is gone is forgotten. */
  async function peekSaved(): Promise<Room | 'offline' | null> {
    const saved = readPlace(kv);
    if (saved === null) {
      return null;
    }
    try {
      return (await observed(() => api.peekRoom(saved.roomId, saved.token))).room;
    } catch (error) {
      const failure = failureOf(error);
      if (failure === 'quiz_room_not_found' || failure === 'quiz_room_removed' || failure === 'quiz_room_member_required') {
        clearPlace(kv);
        return null;
      }
      return 'offline';
    }
  }

  async function restore(): Promise<void> {
    if (inRoom() || pendingJoin !== null) {
      return;
    }
    const saved = readPlace(kv);
    if (saved === null) {
      return;
    }
    paused = false;
    place = saved;
    patch({ phase: 'in', room: null, me: null, goneReason: null, lastResults: null, gameAnswers: null, lastFailure: null, connection: 'reconnecting' });
    try {
      const view = await observed(() => api.getRoom(saved.roomId, saved.token));
      if (place !== saved) {
        return;
      }
      acceptRoom(view.room, view.me);
      startSocket();
      takeClockSamples();
    } catch (error) {
      if (place !== saved) {
        return;
      }
      const failure = handleFailure(error);
      if (failure === 'offline' || failure === 'unknown') {
        // Keep the place: the socket and the safety net try again.
        startSocket();
        armPoll(SAFETY_POLL_MS, null);
      }
    }
  }

  async function leave(): Promise<void> {
    const active = place ?? readPlace(kv);
    if (active === null) {
      return;
    }
    // The phone leaves at once; the server is told as well, but a failure there changes nothing here.
    finish('left');
    try {
      await api.leaveRoom(active.roomId, active.token);
    } catch {
      // Best effort: the server drops the seat when the phone stops answering.
    }
  }

  function pause(): void {
    const active = place;
    if (active === null || paused) {
      return;
    }
    paused = true;
    cancelPoll();
    if (resubscribeTimer !== null) {
      clearTimeout(resubscribeTimer);
      resubscribeTimer = null;
    }
    // The socket first: while it is open the server would count this phone as here.
    socket?.suspend();
    const sendAway = () => api.awayFromRoom(active.roomId, active.token).catch(() => undefined);
    const first = sendAway();
    // A request already on its way («أنا جاهز», then straight out of the app) could arrive after «away» and undo it.
    awaySent =
      inFlight.size === 0
        ? first
        : Promise.allSettled([first, ...inFlight]).then(async () => {
            if (paused && place === active) {
              await sendAway();
            }
          });
  }

  function resume(): void {
    if (!paused) {
      return;
    }
    paused = false;
    const sent = awaySent;
    awaySent = null;
    if (place === null) {
      return;
    }
    socket?.reconnectNow();
    void refresh();
    // «Away» may still be on its way, and would arrive after this return: ask once more behind it.
    void sent?.then(() => refresh());
    const room = store.getState().room;
    if (room !== null) {
      scheduleSafetyNet(room);
      if (room.status === 'finished' && store.getState().gameAnswers === null) {
        void loadGameAnswers();
      }
    }
  }

  function dispose(): void {
    paused = false;
    cancelPoll();
    disposeSocket();
    place = null;
    pendingJoin = null;
    store.setState({ ...INITIAL_STATE });
  }

  return {
    store,
    serverNow: () => clock.serverNow(),
    create,
    join,
    restore,
    peekSaved,
    refresh,
    answer,
    leave,
    pause,
    resume,
    start: () => command((active) => api.startGame(active.roomId, active.token)),
    rematch: () => command((active) => api.rematch(active.roomId, active.token)),
    updateOptions: (options) => command((active) => api.updateOptions(active.roomId, active.token, options)),
    updateMe: (changes) => command((active) => api.updateMe(active.roomId, active.token, changes)),
    removeMember: (seat) => command((active) => api.removeMember(active.roomId, active.token, seat)),
    closeRoom: async () => {
      const active = place;
      if (active === null) {
        return { ok: false, failure: 'unknown' };
      }
      try {
        await api.closeRoom(active.roomId, active.token);
      } catch (error) {
        return { ok: false, failure: handleFailure(error) };
      }
      finish('closed');
      return { ok: true };
    },
    dispose,
  };
}
