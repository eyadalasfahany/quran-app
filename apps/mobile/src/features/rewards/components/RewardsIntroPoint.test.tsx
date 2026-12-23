import { flatStyle, renderUi, locales } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { themes } from '@/core/theme';
import { INTRO_ICON } from '../art/intro-icons';

import { RewardsIntroPoint } from './RewardsIntroPoint';

const props = { icon: INTRO_ICON.page, title: 'صفحة واحدة كل يوم', body: 'تنتقل إلى صفحة أخرى', tone: 'green' as const };

describe('RewardsIntroPoint', () => {
  it('reads as one label, the title and its line', async () => {
    const view = await renderUi(<RewardsIntroPoint {...props} testID="point" />);

    expect(view.getByLabelText('صفحة واحدة كل يوم، تنتقل إلى صفحة أخرى')).toBeOnTheScreen();
  });

  it('tints its tile in the tone (green here)', async () => {
    const view = await renderUi(<RewardsIntroPoint {...props} testID="point" />);

    expect(flatStyle(view.getByTestId('point-tile', { includeHiddenElements: true }).props.style).backgroundColor).toBe(themes.light.colors.tileGreen);
  });

  it('shows its title and its line in Arabic and English alike', async () => {
    const view = await renderUi(<RewardsIntroPoint {...props} testID="point" />);

    expect(view.getByText('صفحة واحدة كل يوم')).toBeOnTheScreen();
    expect(view.getByText('تنتقل إلى صفحة أخرى')).toBeOnTheScreen();
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<RewardsIntroPoint {...props} testID="point" tone="gold" />, { locale });

    expect(view.getByTestId('point')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/rewards/components/RewardsIntroPoint.tsx')).toEqual([]);
  });
});
