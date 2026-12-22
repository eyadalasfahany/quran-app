import { fireEvent, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { EveningReminderRow } from './EveningReminderRow';

// The streak view the row reads; null until the test sets one.
const mockView: { value: unknown } = { value: null };
jest.mock('../state/rewards-store', () => ({
  useStreaks: () => mockView.value,
}));

const VIEW = {
  reading: { current: 2, longest: 2, total: 2, todayDone: false, atRisk: 'today' },
  azkar: { current: 0, longest: 0, total: 0, todayDone: false, atRisk: 'none' },
  azkarToday: { morning: false, evening: false },
  activePause: null,
};

describe('EveningReminderRow', () => {
  beforeEach(() => {
    storage.clearAll();
    jest.clearAllMocks();
    mockView.value = VIEW;
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: true } as never);
    jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockResolvedValue([] as never);
    jest.mocked(Notifications.scheduleNotificationAsync).mockResolvedValue('n-1');
  });

  it('is off by default, with the time under the title', async () => {
    const view = await renderUi(<EveningReminderRow />);

    expect(view.getByTestId('rewards-evening-reminder').props.value).toBe(false);
    expect(view.getByText('ذكّرني إن لم أقرأ')).toBeOnTheScreen();
    expect(view.getByText('الساعة ٩:٠٠ م')).toBeOnTheScreen();
  });

  it('turns on after permission, stores the switch and plans tonight or tomorrow', async () => {
    const view = await renderUi(<EveningReminderRow />);

    fireEvent(view.getByTestId('rewards-evening-reminder'), 'valueChange', true);

    await waitFor(() => {
      expect(storage.getBoolean(storageKeys.rewards.eveningReminder)).toBe(true);
    });
    await waitFor(() => {
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    });
    expect(view.getByTestId('rewards-evening-reminder').props.value).toBe(true);
  });

  it('asks for the permission in context when turning on', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    const view = await renderUi(<EveningReminderRow />);

    fireEvent(view.getByTestId('rewards-evening-reminder'), 'valueChange', true);

    await waitFor(() => {
      expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
    });
  });

  it('stays off when the permission is denied', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    const view = await renderUi(<EveningReminderRow />);

    fireEvent(view.getByTestId('rewards-evening-reminder'), 'valueChange', true);

    await waitFor(() => {
      expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
    });
    expect(storage.getBoolean(storageKeys.rewards.eveningReminder)).toBeUndefined();
    expect(view.getByTestId('rewards-evening-reminder').props.value).toBe(false);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('turns off, stores the switch and cancels the reminder', async () => {
    storage.set(storageKeys.rewards.eveningReminder, true);
    jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockResolvedValue([
      { identifier: 'evening', content: { data: { kind: 'rewards-evening' } } },
    ] as never);
    const view = await renderUi(<EveningReminderRow />);

    fireEvent(view.getByTestId('rewards-evening-reminder'), 'valueChange', false);

    await waitFor(() => {
      expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('evening');
    });
    expect(storage.getBoolean(storageKeys.rewards.eveningReminder)).toBe(false);
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<EveningReminderRow />, { locale });

    expect(view.getByTestId('rewards-evening-reminder')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/rewards/components/EveningReminderRow.tsx')).toEqual([]);
  });
});
