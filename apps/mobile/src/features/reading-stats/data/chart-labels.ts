import type { TFunction } from 'i18next';

import type { Locale } from '@/core/i18n/locale';
import { formatNumber } from '@/core/i18n/numbers';

import { weekdayOf } from './stats';
import type { PeriodBucket, PeriodSummary } from './types';

// Literal keys, so the typed `t` checks each one against ar.json (the pattern of WeekGoalDay). Index is 0 = Sunday.
const DAY_INITIAL = [
  'readingStats.dayInitial.0',
  'readingStats.dayInitial.1',
  'readingStats.dayInitial.2',
  'readingStats.dayInitial.3',
  'readingStats.dayInitial.4',
  'readingStats.dayInitial.5',
  'readingStats.dayInitial.6',
] as const;

const DAY_NAME = [
  'readingStats.dayName.0',
  'readingStats.dayName.1',
  'readingStats.dayName.2',
  'readingStats.dayName.3',
  'readingStats.dayName.4',
  'readingStats.dayName.5',
  'readingStats.dayName.6',
] as const;

// Index is the month minus one (January = 0).
const MONTH_SHORT = [
  'readingStats.monthShort.1',
  'readingStats.monthShort.2',
  'readingStats.monthShort.3',
  'readingStats.monthShort.4',
  'readingStats.monthShort.5',
  'readingStats.monthShort.6',
  'readingStats.monthShort.7',
  'readingStats.monthShort.8',
  'readingStats.monthShort.9',
  'readingStats.monthShort.10',
  'readingStats.monthShort.11',
  'readingStats.monthShort.12',
] as const;

const MONTH_NAME = [
  'readingStats.monthName.1',
  'readingStats.monthName.2',
  'readingStats.monthName.3',
  'readingStats.monthName.4',
  'readingStats.monthName.5',
  'readingStats.monthName.6',
  'readingStats.monthName.7',
  'readingStats.monthName.8',
  'readingStats.monthName.9',
  'readingStats.monthName.10',
  'readingStats.monthName.11',
  'readingStats.monthName.12',
] as const;

// Days of the month that carry an axis label on the month chart.
const MONTH_LABEL_DAYS = new Set([1, 5, 10, 15, 20, 25, 30]);
// The all-time chart labels at most this many evenly spaced months.
const ALL_TIME_LABELS = 6;

type Translate = TFunction;

// Looks a key up by index; the fallback is the first key, since the index is always in range.
const pick = <K extends string>(keys: readonly K[], index: number): K => keys[index] ?? (keys[0] as K);

// Keys are YYYY-MM-DD for day buckets and YYYY-MM for month buckets (ADR 0116, `PeriodBucket`).
const dayOfMonth = (key: string): number => Number(key.slice(8, 10));
const monthIndex = (key: string): number => Number(key.slice(5, 7)) - 1;
const yearOf = (key: string): number => Number(key.slice(0, 4));

/** The short axis label of each bucket; an empty string draws no label. */
export function chartLabels(summary: PeriodSummary, t: Translate, locale: Locale): string[] {
  const { buckets, period } = summary;
  if (period === 'week') {
    return buckets.map((bucket) => t(pick(DAY_INITIAL, weekdayOf(bucket.key))));
  }
  if (period === 'month') {
    return buckets.map((bucket) => {
      const day = dayOfMonth(bucket.key);
      return MONTH_LABEL_DAYS.has(day) ? formatNumber(day, locale) : '';
    });
  }
  if (period === 'year') {
    return buckets.map((bucket) => t(pick(MONTH_SHORT, monthIndex(bucket.key))));
  }
  const shown = new Set(allTimeLabelIndexes(buckets.length));
  return buckets.map((bucket, index) => (shown.has(index) ? t(pick(MONTH_SHORT, monthIndex(bucket.key))) : ''));
}

function allTimeLabelIndexes(count: number): number[] {
  if (count <= ALL_TIME_LABELS) {
    return Array.from({ length: count }, (_, index) => index);
  }
  return Array.from({ length: ALL_TIME_LABELS }, (_, step) =>
    Math.round((step * (count - 1)) / (ALL_TIME_LABELS - 1)),
  );
}

function itemText(bucket: PeriodBucket, period: PeriodSummary['period'], t: Translate, locale: Locale): string {
  const pages = formatNumber(bucket.pages, locale);
  if (period === 'week') {
    return t('readingStats.chart.item', { label: t(pick(DAY_NAME, weekdayOf(bucket.key))), n: pages });
  }
  if (period === 'month') {
    return t('readingStats.chart.dayItem', { label: formatNumber(dayOfMonth(bucket.key), locale), n: pages });
  }
  const month = t(pick(MONTH_NAME, monthIndex(bucket.key)));
  const label = period === 'year' ? month : `${month} ${formatNumber(yearOf(bucket.key), locale)}`;
  return t('readingStats.chart.item', { label, n: pages });
}

/**
 * The chart's accessible summary (ADR 0116): the non-zero buckets, then the goal when the chart draws one, e.g.
 * «الصفحات كل يوم: السبت ٧، الأحد ٥، الهدف ٥ صفحات». `goal` is passed only for the week and month charts.
 */
export function chartAccessibilityLabel(
  summary: PeriodSummary,
  goal: number | undefined,
  t: Translate,
  locale: Locale,
): string {
  const unit = t(summary.period === 'week' || summary.period === 'month' ? 'readingStats.chart.perDay' : 'readingStats.chart.perMonth');
  const items = summary.buckets
    .filter((bucket) => bucket.pages > 0)
    .map((bucket) => itemText(bucket, summary.period, t, locale));
  if (goal !== undefined) {
    items.push(t('readingStats.chart.goal', { count: goal, n: formatNumber(goal, locale) }));
  }
  return t('readingStats.chart.sentence', { unit, items: items.join(t('readingStats.chart.separator')) });
}
