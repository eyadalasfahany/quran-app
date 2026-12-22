import { locales, renderUi } from '../../../../jest/render-ui';
import type { WeekDay } from '../stats/statistics';
import { WeekCircles } from './WeekCircles';

// 2026-03-28 is a Saturday.
const WEEK: WeekDay[] = [
  { date: '2026-03-28', read: true, future: false },
  { date: '2026-03-29', read: true, future: false },
  { date: '2026-03-30', read: false, future: false },
  { date: '2026-03-31', read: true, future: false },
  { date: '2026-04-01', read: false, future: true },
  { date: '2026-04-02', read: false, future: true },
  { date: '2026-04-03', read: false, future: true },
];

describe('WeekCircles', () => {
  it.each(locales)('spells each day with its state in words (%s)', async (locale) => {
    const view = await renderUi(<WeekCircles days={WEEK} today="2026-03-31" />, { locale });
    expect(view.getByTestId('week-circles-2026-03-28')).toBeOnTheScreen();
    expect(view.getAllByRole('image')).toHaveLength(7);
    expect(view.getAllByRole('image', { name: locale === 'ar' ? /، قرأت$/ : /, read$/ })).toHaveLength(3);
  });

  it('marks an unread past day and a future day differently in words', async () => {
    const view = await renderUi(<WeekCircles days={WEEK} today="2026-03-31" />);
    expect(view.getByTestId('week-circles-2026-03-30').props.accessibilityLabel).toMatch(/لم تقرأ/);
    expect(view.getByTestId('week-circles-2026-04-01').props.accessibilityLabel).toMatch(/لم يأتِ بعد/);
  });

  it('gives a read day its spoken state', async () => {
    const view = await renderUi(<WeekCircles days={WEEK} today="2026-03-31" />);
    expect(view.getByTestId('week-circles-2026-03-28').props.accessibilityLabel).toMatch(/قرأت/);
  });

  it('renders nothing but the circles for an empty week', async () => {
    const view = await renderUi(<WeekCircles days={[]} today="2026-03-31" />);
    expect(view.queryAllByRole('image')).toHaveLength(0);
  });
});
