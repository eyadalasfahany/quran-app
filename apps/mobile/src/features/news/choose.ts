import * as Notifications from 'expo-notifications';

import { readPhonePermission } from './permission';
import { requestNewsSync } from './sync';
import { setNewsEnabled } from './state';

let sequence = 0;

/**
 * Writes the reader's choice on the phone at once and syncs in the background, so a tap never waits for the network.
 * Turning it on asks the system for permission only when it was never asked, and stays off when refused. A choice made
 * while this one waits for the permission wins: this call then writes nothing. Resolves to whether news is on.
 */
export async function chooseNews(on: boolean): Promise<boolean> {
  const mine = ++sequence;
  if (!on) {
    setNewsEnabled(false);
    void requestNewsSync();
    return false;
  }
  let permission = await readPhonePermission();
  if (permission === 'undetermined') {
    permission = (await Notifications.requestPermissionsAsync()).granted ? 'granted' : 'denied';
  }
  if (mine !== sequence) {
    return false;
  }
  const granted = permission === 'granted';
  if (granted) {
    setNewsEnabled(true);
  }
  void requestNewsSync();
  return granted;
}
