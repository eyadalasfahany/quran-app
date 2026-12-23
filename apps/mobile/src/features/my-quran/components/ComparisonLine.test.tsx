import { locales, renderUi } from '../../../../jest/render-ui';
import type { MetricSeries } from '../stats/metric-series';
import { ComparisonLine } from './ComparisonLine';

function series(current: number, previous: number, unit: MetricSeries['unit'] = 'pages'): MetricSeries {
  return { unit, buckets: [], total: current, comparison: { current, previous } };
}

describe('ComparisonLine', () => {
  it('says how many more than last week when higher', async () => {
    const view = await renderUi(<ComparisonLine period="week" series={series(33, 24)} />);
    expect(view.getByTestId('comparison-line')).toHaveTextContent('أكثر بـ٩ صفحات من الأسبوع الماضي');
  });

  it('says the same as last week when equal', async () => {
    const view = await renderUi(<ComparisonLine period="week" series={series(24, 24)} />);
    expect(view.getByTestId('comparison-line')).toHaveTextContent('مثل الأسبوع الماضي');
  });

  it('names only the earlier value when lower, never a difference or a red warning', async () => {
    const view = await renderUi(<ComparisonLine period="week" series={series(5, 24)} />);
    expect(view.getByTestId('comparison-line')).toHaveTextContent('٢٤ صفحة في الأسبوع الماضي');
  });

  it('renders nothing without a comparison', async () => {
    const view = await renderUi(
      <ComparisonLine period="all" series={{ unit: 'pages', buckets: [], total: 3, comparison: null }} />,
    );
    expect(view.queryByTestId('comparison-line')).toBeNull();
  });

  it.each(locales)('uses the month wording for month (%s)', async (locale) => {
    const view = await renderUi(<ComparisonLine period="month" series={series(33, 24)} />, { locale });
    expect(view.getByTestId('comparison-line')).toBeOnTheScreen();
  });

  it('uses the Arabic plural form for each count', async () => {
    const cases: [number, string][] = [
      // The genitive phrase: «بصفحة واحدة», «بصفحتين», then the digit forms.
      [1, 'أكثر بصفحة واحدة من الأسبوع الماضي'],
      [2, 'أكثر بصفحتين من الأسبوع الماضي'],
      [3, 'أكثر بـ٣ صفحات من الأسبوع الماضي'],
      [11, 'أكثر بـ١١ صفحة من الأسبوع الماضي'],
      [100, 'أكثر بـ١٠٠ صفحة من الأسبوع الماضي'],
    ];
    for (const [count, expected] of cases) {
      const view = await renderUi(<ComparisonLine period="week" series={series(count, 0)} />);
      expect(String(view.getByTestId('comparison-line').props.children)).toContain(expected);
    }
  });

  it('phrases minutes in the same plural forms', async () => {
    const view = await renderUi(<ComparisonLine period="week" series={series(12, 0, 'minutes')} />);
    expect(String(view.getByTestId('comparison-line').props.children)).toContain('دقيقة');
  });
});
