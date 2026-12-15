import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { SegmentedControl, UiText, V2Card, type SegmentedOption } from '@/shared/ui';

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
 * The period card (screens/frames/redesign-v2/ReadingStatsV2): a V2Card with the period switch, the eyebrow and the pages
 * of the period with the change from the previous one, the goal legend over the bar chart of pages per day or month,
 * and the totals.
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
  const { colors } = theme;
  const locale = useLocale();
  const options: SegmentedOption<Period>[] = PERIODS.map((key) => ({ key, label: t(PERIOD_LABEL[key]) }));

  return (
    <V2Card style={{ gap: theme.space[3], paddingHorizontal: 18, paddingVertical: 16 }} testID={testID}>
      <SegmentedControl onChange={onPeriodChange} options={options} testID={`${testID}-period`} value={period} />
      <View style={{ gap: 4 }}>
        <UiText style={{ color: colors.gold }} variant="label" weight={500}>
          {t(PERIOD_CAPTION[period])}
        </UiText>
        <UiText tone="ink" variant="displayMd" style={{ fontSize: 30, lineHeight: 38 }}>
          {t('readingStats.pages', { count: summary.pages, n: formatNumber(summary.pages, locale) })}
        </UiText>
        <PeriodChange changePercent={summary.changePercent} period={period} />
      </View>
      {goal !== undefined && goal > 0 ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }} testID={`${testID}-goal-legend`}>
          <View
            style={{
              borderColor: colors.gold,
              borderStyle: 'dashed',
              borderTopWidth: 1.5,
              width: 18,
            }}
          />
          <UiText tone="muted" variant="label">
            {t('readingStats.goalPerDay', { count: goal, n: formatNumber(goal, locale) })}
          </UiText>
        </View>
      ) : null}
      <PagesBarChart accessibilityLabel={chartLabel} buckets={summary.buckets} goal={goal} labels={labels} />
      <View style={{ backgroundColor: colors.cardStroke, height: theme.stroke.hairline }} />
      <StatTotalsRow
        items={[
          { label: t('readingStats.totals.pages'), value: summary.pages },
          { label: t('readingStats.totals.daysRead'), value: summary.daysRead },
          { label: t('readingStats.totals.perDay'), value: summary.averagePerReadDay },
        ]}
      />
    </V2Card>
  );
}
