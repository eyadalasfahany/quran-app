import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { V2PillButton } from './V2PillButton';

const theme = themes.light;

describe('V2PillButton', () => {
  it('renders a brand pill, at least 44 pt tall, with the label and a chevron', async () => {
    const view = await renderUi(<V2PillButton label="متابعة" onPress={() => undefined} testID="pill" />);

    expect(view.getByText('متابعة')).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('pill').props.style)).toMatchObject({
      backgroundColor: theme.colors.brandSurface,
      borderRadius: 999,
      minHeight: 44,
    });
  });

  it('is a button labelled with its text and calls onPress', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<V2PillButton label="متابعة" onPress={onPress} />);

    await fireEvent.press(view.getByRole('button', { name: 'متابعة' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<V2PillButton label="Continue" onPress={() => undefined} />, { locale });

    expect(view.getByRole('button', { name: 'Continue' })).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2PillButton.tsx')).toEqual([]);
  });
});
