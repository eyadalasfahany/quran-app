import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';

import { attemptView, pass, startServer, stopServer } from '../data/__fixtures__/screen-harness';
import { questionWire } from '../data/__fixtures__/room-wire';
import { getChallengeSession } from '../data/instance';
import { RoomError } from '../data/room-error';
import { ChallengeScreen } from './ChallengeScreen';

jest.mock('../data/api');
jest.mock('../hooks/useRoomCategories', () => ({ useRoomCategories: () => [] }));
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useIsFocused: () => true,
  useFocusEffect: () => undefined,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) }));

let mockParams: Record<string, string> = {};
const HIDDEN = { includeHiddenElements: true } as const;
const reveal = (correct: boolean) => ({ right_position: 1, position: correct ? 1 : 0, correct });

describe('ChallengeScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockParams = {};
  });
  afterEach(async () => {
    await stopServer();
    jest.useRealTimers();
  });

  async function joined(attempt: Record<string, unknown> = {}) {
    mockParams = { code: '730528' };
    const server = startServer();
    server.api.joinChallenge.mockResolvedValue(attemptView(attempt));
    await renderUi(<ChallengeScreen />);
    await pass(0);
    return server;
  }

  it('is played from «ابدأ» to the ranking, with a countdown under every question', async () => {
    const server = await joined({ status: 'ready' });
    server.api.nextChallengeQuestion.mockImplementation(async () => attemptView());
    await fireEvent.press(screen.getByTestId('challenge-start'));
    await pass(700);
    expect(screen.getAllByTestId(/timer(-ring)?$/, HIDDEN).length).toBeGreaterThan(0);

    server.api.answerChallenge.mockImplementation(async () => attemptView({ status: 'reveal', score: 1, question: questionWire(0), reveal: reveal(true) }));
    await fireEvent.press(screen.getByText('FIXTURE option 1'));
    await pass(0);
    expect(server.api.answerChallenge.mock.calls[0]?.[2]).toEqual({ questionIndex: 0, position: 1 });
    expect(screen.getByText('أحسنت')).toBeTruthy();
    // The next question comes only when it is asked for.
    await pass(20_000);
    expect(server.api.nextChallengeQuestion).toHaveBeenCalledTimes(1);

    server.api.nextChallengeQuestion.mockImplementation(async () => attemptView({ question_index: 9, question: questionWire(9) }));
    await fireEvent.press(screen.getByTestId('challenge-next'));
    await pass(700);
    server.api.answerChallenge.mockImplementation(async () =>
      attemptView(
        { status: 'finished', score: 2, question_index: 9, question: questionWire(9), reveal: reveal(true) },
        { ranking: [{ rank: 1, seat: 2, icon: 'star', name: null, score: 2, answer_ms: 9_000 }] },
      ),
    );
    await fireEvent.press(screen.getByText('FIXTURE option 1'));
    await pass(0);
    await fireEvent.press(screen.getByTestId('challenge-next'));
    expect(screen.getByTestId('challenge-ranking')).toBeTruthy();
    expect(screen.getByLabelText('7 3 0 5 2 8')).toBeTruthy();
  });

  it('time that runs out sends «no answer» once and shows the right one', async () => {
    const server = await joined();
    server.api.answerChallenge.mockImplementation(async () => attemptView({ status: 'reveal', question: questionWire(0), reveal: { right_position: 1, position: null, correct: false } }));
    await pass(11_000);
    expect(server.api.answerChallenge).toHaveBeenCalledTimes(1);
    expect(server.api.answerChallenge.mock.calls[0]?.[2]).toEqual({ questionIndex: 0, position: null });
    expect(screen.getByTestId('challenge-next')).toBeTruthy();
  });

  it('with the connection lost at the end of a question it says so, and goes on when the connection is back', async () => {
    const server = await joined();
    server.api.answerChallenge.mockRejectedValue(new RoomError('offline'));
    server.api.getChallenge.mockRejectedValue(new RoomError('offline'));
    await pass(20_000);
    expect(screen.getByTestId('challenge-stuck')).toBeTruthy();
    // It keeps asking by itself, every few seconds.
    const asked = server.api.getChallenge.mock.calls.length;
    await pass(6_500);
    expect(server.api.getChallenge.mock.calls.length).toBe(asked + 2);
    server.api.getChallenge.mockImplementation(async () => attemptView({ status: 'reveal', question: questionWire(0), reveal: { right_position: 1, position: null, correct: false } }));
    await fireEvent.press(screen.getByTestId('challenge-next'));
    await act(async () => undefined);
    expect(screen.queryByTestId('challenge-stuck')).toBeNull();
    expect(screen.getByTestId('challenge-next')).toBeTruthy();
  });

  it('a challenge that could not be made is made by trying again', async () => {
    const server = startServer();
    await renderUi(<ChallengeScreen />);
    await pass(0);
    server.api.createChallenge.mockRejectedValueOnce(new RoomError('offline')).mockImplementation(async () => attemptView());
    await fireEvent.press(screen.getByTestId('challenge-create'));
    await pass(0);
    expect(screen.getByTestId('challenge-error')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('challenge-create'));
    await pass(700);
    expect(server.api.createChallenge).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('challenge-question')).toBeTruthy();
  });

  it('comes back to the attempt it had, after a failed try too', async () => {
    const server = await joined();
    const place = getChallengeSession();
    expect(place.store.getState().view).not.toBeNull();
    await act(async () => screen.unmount());
    mockParams = {};
    server.api.getChallenge.mockImplementation(async () => attemptView());
    await renderUi(<ChallengeScreen />);
    await pass(700);
    expect(screen.getByTestId('challenge-question')).toBeTruthy();
  });

  it('leaving asks first, and moves only once the dialog has gone', async () => {
    await joined();
    await pass(700);
    await fireEvent.press(screen.getByTestId('challenge-question-header-close'));
    await pass();
    await fireEvent.press(screen.getByTestId('challenge-leave-confirm'));
    expect(router.back).not.toHaveBeenCalled();
    await pass();
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('a challenge that has ended says so', async () => {
    mockParams = { code: '730528' };
    const server = startServer();
    server.api.joinChallenge.mockRejectedValue(new RoomError('quiz_challenge_not_found'));
    await renderUi(<ChallengeScreen />);
    await pass(0);
    expect(screen.getByTestId('challenge-gone')).toBeTruthy();
  });
});
