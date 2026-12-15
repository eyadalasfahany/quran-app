import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { StreakBadge } from './StreakBadge';

describe('StreakBadge', () => {
  it('is one text element with the number and caption, in Arabic', async () => {
    const view = await renderUi(<StreakBadge days={9} layout="stacked" />);

    expect(view.getByRole('text', { name: '٩ أيام متتالية' })).toBeOnTheScreen();
  });

  it.each([
    [1, '١ يوم متتالٍ'],
    [2, '٢ يومان متتاليان'],
    [3, '٣ أيام متتالية'],
    [11, '١١ يومًا متتاليًا'],
  ])('uses the Arabic plural for %i days («%s»)', async (days, label) => {
    const view = await renderUi(<StreakBadge days={days} layout="inline" />);

    expect(view.getByRole('text', { name: label })).toBeOnTheScreen();
  });

  it.each([
    [1, '1 day in a row'],
    [9, '9 days in a row'],
  ])('reads %i days in English as «%s»', async (days, label) => {
    const view = await renderUi(<StreakBadge days={days} layout="stacked" />, { locale: 'en' });

    expect(view.getByRole('text', { name: label })).toBeOnTheScreen();
  });

  it.each(['stacked', 'inline'] as const)('lays out as %s', async (layout) => {
    const view = await renderUi(<StreakBadge days={4} layout={layout} testID="badge" />);

    expect(view.getByTestId('badge')).toBeOnTheScreen();
  });

  it('renders inline in English', async () => {
    const view = await renderUi(<StreakBadge days={4} layout="inline" />, { locale: 'en' });

    expect(view.getByRole('text', { name: '4 days in a row' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/StreakBadge.tsx')).toEqual([]);
  });
});
