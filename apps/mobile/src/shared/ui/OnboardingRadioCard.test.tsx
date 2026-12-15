import { fireEvent } from '@testing-library/react-native';
import { View } from 'react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { OnboardingRadioCard } from './OnboardingRadioCard';

const theme = themes.light;

describe('OnboardingRadioCard', () => {
  it.each(locales)('fires onPress as a radio in %s', async (locale) => {
    const onPress = jest.fn();
    const view = await renderUi(<OnboardingRadioCard onPress={onPress} selected={false} title="English" />, { locale });
    await fireEvent.press(view.getByRole('radio'));
    expect(onPress).toHaveBeenCalled();
  });

  it('exposes checked state', async () => {
    const view = await renderUi(<OnboardingRadioCard onPress={() => undefined} selected title="العربية" />);
    expect(view.getByRole('radio').props.accessibilityState?.checked).toBe(true);
  });

  it.each(locales)('shows the subtitle under the title and reads both in %s', async (locale) => {
    const view = await renderUi(
      <OnboardingRadioCard onPress={() => undefined} selected={false} subtitle="الرسم العثماني" title="أميري" />,
      { locale },
    );
    expect(view.getByText('أميري')).toBeTruthy();
    expect(view.getByText('الرسم العثماني')).toBeTruthy();
    expect(view.getByRole('radio', { name: 'أميري, الرسم العثماني' })).toBeTruthy();
  });

  it('labels with the title alone without a subtitle, and keeps an explicit label', async () => {
    const plain = await renderUi(<OnboardingRadioCard onPress={() => undefined} selected={false} title="English" />);
    expect(plain.getByRole('radio', { name: 'English' })).toBeTruthy();
    const labelled = await renderUi(
      <OnboardingRadioCard
        accessibilityLabel="Custom"
        onPress={() => undefined}
        selected={false}
        subtitle="Sub"
        title="English"
      />,
    );
    expect(labelled.getByRole('radio', { name: 'Custom' })).toBeTruthy();
  });

  it('draws the selected card as a 1.5 pt goldBright border over a gradient, and gives the difference back in padding', async () => {
    const view = await renderUi(<OnboardingRadioCard onPress={() => undefined} selected testID="card" title="English" />);
    const style = flatStyle(view.getByRole('radio').props.style);
    expect(style.borderWidth).toBe(1.5);
    expect(style.borderColor).toBe(theme.colors.goldBright);
    expect(style.paddingHorizontal).toBe(15.5);
    expect(style.borderRadius).toBe(20);
    expect(style.minHeight).toBe(64);
    expect(view.getByTestId('card-gradient')).toBeTruthy();
  });

  it('draws an unselected card on surfaceRaised with a 1 pt cardStroke border and no gradient', async () => {
    const view = await renderUi(<OnboardingRadioCard onPress={() => undefined} selected={false} testID="card" title="English" />);
    const style = flatStyle(view.getByRole('radio').props.style);
    expect(style.borderWidth).toBe(1);
    expect(style.borderColor).toBe(theme.colors.cardStroke);
    expect(style.backgroundColor).toBe(theme.colors.surfaceRaised);
    expect(style.paddingHorizontal).toBe(16);
    expect(style.paddingVertical).toBe(0);
    expect(view.queryByTestId('card-gradient')).toBeNull();
  });

  it.each([
    [false, 14, 8],
    [true, 13.5, 7.5],
  ])('uses the compact padding (selected %s)', async (selected, horizontal, vertical) => {
    const view = await renderUi(
      <OnboardingRadioCard density="compact" onPress={() => undefined} selected={selected} title="أميري" />,
    );
    const style = flatStyle(view.getByRole('radio').props.style);
    expect(style.paddingHorizontal).toBe(horizontal);
    expect(style.paddingVertical).toBe(vertical);
  });

  it('keeps the trailing caption', async () => {
    const view = await renderUi(
      <OnboardingRadioCard detail="Detail" onPress={() => undefined} selected={false} title="English" />,
    );
    expect(view.getByText('Detail')).toBeTruthy();
  });

  it('renders the leading element in the card', async () => {
    const view = await renderUi(
      <OnboardingRadioCard leading={<View testID="lead" />} onPress={() => undefined} selected={false} title="English" />,
    );
    expect(view.getByRole('radio')).toContainElement(view.getByTestId('lead'));
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('OnboardingRadioCard.tsx')).toEqual([]);
  });
});
