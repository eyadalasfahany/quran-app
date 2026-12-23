import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { StreakCard } from './StreakCard';

const props = {
  streak: 'reading' as const,
  title: 'مواظبة القراءة',
  start: false,
  startLabel: 'ابدأ اليوم',
  count: '١٤',
  unit: 'يومًا',
  states: ['read', 'read', 'read', 'read', 'read', 'read', 'today'] as const,
  longest: 'الأطول: ٤٠ يومًا',
  accessibilityLabel: 'مواظبة القراءة، ١٤ يومًا، قرأت اليوم، الأطول: ٤٠ يومًا',
  tone: 'brand' as const,
  statusIcon: 'check' as const,
};

describe('StreakCard', () => {
  it('shows the title, the number, the status with its icon, and the longest streak', async () => {
    const screen = await renderUi(<StreakCard {...props} onPress={jest.fn()} status="قرأت اليوم" />);
    expect(screen.getByText('مواظبة القراءة')).toBeTruthy();
    expect(screen.getByText('١٤')).toBeTruthy();
    expect(screen.getByText('قرأت اليوم')).toBeTruthy();
    expect(screen.getByText('الأطول: ٤٠ يومًا')).toBeTruthy();
  });

  it('shows «ابدأ اليوم» in place of the number before the first day, and no longest line at zero', async () => {
    const screen = await renderUi(
      <StreakCard {...props} count="٠" longest={null} onPress={jest.fn()} start startLabel="ابدأ اليوم" status="اقرأ صفحة لتبدأ" statusIcon="book" tone="muted" />,
    );
    expect(screen.getByText('ابدأ اليوم')).toBeTruthy();
    expect(screen.queryByText('٠')).toBeNull();
    expect(screen.queryByText(/الأطول/)).toBeNull();
    expect(screen.getByText('اقرأ صفحة لتبدأ')).toBeTruthy();
  });

  it('opens when pressed, with its accessibility label that names the streak, the status and the longest run', async () => {
    const onPress = jest.fn();
    const screen = await renderUi(<StreakCard {...props} onPress={onPress} status="اقرأ صفحة اليوم" statusIcon={null} tone="goldInk" />);
    fireEvent.press(screen.getByRole('button', { name: props.accessibilityLabel }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders in English', async () => {
    const screen = await renderUi(
      <StreakCard {...props} accessibilityLabel="Reading streak, 14 days, Read today, Longest: 40 days" onPress={jest.fn()} status="Read today" />,
      { locale: 'en' },
    );
    expect(screen.getByRole('button', { name: 'Reading streak, 14 days, Read today, Longest: 40 days' })).toBeTruthy();
  });
});
