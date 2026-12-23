import * as Notifications from 'expo-notifications';

import { readPhonePermission } from './permission';

describe('readPhonePermission', () => {
  it.each([
    ['granted', { granted: true, status: 'granted', canAskAgain: true }, 'granted'],
    ['never asked on iPhone', { granted: false, status: 'undetermined', canAskAgain: true }, 'undetermined'],
    ['never asked on Android 13+', { granted: false, status: 'denied', canAskAgain: true }, 'undetermined'],
    ['blocked', { granted: false, status: 'denied', canAskAgain: false }, 'denied'],
  ])('reads %s', async (_name, response, expected) => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(response as never);
    expect(await readPhonePermission()).toBe(expected);
  });
});
