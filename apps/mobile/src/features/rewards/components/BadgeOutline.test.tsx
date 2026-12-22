import { flatStyle, locales, renderUi, svgPaint } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { badgeLockedColors } from '@quran/design-tokens';

import { BadgeOutline } from './BadgeOutline';

const HIDDEN = { includeHiddenElements: true };

describe('BadgeOutline', () => {
  it('draws the dashed star in the locked colours', async () => {
    const view = await renderUi(<BadgeOutline size={76} testID="outline" />);
    const colors = badgeLockedColors.light;
    expect(view.queryByTestId('outline-stroke-2', HIDDEN)).toBeNull();
    expect(view.getByTestId('outline-stroke-0', HIDDEN).props).toMatchObject({
      fill: svgPaint(colors.track),
      stroke: svgPaint(colors.stroke),
      strokeDasharray: [5, 4],
      strokeWidth: 3,
    });
    expect(view.getByTestId('outline-stroke-1', HIDDEN).props.d).toMatch(/^M/);
    expect(flatStyle(view.getByTestId('outline', HIDDEN).props.style)).toMatchObject({ height: 76, width: 76 });
  });

  it.each(locales)('renders the locked outline under %s', async (locale) => {
    const view = await renderUi(<BadgeOutline size={44} testID="outline" />, { locale });
    expect(view.getByTestId('outline', HIDDEN)).toBeTruthy();
  });

  it('draws in the dark set in dark mode', async () => {
    const view = await renderUi(<BadgeOutline size={76} testID="outline" />, { theme: 'dark' });

    expect(view.getByTestId('outline-stroke-0', HIDDEN).props).toMatchObject({
      fill: svgPaint(badgeLockedColors.dark.track),
      stroke: svgPaint(badgeLockedColors.dark.stroke),
    });
  });

  it('takes its colours from the tokens, with no raw hex in the component', () => {
    expect(featureComponentLiterals('features/rewards/components/BadgeOutline.tsx')).toEqual([]);
  });
});
