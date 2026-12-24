import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';

import { attemptView, enterRoom, memberWire, pass, roomPreview, startServer, stopServer } from '../data/__fixtures__/screen-harness';
import { readPlace, mmkvKeyValue } from '../data/local-store';
import { RoomError } from '../data/room-error';
import { JoinRoomScreen } from './JoinRoomScreen';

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
const KEY = 'a'.repeat(32);
const ROOM = '/quiz/rooms/room';

describe('JoinRoomScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockParams = {};
  });
  afterEach(async () => {
    await stopServer();
    jest.useRealTimers();
  });

  it('a code shows the room, then joins with the icon and the name', async () => {
    mockParams = { code: '482916' };
    const server = startServer({}, { seat: 2 });
    server.api.previewRoom.mockResolvedValue(roomPreview());
    await renderUi(<JoinRoomScreen />);
    await pass(0);
    expect(server.api.joinRoom).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('join-room-form-name'), 'سارة');
    await fireEvent.press(screen.getByTestId('join-room-submit'));
    await pass(0);
    expect(server.api.joinRoom.mock.calls[0]?.[0]).toMatchObject({ code: '482916' });
    expect(JSON.stringify(server.api.joinRoom.mock.calls[0])).toContain('سارة');
    expect(router.dismissTo).toHaveBeenCalledWith(ROOM);
  });

  it('an invite link goes straight into the room, with nothing to press', async () => {
    mockParams = { key: KEY };
    const server = startServer({}, { seat: 2 });
    server.api.previewRoom.mockResolvedValue(roomPreview());
    await renderUi(<JoinRoomScreen />);
    await pass(0);
    expect(server.api.joinRoom.mock.calls[0]?.[0]).toMatchObject({ inviteKey: KEY });
    expect(router.dismissTo).toHaveBeenCalledWith({ pathname: ROOM, params: { joined: '1' } });
  });

  it.each([
    'playing',
    'full',
  ] as const)('a room that is %s cannot be joined, and can be tried again', async (state) => {
    mockParams = { code: '482916' };
    const server = startServer();
    server.api.previewRoom.mockResolvedValueOnce(roomPreview({ state }));
    await renderUi(<JoinRoomScreen />);
    await pass(0);
    expect(screen.getByTestId('join-room-gone')).toBeTruthy();
    expect(server.api.joinRoom).not.toHaveBeenCalled();

    server.api.previewRoom.mockResolvedValue(roomPreview());
    await fireEvent.press(screen.getByTestId('join-room-gone-primary'));
    await pass(0);
    expect(screen.getByTestId('join-room-submit')).toBeTruthy();
  });

  it('a link that failed for the connection is tried again from the same screen', async () => {
    mockParams = { key: KEY };
    const server = startServer({}, { seat: 2 });
    server.api.previewRoom.mockRejectedValueOnce(new RoomError('offline'));
    await renderUi(<JoinRoomScreen />);
    await pass(0);
    expect(screen.getByTestId('join-room-error')).toBeTruthy();
    server.api.previewRoom.mockResolvedValue(roomPreview());
    await fireEvent.press(screen.getByTestId('join-room-retry'));
    await pass(0);
    expect(router.dismissTo).toHaveBeenCalledTimes(1);
  });

  it('someone already in another room is asked first, and nothing moves until the dialog has gone', async () => {
    const server = startServer({ members: [memberWire(1), memberWire(2)] }, { seat: 2 });
    await enterRoom(server);
    server.api.joinRoom.mockClear();
    mockParams = { key: KEY };
    server.api.previewRoom.mockResolvedValue(roomPreview({ id: 'room-2' }));
    server.serve({ id: 'room-2', invite_key: KEY, channel: 'presence-quiz-room.room-2.1' });
    await renderUi(<JoinRoomScreen />);
    await pass();
    expect(server.api.joinRoom).not.toHaveBeenCalled();
    expect(screen.getByTestId('join-room-switch')).toBeTruthy();

    jest.mocked(router.dismissTo).mockImplementationOnce(() => {
      expect(screen.queryByTestId('join-room-switch', HIDDEN)).toBeNull();
    });
    await fireEvent.press(screen.getByTestId('join-room-switch-confirm'));
    await pass(3_000);
    expect(server.api.leaveRoom).toHaveBeenCalledTimes(1);
    expect(server.api.joinRoom).toHaveBeenCalledTimes(1);
    expect(router.dismissTo).toHaveBeenCalledTimes(1);
    expect(readPlace(mmkvKeyValue)?.roomId).toBe('room-2');
  });

  it("a challenge's link opens the challenge", async () => {
    mockParams = { key: KEY };
    const server = startServer();
    server.api.previewRoom.mockResolvedValue({ kind: 'challenge', challenge: attemptView().challenge } as never);
    await renderUi(<JoinRoomScreen />);
    await pass(0);
    expect(JSON.stringify(jest.mocked(router.replace).mock.calls[0]?.[0])).toContain('/quiz/rooms/challenge');
    expect(server.api.joinRoom).not.toHaveBeenCalled();
  });
});
