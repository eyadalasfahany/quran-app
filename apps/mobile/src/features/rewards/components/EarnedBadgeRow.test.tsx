import { renderUi, locales } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { EarnedBadgeRow } from './EarnedBadgeRow';

jest.mock('expo-file-system', () => jest.requireActual<typeof import('@/core/cache/cache-fake-file-system')>('@/core/cache/cache-fake-file-system'));

describe('EarnedBadgeRow', () => {
  it('reads as one label: the badge title', async () => {
    const view = await renderUi(<EarnedBadgeRow art="juz" testID="row" tier="gold" title="جزء في يوم" />);

    expect(view.getByLabelText('جزء في يوم')).toBeOnTheScreen();
    expect(view.getByText('جزء في يوم')).toBeOnTheScreen();
  });

  it('keeps its medal out of the reading, since the row speaks for it', async () => {
    const view = await renderUi(<EarnedBadgeRow art="prayer" tier="silver" testID="row" title="تنبيهات الصلاة" />);

    expect(view.getByTestId('row-medal', { includeHiddenElements: true })).toBeTruthy();
    expect(view.queryByRole('image')).toBeNull();
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<EarnedBadgeRow art="hadith" tier="bronze" testID="row" title="الحديث" />, { locale });

    expect(view.getByTestId('row')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/rewards/components/EarnedBadgeRow.tsx')).toEqual([]);
  });
});
