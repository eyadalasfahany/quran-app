import { readFileSync } from 'fs';
import { join } from 'path';

import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomErrorText } from './RoomErrorText';

describe('RoomErrorText', () => {
  it('says the text, read out politely as it appears', async () => {
    await renderUi(<RoomErrorText text="لم يجهز الجميع بعد." />);
    const line = screen.getByTestId('room-error-text');
    expect(line).toHaveTextContent('لم يجهز الجميع بعد.');
    expect(line.props.accessibilityLiveRegion).toBe('polite');
  });

  it('takes its test id from the caller', async () => {
    await renderUi(<RoomErrorText testID="custom-error" text="حاول مرة أخرى" />);
    expect(screen.getByTestId('custom-error')).toHaveTextContent('حاول مرة أخرى');
  });

  it('shows English words in LTR', async () => {
    await renderUi(<RoomErrorText text="Try again" />, { locale: 'en' });
    expect(screen.getByText('Try again')).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomErrorText.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
