import { parseRoomEvent, parseRoom, parseRoomView, parsePreviewResult, parseChallengeAttemptView } from './parse';
import { memberWire, questionWire, roomWire, START_MS, viewWire } from './__fixtures__/room-wire';

describe('parseRoom', () => {
  it('turns a snake_case room into camelCase types', () => {
    const room = parseRoom(roomWire({ visibility: 'public', code: null }));
    expect(room).toMatchObject({
      id: 'room-1',
      seq: 1,
      serverTimeMs: START_MS,
      visibility: 'public',
      code: null,
      inviteKey: 'a'.repeat(32),
      hostSeat: 1,
      options: { questionCount: 5, memberLimit: 10, mode: 'timed', seconds: 10 },
    });
    expect(room?.members[0]).toEqual({ seat: 1, icon: 'crescent', name: null, team: null, ready: false, online: true, score: 0, answerMs: 0 });
  });

  it.each([
    ['an unknown icon', roomWire({ members: [memberWire(1, { icon: 'dragon' })] })],
    ['an unknown status', roomWire({ status: 'paused' })],
    ['an unknown mode', roomWire({ options: { ...(roomWire().options as object), mode: 'casual' } })],
    ['a missing seq', (() => { const wire = roomWire(); delete (wire as Record<string, unknown>).seq; return wire; })()],
    ['a seconds value outside 10/15/20/30', roomWire({ options: { ...(roomWire().options as object), seconds: 12 } })],
    ['a question with a text that is not a string', roomWire({ status: 'question', game: { number: 1, question_index: 0, question_count: 5, starts_at_ms: 1, closes_at_ms: 2, next_at_ms: null, question: { ...questionWire(0), text: 7 }, answered_seats: [], reveal: null } })],
  ])('returns null for %s', (_name, wire) => {
    expect(parseRoom(wire)).toBeNull();
  });

  it('never throws on anything', () => {
    for (const value of [null, undefined, 3, 'x', [], {}, { room: 1 }]) {
      expect(() => parseRoomView(value)).not.toThrow();
      expect(parseRoomView(value)).toBeNull();
    }
  });
});

describe('parseRoomView', () => {
  it('reads my seat, my answer and its correctness', () => {
    const view = parseRoomView(viewWire(roomWire(), { seat: 2, answer_position: 1, answer_correct: true }));
    expect(view?.me).toEqual({ seat: 2, answerPosition: 1, answerCorrect: true });
  });

  it('treats a missing answer_correct as null, and rejects a wrong type', () => {
    const missing = viewWire(roomWire());
    delete (missing.me as Record<string, unknown>).answer_correct;
    expect(parseRoomView(missing)?.me.answerCorrect).toBeNull();
    expect(parseRoomView(viewWire(roomWire(), { answer_correct: 'yes' }))).toBeNull();
  });
});

describe('parseRoomEvent', () => {
  it('parses each known event', () => {
    expect(parseRoomEvent('room', roomWire())?.kind).toBe('room');
    expect(parseRoomEvent('answered', { game_number: 1, question_index: 0, seats: [1, 2] })).toEqual({
      kind: 'answered',
      gameNumber: 1,
      questionIndex: 0,
      seats: [1, 2],
    });
    expect(parseRoomEvent('moved', {})).toEqual({ kind: 'moved' });
    expect(parseRoomEvent('closed', { reason: 'idle' })).toEqual({ kind: 'closed', reason: 'idle' });
  });

  it('returns null for an unknown event, a malformed one, or a bad reason', () => {
    expect(parseRoomEvent('pong', {})).toBeNull();
    expect(parseRoomEvent('answered', { game_number: 'one' })).toBeNull();
    expect(parseRoomEvent('closed', { reason: 'bored' })).toBeNull();
    expect(parseRoomEvent('room', 'not json object')).toBeNull();
  });

  it('never throws', () => {
    expect(() => parseRoomEvent('room', undefined)).not.toThrow();
    expect(() => parseRoomEvent('closed', null)).not.toThrow();
  });
});

describe('parsePreviewResult', () => {
  it('accepts a room or a challenge, and refuses both or neither', () => {
    const room = { id: 'room-1', visibility: 'private', host: { icon: 'star', name: null }, member_count: 1, member_limit: 10, taken_icons: ['star'], state: 'open', options: { mode: 'timed', teams: false, seconds: 10, question_count: 5, member_limit: 10, categories: [], difficulty: 'mixed' } };
    expect(parsePreviewResult({ kind: 'room', room, challenge: null })?.kind).toBe('room');
    expect(parsePreviewResult({ kind: 'room', room, challenge: {} })).toBeNull();
    expect(parsePreviewResult({ kind: 'nothing' })).toBeNull();
  });
});

describe('parseChallengeAttemptView', () => {
  it('reads an attempt with its question', () => {
    const view = parseChallengeAttemptView({
      token: null,
      server_time_ms: START_MS,
      challenge: { id: 'ch-1', code: '123456', invite_key: 'b'.repeat(32), host: { icon: 'star', name: null }, player_count: 2, player_limit: 10, question_count: 10, seconds: 10, expires_at_ms: START_MS + 1000 },
      attempt: { seat: 1, status: 'question', score: 0, answer_ms: 0, question_index: 0, starts_at_ms: START_MS, closes_at_ms: START_MS + 10_000, question: questionWire(0), reveal: null },
      ranking: null,
    });
    expect(view?.attempt).toMatchObject({ status: 'question', questionIndex: 0, closesAtMs: START_MS + 10_000 });
    expect(view?.challenge.inviteKey).toBe('b'.repeat(32));
  });
});
