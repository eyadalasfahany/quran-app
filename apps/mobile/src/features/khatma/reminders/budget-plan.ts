import { planAzkarBudget, type BudgetPlan, type PlannedReminder } from '@/features/azkar/reminders/budget-plan';
import { AZKAR_ROLLING_DAYS, KHATMA_REMINDER_MAX_SLOTS } from '@/features/notifications/budget';

import { type KhatmaReminderDraft, type KhatmaReminderStore, listActiveKhatmaReminders } from './repository';

/**
 * Plans the khatma reminders inside their own cap of `KHATMA_REMINDER_MAX_SLOTS` (ADR 0130 item 10). The planner is the
 * Azkar one: the oldest update first, one slot each, then prayer windows grow with what is left. The slots come out of
 * the Azkar 20 (`azkarSlots`), so this plan never takes more than Azkar gives up.
 */
export function planKhatmaBudget(reminders: readonly PlannedReminder[]): BudgetPlan {
  return planAzkarBudget(reminders, KHATMA_REMINDER_MAX_SLOTS, AZKAR_ROLLING_DAYS);
}

/**
 * Whether `draft` stays scheduled once saved. `siblings` are the other reminders of the form being edited (not yet
 * stored); the stored reminders of active khatmas are counted too. The draft is the newest, so it gives way first.
 */
export function canScheduleKhatmaReminder(
  draft: KhatmaReminderDraft,
  siblings: readonly KhatmaReminderDraft[] = [],
  store?: KhatmaReminderStore,
): boolean {
  const now = store?.now?.() ?? Date.now();
  const byId = new Map<string, PlannedReminder>();
  for (const stored of listActiveKhatmaReminders(store)) {
    byId.set(stored.id, stored);
  }
  for (const sibling of siblings) {
    byId.set(sibling.id, { ...sibling, updatedAt: byId.get(sibling.id)?.updatedAt ?? now });
  }
  byId.set(draft.id, { ...draft, updatedAt: now });
  return !planKhatmaBudget([...byId.values()]).unscheduled.includes(draft.id);
}
