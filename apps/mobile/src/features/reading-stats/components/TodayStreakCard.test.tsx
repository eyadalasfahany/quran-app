import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';
import type { WeekDay } from '../data/types';

import { TodayStreakCard } from './TodayStreakCard';

const week: WeekDay[] = Array.from({ length: 7 }, (_, index) => ({
  date: `2026-12-${19 + index}`,
  weekday: (6 + index) % 7,
  pages: index < 3 ? 5 : 0,
  state: index < 3 ? 'met' : 'future',
  isToday: index === 2,
  fraction: index < 3 ? 1 : 0,
}));

const base = {
  todayPages: 3,
  target: 5,
  streak: 9,
  weekDays: week,
  longest: 11,
  goalDays30: 24,
};

describe('TodayStreakCard', () => {
  it('shows today, the pages left for the goal, the streak and the footnote in Arabic', async () => {
    const view = await renderUi(<TodayStreakCard {...base} />);

    expect(view.getByText('اليوم')).toBeOnTheScreen();
    expect(view.getByText('٣ صفحات')).toBeOnTheScreen();
    expect(view.getByText('بقيت صفحتان لهدفك')).toBeOnTheScreen();
    expect(view.getByLabelText('٩ أيام متتالية')).toBeOnTheScreen();
    expect(view.getByText('هذا الأسبوع')).toBeOnTheScreen();
    expect(view.getByText('هدفك ٥ صفحات يوميًا')).toBeOnTheScreen();
    expect(view.getByText('أطول سلسلة ١١ يومًا · بلغت هدفك في ٢٤ يومًا من آخر ٣٠')).toBeOnTheScreen();
  });

  it('says the goal is reached once today meets it', async () => {
    const view = await renderUi(<TodayStreakCard {...base} todayPages={5} />);

    expect(view.getByText('بلغت هدفك')).toBeOnTheScreen();
    expect(view.queryByText(/بقيت/)).toBeNull();
  });

  it.each([
    [1, 'بقيت صفحة واحدة لهدفك'],
    [4, 'بقيت ٤ صفحات لهدفك'],
  ])('uses the Arabic plural for %i pages left', async (remaining, text) => {
    const view = await renderUi(<TodayStreakCard {...base} todayPages={5 - remaining} />);

    expect(view.getByText(text)).toBeOnTheScreen();
  });

  it('shows the English wording', async () => {
    const view = await renderUi(<TodayStreakCard {...base} />, { locale: 'en' });

    expect(view.getByText('Today')).toBeOnTheScreen();
    expect(view.getByText('3 pages')).toBeOnTheScreen();
    expect(view.getByText('2 more pages to reach your goal')).toBeOnTheScreen();
    expect(view.getByText('Longest streak 11 days · Goal met on 24 of the last 30 days')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/TodayStreakCard.tsx')).toEqual([]);
  });
});
