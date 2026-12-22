import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { i18n } from '@/core/i18n';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { IOS_PENDING_LIMIT } from '@/features/notifications/budget';
import { ensureNotificationChannel, NOTIFICATION_CHANNELS } from '@/features/notifications/channels';
import { resolveInitialAnchor } from '@/features/reader/anchor/reading-anchor';

import { useStreaks } from './state/rewards-store';
import type { StreaksView } from './state/contract';

/**
 * The evening reading reminder (`rewards.md` §5.2, R9): one local notification at 21:00, off by default, that says a page
 * is enough when nothing was read today. Its tap opens the reader. It is one DATE trigger, re-planned on every launch,
 * on every return to the foreground and whenever today's reading changes, so it never repeats on its own.
 */

export const EVENING_REMINDER_HOUR = 21;
/** The `data.kind` that marks this reminder, so a re-plan cancels only its own request. */
export const EVENING_REMINDER_KIND = 'rewards-evening';

export function isEveningReminderOn(): boolean {
  return storage.getBoolean(storageKeys.rewards.eveningReminder) === true;
}

export function setEveningReminderOn(on: boolean): void {
  storage.set(storageKeys.rewards.eveningReminder, on);
}

export type EveningReminderInput = {
  now: Date;
  enabled: boolean;
  /** Today's reading credit is already there: the reminder waits for tomorrow. */
  readToday: boolean;
  /** An excuse pause is active: no reminder at all until it ends. */
  paused: boolean;
};

/**
 * When the reminder fires, or null when it should not be scheduled (off, paused). Today at 21:00 when the reading is still
 * open and 21:00 is still ahead; tomorrow at 21:00 otherwise. Calendar arithmetic goes through the Date constructor, so a
 * daylight-saving change never moves the hour.
 */
export function planEveningReminder({ now, enabled, readToday, paused }: EveningReminderInput): Date | null {
  if (!enabled || paused) {
    return null;
  }
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const today = new Date(year, month, day, EVENING_REMINDER_HOUR, 0, 0, 0);
  if (!readToday && today.getTime() > now.getTime()) {
    return today;
  }
  return new Date(year, month, day + 1, EVENING_REMINDER_HOUR, 0, 0, 0);
}

async function cancelEveningReminders(): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of pending) {
    if (request.content.data?.kind === EVENING_REMINDER_KIND) {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  }
}

/**
 * Cancels the reminder and schedules it again from the plan. Without the system permission nothing is scheduled (the
 * permission is asked only in context, by the row). On iOS a reminder is not scheduled when the app already holds the
 * pending limit of 64 others: the cap is never passed. Never throws.
 */
async function applyEveningReminder(input: EveningReminderInput): Promise<void> {
  try {
    await cancelEveningReminders();
    const fireAt = planEveningReminder(input);
    if (fireAt === null) {
      return;
    }
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) {
      return;
    }
    if (Platform.OS === 'ios') {
      const others = await Notifications.getAllScheduledNotificationsAsync();
      if (others.length >= IOS_PENDING_LIMIT) {
        console.warn('rewards reminder: the iOS pending limit is full, not scheduled');
        return;
      }
    } else {
      await ensureNotificationChannel(NOTIFICATION_CHANNELS.reminders);
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: i18n.t('rewards.reminder.notificationTitle'),
        body: i18n.t('rewards.reminder.notificationBody'),
        data: { route: `/read/${resolveInitialAnchor().verseKey}`, kind: EVENING_REMINDER_KIND },
        sound: 'default',
      },
      trigger:
        Platform.OS === 'android'
          ? {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: fireAt,
              channelId: NOTIFICATION_CHANNELS.reminders,
            }
          : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt },
    });
  } catch (error) {
    console.error(error);
  }
}

// Syncs run one after another: a launch, a foreground return and a page read can overlap, and two schedules at once
// would leave two reminders pending. Each call queues behind the last; when several are waiting, only the newest input
// is applied, so the latest state always wins. Every returned promise settles after its own turn.
let latestInput: EveningReminderInput | null = null;
let lastCall = 0;
let queue: Promise<void> = Promise.resolve();

/** Re-plans the reminder from `input`, one sync at a time (see above). Never rejects. */
export function syncEveningReminder(input: EveningReminderInput): Promise<void> {
  latestInput = input;
  lastCall += 1;
  const call = lastCall;
  const turn = queue.then(() => {
    if (call !== lastCall || latestInput === null) {
      return undefined;
    }
    return applyEveningReminder(latestInput);
  });
  queue = turn.catch(() => undefined);
  return turn;
}

/**
 * Re-plans the reminder from the streaks the screens already show. Does nothing until the streaks are read (null), so a
 * launch before the databases open never plans from a guess.
 */
export function resyncEveningReminder(view: StreaksView | null, now: Date = new Date()): Promise<void> {
  if (view === null) {
    return Promise.resolve();
  }
  return syncEveningReminder({
    now,
    enabled: isEveningReminderOn(),
    paused: view.activePause !== null,
    readToday: view.reading.todayDone,
  });
}

/**
 * Re-plans the reminder on launch, on every return to the foreground, and when today's reading changes (a page read, or
 * the day turning over while the app is open). Mounted once in the root layout.
 */
export function useEveningReminderSync(ready: boolean): void {
  const view = useStreaks();
  const latest = useRef(view);
  const planned = ready && view !== null;
  const readToday = view?.reading.todayDone ?? false;
  const paused = view !== null && view.activePause !== null;

  // Effects run in order: the latest view is stored before the sync below reads it.
  useEffect(() => {
    latest.current = view;
  });

  useEffect(() => {
    if (planned) {
      void resyncEveningReminder(latest.current);
    }
  }, [planned, readToday, paused]);

  useEffect(() => {
    if (!planned) {
      return undefined;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void resyncEveningReminder(latest.current);
      }
    });
    return () => {
      subscription.remove();
    };
  }, [planned]);
}
