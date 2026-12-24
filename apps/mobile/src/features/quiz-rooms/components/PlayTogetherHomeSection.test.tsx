import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import { parseRoomView } from '../data/parse';
import { roomWire, viewWire } from '../data/__fixtures__/room-wire';
import type { Room } from '../data/types';

import { PlayTogetherHomeSection } from './PlayTogetherHomeSection';

let mockRoom: Room | null = null;
jest.mock('../hooks/useSavedRoom', () => ({ useSavedRoom: () => ({ room: mockRoom, forget: () => undefined }) }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

beforeEach(() => {
  mockRoom = null;
  jest.clearAllMocks();
});

describe('PlayTogetherHomeSection', () => {
  it('sends each way in to its route', async () => {
    await renderUi(<PlayTogetherHomeSection />);
    await fireEvent.press(screen.getByTestId('home-together-create'));
    await fireEvent.press(screen.getByTestId('home-together-join'));
    expect(jest.mocked(router.push).mock.calls).toEqual([['/quiz/rooms/create'], ['/quiz/rooms/find']]);
  });

  it('shows the way back in its place while this phone has a room', async () => {
    mockRoom = parseRoomView(viewWire(roomWire()))?.room ?? null;
    await renderUi(<PlayTogetherHomeSection />);
    expect(screen.getByTestId('home-room-return')).toBeTruthy();
    expect(screen.queryByTestId('home-together')).toBeNull();
  });
});
