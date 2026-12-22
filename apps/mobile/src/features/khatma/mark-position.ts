import * as Haptics from 'expo-haptics';
import { openContentDb } from '@/core/db/content/open';

import type { KhatmaPlan } from './data/model';
import { planProgress, toLocalDateString } from './data/plan';
import type { UserStore } from './data/repository';
import { listLogsForPlan, updateKhatmaPosition } from './data/repository';
import { resolvePlanBounds } from './plan-bounds';
import { resyncKhatmaReminders } from './reminders/resync';

export type KhatmaMarkBounds = { startPage: number; pagesTotal: number };

export function resolveKhatmaMarkBounds(
  plan: Pick<KhatmaPlan, 'startVerseId' | 'endVerseId'>,
  boundsOverride?: KhatmaMarkBounds,
): KhatmaMarkBounds | null {
  if (boundsOverride !== undefined) {
    return boundsOverride;
  }
  try {
    return resolvePlanBounds(openContentDb().executor, plan.startVerseId, plan.endVerseId);
  } catch {
    return null;
  }
}

/** Marks the ayah as the khatma position and plays the spec haptic when today's target is met. */
export function markKhatmaPosition(input: {
  plan: KhatmaPlan;
  verseId: number;
  page: number;
  store?: UserStore;
  boundsOverride?: KhatmaMarkBounds;
}): { logged: boolean; completed: boolean } {
  const bounds = resolveKhatmaMarkBounds(input.plan, input.boundsOverride);
  if (bounds === null) {
    return { logged: false, completed: false };
  }

  const result = updateKhatmaPosition(
    {
      planId: input.plan.id,
      page: input.page,
      startPage: bounds.startPage,
      verseId: input.verseId,
    },
    input.store,
  );

  if (result.completed) {
    void resyncKhatmaReminders();
  }

  const store = input.store;
  const today = toLocalDateString(new Date(store?.now?.() ?? Date.now()));
  const logs = listLogsForPlan(input.plan.id, store);
  const progress = planProgress(input.plan, logs, today, bounds.pagesTotal);

  if (result.logged && progress.pagesToday >= progress.todayTarget) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  } else {
    void Haptics.selectionAsync().catch(() => undefined);
  }

  return result;
}
