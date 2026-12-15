import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import type { WeekDay } from '../data/types';

import { WeekGoalDay } from './WeekGoalDay';

const hidden = { includeHiddenElements: true } as const;
const day = (state: WeekDay['state'], fraction = 0, pages = 0): WeekDay => ({
  date: '2026-12-15',
  weekday: 2,
  pages,
  state,
  fraction,
});

describe('WeekGoalDay', () => {
  it('draws a filled brand circle with a check when the goal is met', async () => {
    const view = await renderUi(<WeekGoalDay day={day('met', 1, 5)} size="regular" target={5} testID="d" />);
    const circle = view.getByTestId('d', hidden);

    expect(circle).toBeOnTheScreen();
    expect(view.getByRole('text', { name: 'الثلاثاء، بلغت هدفك' })).toBeOnTheScreen();
  });

  it('shows the partial ring and today’s progress for today', async () => {
    const view = await renderUi(<WeekGoalDay day={day('today', 0.6, 3)} size="regular" target={5} />);

    expect(view.getByRole('text', { name: 'الثلاثاء، اليوم، ٣ من ٥ صفحات' })).toBeOnTheScreen();
    expect(view.getByText('ث', hidden)).toBeOnTheScreen();
  });

  it.each(['missed', 'future'] as const)('shows just the day name for a %s day', async (state) => {
    const view = await renderUi(<WeekGoalDay day={day(state, 0.2, 1)} size="regular" target={5} />);

    expect(view.getByRole('text', { name: 'الثلاثاء' })).toBeOnTheScreen();
  });

  it('uses the small size', async () => {
    const view = await renderUi(<WeekGoalDay day={day('met', 1, 5)} size="small" target={5} />);

    expect(view.getByRole('text', { name: 'الثلاثاء، بلغت هدفك' })).toBeOnTheScreen();
  });

  it('reads the English letter and name', async () => {
    const view = await renderUi(<WeekGoalDay day={day('met', 1, 5)} size="regular" target={5} />, { locale: 'en' });

    expect(view.getByRole('text', { name: 'Tuesday, goal met' })).toBeOnTheScreen();
    expect(view.getByText('T', hidden)).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/WeekGoalDay.tsx')).toEqual([]);
    expect(themes.light.colors.line).toBeDefined();
  });
});
