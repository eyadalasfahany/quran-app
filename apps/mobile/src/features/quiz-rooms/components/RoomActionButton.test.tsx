import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomActionButton } from './RoomActionButton';

describe('RoomActionButton', () => {
  it('draws the full-width primary button by default', async () => {
    await renderUi(<RoomActionButton label="ابدأ" onPress={() => undefined} testID="act" />);
    expect(screen.getByRole('button', { name: 'ابدأ' })).toBeTruthy();
    expect(screen.getByTestId('act')).toBeTruthy();
  });

  it('draws the plain tone, and the dark theme, without losing the label or the press', async () => {
    const onPress = jest.fn();
    await renderUi(<RoomActionButton label="لست جاهزًا بعد" onPress={onPress} tone="plain" />, { theme: 'dark' });
    await fireEvent.press(screen.getByRole('button', { name: 'لست جاهزًا بعد' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('calls back once when enabled', async () => {
    const onPress = jest.fn();
    await renderUi(<RoomActionButton label="أنا جاهز" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'أنا جاهز' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is disabled while the label says what it waits for, and does not call back', async () => {
    const onPress = jest.fn();
    await renderUi(<RoomActionButton disabled label="بانتظار سارة" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'بانتظار سارة', disabled: true }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('reads the English label in LTR', async () => {
    await renderUi(<RoomActionButton label="Start" onPress={() => undefined} />, { locale: 'en' });
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomActionButton.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
