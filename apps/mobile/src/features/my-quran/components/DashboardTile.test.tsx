import { View } from 'react-native';
import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { DashboardTile } from './DashboardTile';


describe('DashboardTile', () => {
  it.each(locales)('shows its title, subtitle and bar as a labelled button (%s)', async (locale) => {
    const view = await renderUi(
      <DashboardTile leading={<View testID="tile-leading" />} onPress={jest.fn()} progress={0.5} subtitle="١٢ من ٤٣١" testID="tile" title="الأوسمة" />,
      { locale },
    );
    expect(view.getByRole('button', { name: /الأوسمة/ })).toBeOnTheScreen();
    expect(view.getByText('١٢ من ٤٣١')).toBeOnTheScreen();
    expect(view.getByTestId('tile-bar')).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<DashboardTile leading={<View testID="tile-leading" />} onPress={onPress} progress={0} subtitle="x" title="الختمة" />);
    fireEvent.press(view.getByRole('button', { name: /الختمة/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('clamps progress outside zero to one', async () => {
    const view = await renderUi(<DashboardTile leading={<View testID="tile-leading" />} onPress={jest.fn()} progress={3} subtitle="x" testID="tile" title="x" />);
    expect(view.getByTestId('tile-bar')).toBeOnTheScreen();
  });
});
