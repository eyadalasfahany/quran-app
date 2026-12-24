import { storageKeys } from '@/core/storage/mmkv';
import { createStore, type StoreApi } from 'zustand/vanilla';

import * as roomApi from './api';
import { mmkvKeyValue, phoneIdFor, rememberedIdentity, rememberIdentity, type KeyValue } from './local-store';
import { failureOf } from './room-error';
import { ANSWER_GRACE_MS, ANSWER_RETRY_MS, isPassing } from './room-session';
import { createServerClock, type ServerClock } from './server-clock';
import type { ChallengeAttemptView, RoomFailure, RoomIcon } from './types';

/**
 * «تحدَّ صديقك»: one person's attempt at a shared set of questions. There is no socket: the phone asks and answers.
 * Same rules as the room session where they apply (the server's clock, retries until the deadline, one place kept).
 */

export type ChallengePhase = 'idle' | 'joining' | 'in' | 'gone';
export type ChallengeAnswerState = 'none' | 'sending' | 'saved' | 'late' | 'failed';

export type ChallengeSessionState = {
  phase: ChallengePhase;
  view: ChallengeAttemptView | null;
  answerState: ChallengeAnswerState;
  /** The option tapped for the question on screen, or null. */
  answerPosition: number | null;
  lastFailure: RoomFailure | null;
};

export type ChallengeActionResult = { ok: true } | { ok: false; failure: RoomFailure };

export type ChallengeApi = Pick<
  typeof roomApi,
  'createChallenge' | 'joinChallenge' | 'getChallenge' | 'nextChallengeQuestion' | 'answerChallenge'
>;

export type ChallengeSessionDeps = {
  api?: ChallengeApi;
  now?: () => number;
  kv?: KeyValue;
  makePhoneId?: () => string;
  clock?: ServerClock;
};

type Place = { challengeId: string; token: string };

const INITIAL: ChallengeSessionState = { phase: 'idle', view: null, answerState: 'none', answerPosition: null, lastFailure: null };

export type ChallengeSession = {
  store: StoreApi<ChallengeSessionState>;
  serverNow(): number;
  create(identity?: { icon?: RoomIcon; name?: string }): Promise<ChallengeActionResult>;
  join(key: { code: string } | { inviteKey: string }, identity?: { icon?: RoomIcon; name?: string }): Promise<ChallengeActionResult>;
  /** Comes back to the attempt kept on this phone. A challenge the server no longer has is forgotten. */
  resume(): Promise<void>;
  refresh(): Promise<void>;
  /** The next question, started. A repeated call returns the question already started. */
  next(): Promise<ChallengeActionResult>;
  /** `null` when the time ran out. A second answer to the same question changes nothing. */
  answer(position: number | null): Promise<void>;
  /** Forgets the attempt on this phone. The server keeps its record. */
  forget(): void;
  dispose(): void;
};

function savePlace(kv: KeyValue, place: Place): void {
  kv.set(storageKeys.quizRooms.challenge, JSON.stringify(place));
}

function readSavedPlace(kv: KeyValue): Place | null {
  const raw = kv.getString(storageKeys.quizRooms.challenge);
  if (raw === undefined) {
    return null;
  }
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    return typeof value.challengeId === 'string' && typeof value.token === 'string'
      ? { challengeId: value.challengeId, token: value.token }
      : null;
  } catch {
    return null;
  }
}

export function createChallengeSession(deps: ChallengeSessionDeps = {}): ChallengeSession {
  const api: ChallengeApi = deps.api ?? roomApi;
  const now = deps.now ?? Date.now;
  const kv = deps.kv ?? mmkvKeyValue;
  const clock = deps.clock ?? createServerClock({ now });
  const store = createStore<ChallengeSessionState>()(() => ({ ...INITIAL }));
  let place: Place | null = null;
  let pendingStart: Promise<ChallengeActionResult> | null = null;

  async function observed(call: () => Promise<ChallengeAttemptView>): Promise<ChallengeAttemptView> {
    const sent = now();
    const view = await call();
    clock.observe(view.serverTimeMs, sent, now());
    return view;
  }

  function forget(): void {
    place = null;
    kv.remove(storageKeys.quizRooms.challenge);
    store.setState({ phase: 'gone', view: null, answerState: 'none', answerPosition: null });
  }

  function fail(error: unknown): RoomFailure {
    const failure = failureOf(error) ?? 'unknown';
    store.setState({ lastFailure: failure });
    if (failure === 'quiz_challenge_not_found') {
      forget();
    }
    return failure;
  }

  /** Takes a view from the server. A token comes only from create and join; later views keep the held one. */
  function accept(view: ChallengeAttemptView, token: string | null): void {
    const held = token ?? place?.token ?? null;
    if (held !== null) {
      // The same object while it is the same attempt: a request in flight compares it.
      if (place === null || place.challengeId !== view.challenge.id || place.token !== held) {
        place = { challengeId: view.challenge.id, token: held };
        savePlace(kv, place);
      }
    }
    const before = store.getState().view;
    const sameQuestion = before?.challenge.id === view.challenge.id && before.attempt.startsAtMs === view.attempt.startsAtMs;
    store.setState({ view, phase: 'in', lastFailure: null, ...(sameQuestion ? null : { answerState: 'none', answerPosition: null }) });
  }

  async function start(run: (phoneId: string) => Promise<ChallengeAttemptView>): Promise<ChallengeActionResult> {
    if (pendingStart !== null) {
      return pendingStart;
    }
    store.setState({ phase: 'joining', lastFailure: null });
    pendingStart = (async (): Promise<ChallengeActionResult> => {
      try {
        const view = await observed(() => run(phoneIdFor(kv, deps.makePhoneId)));
        accept(view, view.token);
        return { ok: true };
      } catch (error) {
        const failure = failureOf(error) ?? 'unknown';
        store.setState({ phase: place === null ? 'idle' : 'in', lastFailure: failure });
        return { ok: false, failure };
      } finally {
        pendingStart = null;
      }
    })();
    return pendingStart;
  }

  async function act(run: (active: Place) => Promise<ChallengeAttemptView>): Promise<ChallengeActionResult> {
    const active = place;
    if (active === null) {
      return { ok: false, failure: 'unknown' };
    }
    try {
      const view = await observed(() => run(active));
      if (place === active) {
        accept(view, null);
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, failure: fail(error) };
    }
  }

  async function refreshPlace(active: Place): Promise<void> {
    try {
      const view = await observed(() => api.getChallenge(active.challengeId, active.token));
      if (place === active) {
        accept(view, null);
      }
    } catch (error) {
      if (place === active) {
        fail(error);
      }
    }
  }

  function identityOf(identity: { icon?: RoomIcon; name?: string }) {
    const remembered = rememberedIdentity(kv);
    const icon = identity.icon ?? remembered.icon ?? undefined;
    const name = identity.name ?? remembered.name ?? undefined;
    return { icon, name, remember: () => rememberIdentity(kv, { icon: icon ?? null, name: name ?? null }) };
  }

  return {
    store,

    serverNow: () => clock.serverNow(),

    create(identity = {}) {
      const who = identityOf(identity);
      return start(async (phoneId) => {
        const view = await api.createChallenge({ icon: who.icon, name: who.name, phoneId });
        who.remember();
        return view;
      });
    },

    join(key, identity = {}) {
      const who = identityOf(identity);
      return start(async (phoneId) => {
        const view = await api.joinChallenge(key, { icon: who.icon, name: who.name, phoneId });
        who.remember();
        return view;
      });
    },

    async resume() {
      if (place !== null || store.getState().phase !== 'idle') {
        return;
      }
      const saved = readSavedPlace(kv);
      if (saved === null) {
        return;
      }
      place = saved;
      await refreshPlace(saved);
      if (store.getState().view === null) {
        place = null; // Offline: the place stays saved, and the next resume tries again.
      }
    },

    async refresh() {
      const active = place;
      if (active !== null) {
        await refreshPlace(active);
      }
    },

    next() {
      return act((active) => api.nextChallengeQuestion(active.challengeId, active.token));
    },

    async answer(position) {
      const active = place;
      const view = store.getState().view;
      if (active === null || view === null || view.attempt.status !== 'question' || view.attempt.reveal !== null) {
        return;
      }
      if (store.getState().answerState !== 'none') {
        return;
      }
      const { questionIndex, closesAtMs } = view.attempt;
      const deadline = closesAtMs + ANSWER_GRACE_MS;
      const stillHere = () => place === active && store.getState().view?.attempt.questionIndex === questionIndex;
      store.setState({ answerState: 'sending', answerPosition: position });

      // A tap in the moment before the question opens is kept and sent when it does.
      const early = view.attempt.startsAtMs - clock.serverNow();
      if (early > 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, early));
        if (!stillHere()) {
          return;
        }
      }

      for (;;) {
        try {
          const answered = await api.answerChallenge(active.challengeId, active.token, { questionIndex, position });
          if (stillHere()) {
            accept(answered, null);
            store.setState({ answerState: 'saved' });
          }
          return;
        } catch (error) {
          if (!stillHere()) {
            return;
          }
          const failure = failureOf(error);
          if (isPassing(failure) && clock.serverNow() < deadline) {
            await new Promise<void>((resolve) => setTimeout(resolve, ANSWER_RETRY_MS));
            continue;
          }
          if (failure === 'quiz_answer_closed' || isPassing(failure)) {
            // The server's time is up: show the answer as late, then ask for the attempt as it is now.
            store.setState({ answerState: 'late' });
            await refreshPlace(active);
            return;
          }
          fail(error);
          store.setState({ answerState: 'failed' });
          return;
        }
      }
    },

    forget,

    dispose() {
      place = null;
      pendingStart = null;
      store.setState({ ...INITIAL });
    },
  };
}
