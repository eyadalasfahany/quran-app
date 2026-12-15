import { act, type RenderResult } from '@testing-library/react-native';

import { svgNodes } from '../../../../jest/svg-host';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi, svgPaint } from '../../../../jest/render-ui';
import { themes, uiFontFamilies } from '@/core/theme';
import type { PeriodBucket } from '../data/types';

import { niceAxisMax, PagesBarChart } from './PagesBarChart';

const hidden = { includeHiddenElements: true } as const;

const DAYS = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'];
const bucket = (index: number, pages: number, isCurrent = false): PeriodBucket => ({
  key: DAYS[index] ?? '',
  kind: 'day',
  pages,
  isCurrent,
});
const WEEK = [
  bucket(0, 7),
  bucket(1, 5),
  bucket(2, 6),
  bucket(3, 3, true),
  bucket(4, 0),
  bucket(5, 0),
  bucket(6, 0),
];
const WEEK_LABELS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
const LABEL = 'الصفحات كل يوم: السبت ٧، الأحد ٥';

// Gives the chart a width, as the layout pass does on a device. The state update needs an awaited act to flush.
async function measure(view: RenderResult, width: number) {
  const plot = view.getByTestId('chart-plot', hidden);
  await act(async () => {
    plot.props.onLayout({ nativeEvent: { layout: { width } } });
  });
}

describe('niceAxisMax', () => {
  it.each([
    [0, 5],
    [1, 5],
    [5, 5],
    [6, 10],
    [20, 20],
    [21, 50],
    [51, 100],
    [101, 200],
    [201, 500],
    [501, 1000],
    [1001, 2000],
  ])('takes %i to the axis top %i', (value, expected) => {
    expect(niceAxisMax(value)).toBe(expected);
  });
});

describe('PagesBarChart', () => {
  it('is one image with the given label', async () => {
    const view = await renderUi(
      <PagesBarChart accessibilityLabel={LABEL} buckets={WEEK} labels={WEEK_LABELS} testID="chart" />,
    );

    expect(view.getByRole('image', { name: LABEL })).toBeOnTheScreen();
  });

  it('draws a bar for each non-zero bucket and none for a zero bucket', async () => {
    const view = await renderUi(
      <PagesBarChart accessibilityLabel={LABEL} buckets={WEEK} labels={WEEK_LABELS} testID="chart" />,
    );
    await measure(view, 300);

    // Four bars have pages; the chart's grid lines are lines, not paths.
    expect(svgNodes(view.root, 'RNSVGPath')).toHaveLength(4);
  });

  it('draws the current bar at 45 % opacity', async () => {
    const view = await renderUi(
      <PagesBarChart accessibilityLabel={LABEL} buckets={WEEK} labels={WEEK_LABELS} testID="chart" />,
    );
    await measure(view, 300);
    const opacities = svgNodes(view.root, 'RNSVGPath').map((node) => node.props.opacity);

    expect(opacities).toEqual([1, 1, 1, 0.45]);
  });

  // Narrow bars: slot 300 / 7, bar 22 centred in the slot. Logical x 10.43 from the start edge.
  it.each([
    ['en', 'M10.43 '],
    ['ar', 'M267.57 '],
  ] as const)('places the first bucket at the start edge in %s', async (locale, prefix) => {
    const view = await renderUi(
      <PagesBarChart accessibilityLabel={LABEL} buckets={WEEK} labels={WEEK_LABELS} testID="chart" />,
      { locale },
    );
    await measure(view, 300);
    const [first] = svgNodes(view.root, 'RNSVGPath');

    expect(first?.props.d.startsWith(prefix)).toBe(true);
  });

  it('draws the dashed goal line in gold for day buckets, with its value', async () => {
    const view = await renderUi(
      <PagesBarChart accessibilityLabel={LABEL} buckets={WEEK} goal={5} labels={WEEK_LABELS} testID="chart" />,
    );
    await measure(view, 300);
    const lines = svgNodes(view.root, 'RNSVGLine');
    const goal = lines.find((line) => line.props.strokeDasharray);

    expect(goal?.props.stroke).toEqual(svgPaint(themes.light.colors.goldOnBrandSurface));
    expect(view.getByText('٥', hidden)).toBeOnTheScreen();
  });

  it('does not draw the goal for month buckets', async () => {
    const months: PeriodBucket[] = [
      { key: '2026-11', kind: 'month', pages: 40, isCurrent: false },
      { key: '2026-12', kind: 'month', pages: 20, isCurrent: true },
    ];
    const view = await renderUi(
      <PagesBarChart accessibilityLabel={LABEL} buckets={months} goal={5} labels={['نوفمبر', 'ديسمبر']} testID="chart" />,
    );
    await measure(view, 300);

    expect(svgNodes(view.root, 'RNSVGLine').filter((line) => line.props.strokeDasharray)).toHaveLength(0);
  });

  it('shows the axis top, the goal and zero on the end side', async () => {
    const view = await renderUi(
      <PagesBarChart accessibilityLabel={LABEL} buckets={WEEK} goal={5} labels={WEEK_LABELS} testID="chart" />,
    );

    expect(view.getByText('١٠', hidden)).toBeOnTheScreen();
    expect(view.getByText('٥', hidden)).toBeOnTheScreen();
    expect(view.getByText('٠', hidden)).toBeOnTheScreen();
  });

  it('marks the current label in bold ink and the rest muted', async () => {
    const view = await renderUi(
      <PagesBarChart accessibilityLabel={LABEL} buckets={WEEK} labels={WEEK_LABELS} testID="chart" />,
    );
    const current = view.getByText('ث', hidden);
    const other = view.getByText('س', hidden);

    expect(current.props.style.fontFamily).toBe(uiFontFamilies[700]);
    expect(other.props.style.fontFamily).toBe(uiFontFamilies[400]);
  });

  it('skips a label given as an empty string', async () => {
    const view = await renderUi(
      <PagesBarChart accessibilityLabel={LABEL} buckets={WEEK} labels={['', '', '', 'ث', '', '', '']} testID="chart" />,
    );

    expect(view.getByText('ث', hidden)).toBeOnTheScreen();
    expect(view.queryByText('س', hidden)).toBeNull();
  });

  it('keeps its parts out of the accessibility tree', async () => {
    const view = await renderUi(
      <PagesBarChart accessibilityLabel={LABEL} buckets={WEEK} goal={5} labels={WEEK_LABELS} testID="chart" />,
    );

    expect(view.getByTestId('chart-plot', hidden).props.accessibilityElementsHidden).toBe(true);
  });

  it('reads in English', async () => {
    const view = await renderUi(
      <PagesBarChart accessibilityLabel="Pages per day" buckets={WEEK} goal={5} labels={WEEK_LABELS} testID="chart" />,
      { locale: 'en' },
    );

    expect(view.getByRole('image', { name: 'Pages per day' })).toBeOnTheScreen();
    expect(view.getByText('10', hidden)).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/PagesBarChart.tsx')).toEqual([]);
  });
});
