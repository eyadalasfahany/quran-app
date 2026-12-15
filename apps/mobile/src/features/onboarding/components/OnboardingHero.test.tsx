import { screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { OnboardingHero } from './OnboardingHero';

const hidden = { includeHiddenElements: true };

describe('OnboardingHero', () => {
  it.each(locales)('renders its children on the hero in %s', async (locale) => {
    await renderUi(
      <OnboardingHero>
        <Text>Title</Text>
      </OnboardingHero>,
      { locale },
    );

    expect(screen.getByTestId('onboarding-hero')).toBeOnTheScreen();
    expect(screen.getByText('Title')).toBeOnTheScreen();
  });

  it('shows the mosque art at half opacity, hidden from screen readers', async () => {
    await renderUi(<OnboardingHero>{null}</OnboardingHero>);
    const mosque = screen.getByTestId('onboarding-hero-mosque', hidden);

    expect(mosque.props.accessibilityElementsHidden).toBe(true);
    expect(flatStyle(mosque.props.style)).toMatchObject({ opacity: 0.5, position: 'absolute' });
  });

  it('fades at the bottom into the page surface and takes no touches', async () => {
    await renderUi(<OnboardingHero>{null}</OnboardingHero>);
    const fade = screen.getByTestId('onboarding-hero-fade', hidden);

    expect(fade.props.pointerEvents).toBe('none');
    expect(flatStyle(fade.props.style)).toMatchObject({ bottom: 0, left: 0, position: 'absolute', right: 0 });
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/onboarding/components/OnboardingHero.tsx')).toEqual([]);
  });
});
