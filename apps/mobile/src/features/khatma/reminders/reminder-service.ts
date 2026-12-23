import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getLocale, i18n } from '@/core/i18n';
import { clockTrigger, type Coordinates, prayerRelativeFireDates } from '@/features/azkar/reminders/schedule';
import { ensureNotificationChannel, NOTIFICATION_CHANNELS } from '@/features/notifications/channels';
import { localDay } from '@/features/notifications/sync-state';
import { khatmaName } from '../khatma-name';

import { planKhatmaBudget } from './budget-plan';
import {
  type ActiveKhatmaReminder,
  type KhatmaReminderStore,
  listActiveKhatmaReminders,
  listKhatmaReminders,
  setKhatmaNotificationIds,
} from './repository';

/** The tag every khatma notification carries, so a re-plan finds and cancels its own pending requests (goal-schedule's pattern). */
export const KHATMA_NOTIFICATION_TAG = 'khatma';

/**
 * The notification of a khatma reminder (ADR 0130 item 9). The text names the khatma and gives no page count: a scheduled
 * notification cannot be updated while the app is closed. Default sound; the goals channel on Android.
 */
export function khatmaReminderContent(reminder: ActiveKhatmaReminder): {
  title: string;
  body: string;
  data: { route: string; reminder: string };
  sound: 'default';
} {
  return {
    title: khatmaName({ name: reminder.planName, durationDays: reminder.planDurationDays }, i18n.t, getLocale()),
    body: i18n.t('khatma.reminders.notificationBody'),
    data: { route: `/khatma/${reminder.planId}`, reminder: KHATMA_NOTIFICATION_TAG },
    sound: 'default',
  };
}

// Android delivers through the goals channel; iOS has no channels and ignores the field.
function repeatingInput(hour: number, minute: number): Notifications.NotificationTriggerInput {
  return Platform.OS === 'android'
    ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: NOTIFICATION_CHANNELS.goals }
    : { type: Notifications.SchedulableTriggerInputTypes.CALENDAR, hour, minute, repeats: true };
}

function dateInput(date: Date): Notifications.NotificationTriggerInput {
  return Platform.OS === 'android'
    ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: NOTIFICATION_CHANNELS.goals }
    : { type: Notifications.SchedulableTriggerInputTypes.DATE, date };
}

/** Midnight at the start of a `YYYY-MM-DD` day, in the local zone. */
function startOfDay(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, date ?? 1);
}

/**
 * Schedules one khatma reminder into `ids`, recording each id as it goes so a failure part-way leaves ids the next sync
 * cancels. A clock reminder repeats daily from the start day; before the start day it has one DATE trigger on the start
 * day, and it starts repeating from the first sync on or after that day (ADR 0130). A prayer-relative one gets DATE
 * triggers from the start day on (`window` of them), so none fires before the khatma begins.
 */
async function scheduleInto(
  ids: string[],
  dates: Date[],
  reminder: ActiveKhatmaReminder,
  now: Date,
  coords: Coordinates | null,
  window: number,
): Promise<void> {
  const content = khatmaReminderContent(reminder);
  const schedule = (trigger: Notifications.NotificationTriggerInput) =>
    Notifications.scheduleNotificationAsync({ content, trigger });

  if (reminder.triggerType === 'clock') {
    const trigger = clockTrigger(reminder.clockTime);
    if (trigger === null) {
      return;
    }
    if (reminder.startDate > localDay(now)) {
      const date = startOfDay(reminder.startDate);
      date.setHours(trigger.hour, trigger.minute, 0, 0);
      ids.push(await schedule(dateInput(date)));
      return;
    }
    ids.push(await schedule(repeatingInput(trigger.hour, trigger.minute)));
    return;
  }

  const start = startOfDay(reminder.startDate);
  const from = start > now ? start : now;
  for (const date of prayerRelativeFireDates(reminder, from, coords, window)) {
    ids.push(await schedule(dateInput(date)));
    dates.push(date);
  }
}

/**
 * Cancels every khatma notification: the stored ids of every khatma reminder, then any pending request tagged `khatma` that
 * is not stored (the pending list is the source of truth, so an orphan from an older plan goes too). Frees the khatma
 * slots before anything is added, so the iOS pool never holds both sets at once.
 */
export async function cancelKhatmaNotifications(store?: KhatmaReminderStore): Promise<void> {
  const reminders = listKhatmaReminders(store);
  for (const reminder of reminders) {
    for (const id of reminder.notificationIds) {
      await Notifications.cancelScheduledNotificationAsync(id);
    }
    setKhatmaNotificationIds(reminder.id, [], store);
  }
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of pending) {
    if (request.content.data?.reminder === KHATMA_NOTIFICATION_TAG) {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  }
}

/**
 * Schedules the reminders of active khatmas that fit the khatma budget, and records their ids. Reminders of ended khatmas
 * and disabled or incomplete ones are never scheduled. Resolves to the last fire of the prayer-relative reminders, the
 * point where the first of them runs out (ADR 0083), or null when none expires.
 */
export async function scheduleKhatmaReminders({
  now,
  coords,
  store,
}: {
  now: Date;
  coords: Coordinates | null;
  store?: KhatmaReminderStore;
}): Promise<Date | null> {
  await ensureNotificationChannel(NOTIFICATION_CHANNELS.goals);
  const reminders = listActiveKhatmaReminders(store);
  const plan = planKhatmaBudget(reminders);
  let earliestExpiry: Date | null = null;
  for (const reminder of reminders) {
    const window = plan.windows.get(reminder.id);
    const ids: string[] = [];
    const dates: Date[] = [];
    try {
      if (window !== undefined) {
        await scheduleInto(ids, dates, reminder, now, coords, window);
      }
    } finally {
      setKhatmaNotificationIds(reminder.id, ids, store);
    }
    const lastDate = dates.reduce<Date | null>((latest, date) => (latest === null || date > latest ? date : latest), null);
    if (lastDate !== null && (earliestExpiry === null || lastDate < earliestExpiry)) {
      earliestExpiry = lastDate;
    }
  }
  return earliestExpiry;
}
