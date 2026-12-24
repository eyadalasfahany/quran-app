import { createChallengeSession, type ChallengeApi } from './challenge-session';
import { parseChallengeAttemptView } from './parse';
import { RoomError } from './room-error';
import { readPlace } from './local-store';
import { START_MS, questionWire } from './__fixtures__/room-wire';
import type { KeyValue } from './local-store';
import type { ChallengeAttemptView } from './types';
import { storageKeys } from '@/core/storage/mmkv';

function memoryKv(): KeyValue & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getString: (k) => map.get(k), set: (k, v) => void map.set(k, v), remove: (k) => void map.delete(k) };
}

function attemptWire(status: string, extra: Record<string, unknown> = {}, attempt: Record<string, unknown> = {}) {
  return {
    token: null,
    server_time_ms: START_MS,
    challenge: { id: 'ch-1', code: '123456', invite_key: 'b'.repeat(32), host: { icon: 'star', name: null }, player_count: 2, player_limit: 10, question_count: 10, seconds: 10, expires_at_ms: START_MS + 7 * 86_400_000 },
    attempt: {
      seat: 1,
      status,
      score: 0,
      answer_ms: 0,
      question_index: 0,
      starts_at_ms: START_MS,
      closes_at_ms: START_MS + 11_000,
      question: status === 'question' ? questionWire(0) : null,
      reveal: null,
      ...attempt,
    },
    ranking: null,
    ...extra,
  };
}

function view(wire: Record<string, unknown>): ChallengeAttemptView {
  const parsed = parseChallengeAttemptView(wire);
  if (parsed === null) {
    throw new Error('fixture does not parse');
  }
  return parsed;
}

async function flush(): Promise<void> {
  for (let step = 0; step < 12; step += 1) {
    await Promise.resolve();
  }
}

function setup() {
  jest.useFakeTimers({ now: START_MS });
  const api = {
    createChallenge: jest.fn(async () => view({ ...attemptWire('ready'), token: 'FIXTURE-challenge-token' })),
    joinChallenge: jest.fn(async () => view({ ...attemptWire('ready'), token: 'FIXTURE-challenge-token' })),
    getChallenge: jest.fn(async () => view(attemptWire('question'))),
    nextChallengeQuestion: jest.fn(async () => view(attemptWire('question'))),
    answerChallenge: jest.fn(async () => view(attemptWire('reveal', {}, { reveal: { right_position: 1, position: 1, correct: true } }))),
  };
  const kv = memoryKv();
  const session = createChallengeSession({ api: api as unknown as ChallengeApi, now: () => Date.now(), kv, makePhoneId: () => 'phone-fixture-2' });
  return { api, kv, session };
}

afterEach(() => {
  jest.useRealTimers();
});

describe('challenge session', () => {
  it('create starts the attempt at once and keeps the token', async () => {
    const { api, kv, session } = setup();

    const result = await session.create({ name: 'FIXTURE name' });

    expect(result).toEqual({ ok: true });
    expect(api.createChallenge).toHaveBeenCalledWith({ icon: undefined, name: 'FIXTURE name', phoneId: 'phone-fixture-2' });
    expect(session.store.getState()).toMatchObject({ phase: 'in' });
    expect(session.store.getState().view?.attempt.status).toBe('ready');
    expect(JSON.parse(kv.map.get(storageKeys.quizRooms.challenge) ?? '{}')).toEqual({ challengeId: 'ch-1', token: 'FIXTURE-challenge-token' });
  });

  it('join sends the code and remembers the name for next time', async () => {
    const { api, kv, session } = setup();

    const result = await session.join({ code: '123456' }, { name: 'FIXTURE name' });

    expect(result).toEqual({ ok: true });
    expect(api.joinChallenge).toHaveBeenCalledWith({ code: '123456' }, { icon: undefined, name: 'FIXTURE name', phoneId: 'phone-fixture-2' });
    expect(kv.map.get(storageKeys.quizRooms.lastName)).toBe('FIXTURE name');
  });

  it('next returns the question already started, and the attempt shows it', async () => {
    const { session } = setup();
    await session.create();

    const result = await session.next();

    expect(result).toEqual({ ok: true });
    expect(session.store.getState().view?.attempt.status).toBe('question');
  });

  it('answer(null) sends null when the time ran out', async () => {
    const { api, session } = setup();
    await session.create();
    await session.next();

    await session.answer(null);

    expect(api.answerChallenge).toHaveBeenCalledWith('ch-1', 'FIXTURE-challenge-token', { questionIndex: 0, position: null });
    expect(session.store.getState().view?.attempt.status).toBe('reveal');
    expect(session.store.getState().answerState).toBe('saved');
  });

  it('a second answer to the same question does nothing', async () => {
    const { api, session } = setup();
    await session.create();
    await session.next();
    await session.answer(1);

    await session.answer(0);

    expect(api.answerChallenge).toHaveBeenCalledTimes(1);
  });

  it('retries a network failure with the same body until the deadline', async () => {
    const { api, session } = setup();
    await session.create();
    await session.next();
    api.answerChallenge.mockRejectedValueOnce(new RoomError('offline'));

    const pending = session.answer(2);
    await flush();
    jest.advanceTimersByTime(700);
    await flush();
    await pending;

    expect(api.answerChallenge).toHaveBeenCalledTimes(2);
    expect(api.answerChallenge.mock.calls[1]).toEqual(['ch-1', 'FIXTURE-challenge-token', { questionIndex: 0, position: 2 }]);
  });

  it('answer after the server closed the question marks it late and asks for the attempt', async () => {
    const { api, session } = setup();
    await session.create();
    await session.next();
    api.answerChallenge.mockRejectedValueOnce(new RoomError('quiz_answer_closed'));

    await session.answer(0);

    expect(session.store.getState().answerState).toBe('late');
    expect(api.getChallenge).toHaveBeenCalled();
  });

  it('resume returns to the saved attempt after a restart', async () => {
    const { api, kv, session } = setup();
    await session.create();
    session.dispose();

    const again = createChallengeSession({ api: api as unknown as ChallengeApi, now: () => Date.now(), kv, makePhoneId: () => 'unused' });
    await again.resume();

    expect(api.getChallenge).toHaveBeenCalledWith('ch-1', 'FIXTURE-challenge-token');
    expect(again.store.getState()).toMatchObject({ phase: 'in' });
  });

  it('resume forgets an attempt the server no longer has', async () => {
    const { api, kv, session } = setup();
    await session.create();
    session.dispose();
    api.getChallenge.mockRejectedValueOnce(new RoomError('quiz_challenge_not_found'));

    const again = createChallengeSession({ api: api as unknown as ChallengeApi, now: () => Date.now(), kv, makePhoneId: () => 'unused' });
    await again.resume();

    expect(again.store.getState().phase).toBe('gone');
    expect(kv.map.has(storageKeys.quizRooms.challenge)).toBe(false);
  });

  it('shows the ranking once the attempt is finished', async () => {
    const { api, session } = setup();
    await session.create();
    api.nextChallengeQuestion.mockResolvedValueOnce(
      view({ ...attemptWire('finished'), ranking: [{ rank: 1, seat: 1, icon: 'star', name: null, team: null, score: 7, answer_ms: 9000 }] }),
    );

    await session.next();

    expect(session.store.getState().view?.ranking?.[0]?.score).toBe(7);
  });

  it('a failed create returns its code and leaves the session idle', async () => {
    const { api, session } = setup();
    api.createChallenge.mockRejectedValueOnce(new RoomError('too_many_requests'));

    const result = await session.create();

    expect(result).toEqual({ ok: false, failure: 'too_many_requests' });
    expect(session.store.getState().phase).toBe('idle');
  });

  it('keeps no timer once the attempt is forgotten', async () => {
    const { session, kv } = setup();
    await session.create();
    session.forget();
    expect(readPlace(kv)).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('a tap just before the question opens is kept, and sent when it opens', async () => {
    const { api, session } = setup();
    api.createChallenge.mockResolvedValueOnce(view({ ...attemptWire('question', {}, { starts_at_ms: START_MS + 700 }), token: 'FIXTURE-challenge-token' }));
    await session.create({});
    void session.answer(1);
    await flush();
    expect(session.store.getState()).toMatchObject({ answerPosition: 1, answerState: 'sending' });
    expect(api.answerChallenge).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(700);
    expect(api.answerChallenge).toHaveBeenCalledTimes(1);
  });

  it('a place that could not be reached is tried again by the next resume', async () => {
    const first = setup();
    await first.session.create({});
    const api = { ...first.api, getChallenge: jest.fn(async () => view(attemptWire('question'))) };
    api.getChallenge.mockRejectedValueOnce(new RoomError('offline'));
    const session = createChallengeSession({ api: api as unknown as ChallengeApi, now: () => Date.now(), kv: first.kv, makePhoneId: () => 'phone-fixture-2' });
    await session.resume();
    expect(session.store.getState().view).toBeNull();
    await session.resume();
    expect(session.store.getState().view?.challenge.id).toBe('ch-1');
  });
});
