import * as Notifications from 'expo-notifications';

/**
 * How a reminder that arrives while the app is open is shown: a banner or heads-up pop-up, the list entry and the
 * channel's sound. Prayer, Azkar and daily-reading notifications share this. None of their payloads carries a
 * per-category silent flag, so nothing here is filtered. No badge: the app keeps no unread count.
 */
export const FOREGROUND_NOTIFICATION_BEHAVIOR: Notifications.NotificationBehavior = {
  shouldShowBanner: true,
  shouldShowList: true,
  shouldPlaySound: true,
  shouldSetBadge: false,
};

/** The app is open when a fiqh answer is ready: the answer is already on screen, so nothing is shown (ADR 0132). */
const SILENT_BEHAVIOR: Notifications.NotificationBehavior = {
  shouldShowBanner: false,
  shouldShowList: false,
  shouldPlaySound: false,
  shouldSetBadge: false,
};

function isFiqhNotification(notification: Notifications.Notification): boolean {
  return notification?.request?.content?.data?.route === '/fiqh';
}

let installed = false;

/**
 * Tells the OS how to present a notification received in the foreground. Without a handler, expo-notifications drops
 * the notification silently while the app is open. Safe to call more than once: only the first call installs it.
 */
export function installForegroundNotificationHandler(): void {
  if (installed) {
    return;
  }
  installed = true;
  Notifications.setNotificationHandler({
    handleNotification: async (notification) =>
      isFiqhNotification(notification) ? { ...SILENT_BEHAVIOR } : { ...FOREGROUND_NOTIFICATION_BEHAVIOR },
  });
}
