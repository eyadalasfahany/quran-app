import { listActiveKhatmaReminders } from '@/features/khatma/reminders/repository';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { seasonalSlotsUsed } from '@/features/salah/data/seasonal-slots';
import { AZKAR_ROLLING_DAYS, AZKAR_SLOTS, KHATMA_REMINDER_MAX_SLOTS, ZAKAT_REMINDER_SLOTS } from '@/features/notifications/budget';

import { listReminders, type AzkarReminder, type AzkarReminderInput, type RemindersStore } from './reminders-repository';
import { clockTrigger } from './schedule';

/**
 * Plans how many pending notifications each Azkar reminder may hold, inside the Azkar share of the iOS pool
 * (ADR 0031 §7; `AZKAR_SLOTS`). A clock reminder takes one slot. A prayer-relative reminder takes one slot per day of
 * its window, up to `AZKAR_ROLLING_DAYS`.
 *
 * Order is deterministic: categories before entries, then the oldest update first, then id. When the full windows do
 * not fit, the windows shrink (down to one day each) in that order, so the newest reminders get the shortest windows.
 * Only when even one slot each does not fit are the newest reminders left unscheduled.
 */

/** A reminder as the planner sees it. Khatma reminders have no target, so they are planned like categories (ADR 0130). */
export type PlannedReminder = Pick<AzkarReminder, 'id' | 'enabled' | 'triggerType' | 'clockTime' | 'prayer' | 'offsetMinutes' | 'updatedAt'> & {
  targetType?: AzkarReminder['targetType'];
};
type Planned = PlannedReminder;

export type BudgetPlan = {
  /** The window of each scheduled reminder: 1 for a clock reminder, the number of fire dates for a prayer one. */
  windows: Map<string, number>;
  /** Enabled reminders that have nothing to schedule now: the newest, when the pool is full. */
  unscheduled: string[];
};

/** Whether a reminder has something to schedule: enabled, with a clock time or a prayer and an offset chosen. */
function isSchedulable(reminder: Planned): boolean {
  if (!reminder.enabled) {
    return false;
  }
  if (reminder.triggerType === 'clock') {
    return clockTrigger(reminder.clockTime) !== null;
  }
  return reminder.prayer !== null && reminder.offsetMinutes !== null;
}

const TARGET_PRIORITY: Record<NonNullable<Planned['targetType']>, number> = {
  category: 0,
  entry: 1,
  my_dua: 2,
};

/** Categories before entries before my duas, then the oldest update first, then id. */
function planOrder(a: Planned, b: Planned): number {
  const byType = TARGET_PRIORITY[a.targetType ?? 'category'] - TARGET_PRIORITY[b.targetType ?? 'category'];
  if (byType !== 0) {
    return byType;
  }
  return a.updatedAt - b.updatedAt || a.id.localeCompare(b.id);
}

export function planAzkarBudget(
  reminders: readonly Planned[],
  budget: number = AZKAR_SLOTS,
  rolling: number = AZKAR_ROLLING_DAYS,
): BudgetPlan {
  const ordered = reminders.filter(isSchedulable).sort(planOrder);
  const windows = new Map<string, number>();
  const unscheduled: string[] = [];
  const fullWindow = (reminder: Planned) => (reminder.triggerType === 'clock' ? 1 : rolling);

  const fullCost = ordered.reduce((sum, reminder) => sum + fullWindow(reminder), 0);
  if (fullCost <= budget) {
    for (const reminder of ordered) {
      windows.set(reminder.id, fullWindow(reminder));
    }
    return { windows, unscheduled };
  }

  // Keep the oldest reminders, each with at least one slot. Whatever does not fit is the newest, and stays unscheduled.
  const kept: Planned[] = [];
  for (const reminder of ordered) {
    if (kept.length < budget) {
      kept.push(reminder);
    } else {
      unscheduled.push(reminder.id);
    }
  }

  // The slots left over after one each go to the windows, oldest first, so the newest are shrunk.
  let spare = budget - kept.length;
  for (const reminder of kept) {
    if (reminder.triggerType === 'clock') {
      windows.set(reminder.id, 1);
      continue;
    }
    const grant = Math.min(rolling - 1, spare);
    spare -= grant;
    windows.set(reminder.id, 1 + grant);
  }

  return { windows, unscheduled };
}

/**
 * Whether saving `input` leaves it scheduled. The other reminders keep their place in the plan; the edited one is the
 * newest, so it is the one that gives way when the pool is full.
 */
export function canScheduleAzkarReminder(input: AzkarReminderInput, store?: RemindersStore): boolean {
  const id = `${input.targetType}:${input.targetKey}`;
  const updatedAt = store?.now?.() ?? Date.now();
  const others = listReminders(store).filter(
    (reminder) => !(reminder.targetType === input.targetType && reminder.targetKey === input.targetKey),
  );
  const candidate: Planned = { id, updatedAt, ...input };
  return !planAzkarBudget([...others, candidate], azkarSlots(store)).unscheduled.includes(id);
}

/** The Azkar slots the khatma reminders use now: the windows their plan gives them, at most `KHATMA_REMINDER_MAX_SLOTS` (ADR 0130). */
export function khatmaSlotsUsed(store?: RemindersStore): number {
  const plan = planAzkarBudget(listActiveKhatmaReminders(store), KHATMA_REMINDER_MAX_SLOTS, AZKAR_ROLLING_DAYS);
  return [...plan.windows.values()].reduce((sum, window) => sum + window, 0);
}

/**
 * What Azkar reminders may hold while the khatma, seasonal and zakat reminders hold theirs (ADR 0130, ADR 0150): none of
 * the slots of an unused reminder. The worst case (8 khatma, 8 seasonal, 2 zakat) leaves 1.
 */
export function azkarSlots(store?: RemindersStore): number {
  const zakatSlots = storage.getBoolean(storageKeys.zakat.reminder) === true ? ZAKAT_REMINDER_SLOTS : 0;
  return Math.max(0, AZKAR_SLOTS - khatmaSlotsUsed(store) - seasonalSlotsUsed() - zakatSlots);
}
