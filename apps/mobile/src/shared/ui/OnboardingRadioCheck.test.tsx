import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { OnboardingRadioCheck } from './OnboardingRadioCheck';

const theme = themes.light;
const hidden = { includeHiddenElements: true };

describe('OnboardingRadioCheck', () => {
  it('draws a filled 22 pt brand circle when selected', async () => {
    const view = await renderUi(<OnboardingRadioCheck selected testID="check" />);

    expect(flatStyle(view.getByTestId('check', hidden).props.style)).toMatchObject({
      backgroundColor: theme.colors.brand,
      borderRadius: 11,
      height: 22,
      width: 22,
    });
  });

  it('draws an outlined cardStroke ring when not selected', async () => {
    const view = await renderUi(<OnboardingRadioCheck selected={false} testID="check" />);

    expect(flatStyle(view.getByTestId('check', hidden).props.style)).toMatchObject({
      borderColor: theme.colors.cardStroke,
      borderWidth: theme.stroke.swatch,
      height: 22,
      width: 22,
    });
  });

  it.each(locales)('is decorative in %s', async (locale) => {
    const view = await renderUi(<OnboardingRadioCheck selected testID="check" />, { locale });

    expect(view.getByTestId('check', hidden).props.accessibilityElementsHidden).toBe(true);
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('OnboardingRadioCheck.tsx')).toEqual([]);
  });
});
