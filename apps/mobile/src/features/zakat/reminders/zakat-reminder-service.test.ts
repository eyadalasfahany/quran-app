import * as Notifications from 'expo-notifications';

import { openUserDb } from '@/core/db/user/open';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { openUserTestStore } from '../../../../jest/user-test-db';
import { clearZakatDate, saveZakatDate } from '../data/zakat-date-repository';
import { syncZakatReminder } from './zakat-reminder-service';

jest.mock('@/core/db/user/open', () => ({
  openUserDb: jest.fn(),
}));

describe('syncZakatReminder', () => {
  let store: ReturnType<typeof openUserTestStore>;

  const db = () => {
    const executor = store.store.db;
    if (executor === undefined) {
      throw new Error('missing db');
    }
    return executor;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    storage.clearAll();
    store = openUserTestStore();
    jest.mocked(openUserDb).mockReturnValue({ executor: db() } as never);
    jest.mocked(Notifications.scheduleNotificationAsync).mockImplementation(() =>
      Promise.resolve(`id-${jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.length}`),
    );
  });

  afterEach(() => {
    store.database.close();
  });

  it('schedules nothing when the toggle is off', async () => {
    await saveZakatDate(db(), new Date(2026, 11, 21, 12), 0);
    storage.set(storageKeys.zakat.reminder, false);
    await syncZakatReminder();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('cancels the old ids on re-sync', async () => {
    await saveZakatDate(db(), new Date(2026, 11, 21, 12), 0);
    storage.set(storageKeys.zakat.reminder, true);
    storage.set(storageKeys.zakat.reminderIds, JSON.stringify(['old-a', 'old-b']));
    await syncZakatReminder();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-a');
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-b');
  });

  it('schedules two DATE notifications whose body has no amount digits', async () => {
    await saveZakatDate(db(), new Date(2026, 11, 21, 12), 0);
    storage.set(storageKeys.zakat.reminder, true);
    await syncZakatReminder();
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    for (const call of jest.mocked(Notifications.scheduleNotificationAsync).mock.calls) {
      const body = String(call[0]?.content.body ?? '');
      expect(body).not.toMatch(/\d/);
      expect(call[0]?.content.data).toEqual({ route: '/zakat' });
      expect(call[0]?.content.sound).toBe('default');
      expect(call[0]?.trigger).toEqual(
        expect.objectContaining({ type: Notifications.SchedulableTriggerInputTypes.DATE }),
      );
    }
  });

  it('cancels when the date is cleared', async () => {
    await saveZakatDate(db(), new Date(2026, 11, 21, 12), 0);
    storage.set(storageKeys.zakat.reminder, true);
    await syncZakatReminder();
    const scheduled = jest.mocked(Notifications.scheduleNotificationAsync).mock.results.length;
    expect(scheduled).toBeGreaterThan(0);
    await clearZakatDate(db());
    await syncZakatReminder();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalled();
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(scheduled);
  });
});
