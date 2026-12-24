import { createStore } from 'zustand/vanilla';

import type { ChallengeSessionState } from './challenge-session';
import { parseGameAnswers, parseRoomView } from './parse';
import { createRightAnswerSaver } from './right-answers';
import type { RoomSessionState } from './room-session';
import { attemptView, must } from './__fixtures__/screen-harness';
import { gameWire, questionWire, roomWire, viewWire } from './__fixtures__/room-wire';

const reveal = (position: number | null, correct: boolean) => ({
  right_position: 1,
  answers: [
    { seat: 1, position, correct, scored: correct, answer_ms: 900 },
    { seat: 2, position: 1, correct: true, scored: true, answer_ms: 500 },
  ],
});
const state = (game: Record<string, unknown>, gameAnswers: unknown = null) => {
  const { room, me } = must(parseRoomView(viewWire(roomWire({ status: 'reveal', game }))));
  return { room, me, gameAnswers } as unknown as RoomSessionState;
};

describe('the saver of right answers', () => {
  const save = jest.fn();
  const watch = () => {
    const store = createStore<RoomSessionState>(() => ({ room: null, me: null, gameAnswers: null }) as unknown as RoomSessionState);
    createRightAnswerSaver(save).watchRoom(store);
    return store;
  };
  beforeEach(() => save.mockReset());

  it('saves my right answer once, however often the reveal is seen', () => {
    const store = watch();
    store.setState(state(gameWire(1, 0, { reveal: reveal(1, true) })));
    store.setState(state(gameWire(1, 0, { reveal: reveal(1, true) })));
    expect(save.mock.calls).toEqual([[{ id: 'room:room-1:1:0', questionKey: 'fixture-q-0', category: 'fixture-category', climbId: null, chosen: 1, correct: true }]]);
  });

  it('saves nothing for a wrong answer or none, or for another player’s', () => {
    const store = watch();
    store.setState(state(gameWire(1, 0, { reveal: reveal(0, false) })));
    store.setState(state(gameWire(1, 1, { reveal: reveal(null, false) })));
    expect(save).not.toHaveBeenCalled();
  });

  it('makes up a reveal this phone missed from everyone’s answers, and counts a new round apart', () => {
    const store = watch();
    const answers = must(parseGameAnswers({ game_number: 1, questions: [0, 1].map((index) => ({ question_index: index, question: questionWire(index), reveal: reveal(1, true) })) }));
    store.setState(state(gameWire(1, 1, { reveal: reveal(1, true) })));
    store.setState(state(gameWire(1, 1, { reveal: reveal(1, true) }), answers));
    store.setState(state(gameWire(2, 0, { reveal: reveal(1, true) })));
    expect(save.mock.calls.map(([input]) => input.id)).toEqual(['room:room-1:1:1', 'room:room-1:1:0', 'room:room-1:2:0']);
  });

  it('a failed save never stops the game', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    save.mockImplementationOnce(() => {
      throw new Error('disk');
    });
    expect(() => watch().setState(state(gameWire(1, 0, { reveal: reveal(1, true) })))).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('saves a challenge’s right answer once', () => {
    const store = createStore<ChallengeSessionState>(() => ({ view: null }) as unknown as ChallengeSessionState);
    createRightAnswerSaver(save).watchChallenge(store);
    const right = attemptView({ status: 'reveal', reveal: { right_position: 1, position: 1, correct: true, answer_ms: 700 } });
    store.setState({ view: right });
    store.setState({ view: attemptView({ status: 'reveal', question_index: 1, reveal: { right_position: 1, position: 0, correct: false, answer_ms: 700 } }) });
    store.setState({ view: right });
    expect(save.mock.calls.map(([input]) => input.id)).toEqual(['challenge:ch-1:0']);
  });
});
