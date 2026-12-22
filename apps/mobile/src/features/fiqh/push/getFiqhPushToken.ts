import * as Notifications from 'expo-notifications';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { ensureNotificationChannel, NOTIFICATION_CHANNELS } from '@/features/notifications/channels';
import { readExpoPushToken } from '@/features/notifications/push-token';

/** The token of this session. Kept in memory only, never written to disk (ADR 0132). */
let sessionToken: string | null = null;

/**
 * The Expo push token for a fiqh answer, or null. Asks for permission only once a token exists and only if the reader
 * has not decided yet: without a token (no Firebase on current Android builds) the permission would do nothing. A refusal
 * is final, so a reader who said no here is never asked here again. Android 13+ reports «never asked» and «refused once»
 * alike (`denied` with `canAskAgain`), so the app remembers that it asked. Never throws and never logs the token.
 */
export async function getFiqhPushToken(): Promise<string | null> {
  try {
    const before = await Notifications.getPermissionsAsync();
    const askable =
      before.status === 'undetermined' ||
      (before.canAskAgain && storage.getBoolean(storageKeys.fiqh.pushAsked) !== true);
    if (!before.granted && !askable) {
      return null;
    }
    if (before.granted && sessionToken !== null) {
      return sessionToken;
    }
    await ensureNotificationChannel(NOTIFICATION_CHANNELS.fiqh);
    const token = await readExpoPushToken();
    if (token === null) {
      return null;
    }
    if (!before.granted) {
      storage.set(storageKeys.fiqh.pushAsked, true);
      const requested = await Notifications.requestPermissionsAsync();
      if (!requested.granted) {
        return null;
      }
    }
    sessionToken = token;
    return token;
  } catch {
    return null;
  }
}
