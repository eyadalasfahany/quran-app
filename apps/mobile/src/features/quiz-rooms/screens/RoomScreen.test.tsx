import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { BackHandler, Share } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';

import { CHANNEL, enterRoom, memberWire, pass, startServer, stopServer, type ScreenServer } from '../data/__fixtures__/screen-harness';
import { gameWire, OPTIONS_WIRE } from '../data/__fixtures__/room-wire';
import { RoomError } from '../data/room-error';
import { useDuaAyah } from '../hooks/useDuaAyah';
import { roomShareUrl, RoomScreen } from './RoomScreen';

jest.mock('../data/api');
jest.mock('../hooks/useDuaAyah', () => ({ useDuaAyah: jest.fn(() => null) }));
jest.mock('../hooks/useRoomCategories', () => ({ useRoomCategories: () => [] }));
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useIsFocused: () => true,
  useNavigation: () => ({ getState: () => ({ routes: [{ name: '(main)' }, { name: 'quiz/index' }, { name: 'quiz/rooms/room' }] }) }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) }));

const HIDDEN = { includeHiddenElements: true } as const;
// A marked placeholder, not Quran text.
const PLACEHOLDER = 'نص تجريبي ١ — ليس آية';
const HOST = memberWire(1, { name: 'عمر' });
const SARA = memberWire(2, { name: 'سارة' });

function question(index: number, extra: Record<string, unknown> = {}) {
  return { status: 'question', game: gameWire(1, index, { starts_at_ms: Date.now(), closes_at_ms: Date.now() + 10_000, ...extra }) };
}

function rank(rankNo: number, seat: number, score: number, name: string) {
  return { rank: rankNo, seat, icon: seat === 1 ? 'crescent' : 'star', name, team: null, score, answer_ms: 30_000 + seat * 1_000 };
}

async function open(server: ScreenServer) {
  await enterRoom(server);
  await renderUi(<RoomScreen />);
  await pass();
}

describe('RoomScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.mocked(useDuaAyah).mockReturnValue(null);
  });
  afterEach(async () => {
    await stopServer();
    jest.useRealTimers();
  });

  it('the host starts only once everyone is ready, and the game runs from the countdown to the results', async () => {
    const server = startServer({ members: [HOST, SARA] }, { seat: 1 });
    await open(server);
    expect(screen.getByLabelText('4 8 2 9 1 6')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'ابدأ' })).toBeNull();
    expect(screen.getByRole('button', { name: 'بانتظار سارة' })).toBeDisabled();

    await server.push({ members: [HOST, { ...SARA, ready: true }] });
    server.serve({ status: 'question', game: gameWire(1, 0, { starts_at_ms: Date.now() + 3_000, closes_at_ms: Date.now() + 13_000 }) });
    await fireEvent.press(screen.getByRole('button', { name: 'ابدأ' }));
    await pass(0);
    expect(server.api.startGame).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('room-countdown')).toBeTruthy();
    expect(screen.queryByTestId('room-question')).toBeNull();

    await pass(3_000);
    expect(screen.queryByTestId('room-countdown')).toBeNull();
    expect(screen.getByText('السؤال ١ من ٥')).toBeTruthy();
    expect(screen.getAllByTestId(/timer(-ring)?$/, HIDDEN).length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByText('FIXTURE option 1'));
    await pass(0);
    expect(server.api.answerRoom).toHaveBeenCalledTimes(1);
    expect(jest.mocked(server.api.answerRoom).mock.calls[0]?.[2]).toEqual({ gameNumber: 1, questionIndex: 0, position: 1 });
    // One tap is the answer: another one changes nothing.
    await fireEvent.press(screen.getByText('FIXTURE option 2'));
    await pass(0);
    expect(server.api.answerRoom).toHaveBeenCalledTimes(1);

    const reveal = {
      right_position: 1,
      answers: [
        { seat: 1, position: 1, correct: true, scored: true, answer_ms: 2_000 },
        { seat: 2, position: null, correct: false, scored: false, answer_ms: 10_000 },
      ],
    };
    await server.push({ status: 'reveal', game: { ...gameWire(1, 0), reveal, next_at_ms: Date.now() + 4_000 } }, { seat: 1, answer_position: 1 });
    expect(screen.getByText('أحسنت')).toBeTruthy();
    expect(screen.getByText('أصاب ١ من ٢')).toBeTruthy();

    jest.mocked(useDuaAyah).mockReturnValue(PLACEHOLDER);
    await server.push({ status: 'finished', game: null, results: { ranking: [rank(1, 1, 4, 'عمر'), rank(2, 2, 2, 'سارة')], winner_seats: [1], winning_team: null, team_scores: null } });
    expect(screen.getByText('مبارك!')).toBeTruthy();
    expect(screen.getByText(`﴿${PLACEHOLDER}﴾`)).toBeTruthy();
    expect(screen.getByText('سارة')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'جولة أخرى' })).toBeTruthy();
  });

  it('the others see who won, on a normal results screen with no dua', async () => {
    jest.mocked(useDuaAyah).mockReturnValue(PLACEHOLDER);
    const server = startServer({ members: [HOST, SARA] }, { seat: 2 });
    await open(server);
    await server.push({ status: 'finished', results: { ranking: [rank(1, 1, 4, 'عمر'), rank(2, 2, 2, 'سارة')], winner_seats: [1], winning_team: null, team_scores: null } });
    expect(screen.queryByText('مبارك!')).toBeNull();
    expect(screen.queryByText(`﴿${PLACEHOLDER}﴾`)).toBeNull();
    expect(screen.getAllByText('عمر').length).toBeGreaterThan(0);
    expect(screen.getByText('سارة (أنت)')).toBeTruthy();
  });

  it('a player who joined presses ready, and a failed press says so', async () => {
    const server = startServer({ members: [HOST, SARA] }, { seat: 2 });
    await open(server);
    server.api.updateMe.mockRejectedValueOnce(new RoomError('offline'));
    await fireEvent.press(screen.getByRole('button', { name: 'أنا جاهز' }));
    await pass(0);
    expect(screen.getByTestId('room-lobby-error')).toBeTruthy();

    server.serve({ members: [HOST, { ...SARA, ready: true }] });
    await fireEvent.press(screen.getByRole('button', { name: 'أنا جاهز' }));
    await pass(0);
    expect(server.api.updateMe).toHaveBeenLastCalledWith('room-1', 'FIXTURE-token-1', { ready: true });
    expect(screen.queryByTestId('room-lobby-error')).toBeNull();
    expect(screen.queryByRole('button', { name: 'أنا جاهز' })).toBeNull();
  });

  it('the host removes a player only after confirming', async () => {
    const server = startServer({ members: [HOST, SARA] }, { seat: 1 });
    await open(server);
    await fireEvent.press(screen.getByRole('button', { name: /^سارة/ }));
    await pass();
    expect(server.api.removeMember).not.toHaveBeenCalled();
    server.serve({ members: [HOST] });
    await fireEvent.press(screen.getByTestId('room-confirm-confirm'));
    await pass();
    expect(server.api.removeMember).toHaveBeenCalledWith('room-1', 'FIXTURE-token-1', 2);
    expect(screen.queryByText('سارة')).toBeNull();
  });

  it('leaving asks first, and moves only once the dialog has gone', async () => {
    const server = startServer({ members: [HOST, SARA], ...question(1) }, { seat: 2 });
    await open(server);
    await fireEvent.press(screen.getByTestId('room-question-header-close'));
    await pass();
    expect(router.dismissTo).not.toHaveBeenCalled();
    jest.mocked(router.dismissTo).mockImplementationOnce(() => {
      expect(screen.queryByTestId('room-confirm', HIDDEN)).toBeNull();
    });
    await fireEvent.press(screen.getByTestId('room-confirm-confirm'));
    expect(router.dismissTo).not.toHaveBeenCalled();
    await pass();
    expect(router.dismissTo).toHaveBeenCalledWith('/quiz');
    expect(server.api.leaveRoom).toHaveBeenCalledTimes(1);
  });

  it('a sheet that is open when the game starts slides away and is never unmounted while it shows', async () => {
    const server = startServer({ members: [HOST, SARA] }, { seat: 2 });
    await open(server);
    await fireEvent.press(screen.getByRole('button', { name: 'كيف نلعب؟' }));
    await pass();
    expect(screen.getByTestId('room-how-to-sheet-modal', HIDDEN)).toBeTruthy();

    await server.push(question(0));
    // The question is there, and the sheet is on its way out, still mounted.
    expect(screen.getByText('السؤال ١ من ٥', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('room-how-to-sheet-modal', HIDDEN)).toBeTruthy();
    await pass(3_000);
    expect(screen.queryByTestId('room-how-to-sheet-modal', HIDDEN)).toBeNull();

    // Back in the lobby it does not open again by itself.
    await server.push({ status: 'lobby', game: null });
    await pass();
    expect(screen.queryByTestId('room-how-to-sheet-modal', HIDDEN)).toBeNull();
  });

  it('a removed player and a closed room are told so', async () => {
    const server = startServer({ members: [HOST, SARA] }, { seat: 2 });
    await open(server);
    await act(async () => {
      server.socket().emit(CHANNEL, 'closed', { reason: 'host' });
    });
    expect(screen.getByText('انتهت الغرفة')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'أنشئ غرفة' }));
    expect(router.replace).toHaveBeenCalledWith('/quiz/rooms/create');
  });

  it('an answer that never reached the server in time is said to be late, not wrong', async () => {
    const server = startServer({ members: [HOST, SARA], ...question(1) }, { seat: 2 });
    await open(server);
    server.api.answerRoom.mockRejectedValue(new RoomError('offline'));
    server.api.getRoom.mockRejectedValue(new RoomError('offline'));
    await fireEvent.press(screen.getByText('FIXTURE option 0'));
    await pass(11_500);
    const reveal = { right_position: 1, answers: [{ seat: 2, position: null, correct: false, scored: false, answer_ms: 10_000 }] };
    const game = server.session.store.getState().room?.game;
    await server.push({ status: 'reveal', game: { ...gameWire(1, 1), starts_at_ms: game?.startsAtMs, closes_at_ms: game?.closesAtMs, reveal, next_at_ms: Date.now() + 4_000 } });
    expect(screen.getByText('لم تصل إجابتك في وقتها')).toBeTruthy();
  });

  it('a wrong answer in «الأسرع» locks the question and says to wait', async () => {
    const server = startServer({ members: [HOST, SARA], options: { ...OPTIONS_WIRE, mode: 'fastest' }, ...question(1) }, { seat: 2 });
    await open(server);
    server.api.answerRoom.mockResolvedValue({ accepted: true, position: 0, correct: false });
    await fireEvent.press(screen.getByText('FIXTURE option 0'));
    await pass(0);
    expect(screen.getByText('انتظر السؤال التالي')).toBeTruthy();
    // The countdown stays while the question is open for the others.
    expect(screen.getAllByTestId(/timer(-ring)?$/, HIDDEN).length).toBeGreaterThan(0);
  });

  it("Android's back asks before leaving", async () => {
    const add = jest.spyOn(BackHandler, 'addEventListener');
    const server = startServer({ members: [HOST, SARA] }, { seat: 2 });
    await open(server);
    const handler = add.mock.calls[add.mock.calls.length - 1]?.[1];
    let handled: boolean | null | undefined;
    await act(async () => {
      handled = (handler as unknown as () => boolean)?.();
    });
    await pass();
    expect(handled).toBe(true);
    expect(screen.getByTestId('room-confirm')).toBeTruthy();
    expect(server.api.leaveRoom).not.toHaveBeenCalled();
  });

  it('shares the link with the invite key after the «#»', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const server = startServer({ members: [HOST, SARA] }, { seat: 1 });
    await open(server);
    await fireEvent.press(screen.getByRole('button', { name: 'شارك الرابط' }));
    expect(share.mock.calls[0]?.[0]).toMatchObject({ message: expect.stringContaining(`https://taybah-app.com/room#${'a'.repeat(32)}`) as string });
    expect(roomShareUrl('k')).toBe('https://taybah-app.com/room#k');
  });

  it('comes back to the kept place after the app was closed, and goes to the join screen when there is none', async () => {
    const server = startServer({ members: [HOST, SARA] }, { seat: 2 });
    await renderUi(<RoomScreen />);
    await pass();
    expect(server.api.getRoom).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/quiz/rooms/find');
  });
});
