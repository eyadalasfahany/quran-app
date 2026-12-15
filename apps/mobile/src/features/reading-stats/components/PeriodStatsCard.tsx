import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Card, Divider, SegmentedControl, UiText, type SegmentedOption } from '@/shared/ui';

import type { Period, PeriodSummary } from '../data/types';

import { PagesBarChart } from './PagesBarChart';
import { PeriodChange } from './PeriodChange';
import { StatTotalsRow } from './StatTotalsRow';

const PERIOD_LABEL = {
  week: 'readingStats.period.week',
  month: 'readingStats.period.month',
  year: 'readingStats.period.year',
  all: 'readingStats.period.all',
} as const;

const PERIOD_CAPTION = {
  week: 'readingStats.periodCaption.week',
  month: 'readingStats.periodCaption.month',
  year: 'readingStats.periodCaption.year',
  all: 'readingStats.periodCaption.all',
} as const;

const PERIODS: Period[] = ['week', 'month', 'year', 'all'];

/**
 * The period card (screens/frames/khatma-account/ReadingStats): the period switch, the pages of the period with the change
 * from the previous one, the bar chart of pages per day or month with the goal line, and the totals.
 */
export function PeriodStatsCard({
  period,
  onPeriodChange,
  summary,
  labels,
  goal,
  chartLabel,
  testID = 'period-stats-card',
}: {
  period: Period;
  onPeriodChange: (period: Period) => void;
  summary: PeriodSummary;
  labels: string[];
  goal?: number;
  chartLabel: string;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const options: SegmentedOption<Period>[] = PERIODS.map((key) => ({ key, label: t(PERIOD_LABEL[key]) }));

  return (
    <Card padding={4} radius="hero" style={{ gap: theme.space[3] }} testID={testID}>
      <SegmentedControl onChange={onPeriodChange} options={options} testID={`${testID}-period`} value={period} />
      <View style={{ gap: 2 }}>
        <UiText tone="muted" variant="caption">
          {t(PERIOD_CAPTION[period])}
        </UiText>
        <UiText tone="ink" variant="displayLg" weight={700}>
          {t('readingStats.pages', { count: summary.pages, n: formatNumber(summary.pages, locale) })}
        </UiText>
        <PeriodChange changePercent={summary.changePercent} period={period} />
      </View>
      <PagesBarChart accessibilityLabel={chartLabel} buckets={summary.buckets} goal={goal} labels={labels} />
      <Divider />
      <StatTotalsRow
        items={[
          { label: t('readingStats.totals.pages'), value: summary.pages },
          { label: t('readingStats.totals.daysRead'), value: summary.daysRead },
          { label: t('readingStats.totals.perDay'), value: summary.averagePerReadDay },
        ]}
      />
    </Card>
  );
}
