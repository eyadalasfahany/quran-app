import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { clearLocalUserData, SCHEDULE_CACHE_KEYS } from '@/core/db/user/clear';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { resyncAzkarReminders } from '@/features/azkar/reminders/resync';
import { resyncKhatmaReminders } from '@/features/khatma/reminders/resync';
import { syncDailyReminder } from '@/features/notifications/reminder-service';
import { chooseNews } from '@/features/news/choose';
import { resyncGoalReminders } from '@/features/reminders/data/goal-sync';
import { resyncPrayerNotifications } from '@/features/salah/data/notifications';
import { syncZakatReminder } from '@/features/zakat/reminders/zakat-reminder-service';
import { dropPendingActivity } from '@/features/rewards/recording/buffer';
import { notifyMuhasaba } from '@/features/muhasaba/data/store';
import { resetQuizStore } from '@/features/quiz/data/quiz-store';
import { setChallengeSession, setRoomSession } from '@/features/quiz-rooms/data/instance';
import { resetRewardsStore } from '@/features/rewards/state/rewards-store';
import { requestAndroidWidgetUpdates } from '@/features/widgets/android/update';
import { gatherWidgetSnapshot } from '@/features/widgets/snapshot/gather';
import { publishWidgetSnapshot } from '@/features/widgets/snapshot/publish';
import { activeWidgetWriters } from '@/features/widgets/writers';

/**
 * «مسح البيانات» for everything the device holds about the user (ADR 0027, ADR 0035 §1.9).
 *
 * Order matters:
 * 1. The rewards activity still waiting to be written is dropped, then the local data is cleared (user.db and the personal
 *    MMKV keys), and the rewards runtime forgets what it showed. If that fails, nothing else runs, so no
 *    reminder is rebuilt from data that is still there.
 * 2. Every pending notification is cancelled. The stored notification ids were in the rows just deleted, so the cancel
 *    goes by the pending list, which is the source of truth. The app schedules only its own reminders.
 * 3. Each reminder family is resynced from the now-empty state, which schedules nothing. Each resync is best effort: a
 *    failure is logged and the next step still runs.
 * 4. The schedule caches the resyncs wrote are removed again.
 * 5. The widget snapshot is rebuilt from the empty state and the Android widgets are asked to redraw.
 *
 * It never rejects: the caller shows no error UI, and every failed step is logged and listed in the result.
 */

export type ClearStep =
  | 'local.data'
  | 'notifications.cancel'
  | 'reminders.azkar'
  | 'reminders.khatma'
  | 'reminders.goals'
  | 'reminders.daily'
  | 'reminders.prayer'
  | 'reminders.zakat'
  | 'news.registration'
  | 'widgets.snapshot';

export type ClearPersonalDataResult = { failed: ClearStep[] };

async function cancelPendingNotifications(): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of pending) {
    await Notifications.cancelScheduledNotificationAsync(request.identifier);
  }
}

async function rebuildWidgets(): Promise<void> {
  const android = Platform.OS === 'android';
  try {
    const snapshot = await gatherWidgetSnapshot(new Date());
    await publishWidgetSnapshot(snapshot, activeWidgetWriters(android ? 'android' : 'ios'));
  } catch (error) {
    // The stored snapshot is already gone, so a redraw shows the open-the-app state.
    if (android) {
      await requestAndroidWidgetUpdates();
    }
    throw error;
  }
}

export async function clearPersonalData(): Promise<ClearPersonalDataResult> {
  // Pending rewards activity is dropped first, so nothing reported before the clear is written after it.
  dropPendingActivity();
  try {
    clearLocalUserData();
  } catch (error) {
    console.error('clear-data: local data', error);
    return { failed: ['local.data'] };
  }
  resetRewardsStore();
  resetQuizStore();
  notifyMuhasaba();
  setRoomSession(null);
  setChallengeSession(null);

  const failed: ClearStep[] = [];
  const step = async (name: ClearStep, task: () => Promise<unknown>): Promise<void> => {
    try {
      await task();
    } catch (error) {
      failed.push(name);
      console.error(`clear-data: ${name}`, error);
    }
  };

  // «أخبار طيبة» goes off and its registration is deleted. The queued delete lives in its own MMKV keys, which the clear
  // above does not touch, so it survives until the server answers 204 (ADR 0134). The network is never waited for.
  await step('news.registration', () => chooseNews(false));
  await step('notifications.cancel', cancelPendingNotifications);
  storage.remove(storageKeys.salah.lastAutoCoords);
  storage.remove(storageKeys.salah.lastAutoRead);
  storage.remove(storageKeys.salah.countryCode);
  // The renew state records when each schedule ran out; the resyncs below rebuild it from the empty state.
  storage.remove(storageKeys.notifications.renew);
  await step('reminders.azkar', () => resyncAzkarReminders());
  await step('reminders.khatma', () => resyncKhatmaReminders());
  await step('reminders.goals', () => resyncGoalReminders());
  await step('reminders.daily', () => syncDailyReminder());
  await step('reminders.prayer', () => resyncPrayerNotifications());
  await step('reminders.zakat', () => syncZakatReminder());

  for (const key of SCHEDULE_CACHE_KEYS) {
    storage.remove(key);
  }

  await step('widgets.snapshot', rebuildWidgets);
  return { failed };
}
