import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { MemberAvatar } from './MemberAvatar';
import { MEMBER_ICON_SHAPES } from './member-icons';
import { ROOM_ICON_NAMES } from './types';

const HIDDEN = { includeHiddenElements: true };

describe('MemberAvatar', () => {
  it('draws every one of the ten icons from the frames', () => {
    expect(Object.keys(MEMBER_ICON_SHAPES).sort()).toEqual([...ROOM_ICON_NAMES].sort());
    for (const name of ROOM_ICON_NAMES) {
      expect(MEMBER_ICON_SHAPES[name].length).toBeGreaterThan(0);
    }
  });

  it('renders at the default size and a given size', async () => {
    await renderUi(<MemberAvatar icon="crescent" testID="avatar" />);
    expect(screen.getByTestId('avatar', HIDDEN)).toBeTruthy();
    await renderUi(<MemberAvatar icon="star" size={36} testID="small" />);
    expect(screen.getByTestId('small', HIDDEN)).toBeTruthy();
  });

  it('shows the ready tick, the host crown and the brand ring when asked', async () => {
    await renderUi(<MemberAvatar host icon="palm" ready ring testID="avatar" />);
    expect(screen.getByTestId('avatar-ready', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('avatar-host', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('avatar-ring', HIDDEN)).toBeTruthy();
  });

  it('draws no tick, crown or ring by default', async () => {
    await renderUi(<MemberAvatar icon="sun" testID="avatar" />);
    expect(screen.queryByTestId('avatar-ready', HIDDEN)).toBeNull();
    expect(screen.queryByTestId('avatar-host', HIDDEN)).toBeNull();
    expect(screen.queryByTestId('avatar-ring', HIDDEN)).toBeNull();
  });

  it('is decorative for a screen reader, and renders in English too', async () => {
    await renderUi(<MemberAvatar icon="wave" offline testID="avatar" />, { locale: 'en' });
    expect(screen.getByTestId('avatar', HIDDEN).props.accessibilityElementsHidden).toBe(true);
  });
});
