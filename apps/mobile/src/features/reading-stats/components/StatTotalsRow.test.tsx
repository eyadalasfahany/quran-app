import { featureComponentLiterals } from '../../../../jest/ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { StatTotalsRow } from './StatTotalsRow';

const hidden = { includeHiddenElements: true } as const;
const ITEMS = [
  { value: 21, label: 'صفحات' },
  { value: 4, label: 'أيام قرأت فيها' },
  { value: 5, label: 'في اليوم' },
];

describe('StatTotalsRow', () => {
  it('shows each total as one accessible text in Arabic digits', async () => {
    const view = await renderUi(<StatTotalsRow items={ITEMS} />);

    expect(view.getByRole('text', { name: '٢١ صفحات' })).toBeOnTheScreen();
    expect(view.getByRole('text', { name: '٤ أيام قرأت فيها' })).toBeOnTheScreen();
    expect(view.getByRole('text', { name: '٥ في اليوم' })).toBeOnTheScreen();
  });

  it('reads in English with Western digits', async () => {
    const view = await renderUi(<StatTotalsRow items={[{ value: 21, label: 'pages' }]} />, { locale: 'en' });

    expect(view.getByRole('text', { name: '21 pages' })).toBeOnTheScreen();
  });

  it('divides the columns with a hairline on the start side, except the first', async () => {
    const view = await renderUi(<StatTotalsRow items={ITEMS} testID="totals" />);
    const first = flatStyle(view.getByTestId('totals-0', hidden).props.style);
    const second = flatStyle(view.getByTestId('totals-1', hidden).props.style);

    expect(first.borderStartWidth).toBe(0);
    expect(second).toMatchObject({ borderStartWidth: 1, borderColor: themes.light.colors.line, flex: 1 });
  });

  it('renders nothing when there are no items', async () => {
    const view = await renderUi(<StatTotalsRow items={[]} testID="totals" />);

    expect(view.getByTestId('totals', hidden)).toBeOnTheScreen();
    expect(view.queryAllByRole('text')).toHaveLength(0);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/StatTotalsRow.tsx')).toEqual([]);
  });
});
