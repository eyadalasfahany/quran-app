import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import type { PublicRoomsState } from '../data/hooks/usePublicRooms';
import { roomPreview } from '../data/__fixtures__/screen-harness';
import type { RoomPreview } from '../data/types';

import { PublicRooms } from './PublicRooms';

jest.mock('../data/api');
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const EMPTY: PublicRoomsState = { rooms: [], status: 'ready', failure: null, refresh: () => undefined };

function publicRoom(): RoomPreview {
  const preview = roomPreview({ visibility: 'public' });
  if (preview.kind !== 'room') {
    throw new Error('the fixture is not a room');
  }
  return preview.room;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('PublicRooms', () => {
  it('lists a room by the host’s icon, never a typed name, and opens its join screen', async () => {
    await renderUi(<PublicRooms list={{ ...EMPTY, rooms: [publicRoom()] }} testID="list" />);
    expect(screen.getByText('غرفة الهلال')).toBeTruthy();
    expect(screen.queryByText('غرفة عمر')).toBeNull();
    await fireEvent.press(screen.getByTestId('list-row-room-1'));
    expect(router.push).toHaveBeenCalledWith('/quiz/rooms/join?roomId=room-1');
  });

  it('says when there are none, with a way to create one', async () => {
    await renderUi(<PublicRooms list={EMPTY} testID="list" />);
    expect(screen.getByText('لا توجد غرف عامة الآن')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'أنشئ غرفة' }));
    expect(router.push).toHaveBeenCalledWith('/quiz/rooms/create');
  });

  it('says that the list failed, and does not say there are none', async () => {
    await renderUi(<PublicRooms list={{ ...EMPTY, status: 'error', failure: 'offline' }} testID="list" />, { locale: 'en' });
    expect(screen.getByTestId('list-list-error')).toBeTruthy();
    expect(screen.queryByTestId('list-empty')).toBeNull();
  });
});
