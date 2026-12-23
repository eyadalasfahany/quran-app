import { ensureReminderPermission } from '@/features/notifications/permission';

import { canScheduleKhatmaReminder } from './budget-plan';
import type { KhatmaReminderDraft, KhatmaReminderStore } from './repository';

export type KhatmaReminderEnableResult = 'ok' | 'denied' | 'limit';

/**
 * What a reminder must pass before it is switched on or saved on: the notification permission first (the system prompt
 * appears only then), then a free slot in the khatma budget (ADR 0130 item 10).
 */
export async function checkKhatmaReminderEnabled(
  draft: KhatmaReminderDraft,
  siblings: readonly KhatmaReminderDraft[] = [],
  store?: KhatmaReminderStore,
): Promise<KhatmaReminderEnableResult> {
  if (!(await ensureReminderPermission())) {
    return 'denied';
  }
  return canScheduleKhatmaReminder(draft, siblings, store) ? 'ok' : 'limit';
}
