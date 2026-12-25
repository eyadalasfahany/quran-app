import { fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';

import { locales, renderUi } from '../../../../jest/render-ui';

import { MuhasabaReminders } from './MuhasabaReminders';

const mockAzkar = { available: true };
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/azkar/data', () => ({
  useAzkarAvailable: () => mockAzkar.available,
  useSessionCategoryProgress: () => [{ id: 'evening', title: 'أذكار المساء', done: 0, total: 3 }],
}));

describe('MuhasabaReminders', () => {
  it.each(locales)('opens the reminder of an Azkar session (%s)', async (locale) => {
    mockAzkar.available = true;
    const view = await renderUi(<MuhasabaReminders />, { locale });
    await fireEvent.press(view.getByTestId('muhasaba-reminders-evening'));
    expect(router.push).toHaveBeenLastCalledWith('/azkar/reminders?category=evening');
  });

  it('keeps the other reminders without Azkar content', async () => {
    mockAzkar.available = false;
    const view = await renderUi(<MuhasabaReminders />);
    expect(view.queryByTestId('muhasaba-reminders-evening')).toBeNull();
    expect(view.getByTestId('muhasaba-reminders-prayers')).toBeOnTheScreen();
  });
});
