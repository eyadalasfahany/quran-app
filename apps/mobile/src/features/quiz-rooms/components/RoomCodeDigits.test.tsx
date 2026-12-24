import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomCodeDigits } from './RoomCodeDigits';

describe('RoomCodeDigits', () => {
  it('reads the code digit by digit, one element', async () => {
    await renderUi(<RoomCodeDigits code="482916" testID="code" />);
    expect(screen.getByLabelText('4 8 2 9 1 6')).toBeTruthy();
  });

  /** The digits as they are drawn, in order. */
  const drawn = () => screen.getAllByText(/^[0-9٠-٩]$/, { includeHiddenElements: true }).map((node) => node.props.children);

  it('shows Arabic-Indic digits in Arabic', async () => {
    await renderUi(<RoomCodeDigits code="482916" />);
    expect(drawn()).toEqual(['٤', '٨', '٢', '٩', '١', '٦']);
  });

  it('keeps Western digits in English, and accepts Arabic-Indic input', async () => {
    await renderUi(<RoomCodeDigits code="٤٨٢٩١٦" />, { locale: 'en' });
    expect(drawn()).toEqual(['4', '8', '2', '9', '1', '6']);
  });

  it('is laid out left to right in a right-to-left screen, so its halves never swap', async () => {
    await renderUi(<RoomCodeDigits code="482916" testID="code" />);
    expect(screen.getByTestId('code')).toHaveStyle({ direction: 'ltr' });
  });
});
