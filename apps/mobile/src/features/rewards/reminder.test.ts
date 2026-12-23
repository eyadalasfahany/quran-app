import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { i18n } from '@/core/i18n';
import { storage, storageKeys } from '@/core/storage/mmkv';

import {
  EVENING_REMINDER_KIND,
  isEveningReminderOn,
  planEveningReminder,
  resyncEveningReminder,
  setEveningReminderOn,
  syncEveningReminder,
} from './reminder';

const at = (hour: number, minute = 0, day = 9) => new Date(2026, 10, day, hour, minute, 0, 0);

type Pending = { identifier: string; content: { data?: Record<string, unknown> }; trigger: Record<string, unknown> };
let pending: Pending[] = [];
let sequence = 0;

function eveningPending(): Pending[] {
  return pending.filter((request) => request.content.data?.kind === EVENING_REMINDER_KIND);
}

describe('planEveningReminder', () => {
  it('plans today at 21:00 when the reading is still open and 21:00 is ahead', () => {
    expect(planEveningReminder({ now: at(18), enabled: true, readToday: false, paused: false })).toEqual(at(21));
  });

  it('plans tomorrow at 21:00 once today is read, even before 21:00', () => {
    expect(planEveningReminder({ now: at(18), enabled: true, readToday: true, paused: false })).toEqual(at(21, 0, 10));
  });

  it('plans tomorrow at 21:00 when 21:00 has already passed unread', () => {
    expect(planEveningReminder({ now: at(21, 1), enabled: true, readToday: false, paused: false })).toEqual(at(21, 0, 10));
    expect(planEveningReminder({ now: at(23), enabled: true, readToday: false, paused: false })).toEqual(at(21, 0, 10));
  });

  it('treats exactly 21:00 as passed', () => {
    expect(planEveningReminder({ now: at(21), enabled: true, readToday: false, paused: false })).toEqual(at(21, 0, 10));
  });

  it('plans nothing when the reminder is off', () => {
    expect(planEveningReminder({ now: at(18), enabled: false, readToday: false, paused: false })).toBeNull();
  });

  it('plans nothing during an active excuse pause', () => {
    expect(planEveningReminder({ now: at(18), enabled: true, readToday: false, paused: true })).toBeNull();
  });

  it('keeps the 21:00 hour across the start of daylight saving time', () => {
    const beforeSpring = new Date(2026, 2, 27, 18, 0, 0, 0);
    const fire = planEveningReminder({ now: beforeSpring, enabled: true, readToday: true, paused: false });

    expect(fire?.getHours()).toBe(21);
    expect(fire?.getDate()).toBe(28);
  });
});

describe('syncEveningReminder', () => {
  let platform: typeof Platform.OS;
  let granted: boolean;

  beforeEach(async () => {
    storage.clearAll();
    jest.clearAllMocks();
    await i18n.changeLanguage('ar');
    platform = Platform.OS;
    granted = true;
    pending = [];
    sequence = 0;
    jest.mocked(Notifications.getPermissionsAsync).mockImplementation(() => Promise.resolve({ granted } as never));
    jest.mocked(Notifications.scheduleNotificationAsync).mockImplementation((request) => {
      sequence += 1;
      const identifier = `n-${sequence}`;
      pending.push({ identifier, content: request.content as Pending['content'], trigger: request.trigger as never });
      return Promise.resolve(identifier);
    });
    jest.mocked(Notifications.cancelScheduledNotificationAsync).mockImplementation((identifier) => {
      pending = pending.filter((request) => request.identifier !== identifier);
      return Promise.resolve();
    });
    jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockImplementation(() => Promise.resolve(pending as never));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.replaceProperty(Platform, 'OS', platform);
  });

  it('schedules one reminder for tomorrow after today is read, with the reader route and its kind', async () => {
    await syncEveningReminder({ now: at(18), enabled: true, readToday: true, paused: false });

    expect(eveningPending()).toHaveLength(1);
    const [request] = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.at(-1) ?? [];
    expect(request?.content).toMatchObject({
      title: i18n.t('rewards.reminder.notificationTitle'),
      body: i18n.t('rewards.reminder.notificationBody'),
      data: { kind: EVENING_REMINDER_KIND, route: expect.stringMatching(/^\/read\//) },
    });
    expect(request?.trigger).toMatchObject({ type: 'date', date: at(21, 0, 10) });
  });

  it('schedules today at 21:00 when the reading is still open', async () => {
    await syncEveningReminder({ now: at(18), enabled: true, readToday: false, paused: false });

    expect(jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.at(-1)?.[0].trigger).toMatchObject({
      date: at(21),
    });
  });

  it('cancels an earlier reminder before it plans the next one, and leaves other notifications alone', async () => {
    pending = [
      { identifier: 'old', content: { data: { kind: EVENING_REMINDER_KIND } }, trigger: {} },
      { identifier: 'prayer', content: { data: { route: '/salah' } }, trigger: {} },
    ];

    await syncEveningReminder({ now: at(18), enabled: true, readToday: true, paused: false });

    expect(pending.map((request) => request.identifier)).toContain('prayer');
    expect(pending.map((request) => request.identifier)).not.toContain('old');
    expect(eveningPending()).toHaveLength(1);
  });

  it('cancels the reminder and schedules nothing when it is off', async () => {
    pending = [{ identifier: 'old', content: { data: { kind: EVENING_REMINDER_KIND } }, trigger: {} }];

    await syncEveningReminder({ now: at(18), enabled: false, readToday: false, paused: false });

    expect(pending).toEqual([]);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('cancels during an active pause and schedules nothing', async () => {
    await syncEveningReminder({ now: at(18), enabled: true, readToday: false, paused: true });

    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('schedules nothing when the system permission is denied, and never asks for it', async () => {
    granted = false;

    await syncEveningReminder({ now: at(18), enabled: true, readToday: false, paused: false });

    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('does not schedule on iOS when 64 other notifications are already pending', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    pending = Array.from({ length: 64 }, (_, index) => ({ identifier: `other-${index}`, content: { data: {} }, trigger: {} }));

    await syncEveningReminder({ now: at(18), enabled: true, readToday: false, paused: false });

    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalled();
  });

  it('schedules on iOS while fewer than 64 are pending', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    pending = Array.from({ length: 63 }, (_, index) => ({ identifier: `other-${index}`, content: { data: {} }, trigger: {} }));

    await syncEveningReminder({ now: at(18), enabled: true, readToday: false, paused: false });

    expect(eveningPending()).toHaveLength(1);
  });

  it('never throws: a failed schedule is logged', async () => {
    jest.mocked(Notifications.scheduleNotificationAsync).mockRejectedValueOnce(new Error('boom'));

    await expect(syncEveningReminder({ now: at(18), enabled: true, readToday: false, paused: false })).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });
  it('keeps one reminder when two syncs overlap (a launch and a foreground return at once)', async () => {
    const input = { now: at(18), enabled: true, readToday: false, paused: false };

    await Promise.all([syncEveningReminder(input), syncEveningReminder(input)]);

    expect(eveningPending()).toHaveLength(1);
  });

  it('lets the latest input win when syncs overlap: switching off while a schedule runs leaves none', async () => {
    const on = { now: at(18), enabled: true, readToday: false, paused: false };
    const off = { ...on, enabled: false };

    await Promise.all([syncEveningReminder(on), syncEveningReminder(off)]);

    expect(eveningPending()).toHaveLength(0);
  });

  it('applies the newest of three overlapping syncs and settles each of them', async () => {
    const first = { now: at(18), enabled: true, readToday: false, paused: false };
    const second = { ...first, readToday: true };
    const third = { ...first, readToday: true, now: at(19) };

    await Promise.all([syncEveningReminder(first), syncEveningReminder(second), syncEveningReminder(third)]);

    expect(eveningPending()).toHaveLength(1);
    expect(jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.at(-1)?.[0].trigger).toMatchObject({ date: at(21, 0, 10) });
  });
});

describe('resyncEveningReminder and the stored switch', () => {
  beforeEach(() => {
    storage.clearAll();
    jest.clearAllMocks();
    pending = [];
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: true } as never);
    jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockImplementation(() => Promise.resolve(pending as never));
    jest.mocked(Notifications.scheduleNotificationAsync).mockResolvedValue('n-1');
  });

  const view = (overrides: { todayDone?: boolean; pause?: boolean } = {}) => ({
    reading: { current: 3, longest: 3, total: 3, todayDone: overrides.todayDone ?? false, atRisk: 'today' as const },
    azkar: { current: 0, longest: 0, total: 0, todayDone: false, atRisk: 'none' as const },
    azkarToday: { morning: false, evening: false },
    activePause: overrides.pause ? { from: '2026-11-08', to: '2026-11-20' } : null,
  });

  it('does nothing until the streaks are read', async () => {
    setEveningReminderOn(true);

    await resyncEveningReminder(null, at(18));

    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('plans from the streak view and the stored switch', async () => {
    setEveningReminderOn(true);

    await resyncEveningReminder(view({ todayDone: true }), at(18));

    expect(jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.at(-1)?.[0].trigger).toMatchObject({
      date: at(21, 0, 10),
    });
  });

  it('plans nothing while the switch is off, which is the default', async () => {
    expect(isEveningReminderOn()).toBe(false);

    await resyncEveningReminder(view(), at(18));

    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(storage.getBoolean(storageKeys.rewards.eveningReminder)).toBeUndefined();
  });

  it('plans nothing during a pause', async () => {
    setEveningReminderOn(true);

    await resyncEveningReminder(view({ pause: true }), at(18));

    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
