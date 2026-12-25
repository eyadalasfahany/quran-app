import type { TFunction } from 'i18next';

import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import type { Locale } from '@/core/i18n';
import { syncDailyReminder } from '@/features/notifications/reminder-service';
import type { VerseRecord } from '@/features/reader/data/verses';

import type { KhatmaView } from './khatma-views';
import { versePlace } from './khatma-range';
import { markKhatmaPosition } from './mark-position';
import { resolveWirdRange } from './wird-range';

/** Today's wird as the screens name it: its first and last ayah, and whether it is the khatma's last. */
export type TodayWird = { ayahCount: number; from: VerseRecord; to: VerseRecord; completesPlan: boolean };

/** The content database, or null while it is not open. */
export function openWirdExecutor(): SqlExecutor | null {
  try {
    return openContentDb().executor;
  } catch {
    return null;
  }
}

/** Today's wird range for a started khatma (ADR 0130). Null when upcoming, with no target, or with no range. */
export function resolveTodayWird(executor: SqlExecutor, view: KhatmaView, today: string): TodayWird | null {
  if (view.upcoming || view.progress.todayTarget === 0) {
    return null;
  }
  try {
    const range = resolveWirdRange(executor, {
      startVerseId: view.plan.startVerseId,
      startPage: view.bounds.startPage,
      endVerseId: view.plan.endVerseId,
      endPage: view.bounds.endPage,
      logs: view.logs,
      today,
      todayTarget: view.progress.todayTarget,
    });
    if (range === null) {
      return null;
    }
    return { ayahCount: range.ayahCount, completesPlan: range.to.id === view.plan.endVerseId, from: range.from, to: range.to };
  } catch {
    return null;
  }
}

/** The wird's first and last ayah as place strings (the same words the wird card shows). */
export function wirdPlaces(executor: SqlExecutor, wird: TodayWird, t: TFunction, locale: Locale): { from: string; to: string } {
  return { from: versePlace(executor, wird.from.id, t, locale), to: versePlace(executor, wird.to.id, t, locale) };
}

/** The confirm text for recording a wird: where it runs, or that it completes the khatma. Both screens use it. */
export function wirdMarkMessage(t: TFunction, places: { from: string; to: string; completesPlan: boolean }): string {
  return places.completesPlan
    ? t('khatma.details.markWirdLastMessage')
    : t('khatma.details.markWirdMessage', { from: places.from, to: places.to });
}

/**
 * Records the wird the person named in the confirm as read (they read it outside the app). It logs up to the wird's last
 * ayah through the khatma's own position path, then reschedules the reminder. Null, and nothing written, when today is
 * already done. The caller passes the wird it showed, so the record matches the dialog.
 */
export function markWird(view: KhatmaView, wird: TodayWird): { logged: boolean; completed: boolean } | null {
  if (view.doneToday) {
    return null;
  }
  const result = markKhatmaPosition({ page: wird.to.page, plan: view.plan, verseId: wird.to.id });
  void syncDailyReminder();
  return result;
}
