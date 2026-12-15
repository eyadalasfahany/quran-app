import { featureComponentLiterals } from '../../../../jest/ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import type { WeekDay, WeekDayState } from '../data/types';

import { WeekGoalRow } from './WeekGoalRow';

const hidden = { includeHiddenElements: true } as const;

// 2026-12-13 is a Sunday; the row runs from there in reading order.
const DATES = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'];

function week(states: WeekDayState[], pages = [5, 7, 3, 0, 0, 0, 0], fractions = [1, 1, 0.6, 0, 0, 0, 0]): WeekDay[] {
  return states.map((state, index) => ({
    date: DATES[index] ?? '',
    weekday: index,
    pages: pages[index] ?? 0,
    state,
    isToday: state === 'today',
    fraction: fractions[index] ?? 0,
  }));
}

const SAMPLE = week(['met', 'met', 'today', 'future', 'future', 'future', 'future']);

describe('WeekGoalRow', () => {
  it('is a list of seven days, each one labelled', async () => {
    const view = await renderUi(<WeekGoalRow days={SAMPLE} target={5} />);

    const list = view.getByTestId('week-goal-row', hidden);

    expect(list.props.accessibilityRole).toBe('list');
    expect(list.props.accessibilityLabel).toBe('أيام هذا الأسبوع');
    DATES.forEach((date) => expect(view.getByTestId(`week-goal-row-${date}`, hidden)).toBeOnTheScreen());
  });

  it('reads met, today and other days with their state', async () => {
    const view = await renderUi(<WeekGoalRow days={SAMPLE} target={5} />);

    expect(view.getByRole('text', { name: 'الأحد، بلغت هدفك' })).toBeOnTheScreen();
    expect(view.getByRole('text', { name: 'الاثنين، بلغت هدفك' })).toBeOnTheScreen();
    expect(view.getByRole('text', { name: 'الثلاثاء، اليوم، ٣ من ٥ صفحات' })).toBeOnTheScreen();
    expect(view.getByRole('text', { name: 'الأربعاء' })).toBeOnTheScreen();
  });

  it('keeps the array order in reading direction (first day first)', async () => {
    const view = await renderUi(<WeekGoalRow days={SAMPLE} target={5} testID="row" />);
    const row = flatStyle(view.getByTestId('row', hidden).props.style);

    expect(row.flexDirection).toBe('row');
    expect(view.getAllByRole('text').map((node) => node.props.accessibilityLabel)[0]).toBe('الأحد، بلغت هدفك');
  });

  it('reads in English', async () => {
    const view = await renderUi(<WeekGoalRow days={SAMPLE} target={5} />, { locale: 'en' });

    expect(view.getByTestId('week-goal-row', hidden).props.accessibilityLabel).toBe('Days this week');
    expect(view.getByRole('text', { name: 'Sunday, goal met' })).toBeOnTheScreen();
    expect(view.getByRole('text', { name: 'Tuesday, today, 3 of 5 pages' })).toBeOnTheScreen();
  });

  it('uses the small size', async () => {
    const view = await renderUi(<WeekGoalRow days={SAMPLE} size="small" target={5} />);

    expect(view.getByRole('text', { name: 'الأحد، بلغت هدفك' })).toBeOnTheScreen();
  });

  it('hides the whole row from screen readers when hidden', async () => {
    const view = await renderUi(<WeekGoalRow days={SAMPLE} hidden target={5} testID="row" />);
    const row = view.getByTestId('row', hidden);

    expect(row.props.accessibilityElementsHidden).toBe(true);
    expect(row.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(view.queryAllByRole('text')).toHaveLength(0);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/WeekGoalRow.tsx')).toEqual([]);
    expect(featureComponentLiterals('features/reading-stats/components/WeekGoalDay.tsx')).toEqual([]);
    expect(themes.light.colors.brand).toBeDefined();
  });
});
