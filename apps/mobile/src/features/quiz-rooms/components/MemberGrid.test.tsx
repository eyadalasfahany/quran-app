import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { MemberGrid, type MemberGridLabels } from './MemberGrid';
import type { RoomMemberView } from './types';

const HIDDEN = { includeHiddenElements: true };

const LABELS: MemberGridLabels = { ready: 'جاهز', notReady: 'لم يجهز', host: 'المنشئ', offline: 'غير متصل', removeHint: 'إخراج من الغرفة' };
const NAMES: Record<string, string> = { crescent: 'الهلال', palm: 'النخلة', star: 'النجمة' };
const iconName = (icon: string) => NAMES[icon] ?? icon;

const MEMBERS: RoomMemberView[] = [
  { seat: 1, icon: 'crescent', name: 'عمر', team: null, ready: false, online: true, isHost: true, isMe: true },
  { seat: 2, icon: 'palm', name: null, team: null, ready: true, online: true, isHost: false, isMe: false },
  { seat: 3, icon: 'star', name: null, team: null, ready: false, online: false, isHost: false, isMe: false },
];

describe('MemberGrid', () => {
  it('shows each member with the right state, and a dashed place for every free seat', async () => {
    await renderUi(<MemberGrid iconName={iconName} labels={LABELS} members={MEMBERS} places={5} />);
    expect(screen.getByLabelText('عمر، المنشئ')).toBeTruthy();
    expect(screen.getByLabelText('النخلة، جاهز')).toBeTruthy();
    expect(screen.getByLabelText('النجمة، غير متصل')).toBeTruthy();
    expect(screen.getByTestId('member-grid-free-1', HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId('member-grid-free-2', HIDDEN)).toBeNull();
  });

  it('lets only the host press a member, and never themselves', async () => {
    const onPress = jest.fn();
    await renderUi(<MemberGrid iconName={iconName} labels={LABELS} members={MEMBERS} onMemberPress={onPress} places={3} />);
    expect(screen.queryByRole('button', { name: 'عمر، المنشئ' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'النخلة، جاهز' }));
    expect(onPress).toHaveBeenCalledWith(2);
  });

  it('shows no buttons for a player without the host role', async () => {
    await renderUi(<MemberGrid iconName={iconName} labels={LABELS} members={MEMBERS} places={3} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
