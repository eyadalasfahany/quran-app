import { screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import { parseGameAnswers } from '../data/parse';
import { enterRoom, must, pass, startServer, stopServer, type ScreenServer } from '../data/__fixtures__/screen-harness';
import { gameWire, memberWire, questionWire, resultsWire } from '../data/__fixtures__/room-wire';

import { RoomAnswersScreen } from './RoomAnswersScreen';

jest.mock('../data/api');
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useIsFocused: () => true,
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) }));

const rank = (seat: number, name: string) => ({ rank: seat, seat, icon: seat === 1 ? 'crescent' : 'star', name, team: null, score: 2 - seat, answer_ms: 1_000 });
const answer = (seat: number, position: number | null, correct: boolean) => ({ seat, position, correct, scored: correct, answer_ms: position === null ? null : 900 });
const FINISHED = {
  status: 'finished',
  members: [memberWire(1, { name: 'عمر' }), memberWire(2, { name: 'سارة' })],
  game: gameWire(1, 1),
  results: resultsWire([rank(1, 'عمر'), rank(2, 'سارة')]),
};
const ANSWERS = must(
  parseGameAnswers({
    game_number: 1,
    questions: [
      { question_index: 0, question: questionWire(0), reveal: { right_position: 1, answers: [answer(1, 1, true), answer(2, 0, false)] } },
      { question_index: 1, question: questionWire(1), reveal: { right_position: 2, answers: [answer(1, 2, true), answer(2, null, false)] } },
    ],
  }),
);

describe('RoomAnswersScreen', () => {
  let server: ScreenServer;
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    server = startServer();
    server.api.getGameAnswers.mockResolvedValue(ANSWERS);
  });
  afterEach(async () => {
    await stopServer();
    jest.useRealTimers();
  });

  it('shows each question with what each player chose, and who did not answer', async () => {
    await enterRoom(server);
    await server.push(FINISHED);
    await pass(0);
    await renderUi(<RoomAnswersScreen />);
    expect(screen.getByText('إجابات الجميع')).toBeTruthy();
    expect(screen.getByText('عمر (أنت)')).toBeTruthy();
    expect(screen.getByLabelText('FIXTURE option 1، الإجابة الصحيحة، اختارها: عمر')).toBeTruthy();
    expect(screen.getByLabelText('FIXTURE option 0، اختارها: سارة')).toBeTruthy();
    expect(screen.getByLabelText('لم يُجب، سارة')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('goes back to the room when another round starts', async () => {
    await enterRoom(server);
    await server.push(FINISHED);
    await pass(0);
    await renderUi(<RoomAnswersScreen />);
    await server.push({ status: 'lobby', game: null, results: null });
    await pass(0);
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('stays when the host closes the room: the answers are here', async () => {
    await enterRoom(server);
    await server.push(FINISHED);
    await pass(0);
    await renderUi(<RoomAnswersScreen />);
    await server.closed();
    expect(router.back).not.toHaveBeenCalled();
    expect(screen.getByTestId('room-answers-question-1')).toBeTruthy();
  });
});
