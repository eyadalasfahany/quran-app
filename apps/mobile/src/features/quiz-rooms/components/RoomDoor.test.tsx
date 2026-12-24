import { readFileSync } from 'fs';
import { join } from 'path';

import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomDoor } from './RoomDoor';

const HIDDEN = { includeHiddenElements: true } as const;

describe('RoomDoor', () => {
  it('draws the door as decoration, hidden from screen readers', async () => {
    await renderUi(<RoomDoor />);
    const door = screen.getByTestId('room-door', HIDDEN);
    expect(door.props.accessibilityElementsHidden).toBe(true);
    expect(door.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('takes its test id from the caller', async () => {
    await renderUi(<RoomDoor testID="closed-door" />);
    expect(screen.getByTestId('closed-door', HIDDEN)).toBeTruthy();
  });

  it('draws the same in English, in LTR', async () => {
    await renderUi(<RoomDoor />, { locale: 'en' });
    expect(screen.getByTestId('room-door', HIDDEN)).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomDoor.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
