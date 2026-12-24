import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { ShareLinkButton } from './ShareLinkButton';

describe('ShareLinkButton', () => {
  it('is a button with its label, and shares on press', async () => {
    const onPress = jest.fn();
    await renderUi(<ShareLinkButton label="شارك الرابط" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button', { name: 'شارك الرابط' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps its label in English', async () => {
    await renderUi(<ShareLinkButton label="Share link" onPress={() => undefined} />, { locale: 'en' });
    expect(screen.getByText('Share link')).toBeTruthy();
  });
});
