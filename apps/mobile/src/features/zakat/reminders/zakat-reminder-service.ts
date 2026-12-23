import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { openUserDb } from '@/core/db/user/open';
import { i18n } from '@/core/i18n';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { getHijriAdjustDays } from '@/features/hijri/data/adjustment';
import { shiftLocalDay } from '@/features/hijri/data/hijri-date';
import { nextHijriAnniversary } from '@/features/hijri/data/next-hijri-anniversary';
import { ensureNotificationChannel, NOTIFICATION_CHANNELS } from '@/features/notifications/channels';

import { readZakatDate } from '../data/zakat-date-repository';

function readIds(): string[] {
  const raw = storage.getString(storageKeys.zakat.reminderIds);
  if (raw === undefined) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

async function cancelStored(): Promise<void> {
  for (const id of readIds()) {
    await Notifications.cancelScheduledNotificationAsync(id);
  }
  storage.remove(storageKeys.zakat.reminderIds);
}

function atNine(day: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0, 0, 0);
}

async function scheduleAt(
  date: Date,
  titleKey: 'zakat.reminder.titleSoon' | 'zakat.reminder.title',
  bodyKey: 'zakat.reminder.body',
): Promise<string | null> {
  if (date.getTime() <= Date.now()) {
    return null;
  }
  if (Platform.OS === 'android') {
    await ensureNotificationChannel(NOTIFICATION_CHANNELS.reminders);
  }
  return Notifications.scheduleNotificationAsync({
    content: {
      title: i18n.t(titleKey),
      body: i18n.t(bodyKey),
      data: { route: '/zakat' },
      sound: 'default',
    },
    trigger:
      Platform.OS === 'android'
        ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: NOTIFICATION_CHANNELS.reminders }
        : { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
  });
}

/**
 * Cancels stored zakat reminder ids, then schedules two DATE notifications at 09:00 local: 3 days before the Hijri
 * anniversary, and on the anniversary. Opens user.db itself so bootstrap can call this with no arguments.
 */
export async function syncZakatReminder(): Promise<void> {
  await cancelStored();

  if (storage.getBoolean(storageKeys.zakat.reminder) !== true) {
    return;
  }

  const saved = await readZakatDate(openUserDb().executor);
  if (saved === null) {
    return;
  }

  const anniversary = nextHijriAnniversary(saved.savedAt, getHijriAdjustDays());
  const soon = atNine(shiftLocalDay(anniversary, -3));
  const onDay = atNine(anniversary);
  const ids: string[] = [];
  const soonId = await scheduleAt(soon, 'zakat.reminder.titleSoon', 'zakat.reminder.body');
  if (soonId !== null) {
    ids.push(soonId);
  }
  const dayId = await scheduleAt(onDay, 'zakat.reminder.title', 'zakat.reminder.body');
  if (dayId !== null) {
    ids.push(dayId);
  }
  storage.set(storageKeys.zakat.reminderIds, JSON.stringify(ids));
}
