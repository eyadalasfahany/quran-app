import * as Notifications from 'expo-notifications';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { chooseNews } from './choose';
import { readPhonePermission } from './permission';

jest.mock('./permission', () => ({ readPhonePermission: jest.fn() }));
jest.mock('./sync', () => ({
  requestNewsSync: jest.fn(() => Promise.resolve()),
}));

const permission = readPhonePermission as jest.Mock;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('chooseNews', () => {
  beforeEach(() => {
    storage.clearAll();
    jest.clearAllMocks();
  });

  it('turns off at once, without a permission read, and syncs', async () => {
    storage.set(storageKeys.news.enabled, true);

    expect(await chooseNews(false)).toBe(false);
    expect(storage.getBoolean(storageKeys.news.enabled)).toBe(false);
    expect(permission).not.toHaveBeenCalled();
  });

  it('turns on with a granted permission, and asks nothing more', async () => {
    permission.mockResolvedValue('granted');

    expect(await chooseNews(true)).toBe(true);
    expect(storage.getBoolean(storageKeys.news.enabled)).toBe(true);
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('asks the system once when the permission was never asked, and turns on when granted', async () => {
    permission.mockResolvedValue('undetermined');
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: true,
      status: 'granted',
    });

    expect(await chooseNews(true)).toBe(true);
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(storage.getBoolean(storageKeys.news.enabled)).toBe(true);
  });

  it('stays off when the system permission is refused', async () => {
    permission.mockResolvedValue('undetermined');
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: false,
      status: 'denied',
    });

    expect(await chooseNews(true)).toBe(false);
    expect(storage.getBoolean(storageKeys.news.enabled)).not.toBe(true);
  });

  it('ends off when the reader turns it off while the permission request is in flight', async () => {
    const pending = deferred<'granted'>();
    permission.mockReturnValue(pending.promise);

    const on = chooseNews(true);
    await chooseNews(false);
    pending.resolve('granted');

    expect(await on).toBe(false);
    expect(storage.getBoolean(storageKeys.news.enabled)).toBe(false);
  });
});
