import * as Notifications from 'expo-notifications';

import * as notificationsData from './notifications';
import { grantExactAlarmAndReplan } from './exact-alarm-grant';

describe('grantExactAlarmAndReplan', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('re-plans the prayer notifications once when access is granted', async () => {
    jest.mocked(Notifications.requestExactAlarmPermissionsAsync).mockResolvedValueOnce({ granted: true } as never);
    const resync = jest.spyOn(notificationsData, 'resyncPrayerNotifications').mockResolvedValue(undefined);

    await expect(grantExactAlarmAndReplan()).resolves.toBe(true);

    expect(Notifications.requestExactAlarmPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(resync).toHaveBeenCalledTimes(1);
  });

  it('does not re-plan when access is refused, and resolves to false', async () => {
    jest.mocked(Notifications.requestExactAlarmPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    const resync = jest.spyOn(notificationsData, 'resyncPrayerNotifications').mockResolvedValue(undefined);

    await expect(grantExactAlarmAndReplan()).resolves.toBe(false);

    expect(resync).not.toHaveBeenCalled();
  });

  it('resolves to false when the request fails, without re-planning', async () => {
    jest.mocked(Notifications.requestExactAlarmPermissionsAsync).mockRejectedValueOnce(new Error('not declared'));
    const resync = jest.spyOn(notificationsData, 'resyncPrayerNotifications').mockResolvedValue(undefined);

    await expect(grantExactAlarmAndReplan()).resolves.toBe(false);

    expect(resync).not.toHaveBeenCalled();
  });
});
