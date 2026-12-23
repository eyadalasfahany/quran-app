import { fireEvent, screen } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { DiscoverTipNextButton } from './DiscoverTipNextButton';

const theme = themes.light;

describe('DiscoverTipNextButton', () => {
  it.each(locales)('is a button labelled with its text in %s', async (locale) => {
    await renderUi(<DiscoverTipNextButton label={locale === 'ar' ? 'التالي' : 'Next'} onPress={() => undefined} />, { locale });

    expect(screen.getByRole('button', { name: locale === 'ar' ? 'التالي' : 'Next' })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<DiscoverTipNextButton label="Next" onPress={onPress} testID="next" />, { locale: 'en' });

    await fireEvent.press(screen.getByTestId('next'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is a heroAccent pill, 44 pt tall, with dark green text', async () => {
    await renderUi(<DiscoverTipNextButton label="Next" onPress={() => undefined} testID="next" />, { locale: 'en' });

    expect(flatStyle(screen.getByTestId('next').props.style)).toMatchObject({
      backgroundColor: theme.colors.heroAccent,
      borderRadius: 999,
      minHeight: 44,
    });
    expect(flatStyle(screen.getByText('Next').props.style).color).toBe(theme.colors.heroDayTop);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/discover/components/DiscoverTipNextButton.tsx')).toEqual([]);
  });
});
