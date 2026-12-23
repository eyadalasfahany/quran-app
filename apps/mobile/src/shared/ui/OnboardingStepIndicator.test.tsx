import { themes } from '@/core/theme';

import { flatStyle, renderUi } from '../../../jest/render-ui';

import { OnboardingStepIndicator } from './OnboardingStepIndicator';

const theme = themes.light;

describe('OnboardingStepIndicator', () => {
  it('exposes step progress to accessibility', async () => {
    const view = await renderUi(<OnboardingStepIndicator accessibilityLabel="Step 2 of 3" step={2} />);
    expect(view.getByLabelText('Step 2 of 3')).toBeOnTheScreen();
  });

  it('draws one dot per step, three in all', async () => {
    const view = await renderUi(<OnboardingStepIndicator accessibilityLabel="Step 3 of 3" step={3} />);
    expect(view.getByTestId('onboarding-step-indicator').children).toHaveLength(3);
  });

  it('draws the current step as a 20 by 6 brand pill and the others as 6 pt cardStroke dots', async () => {
    const view = await renderUi(<OnboardingStepIndicator accessibilityLabel="Step 2 of 3" step={2} />);
    const dots = (view.getByTestId('onboarding-step-indicator').children as unknown as { props: { style: unknown } }[]).map(
      (dot) => flatStyle(dot.props.style),
    );

    expect(dots[1]).toMatchObject({ backgroundColor: theme.colors.brand, height: 6, width: 20 });
    expect(dots[0]).toMatchObject({ backgroundColor: theme.colors.cardStroke, height: 6, width: 6 });
    expect(dots[2]).toMatchObject({ backgroundColor: theme.colors.cardStroke, height: 6, width: 6 });
  });
});
