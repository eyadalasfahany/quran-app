import { highContrast } from '@quran/design-tokens';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { V2Card } from './V2Card';

const theme = themes.light;

describe('V2Card', () => {
  beforeEach(() => {
    jest.mocked(AccessibilityInfo.isDarkerSystemColorsEnabled).mockResolvedValue(false);
  });

  it('strengthens its stroke when Increase Contrast is on', async () => {
    jest.mocked(AccessibilityInfo.isDarkerSystemColorsEnabled).mockResolvedValue(true);
    const view = await renderUi(<V2Card testID="card" />, { theme: 'sepia' });

    await waitFor(() =>
      expect(flatStyle(view.getByTestId('card').props.style).borderColor).toBe(highContrast.sepia.cardStroke),
    );
  });

  it('renders a plain raised card with a 1 pt cardStroke, radius 24 and padding 16', async () => {
    const view = await renderUi(
      <V2Card testID="card">
        <Text>محتوى</Text>
      </V2Card>,
    );

    expect(view.getByText('محتوى')).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('card').props.style)).toMatchObject({
      backgroundColor: theme.colors.surfaceRaised,
      borderColor: theme.colors.cardStroke,
      borderRadius: 24,
      borderWidth: 1,
      padding: 16,
    });
    expect(flatStyle(view.getByTestId('card').props.style).backgroundImage).toBeUndefined();
  });

  it('draws the gold variant as a vertical gradient from surfaceRaised to cardGradientEnd', async () => {
    const view = await renderUi(<V2Card testID="card" variant="gold" />);

    expect(String(flatStyle(view.getByTestId('card').props.style).backgroundImage)).toBe(
      `linear-gradient(to bottom, ${theme.colors.surfaceRaised}, ${theme.colors.cardGradientEnd})`,
    );
  });

  it('is a button and calls onPress when it has one', async () => {
    const onPress = jest.fn();
    const view = await renderUi(
      <V2Card accessibilityLabel="بطاقة" onPress={onPress}>
        <Text>محتوى</Text>
      </V2Card>,
    );

    await fireEvent.press(view.getByRole('button', { name: 'بطاقة' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is not a button without onPress, and passes the label through', async () => {
    const view = await renderUi(<V2Card accessibilityLabel="بطاقة" />);

    expect(view.getByLabelText('بطاقة')).toBeOnTheScreen();
    expect(view.queryByRole('button')).toBeNull();
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<V2Card onPress={() => undefined} testID="card" />, { locale });

    expect(view.getByTestId('card')).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2Card.tsx')).toEqual([]);
  });
});
