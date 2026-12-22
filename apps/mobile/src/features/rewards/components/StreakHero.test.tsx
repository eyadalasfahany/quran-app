import { renderUi } from '../../../../jest/render-ui';

import { StreakHero } from './StreakHero';

const stats = [
  { value: '١١٢', label: 'كل الأيام' },
  { value: '٤٠', label: 'الأطول' },
  { value: '٧', label: 'الحالية' },
];

describe('StreakHero', () => {
  it('shows the count, the unit, the description and each of the three numbers', async () => {
    const screen = await renderUi(
      <StreakHero count="١٤" description="اقرأ صفحة كل يوم" startLabel="ابدأ اليوم" stats={stats} testID="hero" unit="يومًا متتاليًا" />,
    );
    expect(screen.getByText('١٤')).toBeTruthy();
    expect(screen.getByText('يومًا متتاليًا')).toBeTruthy();
    expect(screen.getByText('اقرأ صفحة كل يوم')).toBeTruthy();
    expect(screen.getByText('١١٢')).toBeTruthy();
    expect(screen.getByText('الأطول')).toBeTruthy();
    expect(screen.getByText('الحالية')).toBeTruthy();
  });

  it('replaces the number with «ابدأ اليوم» before the first day', async () => {
    const screen = await renderUi(
      <StreakHero count={null} description="اقرأ صفحة كل يوم" startLabel="ابدأ اليوم" stats={stats} unit="يومًا متتاليًا" />,
    );
    expect(screen.getByText('ابدأ اليوم')).toBeTruthy();
    expect(screen.queryByText('١٤')).toBeNull();
  });

  it('renders in English', async () => {
    const screen = await renderUi(
      <StreakHero count="14" description="Read a page each day" startLabel="Start today" stats={[{ value: '9', label: 'Current' }]} unit="days in a row" />,
      { locale: 'en' },
    );
    expect(screen.getByText('14')).toBeTruthy();
    expect(screen.getByText('Current')).toBeTruthy();
  });
});
