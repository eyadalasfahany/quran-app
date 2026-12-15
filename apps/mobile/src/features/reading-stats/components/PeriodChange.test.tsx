import { featureComponentLiterals } from '../../../../jest/ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { PeriodChange } from './PeriodChange';

// The row is one accessible text; its inner caption repeats the label, so queries read the row's own label.
describe('PeriodChange', () => {
  it('reads a rise against last week in Arabic, with Arabic-Indic percent', async () => {
    const view = await renderUi(<PeriodChange changePercent={26} period="week" testID="change" />);

    expect(view.getByTestId('change').props.accessibilityLabel).toBe('أكثر بـ٢٦٪ من الأسبوع الماضي');
    expect(view.getByTestId('change').props.accessibilityRole).toBe('text');
  });

  it('reads a fall with the absolute value', async () => {
    const view = await renderUi(<PeriodChange changePercent={-12.4} period="month" testID="change" />);

    expect(view.getByTestId('change').props.accessibilityLabel).toBe('أقل بـ١٢٪ من الشهر الماضي');
  });

  it('names last year for the year view', async () => {
    const view = await renderUi(<PeriodChange changePercent={3} period="year" testID="change" />);

    expect(view.getByTestId('change').props.accessibilityLabel).toBe('أكثر بـ٣٪ من السنة الماضية');
  });

  it('reads a rise in English', async () => {
    const view = await renderUi(<PeriodChange changePercent={26} period="week" testID="change" />, { locale: 'en' });

    expect(view.getByTestId('change').props.accessibilityLabel).toBe('26% more than last week');
  });

  it('reads a fall in English with the absolute value', async () => {
    const view = await renderUi(<PeriodChange changePercent={-12} period="week" testID="change" />, { locale: 'en' });

    expect(view.getByTestId('change').props.accessibilityLabel).toBe('12% less than last week');
  });

  it.each([
    ['null', null, 'week'],
    ['zero', 0, 'week'],
    ['the all-time view', 40, 'all'],
    ['a change that rounds to zero', 0.2, 'week'],
  ] as const)('renders nothing for %s', async (_name, changePercent, period) => {
    const view = await renderUi(<PeriodChange changePercent={changePercent} period={period} testID="change" />);

    expect(view.queryByTestId('change')).toBeNull();
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<PeriodChange changePercent={5} period="week" testID="change" />, { locale });

    expect(view.getByTestId('change').props.accessibilityLabel).toBeTruthy();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/PeriodChange.tsx')).toEqual([]);
  });
});
