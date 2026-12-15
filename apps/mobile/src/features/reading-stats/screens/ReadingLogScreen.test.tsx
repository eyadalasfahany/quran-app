import { router } from 'expo-router';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { toLocalDateString } from '@/features/khatma/data/plan';

import { renderUi } from '../../../../jest/render-ui';
import { useReadingDays } from '../data/hooks';
import { setDayPages } from '../data/repository';
import { ReadingLogScreen } from './ReadingLogScreen';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
  useIsFocused: () => true,
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

jest.mock('../data/hooks', () => ({ useReadingDays: jest.fn(() => []) }));

jest.mock('../data/repository', () => ({
  MUSHAF_PAGE_COUNT: 604,
  setDayPages: jest.fn(),
}));

const today = toLocalDateString(new Date());

function savedToday(pages: number) {
  jest.mocked(useReadingDays).mockReturnValue([{ date: today, pages }]);
}

describe('ReadingLogScreen', () => {
  beforeEach(() => {
    jest.mocked(useReadingDays).mockReturnValue([]);
    jest.mocked(setDayPages).mockClear();
    jest.mocked(router.back).mockClear();
  });

  it('starts at the total already saved for today', async () => {
    savedToday(7);
    const view = await renderUi(<ReadingLogScreen />);

    expect(view.getByTestId('pages-log-stepper-number')).toHaveTextContent('٧');
  });

  it('starts at 0 when nothing is saved for today', async () => {
    const view = await renderUi(<ReadingLogScreen />);

    expect(view.getByTestId('pages-log-stepper-number')).toHaveTextContent('٠');
  });

  it('changes the total from the stepper and the quick adds', async () => {
    const view = await renderUi(<ReadingLogScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'أكثر' }));
    await fireEvent.press(view.getByRole('button', { name: 'إضافة ٥ صفحات' }));
    await fireEvent.press(view.getByRole('button', { name: 'إضافة جزء، ٢٠ صفحة' }));
    expect(view.getByTestId('pages-log-stepper-number')).toHaveTextContent('٢٦');

    await fireEvent.press(view.getByRole('button', { name: 'أقل' }));
    expect(view.getByTestId('pages-log-stepper-number')).toHaveTextContent('٢٥');
  });

  it('clamps at 0 and at 604', async () => {
    const low = await renderUi(<ReadingLogScreen />);
    expect(low.getByRole('button', { name: 'أقل' })).toBeDisabled();

    savedToday(603);
    const high = await renderUi(<ReadingLogScreen />);
    await fireEvent.press(high.getByRole('button', { name: 'إضافة جزء، ٢٠ صفحة' }));
    expect(high.getByTestId('pages-log-stepper-number')).toHaveTextContent('٦٠٤');
    expect(high.getByRole('button', { name: 'أكثر' })).toBeDisabled();
    expect(high.getByRole('button', { name: 'إضافة جزء، ٢٠ صفحة' })).toBeEnabled();
  });

  it('saves the day total, replacing it, and closes', async () => {
    savedToday(7);
    const view = await renderUi(<ReadingLogScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'إضافة ٥ صفحات' }));
    await fireEvent.press(view.getByRole('button', { name: 'حفظ' }));

    expect(setDayPages).toHaveBeenCalledWith({ date: today, pages: 12, now: expect.any(Number) });
    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
  });

  it('closes without writing when cancel is pressed', async () => {
    const view = await renderUi(<ReadingLogScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'أكثر' }));
    await fireEvent.press(view.getByRole('button', { name: 'إلغاء' }));

    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(setDayPages).not.toHaveBeenCalled();
  });

  it('shows the English wording', async () => {
    const view = await renderUi(<ReadingLogScreen />, { locale: 'en' });

    expect(view.getByRole('header', { name: 'Log your reading' })).toBeOnTheScreen();
    expect(view.getByText('How many pages did you read today?')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
  });
});
