import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { openUserDb } from './open';

export const PERSONAL_TABLES = [
  'bookmarks',
  'highlights',
  'notes',
  'khatma_plans',
  'khatma_logs',
  'khatma_reminders',
  'reading_position',
  'recent_listens',
  'search_history',
  'azkar_favorites',
  'azkar_progress',
  'azkar_reminders',
  'my_duas',
  'dua_favorites',
  'names_favorites',
  'reciter_favorites',
  'hadith_bookmarks',
  'hadith_reading_position',
  'fiqh_turns',
  'fiqh_conversation',
  'zakat_date',
  'activity_days',
  'read_pages',
  'badges_earned',
  'quiz_answers',
  'muhasaba_days',
] as const;

/**
 * The MMKV keys of personal state, removed by «مسح البيانات» (ADR 0027). Each key is decided here:
 * - Personal, removed: recent searches, the last reading and listening place, the daily reading reminder (on, time and
 *   the notification id), the quiz climb in progress, the quiz room and challenge place with its phone id and the remembered icon and name, the Azkar search history and recent scopes, the Hadith search history, misbaha, daily goals, the muhasaba's choices, the Hijri adjustment, the
 *   reminders hub (Friday, misbaha, the recommended-set offer), the five prayer bells, the widget snapshot (its
 *   numbers; the widgets show the open-the-app state after this), the rewards pauses, intro, backfill and evening
 *   reminder flags, and the daily usage report's first day, last settled day and pass (ADR 0137).
 * - Device settings, kept: the language, the appearance and dark-after-Maghrib, the reader and audio display and
 *   download preferences, the reciter, onboarding, the content pack state, the Azkar font scale and variant choice,
 *   the Salah location choice, the QCF font cache and the tab intros seen.
 * - «أخبار طيبة» (ADR 0134) is handled by its own clear step: the choice goes off and the registration is deleted there.
 *   Its keys (asked, enabled, the registration and the queue of deletes still owed) are not in these lists, so the queue
 *   survives the clear until the server answers.
 */
export const PERSONAL_STORAGE_KEYS: readonly string[] = [
  storageKeys.searchRecentQueries,
  storageKeys.readerLastVerseKey,
  storageKeys.readerLastPage,
  storageKeys.audioLastPosition,
  storageKeys.dailyReminder,
  storageKeys.dailyReminderTime,
  storageKeys.dailyReminderNotificationId,
  storageKeys.azkar.recentScopes,
  storageKeys.azkar.searchRecent,
  storageKeys.hadith.searchRecent,
  storageKeys.sibha.state,
  storageKeys.sibha.today,
  storageKeys.sibha.goalDone,
  storageKeys.dailyGoals,
  storageKeys.muhasaba,
  storageKeys.hijriAdjustDays,
  storageKeys.widgets.snapshot,
  storageKeys.widgets.lastMergedWidgetTaps,
  storageKeys.widgets.watchMerge,
  storageKeys.reminders.friday,
  storageKeys.reminders.misbaha,
  storageKeys.reminders.recommendedShown,
  storageKeys.salah.bellFajr,
  storageKeys.salah.bellDhuhr,
  storageKeys.salah.bellAsr,
  storageKeys.salah.bellMaghrib,
  storageKeys.salah.bellIsha,
  storageKeys.salah.bellTaraweeh,
  storageKeys.salah.bellZakatFitr,
  storageKeys.salah.bellEid,
  storageKeys.salah.bellLastThird,
  storageKeys.zakat.reminder,
  storageKeys.zakat.reminderIds,
  storageKeys.rewards.pauses,
  storageKeys.rewards.introSeen,
  storageKeys.rewards.backfillDone,
  storageKeys.rewards.backfillPending,
  storageKeys.rewards.backfillCount,
  storageKeys.rewards.eveningReminder,
  storageKeys.usage.since,
  storageKeys.usage.lastReported,
  storageKeys.usage.pass,
  storageKeys.quiz.climb,
  storageKeys.quiz.category,
  storageKeys.quiz.climbs,
  storageKeys.quizRooms.session,
  storageKeys.quizRooms.challenge,
  storageKeys.quizRooms.phoneId,
  storageKeys.quizRooms.lastIcon,
  storageKeys.quizRooms.lastName,
];

/**
 * Schedule caches: the day, zone and coordinates the last reminder sync used. A resync after a clear writes them again
 * (with nothing scheduled), so they are removed once the resyncs have run (features/settings/data/clear-personal-data.ts).
 * The prayer sync keeps its settings record under the key derived from its sync state, as in its module.
 */
export const SCHEDULE_CACHE_KEYS: readonly string[] = [
  storageKeys.azkar.remindersSync,
  storageKeys.khatma.remindersSync,
  storageKeys.reminders.goalsSync,
  storageKeys.salah.notificationsSync,
  `${storageKeys.salah.notificationsSync}.settings`,
  `${storageKeys.salah.notificationsSync}.exactAlarm`,
];

export function clearLocalUserData(executor?: SqlExecutor): void {
  const db = executor ?? openUserDb().executor;
  for (const table of PERSONAL_TABLES) {
    try {
      db.exec(`DELETE FROM ${table};`);
    } catch {
      // Some tables are planned for future steps and may not exist yet in user.db.
    }
  }

  for (const key of [...PERSONAL_STORAGE_KEYS, ...SCHEDULE_CACHE_KEYS]) {
    storage.remove(key);
  }
}
