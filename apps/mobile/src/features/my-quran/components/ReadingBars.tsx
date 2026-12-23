import { useState } from 'react';
import { I18nManager, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatDate, formatNumber, useLocale } from '@/core/i18n';
import { arabizeDigits } from '@/core/i18n/numbers';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';
import { spokenComma } from '@/shared/ui/v2-tone';
import type { Bucket } from '../stats/buckets';
import { axisTop, axisValues, axisWidth, barHeight, barWidth, BAR_RADIUS, indexAt } from '../stats/chart-geometry';
import { bucketMidday, labelledIndexes, todayIndex } from '../stats/chart-labels';
import type { ChartUnit } from '../stats/metric-series';
import type { Period } from '../stats/period';

// The frame's chart: bars rise from a baseline 132 pt down, the top grid line sits 8 pt from the top, and the axis
// labels take the last 26 pt on the end side (the frame's padding-inline-end).
const BASELINE = 132;
const GRID_TOP = 8;
const GRID_MID = 70;
const LABEL_TOP = BASELINE + 6;
const CHART_HEIGHT = 158;
const PAST_OPACITY = 0.55;
// A month's slot is about 10 pt wide: labels may spill over their neighbours' empty space, and never wrap.
const LABEL_SPILL = { marginHorizontal: -24 } as const;

export type ReadingBarsProps = {
  period: Period;
  buckets: readonly Bucket[];
  unit: ChartUnit;
  /** The metric's name, spoken first in the chart's summary. */
  metricLabel: string;
  /** The period's name, e.g. «هذا الأسبوع». */
  periodLabel: string;
  testID?: string;
};

function speechLocale(locale: 'ar' | 'en'): string {
  return locale === 'ar' ? 'ar' : 'en';
}

/** The bar's day, or its month and year for year and all. */
function spokenDate(bucket: Bucket, period: Period, locale: 'ar' | 'en'): string {
  const date = new Date(bucketMidday(bucket));
  if (period === 'week' || period === 'month') {
    return formatDate(date.getTime(), locale);
  }
  const text = new Intl.DateTimeFormat(speechLocale(locale), { month: 'long', year: 'numeric' }).format(date);
  return locale === 'ar' ? arabizeDigits(text) : text;
}

/** The short label under a bar: a weekday letter, a day number, a month initial, or the year. */
function axisLabel(bucket: Bucket, period: Period, locale: 'ar' | 'en'): string {
  const date = new Date(bucketMidday(bucket));
  if (period === 'week') {
    return new Intl.DateTimeFormat(speechLocale(locale), { weekday: 'narrow' }).format(date);
  }
  if (period === 'month') {
    return formatNumber(date.getDate(), locale);
  }
  if (period === 'year') {
    return new Intl.DateTimeFormat(speechLocale(locale), { month: 'narrow' }).format(date);
  }
  return formatNumber(date.getFullYear(), locale);
}

/**
 * The period's chart as the frame draws it: one hue, rounded bar tops on a baseline, today's bar in the stronger tone and
 * its label bold. Future and unknown bars draw nothing. Tapping selects the nearest bar and shows its date and value
 * above the chart. For a screen reader the chart is one adjustable element: it speaks the summary, and increment and
 * decrement move through the bars.
 */
export function ReadingBars({ period, buckets, unit, metricLabel, periodLabel, testID = 'reading-bars' }: ReadingBarsProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const { colors } = theme;
  const [width, setWidth] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  if (buckets.length === 0) {
    return null;
  }

  const isRtl = I18nManager.isRTL;
  const count = buckets.length;
  const today = todayIndex(buckets);
  const selectedFromKey = selectedKey === null ? -1 : buckets.findIndex((bucket) => bucket.key === selectedKey);
  const selected = selectedFromKey >= 0 ? selectedFromKey : today;
  const top = axisTop(buckets.map((bucket) => bucket.value));
  const [axisTopValue, axisMidValue, axisZero] = axisValues(top);
  const axisText = [axisTopValue, axisMidValue, axisZero].map((value) => formatNumber(value, locale));
  // The axis is as wide as its longest label needs (26 pt at least), so large totals are never clipped.
  const AXIS_WIDTH = axisWidth(Math.max(...axisText.map((text) => text.length)));
  const plotWidth = Math.max(0, width - AXIS_WIDTH);
  const slot = count > 0 ? plotWidth / count : 0;
  const bar = barWidth(slot);
  const labelled = labelledIndexes(period, count);

  const valueText = (bucket: Bucket): string => {
    if (bucket.future) {
      return t('myQuran.dashboard.chart.future');
    }
    if (bucket.value === null) {
      return t('myQuran.dashboard.chart.unknown');
    }
    const amount = Math.round(bucket.value);
    return t(`myQuran.dashboard.quantity.${unit}`, { count: amount, formatted: formatNumber(amount, locale) });
  };

  const describe = (index: number): string => {
    const bucket = buckets[index];
    return bucket ? `${spokenDate(bucket, period, locale)}${spokenComma(locale)}${valueText(bucket)}` : '';
  };

  const summary = t('myQuran.dashboard.chart.summary', {
    metric: metricLabel,
    period: periodLabel,
    values: buckets
      .map((bucket, index) => (bucket.future || bucket.value === null ? null : describe(index)))
      .filter((item): item is string => item !== null)
      .join(spokenComma(locale)),
  });

  const move = (step: number) => {
    const next = Math.min(count - 1, Math.max(0, selected + step));
    const bucket = buckets[next];
    if (bucket) {
      setSelectedKey(bucket.key);
    }
  };

  const tap = (x: number) => {
    const index = indexAt(x, plotWidth, count, isRtl);
    const bucket = buckets[index];
    if (bucket) {
      setSelectedKey(bucket.key);
    }
  };

  const axis = [
    { y: GRID_TOP, text: axisText[0] ?? '' },
    { y: GRID_MID, text: axisText[1] ?? '' },
    { y: BASELINE, text: axisText[2] ?? '' },
  ];

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <UiText style={{ minHeight: 18 }} variant="caption" weight={600}>
        {selected >= 0 && buckets[selected] ? `${spokenDate(buckets[selected], period, locale)}: ${valueText(buckets[selected])}` : ''}
      </UiText>
      <View
        accessible
        accessibilityActions={[
          { name: 'increment', label: t('myQuran.dashboard.chart.next') },
          { name: 'decrement', label: t('myQuran.dashboard.chart.previous') },
        ]}
        accessibilityHint={t('myQuran.dashboard.chart.hint')}
        accessibilityLabel={summary}
        accessibilityRole="adjustable"
        accessibilityValue={{ text: selected >= 0 ? describe(selected) : '' }}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'increment') {
            move(1);
          } else if (event.nativeEvent.actionName === 'decrement') {
            move(-1);
          }
        }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        // A touch selects the bar under it. A responder, not a Pressable, so the touch lands on this one element.
        onResponderGrant={(event) => tap(event.nativeEvent.locationX)}
        onStartShouldSetResponder={() => true}
        pointerEvents="box-only"
        style={{ height: CHART_HEIGHT }}
        testID={`${testID}-chart`}
      >
        {/* Grid lines: dashed at the top and the middle, solid on the baseline. */}
        {[GRID_TOP, GRID_MID, BASELINE].map((y) => (
          <View
            key={y}
            style={{
              borderColor: colors.cardStroke,
              borderStyle: y === BASELINE ? 'solid' : 'dashed',
              borderTopWidth: 1,
              end: AXIS_WIDTH,
              position: 'absolute',
              start: 0,
              top: y,
            }}
          />
        ))}
        {axis.map((line) => (
          <UiText
            key={line.y}
            style={{ end: 0, position: 'absolute', top: line.y - 8, width: AXIS_WIDTH - 4, textAlign: 'left', fontSize: 11, lineHeight: 16 }}
            tone="muted"
            variant="label"
          >
            {line.text}
          </UiText>
        ))}
        {/* Bars: the row runs from the start edge, so in Arabic the first bar is on the right. */}
        <View style={{ end: AXIS_WIDTH, flexDirection: 'row', height: BASELINE, position: 'absolute', start: 0, top: 0 }}>
          {buckets.map((bucket, index) => {
            const height = bucket.future ? 0 : barHeight(bucket.value, top);
            const isToday = index === today;
            return (
              <View
                key={bucket.key}
                style={{ alignItems: 'center', flex: 1, justifyContent: 'flex-end' }}
                testID={`${testID}-bar-${index}`}
              >
                {isToday && bucket.value !== null && !bucket.future ? (
                  <UiText align="center" numberOfLines={1} style={{ ...LABEL_SPILL, alignSelf: 'stretch', fontSize: 12, lineHeight: 16 }} variant="label" weight={600}>
                    {formatNumber(Math.round(bucket.value), locale)}
                  </UiText>
                ) : null}
                <View
                  testID={`${testID}-fill-${index}`}
                  style={{
                    backgroundColor: colors.brand,
                    borderTopLeftRadius: BAR_RADIUS,
                    borderTopRightRadius: BAR_RADIUS,
                    height,
                    opacity: index === today || index === selected ? 1 : PAST_OPACITY,
                    width: bar,
                  }}
                />
              </View>
            );
          })}
        </View>
        {/* Labels under the baseline: sparse, so none overlap. Today's label is bold. */}
        <View style={{ end: AXIS_WIDTH, flexDirection: 'row', position: 'absolute', start: 0, top: LABEL_TOP }}>
          {buckets.map((bucket, index) => (
            <View key={bucket.key} style={{ alignItems: 'center', flex: 1 }}>
              {labelled.has(index) ? (
                <UiText
                  align="center"
                  numberOfLines={1}
                  style={{ ...LABEL_SPILL, alignSelf: 'stretch', fontSize: 12, lineHeight: 16 }}
                  tone={index === today ? 'ink' : 'muted'}
                  variant="label"
                  weight={index === today ? 600 : 400}
                >
                  {axisLabel(bucket, period, locale)}
                </UiText>
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
