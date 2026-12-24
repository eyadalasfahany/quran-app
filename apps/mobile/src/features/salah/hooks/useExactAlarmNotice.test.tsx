import * as Notifications from 'expo-notifications';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';

import * as notificationsData from '../data/notifications';

import { useExactAlarmNotice } from './useExactAlarmNotice';

function setAccess(granted: boolean) {
  jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue({ granted } as never);
}

describe('useExactAlarmNotice', () => {
  let foreground: ((state: AppStateStatus) => void) | undefined;
  let platform: { restore: () => void } | undefined;

  beforeEach(() => {
    storage.clearAll();
    jest.clearAllMocks();
    foreground = undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      foreground = listener as (state: AppStateStatus) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    platform = jest.replaceProperty(Platform, 'OS', 'android');
    setAccess(false);
    storage.set(storageKeys.salah.bellFajr, true);
  });

  afterEach(() => {
    platform?.restore();
    platform = undefined;
    setAccess(true);
    jest.restoreAllMocks();
  });

  it('starts hidden, so nothing flashes while the access is read', async () => {
    // The first read never answers here, so the notice is checked before the access is known.
    jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockImplementationOnce(() => new Promise(() => undefined) as never);

    const { result } = await renderHook(() => useExactAlarmNotice());

    expect(result.current.visible).toBe(false);
  });

  it('shows the notice on Android when a bell is on and exact alarms are denied', async () => {
    const { result } = await renderHook(() => useExactAlarmNotice());

    await waitFor(() => expect(result.current.visible).toBe(true));
  });

  it('stays hidden when exact alarms are granted', async () => {
    setAccess(true);

    const { result } = await renderHook(() => useExactAlarmNotice());

    await waitFor(() => expect(Notifications.getExactAlarmPermissionsAsync).toHaveBeenCalled());
    expect(result.current.visible).toBe(false);
  });

  it('is always hidden on iOS, where exact alarms do not apply', async () => {
    platform?.restore();
    platform = jest.replaceProperty(Platform, 'OS', 'ios');

    const { result } = await renderHook(() => useExactAlarmNotice());

    await act(async () => {
      foreground?.('active');
    });
    expect(result.current.visible).toBe(false);
    expect(Notifications.getExactAlarmPermissionsAsync).not.toHaveBeenCalled();
  });

  it('is hidden with no bell on, even when exact alarms are denied', async () => {
    storage.set(storageKeys.salah.bellFajr, false);

    const { result } = await renderHook(() => useExactAlarmNotice());

    await waitFor(() => expect(Notifications.getExactAlarmPermissionsAsync).toHaveBeenCalled());
    expect(result.current.visible).toBe(false);
  });

  it('follows a bell turned on or off live, without a remount', async () => {
    storage.set(storageKeys.salah.bellFajr, false);
    const { result } = await renderHook(() => useExactAlarmNotice());
    await waitFor(() => expect(Notifications.getExactAlarmPermissionsAsync).toHaveBeenCalled());
    expect(result.current.visible).toBe(false);

    await act(async () => {
      storage.set(storageKeys.salah.bellIsha, true);
    });
    expect(result.current.visible).toBe(true);

    await act(async () => {
      storage.set(storageKeys.salah.bellIsha, false);
      storage.set(storageKeys.salah.bellFajr, false);
    });
    expect(result.current.visible).toBe(false);
  });

  it('re-reads the access on return to the foreground and hides once it is granted', async () => {
    const { result } = await renderHook(() => useExactAlarmNotice());
    await waitFor(() => expect(result.current.visible).toBe(true));

    setAccess(true);
    await act(async () => {
      foreground?.('background');
    });
    expect(result.current.visible).toBe(true);

    await act(async () => {
      foreground?.('active');
    });

    await waitFor(() => expect(result.current.visible).toBe(false));
  });

  it('grant opens the request, re-plans the prayer notifications once and hides', async () => {
    jest.mocked(Notifications.requestExactAlarmPermissionsAsync).mockResolvedValueOnce({ granted: true } as never);
    const resync = jest.spyOn(notificationsData, 'resyncPrayerNotifications').mockResolvedValue(undefined);
    const { result } = await renderHook(() => useExactAlarmNotice());
    await waitFor(() => expect(result.current.visible).toBe(true));

    await act(async () => {
      await result.current.grant();
    });

    expect(Notifications.requestExactAlarmPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(resync).toHaveBeenCalledTimes(1);
    expect(result.current.visible).toBe(false);
  });

  it('a refused grant does not re-plan and keeps the notice', async () => {
    jest.mocked(Notifications.requestExactAlarmPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    const resync = jest.spyOn(notificationsData, 'resyncPrayerNotifications').mockResolvedValue(undefined);
    const { result } = await renderHook(() => useExactAlarmNotice());
    await waitFor(() => expect(result.current.visible).toBe(true));

    await act(async () => {
      await result.current.grant();
    });

    expect(resync).not.toHaveBeenCalled();
    expect(result.current.visible).toBe(true);
  });

  it('a read that was still running when the grant landed cannot bring the notice back', async () => {
    const pending: { resolve: (value: { granted: boolean }) => void } = { resolve: () => undefined };
    const { result } = await renderHook(() => useExactAlarmNotice());
    await waitFor(() => expect(result.current.visible).toBe(true));

    // A foreground read starts and is still waiting on the system when the grant comes back.
    jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockImplementationOnce(
      () => new Promise((resolve) => (pending.resolve = resolve)) as never,
    );
    await act(async () => {
      foreground?.('active');
    });
    jest.mocked(Notifications.requestExactAlarmPermissionsAsync).mockResolvedValueOnce({ granted: true } as never);
    jest.spyOn(notificationsData, 'resyncPrayerNotifications').mockResolvedValue(undefined);
    await act(async () => {
      await result.current.grant();
    });
    expect(result.current.visible).toBe(false);

    await act(async () => {
      pending.resolve({ granted: false });
    });
    expect(result.current.visible).toBe(false);
  });
});
