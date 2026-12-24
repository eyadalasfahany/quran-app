import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PublicRoomRow } from './PublicRoomRow';
import type { RoomPublicRowView } from './types';

const ROOM: RoomPublicRowView = {
  id: 'r1',
  icon: 'sun',
  title: 'غرفة الشمس',
  memberCount: 6,
  memberLimit: 10,
  options: { mode: 'timed', teams: false, seconds: 10, questionCount: 10, memberLimit: 10, categories: [], difficulty: 'mixed' },
};

describe('PublicRoomRow', () => {
  it('shows the room, its game and how full it is, and joins on press', async () => {
    const onPress = jest.fn();
    await renderUi(<PublicRoomRow onPress={onPress} room={ROOM} testID="row" />);
    expect(screen.getByText('غرفة الشمس')).toBeTruthy();
    expect(screen.getByText('فردي · ضد الوقت · ١٠ أسئلة · ١٠ ثوانٍ')).toBeTruthy();
    expect(screen.getByText('٦ من ١٠', { includeHiddenElements: true })).toBeTruthy();
    fireEvent.press(screen.getByTestId('row'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
