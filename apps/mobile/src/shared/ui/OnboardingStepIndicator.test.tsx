import { themes } from '@/core/theme';

import { flatStyle, renderUi } from '../../../jest/render-ui';

import { OnboardingStepIndicator } from './OnboardingStepIndicator';

const theme = themes.light;

describe('OnboardingStepIndicator', () => {
  it('exposes step progress to accessibility', async () => {
    const view = await renderUi(<OnboardingStepIndicator accessibilityLabel="Step 2 of 4" step={2} />);
    expect(view.getByLabelText('Step 2 of 4')).toBeOnTheScreen();
  });

  it('draws one dot per step, four in all', async () => {
    const view = await renderUi(<OnboardingStepIndicator accessibilityLabel="Step 4 of 4" step={4} />);
    expect(view.getByTestId('onboarding-step-indicator').children).toHaveLength(4);
  });

  it('draws the current step as a 20 by 6 brand pill and the others as 6 pt cardStroke dots', async () => {
    const view = await renderUi(<OnboardingStepIndicator accessibilityLabel="Step 2 of 4" step={2} />);
    const dots = (view.getByTestId('onboarding-step-indicator').children as unknown as { props: { style: unknown } }[]).map(
      (dot) => flatStyle(dot.props.style),
    );

    expect(dots[1]).toMatchObject({ backgroundColor: theme.colors.brand, height: 6, width: 20 });
    expect(dots[0]).toMatchObject({ backgroundColor: theme.colors.cardStroke, height: 6, width: 6 });
    expect(dots[3]).toMatchObject({ backgroundColor: theme.colors.cardStroke, height: 6, width: 6 });
  });
});
