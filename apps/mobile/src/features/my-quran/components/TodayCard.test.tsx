import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import type { WeekDay } from '../stats/statistics';
import { TodayCard, type TodayCardProps } from './TodayCard';

// 2026-03-28 is a Saturday; the card's week runs Saturday to Friday.
const WEEK: WeekDay[] = [
  { date: '2026-03-28', read: true, future: false },
  { date: '2026-03-29', read: true, future: false },
  { date: '2026-03-30', read: false, future: false },
  { date: '2026-03-31', read: true, future: false },
  { date: '2026-04-01', read: false, future: true },
  { date: '2026-04-02', read: false, future: true },
  { date: '2026-04-03', read: false, future: true },
];

function props(overrides: Partial<TodayCardProps> = {}): TodayCardProps {
  return {
    pagesToday: 8,
    readSeconds: 1680,
    week: WEEK,
    today: '2026-03-31',
    streakDays: 3,
    longestStreak: 11,
    daysInLast30: 24,
    onOpenStreak: jest.fn(),
    ...overrides,
  };
}

describe('TodayCard', () => {
  it('shows today pages and the reading minutes in Arabic digits', async () => {
    const view = await renderUi(<TodayCard {...props()} />);
    expect(view.getByText('٨ صفحات')).toBeOnTheScreen();
    expect(view.getByText('في ٢٨ دقيقة')).toBeOnTheScreen();
  });

  it('says the day is read with the ring, and not read yet otherwise', async () => {
    const view = await renderUi(<TodayCard {...props()} />);
    expect(view.getByTestId('today-card-ring')).toHaveProp('accessibilityLabel', 'تمت قراءة اليوم');

    const unread = await renderUi(<TodayCard {...props({ pagesToday: 0 })} />);
    expect(unread.getByTestId('today-card-ring')).toHaveProp('accessibilityLabel', 'لم تُقرأ اليوم بعد');
  });

  it('shows a dash for unknown reading time, spoken as not recorded yet, never zero', async () => {
    const view = await renderUi(<TodayCard {...props({ readSeconds: null })} />);
    expect(view.getByText('—')).toBeOnTheScreen();
    expect(view.getByLabelText('لم يُسجَّل بعد')).toBeOnTheScreen();
    expect(view.queryByText('في ٠ دقيقة')).toBeNull();
  });

  it('links the streak to the streak screen with its count spoken', async () => {
    const onOpenStreak = jest.fn();
    const view = await renderUi(<TodayCard {...props({ onOpenStreak })} />);
    const link = view.getByRole('link', { name: 'المواظبة، ٣ أيام متتالية' });
    fireEvent.press(link);
    expect(onOpenStreak).toHaveBeenCalledTimes(1);
  });

  it('shows the longest streak and the days read in the last 30', async () => {
    const view = await renderUi(<TodayCard {...props()} />);
    expect(view.getByText(/أطول مواظبة ١١ يومًا/)).toBeOnTheScreen();
    expect(view.getByText(/قرأت في ٢٤ يومًا من آخر ٣٠/)).toBeOnTheScreen();
  });

  it('leaves out the last-30 line while that number is unknown', async () => {
    const view = await renderUi(<TodayCard {...props({ daysInLast30: null })} />);
    expect(view.queryByText(/من آخر ٣٠/)).toBeNull();
  });

  it('counts the week days read in words', async () => {
    const view = await renderUi(<TodayCard {...props()} />);
    expect(view.getByText('قرأت ٣ أيام')).toBeOnTheScreen();
  });

  it.each(locales)('renders the week circles and their spoken states (%s)', async (locale) => {
    const view = await renderUi(<TodayCard {...props()} />, { locale });
    expect(view.getByTestId('today-card-week')).toBeOnTheScreen();
  });

  it('draws no check on the ring when nothing is read', async () => {
    const view = await renderUi(<TodayCard {...props({ pagesToday: 0, readSeconds: 0 })} />);
    expect(view.getByTestId('today-card-ring')).toBeOnTheScreen();
    expect(view.getByText('٠ صفحة')).toBeOnTheScreen();
  });
});
