import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { SheetCloseButton } from './SheetCloseButton';

describe('SheetCloseButton', () => {
  it('renders the label as a button and calls onPress', async () => {
    const onPress = jest.fn();
    const screen = await renderUi(<SheetCloseButton label="إغلاق" onPress={onPress} testID="close" />);
    const button = screen.getByRole('button', { name: 'إغلاق' });
    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('close')).toBeTruthy();
  });
});
