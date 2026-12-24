import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import { parseRoomView } from '../data/parse';
import { pass, startServer, stopServer } from '../data/__fixtures__/screen-harness';
import { roomWire, viewWire } from '../data/__fixtures__/room-wire';
import type { Room } from '../data/types';

import { RoomsHubScreen } from './RoomsHubScreen';

let mockRoom: Room | null = null;
jest.mock('../hooks/useSavedRoom', () => ({ useSavedRoom: () => ({ room: mockRoom, forget: () => undefined }) }));
jest.mock('../data/api');
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useIsFocused: () => true,
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) }));

describe('RoomsHubScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockRoom = null;
    startServer();
  });
  afterEach(async () => {
    await stopServer();
    jest.useRealTimers();
  });

  it('has the card, the public rooms, and goes back', async () => {
    await renderUi(<RoomsHubScreen />);
    await pass(0);
    expect(screen.getByTestId('rooms-hub-together')).toBeTruthy();
    expect(screen.getByTestId('rooms-hub-empty')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'رجوع' }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('opens «كيف نلعب؟» from the bar', async () => {
    await renderUi(<RoomsHubScreen />);
    await fireEvent.press(screen.getByTestId('rooms-hub-bar-help'));
    await pass();
    expect(screen.getByTestId('rooms-hub-how-to', { includeHiddenElements: true })).toBeTruthy();
  });

  it('shows the way back to a kept room in place of the card', async () => {
    mockRoom = parseRoomView(viewWire(roomWire()))?.room ?? null;
    await renderUi(<RoomsHubScreen />, { locale: 'en' });
    expect(screen.getByTestId('rooms-hub-return')).toBeTruthy();
    expect(screen.queryByTestId('rooms-hub-together')).toBeNull();
  });
});
