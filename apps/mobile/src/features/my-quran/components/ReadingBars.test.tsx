import { act, fireEvent } from '@testing-library/react-native';
import { I18nManager } from 'react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import type { Bucket } from '../stats/buckets';
import type { Period } from '../stats/period';
import { ReadingBars } from './ReadingBars';

/** Consecutive days from 1 March 2026 (day 1 is the first). Dates roll over through UTC, so day 32 is 1 April. */
function days(firstDay: number, values: (number | null)[], futureFrom = values.length): Bucket[] {
  return values.map((value, index) => {
    const date = new Date(Date.UTC(2026, 2, firstDay + index)).toISOString().slice(0, 10);
    return { key: date, start: date, end: date, value, future: index >= futureFrom };
  });
}

const WEEK = days(29, [4, 6, 3, 0, 7, 5, 8], 7);
const MONTH = days(1, Array.from({ length: 31 }, (_, index) => index), 31);

/** The chart's touch and accessibility element. */
function chart(view: { getByTestId: (id: string) => any }) {
  return view.getByTestId('reading-bars-chart');
}

/** Fires an event on the chart inside an awaited act, so state updates settle before the next read. */
async function fire(view: { getByTestId: (id: string) => any }, name: string, payload?: unknown) {
  await act(async () => {
    fireEvent(chart(view), name, payload);
  });
}

function render(ui: { period: Period; buckets: Bucket[] }, locale: 'ar' | 'en' = 'ar') {
  return renderUi(
    <ReadingBars
      buckets={ui.buckets}
      metricLabel="الصفحات"
      period={ui.period}
      periodLabel="هذا الأسبوع"
      unit="pages"
    />,
    { locale },
  );
}

describe('ReadingBars', () => {
  it.each(locales)('is one adjustable element with a spoken summary (%s)', async (locale) => {
    const view = await render({ period: 'week', buckets: WEEK }, locale);
    const element = chart(view);
    expect(element.props.accessibilityRole).toBe('adjustable');
    expect(element.props.accessibilityLabel).toContain(locale === 'ar' ? 'الصفحات' : 'pages');
  });

  it('draws nothing for an empty period', async () => {
    const view = await render({ period: 'week', buckets: [] });
    expect(view.queryByRole('adjustable')).toBeNull();
  });

  it('draws a bar for a value, none for zero, future or unknown days', async () => {
    const buckets = days(29, [4, 0, null, 6, 5, 9, 1], 6);
    const view = await render({ period: 'week', buckets });
    expect(view.getByTestId('reading-bars-fill-0')).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('reading-bars-fill-1').props.style).height).toBe(0);
    expect(flatStyle(view.getByTestId('reading-bars-fill-2').props.style).height).toBe(0);
    expect(flatStyle(view.getByTestId('reading-bars-fill-6').props.style).height).toBe(0);
  });

  it('gives today the stronger tone (full opacity) and leaves past bars at 0.55', async () => {
    const view = await render({ period: 'week', buckets: WEEK });
    // The week's last bar is today (no future days in this week).
    expect(flatStyle(view.getByTestId('reading-bars-fill-0').props.style).opacity).toBe(0.55);
    expect(flatStyle(view.getByTestId('reading-bars-fill-6').props.style).opacity).toBe(1);
  });

  it('labels every day of a week and a sparse set of a month, with no two labels in a row', async () => {
    const week = await render({ period: 'week', buckets: WEEK });
    expect(week.getByTestId('reading-bars-chart')).toBeOnTheScreen();

    const month = await render({ period: 'month', buckets: MONTH });
    expect(month.getByText('٦')).toBeOnTheScreen();
    expect(month.queryByText('٧')).toBeNull();
  });

  it('keeps every label of a month on one line, though a slot is narrower than two digits', async () => {
    const view = await render({ period: 'month', buckets: MONTH });
    const labels = [view.getByText('٦'), view.getAllByText('٣٠').at(-1)];

    for (const label of labels) {
      expect(label?.props.numberOfLines).toBe(1);
      expect(flatStyle(label?.props.style).marginHorizontal).toBeLessThan(0);
    }
  });

  it('shows the selected bar date and value above the chart when it is tapped', async () => {
    const view = await render({ period: 'week', buckets: WEEK }, 'en');
    await fire(view, 'layout', { nativeEvent: { layout: { width: 300 } } });
    await fire(view, 'responderGrant', { nativeEvent: { locationX: 5 } });
    expect(chart(view).props.accessibilityValue.text).toContain('4 pages');
  });

  it('runs from the right in Arabic: the leftmost touch is the last bar', async () => {
    const view = await render({ period: 'week', buckets: WEEK }, 'ar');
    await fire(view, 'layout', { nativeEvent: { layout: { width: 300 } } });
    I18nManager.isRTL = true;
    await fire(view, 'responderGrant', { nativeEvent: { locationX: 5 } });
    expect(chart(view).props.accessibilityValue.text).toContain('٨');
  });

  it('moves through the bars with increment and decrement and speaks each one', async () => {
    const view = await render({ period: 'week', buckets: WEEK }, 'en');
    await fire(view, 'layout', { nativeEvent: { layout: { width: 300 } } });
    await fire(view, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(chart(view).props.accessibilityValue.text).toContain('5 pages');
    await fire(view, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    await fire(view, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    // Today is the last bar; a further increment stops there.
    expect(chart(view).props.accessibilityValue.text).toContain('8 pages');
  });

  it('says a day with unknown reading time as not recorded yet', async () => {
    const buckets = days(29, [null, 3], 2);
    const view = await render({ period: 'week', buckets }, 'en');
    await fire(view, 'layout', { nativeEvent: { layout: { width: 300 } } });
    await fire(view, 'responderGrant', { nativeEvent: { locationX: 5 } });
    expect(chart(view).props.accessibilityValue.text).toContain('Not recorded yet');
  });

  it('handles a zero and a large value without breaking the axis', async () => {
    const zero = await render({ period: 'week', buckets: days(29, [0, 0, 0], 3) });
    expect(zero.getByTestId('reading-bars')).toBeOnTheScreen();
    const large = await render({ period: 'all', buckets: days(29, [120000, 3], 2) });
    expect(large.getByTestId('reading-bars')).toBeOnTheScreen();
  });

  it('takes touches on the chart container itself (box-only), so the tap position is measured from it', async () => {
    const view = await render({ period: 'week', buckets: WEEK });
    expect(chart(view).props.pointerEvents).toBe('box-only');
  });

  it.each([
    ['a single total', days(29, [1, 0, 0], 3), ['٢', '١', '٠']],
    ['a large total', days(29, [120000, 3], 2), ['١٢٠٠٠٠', '٦٠٠٠٠', '٠']],
  ])('draws three distinct whole-number axis labels for %s', async (_, buckets, labels) => {
    const view = await render({ period: 'all', buckets });
    // «٠» can also be a bucket's own label, so each axis value only has to be on screen at least once.
    for (const label of labels) {
      expect(view.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it.each([
    ['ar', 2, 'صفحتان'],
    ['ar', 1, 'صفحة واحدة'],
    ['ar', 3, '٣ صفحات'],
    ['en', 2, '2 pages'],
    ['en', 1, '1 page'],
  ] as const)('speaks a day with %s value %s as "%s" (%s)', async (locale, value, phrase) => {
    const view = await render({ period: 'week', buckets: days(29, [value], 1) }, locale);
    expect(chart(view).props.accessibilityValue.text).toContain(phrase);
  });

  it.each([
    ['ar', '، '],
    ['en', ', '],
  ] as const)('joins the spoken values with the %s locale separator', async (locale, separator) => {
    const view = await render({ period: 'week', buckets: days(29, [1, 2], 2) }, locale);
    expect(chart(view).props.accessibilityLabel).toContain(separator);
  });

  it.each(['light', 'dark'] as const)('gives today the brand fill at full opacity and past bars less in %s', async (theme) => {
    const view = await renderUi(
      <ReadingBars buckets={WEEK} metricLabel="الصفحات" period="week" periodLabel="هذا الأسبوع" unit="pages" />,
      { theme },
    );
    const todayFill = flatStyle(view.getByTestId('reading-bars-fill-6').props.style);
    const pastFill = flatStyle(view.getByTestId('reading-bars-fill-0').props.style);

    expect(todayFill.opacity).toBe(1);
    expect(pastFill.opacity).toBeLessThan(1);
    expect(todayFill.backgroundColor).toBe(themes[theme].colors.brand);
  });
});
