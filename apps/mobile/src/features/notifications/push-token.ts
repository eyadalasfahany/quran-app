import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

/** The token call can hang on a device without push, so it gives up after three seconds (ADR 0132). */
const TOKEN_TIMEOUT_MS = 3000;

/**
 * The Expo push token of this phone, or null when it can't be read now (no project id, a failed or slow call). It asks
 * for no permission and never throws, and it never logs the token.
 */
export async function readExpoPushToken(): Promise<string | null> {
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (typeof projectId !== 'string' || projectId === '') {
      return null;
    }
    return await tokenWithin(projectId);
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
