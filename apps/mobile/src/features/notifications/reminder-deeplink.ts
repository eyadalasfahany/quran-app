import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';

import { announcementHref } from '@/features/whats-new/destination';

/**
 * The routes a reminder may open (spec §13, ADR 0031 §7, ADR 0030 §3). Anything else in a payload is ignored rather than
 * navigated to. A trailing slash marks a prefix: `/read/` is the daily Quran reminder, `/azkar/` an Azkar reminder and
 * `/duas/` a My Dua reminder. `/salah` is the prayer-time notification, `/sibha` the misbaha target, `/reminders`
 * the test notification and `/zakat` the zakat-year reminder and `/fiqh` the fiqh answer that is ready (ADR 0132). These match exactly, so `/salahx`, `/zakaty` and `/fiqhx` are still ignored.
 * `/khatma/<id>` is the khatma reminder (ADR 0130): it opens only with exactly one id after the slash, so `/khatma`, `/khatma/`
 * and `/khatma/<id>/x` are ignored.
 */
export const REMINDER_ROUTE_PREFIXES = ['/read/', '/azkar/', '/duas/', '/salah', '/sibha', '/reminders', '/zakat', '/fiqh'] as const;

/** `/fiqh` has no public route: the fiqh tab lives in the `(fiqh)` group under `(main)` (app/(main)/_layout.tsx). */
const FIQH_ROUTE = '/(main)/(fiqh)';

const KHATMA_ROUTE_PATTERN = /^\/khatma\/[^/]+$/;

export function isReminderRoute(route: unknown): route is string {
  return (
    typeof route === 'string' &&
    (KHATMA_ROUTE_PATTERN.test(route) ||
      REMINDER_ROUTE_PREFIXES.some((prefix) => (prefix.endsWith('/') ? route.startsWith(prefix) : route === prefix)))
  );
}

/** A news message opens the destination its payload names; an unknown or missing one only opens the app (null). */
function newsRoute(data: Record<string, unknown>): Href | null {
  const destination = typeof data.destination === 'string' ? data.destination : '';
  const verseKey = typeof data.verse_key === 'string' ? data.verse_key : null;
  return announcementHref(destination, verseKey);
}

function readRoute(response: Notifications.NotificationResponse | null): Href | null {
  const data = response?.notification.request.content.data;
  if (data?.type === 'news') {
    return newsRoute(data);
  }
  const route = data?.route;
  if (!isReminderRoute(route)) {
    return null;
  }
  return (route === '/fiqh' ? FIQH_ROUTE : route) as Href;
}

// A cold-start tap is delivered twice: once to the response listener and once through
// getLastNotificationResponseAsync. Swallow the duplicate, but not a later tap on the same
// repeating notification.
let lastHandled: { identifier: string; at: number } | null = null;

function openRoute(response: Notifications.NotificationResponse | null): void {
  if (response === null) {
    return;
  }
  const route = readRoute(response);
  const identifier = response.notification.request.identifier;
  if (
    route === null ||
    (lastHandled !== null &&
      lastHandled.identifier === identifier &&
      Math.abs(Date.now() - lastHandled.at) < 2000)
  ) {
    return;
  }
  lastHandled = { identifier, at: Date.now() };
  router.navigate(route);
}

// The listener is kept so it can be removed. Registering twice would open every tap twice.
let subscription: { remove: () => void } | null = null;

/**
 * A tap on the reminder opens the reading position or Azkar screen it pointed at (spec §13), including cold start.
 * Idempotent: a second call while registered does nothing.
 */
export function registerReminderDeepLinks(): void {
  if (subscription !== null) {
    return;
  }
  subscription = Notifications.addNotificationResponseReceivedListener(openRoute) ?? { remove: () => undefined };
  void Notifications.getLastNotificationResponseAsync().then(openRoute);
}

/** Removes the tap listener, so the next `registerReminderDeepLinks` adds exactly one. */
export function unregisterReminderDeepLinks(): void {
  subscription?.remove();
  subscription = null;
}
