import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

import { ensureNotificationChannel, NOTIFICATION_CHANNELS } from '@/features/notifications/channels';

/** The token call can hang on a device without push; the question is then sent without one (ADR 0132). */
const TOKEN_TIMEOUT_MS = 3000;

/** The token of this session. Kept in memory only, never written to disk (ADR 0132). */
let sessionToken: string | null = null;

/**
 * The Expo push token for a fiqh answer, or null. Asks for permission only once a token exists and only if the reader
 * has not decided yet: without a token (no Firebase on current Android builds) the permission would do nothing. A refusal
 * is final, so a reader who said no is never asked again. Never throws and never logs the token.
 */
export async function getFiqhPushToken(): Promise<string | null> {
  try {
    const before = await Notifications.getPermissionsAsync();
    if (!before.granted && before.status !== 'undetermined') {
      return null;
    }
    if (before.granted && sessionToken !== null) {
      return sessionToken;
    }
    await ensureNotificationChannel(NOTIFICATION_CHANNELS.fiqh);
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (typeof projectId !== 'string' || projectId === '') {
      return null;
    }
    const token = await tokenWithin(projectId);
    if (token === null) {
      return null;
    }
    if (!before.granted) {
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

/** The token, or null when the call fails or takes longer than the timeout. A late failure is caught, never raised. */
async function tokenWithin(projectId: string): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), TOKEN_TIMEOUT_MS);
  });
  const token = Notifications.getExpoPushTokenAsync({ projectId }).then(
    (result) => result.data,
    () => null,
  );
  try {
    return await Promise.race([token, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
