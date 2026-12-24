import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';

import { pass, startServer, stopServer } from '../data/__fixtures__/screen-harness';
import { mmkvKeyValue, rememberIdentity } from '../data/local-store';
import { RoomError } from '../data/room-error';
import { takeFirstTimeHowTo } from '../data/how-to-store';
import { CreateRoomScreen } from './CreateRoomScreen';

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

describe('CreateRoomScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockParams = {};
  });
  afterEach(async () => {
    await stopServer();
    jest.useRealTimers();
  });

  it('the first room asks for an icon, then is created with the options chosen', async () => {
    takeFirstTimeHowTo();
    const server = startServer();
    await renderUi(<CreateRoomScreen />);
    await fireEvent.press(screen.getByTestId('create-room-options-visibility-public'));
    await fireEvent.press(screen.getByTestId('create-room-options-teams-teams'));
    await fireEvent.press(screen.getByTestId('create-room-submit'));
    await pass();
    expect(server.api.createRoom).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('radio', { name: 'النجمة' }));
    await fireEvent.press(screen.getByTestId('create-room-identity-done'));
    await pass(3_000);
    expect(server.api.createRoom).toHaveBeenCalledTimes(1);
    expect(server.api.createRoom.mock.calls[0]?.[0]).toMatchObject({ visibility: 'public', icon: 'star', options: { mode: 'timed', teams: true, seconds: 10, memberLimit: 10, questionCount: 10 } });
    expect(router.dismissTo).toHaveBeenCalledWith('/quiz/rooms/room');
  });

  it('with an icon remembered it creates at once, and a failure is said and can be tried again', async () => {
    takeFirstTimeHowTo();
    rememberIdentity(mmkvKeyValue, { icon: 'crescent', name: null });
    const server = startServer();
    server.api.createRoom.mockRejectedValueOnce(new RoomError('offline'));
    await renderUi(<CreateRoomScreen />);
    await fireEvent.press(screen.getByTestId('create-room-submit'));
    await pass(0);
    expect(screen.getByTestId('create-room-error')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('create-room-submit'));
    await pass(0);
    expect(router.dismissTo).toHaveBeenCalledTimes(1);
  });

  it('the first-time «كيف نلعب؟» never takes the place of a sheet that is already open', async () => {
    startServer();
    await renderUi(<CreateRoomScreen />);
    await fireEvent.press(screen.getByTestId('create-room-submit'));
    await pass(3_000);
    expect(screen.getByTestId('create-room-identity-modal', HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId('room-how-to-sheet-modal', HIDDEN)).toBeNull();
  });
});
