import * as Notifications from 'expo-notifications';

/**
 * The phone's notification permission. `denied` is the blocked state: the app can only open the phone's settings.
 * Android 13+ reports a phone that was never asked as `denied` with `canAskAgain`, so whatever can still be asked is
 * `undetermined` here.
 */
export type PhonePermission = 'granted' | 'denied' | 'undetermined';

export async function readPhonePermission(): Promise<PhonePermission> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    return 'granted';
  }
  return current.status === 'undetermined' || current.canAskAgain ? 'undetermined' : 'denied';
}
