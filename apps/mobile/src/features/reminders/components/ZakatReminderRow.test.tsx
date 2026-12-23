import { fireEvent, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { locales, renderUi } from '../../../../jest/render-ui';

import { ZakatReminderRow } from './ZakatReminderRow';

import { readZakatDate } from '@/features/zakat/data/zakat-date-repository';
import { syncZakatReminder } from '@/features/zakat/reminders/zakat-reminder-service';

jest.mock('@/features/zakat/data/zakat-date-repository', () => ({
  readZakatDate: jest.fn(),
}));
jest.mock('@/features/zakat/reminders/zakat-reminder-service', () => ({
  syncZakatReminder: jest.fn(() => Promise.resolve()),
}));

describe('ZakatReminderRow', () => {
  beforeEach(() => {
    storage.clearAll();
    jest.clearAllMocks();
    jest.mocked(readZakatDate).mockResolvedValue(null);
  });

  it('is off with a hint when no date is saved', async () => {
    const view = await renderUi(<ZakatReminderRow />);
    await waitFor(() => {
      expect(view.getByText('احفظ تاريخ الزكاة من الحاسبة أولًا.')).toBeOnTheScreen();
    });
    expect(view.getByTestId('zakat-reminder-hub').props.value).toBe(false);
  });

  it('turns on after permission when a date is saved', async () => {
    jest.mocked(readZakatDate).mockResolvedValue({
      savedAt: new Date(2026, 11, 21, 12),
      hijri: { year: 1448, month: 7, day: 2 },
    });
    const view = await renderUi(<ZakatReminderRow />);
    await waitFor(() => {
      expect(view.getByRole('switch')).toBeTruthy();
    });
    fireEvent(view.getByTestId('zakat-reminder-hub'), 'valueChange', true);
    await waitFor(() => {
      expect(storage.getBoolean(storageKeys.zakat.reminder)).toBe(true);
    });
    expect(syncZakatReminder).toHaveBeenCalled();
  });

  it('asks for permission when turning on', async () => {
    jest.mocked(readZakatDate).mockResolvedValue({
      savedAt: new Date(2026, 11, 21, 12),
      hijri: { year: 1448, month: 7, day: 2 },
    });
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    const view = await renderUi(<ZakatReminderRow />);
    await waitFor(() => {
      expect(view.getByRole('switch')).toBeTruthy();
    });
    fireEvent(view.getByTestId('zakat-reminder-hub'), 'valueChange', true);
    await waitFor(() => {
      expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
    });
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<ZakatReminderRow />, { locale });
    expect(view.getByTestId('zakat-reminder-hub-row')).toBeTruthy();
  });
});
