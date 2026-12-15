import { i18n } from '@/core/i18n';

import { chartAccessibilityLabel, chartLabels } from './chart-labels';
import type { Period, PeriodBucket, PeriodSummary } from './types';

const day = (key: string, pages: number): PeriodBucket => ({ key, kind: 'day', pages, isCurrent: false });
const month = (key: string, pages: number): PeriodBucket => ({ key, kind: 'month', pages, isCurrent: false });

function summaryOf(period: Period, buckets: PeriodBucket[]): PeriodSummary {
  return {
    period,
    start: buckets[0]?.key ?? '',
    end: buckets[buckets.length - 1]?.key ?? '',
    pages: buckets.reduce((sum, bucket) => sum + bucket.pages, 0),
    daysRead: buckets.filter((bucket) => bucket.pages > 0).length,
    averagePerReadDay: 0,
    buckets,
    previousPages: null,
    changePercent: null,
  };
}

// 2026-12-19 is a Saturday; the seven days run Saturday to Friday, as the week starts on Saturday here.
const WEEK = ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'];

describe('chartLabels', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('ar');
  });

  it('labels a week by the day initials, in reading order', () => {
    const summary = summaryOf('week', WEEK.map((key) => day(key, 0)));

    expect(chartLabels(summary, i18n.t, 'ar')).toEqual(['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج']);
  });

  it('labels the month on days 1, 5, 10, 15, 20, 25 and 30 only, in Arabic digits', () => {
    const buckets = Array.from({ length: 31 }, (_, index) => day(`2026-12-${String(index + 1).padStart(2, '0')}`, 0));
    const labels = chartLabels(summaryOf('month', buckets), i18n.t, 'ar');

    expect(labels[0]).toBe('١');
    expect(labels[4]).toBe('٥');
    expect(labels[9]).toBe('١٠');
    expect(labels[29]).toBe('٣٠');
    expect(labels.filter((label) => label !== '')).toHaveLength(7);
    expect(labels[1]).toBe('');
  });

  it('uses Western digits for the month chart in English', async () => {
    await i18n.changeLanguage('en');
    const buckets = Array.from({ length: 31 }, (_, index) => day(`2026-12-${String(index + 1).padStart(2, '0')}`, 0));
    const labels = chartLabels(summaryOf('month', buckets), i18n.t, 'en');

    expect(labels[9]).toBe('10');
  });

  it('labels a year by the month number, not its name (developer, 15 Dec 2026)', () => {
    const buckets = Array.from({ length: 12 }, (_, index) => month(`2026-${String(index + 1).padStart(2, '0')}`, 0));
    const labels = chartLabels(summaryOf('year', buckets), i18n.t, 'ar');

    expect(labels.slice(0, 3)).toEqual(['١', '٢', '٣']);
    expect(labels[11]).toBe('١٢');
  });

  it('labels a year in English with 1 to 12', async () => {
    await i18n.changeLanguage('en');
    const buckets = Array.from({ length: 12 }, (_, index) => month(`2026-${String(index + 1).padStart(2, '0')}`, 0));

    const labels = chartLabels(summaryOf('year', buckets), i18n.t, 'en');

    expect(labels[0]).toBe('1');
    expect(labels[11]).toBe('12');
  });

  it('labels every month of a short all-time chart', () => {
    const buckets = [month('2026-01', 1), month('2026-02', 1), month('2026-03', 1)];

    expect(chartLabels(summaryOf('all', buckets), i18n.t, 'ar')).toEqual(['١', '٢', '٣']);
  });

  it('labels at most six evenly spaced months of a long all-time chart', () => {
    const buckets = Array.from({ length: 12 }, (_, index) => month(`2026-${String(index + 1).padStart(2, '0')}`, 1));
    const labels = chartLabels(summaryOf('all', buckets), i18n.t, 'ar');
    const shown = labels.map((label, index) => (label === '' ? null : index)).filter((index) => index !== null);

    expect(shown).toEqual([0, 2, 4, 7, 9, 11]);
  });
});

describe('chartAccessibilityLabel', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('ar');
  });

  it('lists the non-zero days and the goal, in Arabic', () => {
    const summary = summaryOf('week', [day(WEEK[0] ?? '', 7), day(WEEK[1] ?? '', 5), day(WEEK[2] ?? '', 0)]);

    expect(chartAccessibilityLabel(summary, 5, i18n.t, 'ar')).toBe(
      'الصفحات كل يوم: السبت ٧، الأحد ٥، الهدف ٥ صفحات',
    );
  });

  it('lists the days in English with the goal', async () => {
    await i18n.changeLanguage('en');
    const summary = summaryOf('week', [day(WEEK[0] ?? '', 7), day(WEEK[1] ?? '', 5)]);

    expect(chartAccessibilityLabel(summary, 5, i18n.t, 'en')).toBe(
      'Pages per day: Saturday 7, Sunday 5, Goal 5 pages',
    );
  });

  it('names the month chart by day, and leaves out the goal when there is none', () => {
    const summary = summaryOf('month', [day('2026-12-07', 5)]);

    expect(chartAccessibilityLabel(summary, undefined, i18n.t, 'ar')).toBe('الصفحات كل يوم: يوم ٧: ٥');
  });

  it('names the year chart by month, without a goal', () => {
    const summary = summaryOf('year', [month('2026-01', 10), month('2026-02', 0)]);

    expect(chartAccessibilityLabel(summary, undefined, i18n.t, 'ar')).toBe('الصفحات كل شهر: يناير ١٠');
  });

  it('adds the year to each month of the all-time chart', () => {
    const summary = summaryOf('all', [month('2026-01', 10)]);

    expect(chartAccessibilityLabel(summary, undefined, i18n.t, 'ar')).toBe('الصفحات كل شهر: يناير ٢٠٢٦ ١٠');
  });
});
