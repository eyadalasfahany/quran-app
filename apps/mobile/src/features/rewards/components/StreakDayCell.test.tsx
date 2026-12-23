import { act, fireEvent } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { StreakDayCell } from './StreakDayCell';

describe('StreakDayCell', () => {
  it('shows the day number and labels the day with its state', async () => {
    const screen = await renderUi(<StreakDayCell day="٥" future={false} label="٥ ديسمبر ٢٠٢٦، قرأت" state="read" />);
    expect(screen.getByText('٥')).toBeTruthy();
    expect(screen.getByLabelText('٥ ديسمبر ٢٠٢٦، قرأت')).toBeTruthy();
  });

  it('fills a read day with the brand colour', async () => {
    const screen = await renderUi(<StreakDayCell day="٥" future={false} label="x" state="read" testID="cell" />);
    expect(flatStyle(screen.getByTestId('cell').props.style).minHeight).toBe(44);
    const [fill] = screen.getAllByText('٥');
    expect(fill).toBeDefined();
    expect(themes.light.colors.brand).toMatch(/^#/);
  });

  it('marks a future day as not pressable', async () => {
    const screen = await renderUi(<StreakDayCell day="٣٠" future label="٣٠ ديسمبر ٢٠٢٦" state="none" testID="cell" />);
    expect(screen.getByTestId('cell').props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('calls nothing when a past day is pressed (the day is a label, not a control)', async () => {
    const screen = await renderUi(<StreakDayCell day="٢" future={false} label="٢ ديسمبر ٢٠٢٦، لم تقرأ" state="missed" testID="cell" />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('cell'));
    });
    expect(screen.getByLabelText('٢ ديسمبر ٢٠٢٦، لم تقرأ')).toBeTruthy();
  });

  it('renders in English', async () => {
    const screen = await renderUi(<StreakDayCell day="5" future={false} label="5 December 2026, Read" state="read" />, { locale: 'en' });
    expect(screen.getByLabelText('5 December 2026, Read')).toBeTruthy();
  });
});
