import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { MemberCell } from './MemberCell';
import type { RoomMemberView } from './types';

const MEMBER: RoomMemberView = { seat: 2, icon: 'palm', name: null, team: null, ready: true, online: true, isHost: false, isMe: false };

describe('MemberCell', () => {
  it('is a plain labelled group when nothing presses it', async () => {
    await renderUi(<MemberCell member={MEMBER} name="النخلة" status="جاهز" />);
    expect(screen.getByLabelText('النخلة، جاهز')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is one button with its hint when the host can press it, and passes its seat', async () => {
    const onPress = jest.fn();
    await renderUi(<MemberCell hint="إخراج من الغرفة" member={MEMBER} name="النخلة" onPress={onPress} status="جاهز" />);
    const cell = screen.getByRole('button', { name: 'النخلة، جاهز' });
    expect(cell.props.accessibilityHint).toBe('إخراج من الغرفة');
    fireEvent.press(cell);
    expect(onPress).toHaveBeenCalledWith(2);
  });

  it('shows the state in English as well', async () => {
    await renderUi(<MemberCell member={{ ...MEMBER, online: false, ready: false }} name="Palm" status="Offline" />, { locale: 'en' });
    expect(screen.getByText('Offline')).toBeTruthy();
  });
});
