import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomHelpButton } from './RoomHelpButton';

describe('RoomHelpButton', () => {
  it('is a round button labelled «كيف نلعب؟»', async () => {
    await renderUi(<RoomHelpButton onPress={() => undefined} />);
    expect(screen.getByRole('button', { name: 'كيف نلعب؟' })).toBeTruthy();
    expect(screen.getByTestId('room-help-button')).toBeTruthy();
  });

  it('calls back once when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<RoomHelpButton onPress={onPress} testID="help" />);
    await fireEvent.press(screen.getByRole('button', { name: 'كيف نلعب؟' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has the English label in LTR', async () => {
    await renderUi(<RoomHelpButton onPress={() => undefined} />, { locale: 'en' });
    expect(screen.getByRole('button', { name: 'How to play' })).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomHelpButton.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
