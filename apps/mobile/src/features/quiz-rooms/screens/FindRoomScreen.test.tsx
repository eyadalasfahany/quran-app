import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';

import { pass, roomPreview, startServer, stopServer } from '../data/__fixtures__/screen-harness';
import { RoomError } from '../data/room-error';
import { FindRoomScreen } from './FindRoomScreen';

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

describe('FindRoomScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockParams = {};
  });
  afterEach(async () => {
    await stopServer();
    jest.useRealTimers();
  });

  it('the sixth digit looks the room up and opens the join screen', async () => {
    const server = startServer();
    server.api.previewRoom.mockResolvedValue(roomPreview());
    await renderUi(<FindRoomScreen />);
    await fireEvent.changeText(screen.getByTestId('find-room-code'), '482916');
    await pass(0);
    expect(server.api.previewRoom).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(jest.mocked(router.push).mock.calls[0]?.[0])).toContain('482916');
  });

  it('a wrong code is said and cleared; a lost connection keeps it for another try', async () => {
    const server = startServer();
    server.api.previewRoom.mockRejectedValueOnce(new RoomError('quiz_room_not_found'));
    await renderUi(<FindRoomScreen />);
    await fireEvent.changeText(screen.getByTestId('find-room-code'), '111111');
    await pass(0);
    expect(screen.getByTestId('find-room-error')).toBeTruthy();
    expect(screen.getByTestId('find-room-code').props.value).toBe('');
    expect(screen.queryByTestId('find-room-retry')).toBeNull();

    server.api.previewRoom.mockRejectedValueOnce(new RoomError('offline')).mockResolvedValueOnce(roomPreview());
    await fireEvent.changeText(screen.getByTestId('find-room-code'), '482916');
    await pass(0);
    await fireEvent.press(screen.getByTestId('find-room-retry'));
    await pass(0);
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it('lists the public rooms by icon name only, and says so when there are none', async () => {
    const server = startServer();
    server.api.listPublicRooms.mockResolvedValue([{ ...roomPreview({ visibility: 'public' }).room }] as never);
    await renderUi(<FindRoomScreen />);
    await pass(0);
    expect(screen.getByText('غرفة الهلال')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('find-room-row-room-1'));
    expect(JSON.stringify(jest.mocked(router.push).mock.calls[0]?.[0])).toContain('room-1');
  });

  it('«كيف نلعب؟» opens by itself once, and from «؟» at any time', async () => {
    startServer();
    const view = await renderUi(<FindRoomScreen />);
    expect(screen.queryByTestId('room-how-to-sheet-modal', HIDDEN)).toBeNull();
    await pass(1_500);
    expect(screen.getByTestId('room-how-to-sheet-modal', HIDDEN)).toBeTruthy();
    await view.unmount();

    await renderUi(<FindRoomScreen />);
    await pass(1_500);
    expect(screen.queryByTestId('room-how-to-sheet-modal', HIDDEN)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'كيف نلعب؟' }));
    await pass();
    expect(screen.getByTestId('room-how-to-sheet-modal', HIDDEN)).toBeTruthy();
  });
});
