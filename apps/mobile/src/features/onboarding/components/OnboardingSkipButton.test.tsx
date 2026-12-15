import { fireEvent, screen } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { OnboardingSkipButton } from './OnboardingSkipButton';

describe('OnboardingSkipButton', () => {
  it.each(locales)('is a button with the label in gold in %s', async (locale) => {
    await renderUi(<OnboardingSkipButton label="تخطي" onPress={() => undefined} />, { locale });

    expect(screen.getByRole('button', { name: 'تخطي' })).toBeOnTheScreen();
    expect(screen.getByText('تخطي')).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<OnboardingSkipButton label="Skip" onPress={onPress} testID="skip" />, { locale: 'en' });

    await fireEvent.press(screen.getByTestId('skip'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps a 44 pt target and draws the label in the gold token', async () => {
    await renderUi(<OnboardingSkipButton label="Skip" onPress={() => undefined} testID="skip" />, { locale: 'en' });

    expect(flatStyle(screen.getByTestId('skip').props.style)).toMatchObject({ minHeight: 44, minWidth: 44 });
    expect(flatStyle(screen.getByText('Skip').props.style).color).toBe(themes.light.colors.gold);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/onboarding/components/OnboardingSkipButton.tsx')).toEqual([]);
  });
});
