import { act, fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PauseDaysPicker } from './PauseDaysPicker';

describe('PauseDaysPicker', () => {
  it('offers the days 1 to 14 in Arabic digits and no start button until one is chosen', async () => {
    const screen = await renderUi(<PauseDaysPicker onStart={jest.fn()} />);
    expect(screen.getByRole('radio', { name: '١' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: '١٤' })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: '١٥' })).toBeNull();
    expect(screen.queryByTestId('pause-start')).toBeNull();
  });

  it('starts a pause of the chosen length', async () => {
    const onStart = jest.fn();
    const screen = await renderUi(<PauseDaysPicker onStart={onStart} />);
    await act(async () => {
      fireEvent.press(screen.getByRole('radio', { name: '٣' }));
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId('pause-start'));
    });
    expect(onStart).toHaveBeenCalledWith(3);
  });

  it('offers Western digits in English', async () => {
    const screen = await renderUi(<PauseDaysPicker onStart={jest.fn()} />, { locale: 'en' });
    expect(screen.getByRole('radio', { name: '14' })).toBeTruthy();
  });
});
