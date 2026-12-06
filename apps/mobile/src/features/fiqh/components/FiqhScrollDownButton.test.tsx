// Production fiqh tab (ADR 0109).
import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { FiqhScrollDownButton } from './FiqhScrollDownButton';

describe('FiqhScrollDownButton', () => {
  it('is a labelled button that calls onPress', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FiqhScrollDownButton onPress={onPress} />);

    await fireEvent.press(view.getByRole('button', { name: 'انتقل إلى آخر المحادثة' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is labelled in English', async () => {
    const view = await renderUi(<FiqhScrollDownButton onPress={() => undefined} />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Go to the latest' })).toBeOnTheScreen();
  });
});
