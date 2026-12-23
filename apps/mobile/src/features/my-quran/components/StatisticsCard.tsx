import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { EmptyState, UiText, V2Card } from '@/shared/ui';
import { metricSeries, type StatMetric } from '../stats/metric-series';
import type { Statistics } from '../stats/statistics';

import { ComparisonLine } from './ComparisonLine';
import { MetricChips } from './MetricChips';
import { ReadingBars } from './ReadingBars';
import { StatisticsFigures, type FigureItem } from './StatisticsFigures';

export type StatisticsCardProps = {
  stats: Statistics;
  metric: StatMetric;
  onMetricChange: (metric: StatMetric) => void;
  onOpenMushaf: () => void;
  testID?: string;
};

/**
 * The period's card: the metric chips, the total with its comparison, the bars, and the four figures. With no activity at
 * all, the chart area is one line inviting the reader to open the mushaf, and the figures show calm zeros.
 */
export function StatisticsCard({ stats, metric, onMetricChange, onOpenMushaf, testID = 'statistics-card' }: StatisticsCardProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const series = metricSeries(stats, metric);
  const metricLabel = t(`myQuran.dashboard.metric.${metric}`);
  const periodLabel = t(`myQuran.dashboard.current.${stats.period}`);
  const noActivity =
    stats.figures.daysRead === 0 &&
    stats.pages.total === 0 &&
    stats.readSeconds.total === null &&
    stats.listenSeconds.total === 0 &&
    stats.tasbih.total === 0;

  const totalText =
    series.total === null
      ? '—'
      : t(`myQuran.dashboard.quantity.${series.unit}`, { count: series.total, formatted: formatNumber(series.total, locale) });
  const readSeconds = stats.figures.readSeconds;
  const minutesOfReading = readSeconds === null ? null : Math.round(readSeconds / 60);
  const figures: FigureItem[] = [
    {
      value: formatNumber(stats.figures.pages, locale),
      label: t('myQuran.dashboard.figure.pages', { count: stats.figures.pages }),
    },
    {
      value: formatNumber(stats.figures.ayahs, locale),
      label: t('myQuran.dashboard.figure.ayahs', { count: stats.figures.ayahs }),
    },
    minutesOfReading === null
      ? { value: '—', label: t('myQuran.dashboard.figure.minutesReading', { count: 0 }), spoken: t('myQuran.dashboard.today.unknownTime') }
      : {
          value: formatNumber(minutesOfReading, locale),
          label: t('myQuran.dashboard.figure.minutesReading', { count: minutesOfReading }),
        },
    {
      value: formatNumber(stats.figures.daysRead, locale),
      label: t('myQuran.dashboard.figure.days', { count: stats.figures.daysRead }),
    },
  ];

  return (
    <V2Card style={{ gap: theme.space[3], padding: theme.space[4] }} testID={testID}>
      <MetricChips onChange={onMetricChange} value={metric} />
      <View style={{ gap: 2 }}>
        <UiText tone="muted" variant="caption">
          {periodLabel}
        </UiText>
        <UiText accessibilityLabel={series.total === null ? t('myQuran.dashboard.today.unknownTime') : undefined} style={{ fontSize: 36, lineHeight: 63 }} variant="displayMd">
          {totalText}
        </UiText>
        <ComparisonLine period={stats.period} series={series} />
      </View>
      {noActivity ? (
        <EmptyState action={{ label: t('myQuran.empty.bookmarks.action'), onPress: onOpenMushaf }} testID={`${testID}-invite`} title={t('myQuran.dashboard.empty.invite')} />
      ) : (
        <ReadingBars
          buckets={series.buckets}
          metricLabel={metricLabel}
          period={stats.period}
          periodLabel={periodLabel}
          testID={`${testID}-bars`}
          unit={series.unit}
        />
      )}
      <StatisticsFigures items={figures} />
    </V2Card>
  );
}
