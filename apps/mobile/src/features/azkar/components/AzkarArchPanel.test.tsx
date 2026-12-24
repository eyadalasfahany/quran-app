import { screen } from '@testing-library/react-native';

import { press } from '../../../../jest/azkar-ui-fixtures';
import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { AzkarArchState } from '../data/arch-state';
import { AzkarArchPanel } from './AzkarArchPanel';

const continueState: AzkarArchState = { state: 'continue', title: 'أذكار الصباح', completed: 12, total: 24, categoryId: 'morning', entryKey: null };
const startState: AzkarArchState = { state: 'start', title: 'أذكار المساء', completed: 0, total: 24, categoryId: 'evening', entryKey: null };
const doneState: AzkarArchState = { state: 'done', title: 'أذكار المساء', completed: 24, total: 24, categoryId: 'evening', entryKey: null };

describe('AzkarArchPanel', () => {
  it('shows the session in progress with its progress and a resume action that names it', async () => {
    const onPress = jest.fn();
    await renderUi(<AzkarArchPanel onPress={onPress} state={continueState} />);

    expect(screen.getByTestId('azkar-continue-card')).toBeOnTheScreen();
    expect(screen.getByText('تابع')).toBeOnTheScreen();
    expect(screen.getByText('أذكار الصباح')).toBeOnTheScreen();
    expect(screen.getByText('١٢ من ٢٤')).toBeOnTheScreen();
    await press(screen.getByRole('button', { name: 'متابعة، أذكار الصباح، ١٢ من ٢٤' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('offers to start this time of day with its dhikr count', async () => {
    const onPress = jest.fn();
    await renderUi(<AzkarArchPanel onPress={onPress} state={startState} />);

    expect(screen.getByText('حان وقتها')).toBeOnTheScreen();
    expect(screen.getByText('٢٤ ذكرًا')).toBeOnTheScreen();
    await press(screen.getByRole('button', { name: 'ابدأ، أذكار المساء، ٠ من ٢٤' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the done session with a check and no action', async () => {
    await renderUi(<AzkarArchPanel onPress={jest.fn()} state={doneState} />);

    expect(screen.getByText('أتممت')).toBeOnTheScreen();
    expect(screen.getByText('٢٤ من ٢٤')).toBeOnTheScreen();
    expect(screen.getByTestId('azkar-continue-card-done', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('renders the English labels', async () => {
    await renderUi(<AzkarArchPanel onPress={jest.fn()} state={{ ...startState, title: 'Evening', total: 6 }} />, { locale: 'en' });

    expect(screen.getByRole('button', { name: 'Start, Evening, 0 of 6' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/azkar/components/AzkarArchPanel.tsx')).toEqual([]);
  });
});
