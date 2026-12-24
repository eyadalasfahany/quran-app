import { requestExactAlarmAccess } from '@/features/notifications/permission';

import { resyncPrayerNotifications } from './notifications';

/**
 * Opens the system exact-alarm screen and, when access is granted, re-plans the prayer notifications so the pending ones
 * become exact (ADR 0082). Resolves to whether access was granted. A refusal changes nothing: the bells stay on, with
 * inexact notifications. Every exact-alarm prompt takes this one path.
 */
export async function grantExactAlarmAndReplan(): Promise<boolean> {
  const granted = await requestExactAlarmAccess();
  if (granted) {
    await resyncPrayerNotifications();
  }
  return granted;
}
