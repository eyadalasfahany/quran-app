import { fireEvent } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';
import type { PeriodBucket, PeriodSummary } from '../data/types';

import { PeriodStatsCard } from './PeriodStatsCard';

const buckets: PeriodBucket[] = [
  { key: '2026-12-19', kind: 'day', pages: 7, isCurrent: false },
  { key: '2026-12-20', kind: 'day', pages: 5, isCurrent: true },
  { key: '2026-12-21', kind: 'day', pages: 9, isCurrent: false },
];

const summary: PeriodSummary = {
  period: 'week',
  start: '2026-12-19',
  end: '2026-12-25',
  pages: 21,
  daysRead: 4,
  averagePerReadDay: 5,
  buckets,
  previousPages: 17,
  changePercent: 26,
};

const CHART = 'الصفحات كل يوم: السبت ٧، الأحد ٥، الهدف ٥ صفحات';

function renderCard(overrides: Partial<React.ComponentProps<typeof PeriodStatsCard>> = {}) {
  const props = {
    period: 'week' as const,
    onPeriodChange: jest.fn(),
    summary,
    labels: ['س', 'ح', 'ن'],
    goal: 5,
    chartLabel: CHART,
    ...overrides,
  };
  return { props, ui: <PeriodStatsCard {...props} /> };
}

describe('PeriodStatsCard', () => {
  it('shows the period, its pages, the change and the totals in Arabic', async () => {
    const { ui } = renderCard();
    const view = await renderUi(ui);

    expect(view.getByText('أسبوع')).toBeOnTheScreen();
    expect(view.getByText('شهر')).toBeOnTheScreen();
    expect(view.getByText('سنة')).toBeOnTheScreen();
    expect(view.getByText('الكل')).toBeOnTheScreen();
    expect(view.getByText('هذا الأسبوع')).toBeOnTheScreen();
    expect(view.getByText('٢١ صفحة')).toBeOnTheScreen();
    expect(view.getByText('أكثر بـ٢٦٪ من الأسبوع الماضي')).toBeOnTheScreen();
    expect(view.getByLabelText('٢١ صفحات')).toBeOnTheScreen();
    expect(view.getByLabelText('٤ أيام قرأت فيها')).toBeOnTheScreen();
    expect(view.getByLabelText('٥ في اليوم')).toBeOnTheScreen();
  });

  it('gives the chart its accessible sentence', async () => {
    const { ui } = renderCard();
    const view = await renderUi(ui);

    expect(view.getByLabelText(CHART)).toBeOnTheScreen();
  });

  it('reports the chosen period when another segment is pressed', async () => {
    const { props, ui } = renderCard();
    const view = await renderUi(ui);

    await fireEvent.press(view.getByText('شهر'));

    expect(props.onPeriodChange).toHaveBeenCalledWith('month');
  });

  it('shows the caption of the chosen period', async () => {
    const view = await renderUi(<PeriodStatsCard {...renderCard({ period: 'year' }).props} summary={{ ...summary, period: 'year', changePercent: null }} />);

    expect(view.getByText('هذه السنة')).toBeOnTheScreen();
  });

  it('shows the English wording', async () => {
    const { ui } = renderCard({ chartLabel: 'Pages per day: Saturday 7' });
    const view = await renderUi(ui, { locale: 'en' });

    expect(view.getByText('Week')).toBeOnTheScreen();
    expect(view.getByText('This week')).toBeOnTheScreen();
    expect(view.getByText('21 pages')).toBeOnTheScreen();
    expect(view.getByText('Pages')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/PeriodStatsCard.tsx')).toEqual([]);
  });

  it('draws the goal legend above the chart when the chart has a daily goal', async () => {
    const { ui } = renderCard();
    const view = await renderUi(ui);

    expect(view.getByTestId('period-stats-card-goal-legend')).toBeOnTheScreen();
    expect(view.getByText('هدفك ٥ صفحات يوميًا', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('hides the goal legend when the chart has no goal', async () => {
    const { ui } = renderCard({ goal: undefined });
    const view = await renderUi(ui);

    expect(view.queryByTestId('period-stats-card-goal-legend')).toBeNull();
  });
});
