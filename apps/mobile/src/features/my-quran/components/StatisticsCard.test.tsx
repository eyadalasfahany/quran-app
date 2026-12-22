import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import type { Bucket } from '../stats/buckets';
import type { MetricStatistics, Statistics } from '../stats/statistics';
import { StatisticsCard, type StatisticsCardProps } from './StatisticsCard';

function bucket(key: string, value: number | null): Bucket {
  return { key, start: key, end: key, value, future: false };
}

function metric(total: number | null, buckets: Bucket[], comparison: MetricStatistics['comparison'] = null): MetricStatistics {
  return { total, buckets, comparison };
}

function stats(overrides: Partial<Statistics> = {}): Statistics {
  const empty = metric(0, [], null);
  return {
    period: 'week',
    range: { start: '2026-03-29', end: '2026-04-04' },
    today: { pages: 0, readSeconds: null },
    week: [],
    pages: metric(33, [bucket('2026-03-29', 4), bucket('2026-03-30', 6)], { current: 33, previous: 24 }),
    readSeconds: metric(1680, [bucket('2026-03-29', 600)], null),
    listenSeconds: empty,
    tasbih: metric(1240, [], null),
    figures: { pages: 33, ayahs: 312, readSeconds: 1680, daysRead: 6 },
    totals: { listenSeconds: 2760, azkarSessions: 11, tasbih: 1240, hadith: 17, duas: 5 },
    ...overrides,
  };
}

function props(overrides: Partial<StatisticsCardProps> = {}): StatisticsCardProps {
  return { stats: stats(), metric: 'pages', onMetricChange: jest.fn(), onOpenMushaf: jest.fn(), ...overrides };
}

describe('StatisticsCard', () => {
  it.each(locales)('draws the total, its comparison, the bars and the four figures (%s)', async (locale) => {
    const view = await renderUi(<StatisticsCard {...props()} />, { locale });
    expect(view.getByTestId('statistics-card-bars')).toBeOnTheScreen();
    expect(view.getByTestId('statistics-figures')).toBeOnTheScreen();
    if (locale === 'ar') {
      expect(view.getByText('٣٣ صفحة')).toBeOnTheScreen();
      expect(view.getByText('أكثر بـ٩ صفحات من الأسبوع الماضي')).toBeOnTheScreen();
      expect(view.getByText('٣١٢')).toBeOnTheScreen();
    }
  });

  it('shows the reading time as a dash spoken as not recorded yet, never zero', async () => {
    const view = await renderUi(
      <StatisticsCard {...props({ metric: 'readTime', stats: stats({ readSeconds: metric(null, [bucket('2026-03-29', null)]) }) })} />,
    );
    expect(view.getByText('—')).toBeOnTheScreen();
    expect(view.getByLabelText('لم يُسجَّل بعد')).toBeOnTheScreen();
  });

  it('chooses a metric from its chips', async () => {
    const onMetricChange = jest.fn();
    const view = await renderUi(<StatisticsCard {...props({ onMetricChange })} />);
    fireEvent.press(view.getByTestId('metric-chips-tasbih'));
    expect(onMetricChange).toHaveBeenCalledWith('tasbih');
  });

  it('shows calm zeros and one invitation with a mushaf button on the first use', async () => {
    const onOpenMushaf = jest.fn();
    const empty = stats({
      pages: metric(0, [], null),
      readSeconds: metric(null, [], null),
      tasbih: metric(0, [], null),
      figures: { pages: 0, ayahs: 0, readSeconds: null, daysRead: 0 },
    });
    const view = await renderUi(<StatisticsCard {...props({ stats: empty, onOpenMushaf })} />);
    expect(view.getByText('اقرأ أول صفحة، وستمتلئ لوحتك هنا')).toBeOnTheScreen();
    expect(view.queryByTestId('statistics-card-bars')).toBeNull();
    fireEvent.press(view.getByRole('button', { name: 'افتح المصحف' }));
    expect(onOpenMushaf).toHaveBeenCalledTimes(1);
  });

  it('hides the comparison line for «all»', async () => {
    const view = await renderUi(<StatisticsCard {...props({ stats: stats({ period: 'all', pages: metric(33, [], null) }) })} />);
    expect(view.queryByText(/من الأسبوع الماضي/)).toBeNull();
  });
});
