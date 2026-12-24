import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { ReconnectingPill } from './ReconnectingPill';

describe('ReconnectingPill', () => {
  it('says the connection is coming back, as a polite alert', async () => {
    await renderUi(<ReconnectingPill label="جارٍ إعادة الاتصال…" testID="pill" />);
    expect(screen.getByText('جارٍ إعادة الاتصال…')).toBeTruthy();
    expect(screen.getByTestId('pill').props.accessibilityRole).toBe('alert');
  });

  it('keeps its label in English', async () => {
    await renderUi(<ReconnectingPill label="Reconnecting…" />, { locale: 'en' });
    expect(screen.getByText('Reconnecting…')).toBeTruthy();
  });
});
