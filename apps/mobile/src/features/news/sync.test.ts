import { storage, storageKeys } from '@/core/storage/mmkv';

import { deletePushSubscription, putPushSubscription } from '@/core/api';
import { readExpoPushToken } from '@/features/notifications/push-token';

import { readPhonePermission } from './permission';
import { requestNewsSync } from './sync';
import { readPendingDeletes, readRegistration } from './state';

jest.mock('@/core/api', () => ({
  putPushSubscription: jest.fn(),
  deletePushSubscription: jest.fn(),
}));
jest.mock('@/features/notifications/push-token', () => ({
  readExpoPushToken: jest.fn(),
}));
jest.mock('./permission', () => ({ readPhonePermission: jest.fn() }));
jest.mock('@/features/notifications/channels', () => ({
  NOTIFICATION_CHANNELS: { news: 'news' },
  ensureNotificationChannel: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/core/i18n', () => ({ getLocale: jest.fn(() => 'ar') }));

const put = putPushSubscription as jest.Mock;
const del = deletePushSubscription as jest.Mock;
const token = readExpoPushToken as jest.Mock;
const permission = readPhonePermission as jest.Mock;
const WEEK = 7 * 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-22T10:00:00Z').getTime();

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function agree(): void {
  storage.set(storageKeys.news.enabled, true);
}

describe('requestNewsSync', () => {
  beforeEach(() => {
    storage.clearAll();
    jest.clearAllMocks();
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    permission.mockResolvedValue('granted');
    token.mockResolvedValue('ExponentPushToken[a]');
    put.mockResolvedValue(undefined);
    del.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reads nothing and sends nothing when the reader is off and nothing is registered', async () => {
    await requestNewsSync();

    expect(permission).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('registers an agreed phone that was never registered, and records the confirmation', async () => {
    agree();

    await requestNewsSync();

    expect(put).toHaveBeenCalledWith('ExponentPushToken[a]', 'ios', 'ar');
    expect(readRegistration()).toEqual({
      token: 'ExponentPushToken[a]',
      locale: 'ar',
      at: NOW,
    });
  });

  it('sends nothing again while the registration is fresh, the same token and the same language', async () => {
    agree();
    await requestNewsSync();
    put.mockClear();

    await requestNewsSync();

    expect(put).not.toHaveBeenCalled();
  });

  it('renews a registration older than seven days', async () => {
    agree();
    await requestNewsSync();
    put.mockClear();
    jest.spyOn(Date, 'now').mockReturnValue(NOW + WEEK + 1);

    await requestNewsSync();

    expect(put).toHaveBeenCalledTimes(1);
  });

  it('sends again when the language changed', async () => {
    agree();
    await requestNewsSync();
    put.mockClear();
    const getLocale = (jest.requireMock('@/core/i18n') as { getLocale: jest.Mock }).getLocale;
    getLocale.mockReturnValueOnce('en');

    await requestNewsSync();

    expect(put).toHaveBeenCalledWith('ExponentPushToken[a]', 'ios', 'en');
  });

  it('registers the new token and deletes the old one when the token changed', async () => {
    agree();
    await requestNewsSync();
    put.mockClear();
    token.mockResolvedValue('ExponentPushToken[b]');

    await requestNewsSync();

    expect(put).toHaveBeenCalledWith('ExponentPushToken[b]', 'ios', 'ar');
    expect(del).toHaveBeenCalledWith('ExponentPushToken[a]');
    expect(readPendingDeletes()).toEqual([]);
  });

  it('deletes the registered token when the reader turns news off, and clears the registration', async () => {
    agree();
    await requestNewsSync();
    storage.set(storageKeys.news.enabled, false);

    await requestNewsSync();

    expect(del).toHaveBeenCalledWith('ExponentPushToken[a]');
    expect(readRegistration()).toBeNull();
    expect(readPendingDeletes()).toEqual([]);
  });

  it('keeps a failed delete queued and retries it on the next run', async () => {
    agree();
    await requestNewsSync();
    storage.set(storageKeys.news.enabled, false);
    del.mockRejectedValueOnce(new Error('offline'));

    await requestNewsSync();
    expect(readPendingDeletes()).toEqual(['ExponentPushToken[a]']);

    await requestNewsSync();
    expect(del).toHaveBeenCalledTimes(2);
    expect(readPendingDeletes()).toEqual([]);
  });

  // Android 13+ can report a phone whose notifications were switched off as still askable.
  it.each(['denied', 'undetermined'])(
    'deletes the registration when the phone permission is %s, and registers again when it returns',
    async (off) => {
      agree();
      await requestNewsSync();
      permission.mockResolvedValue(off);

      await requestNewsSync();
      expect(del).toHaveBeenCalledWith('ExponentPushToken[a]');
      expect(readRegistration()).toBeNull();
      expect(storage.getBoolean(storageKeys.news.enabled)).toBe(true);

      permission.mockResolvedValue('granted');
      put.mockClear();
      await requestNewsSync();
      expect(put).toHaveBeenCalledTimes(1);
    },
  );

  it('does nothing on a null token (a timeout): no registration and no delete', async () => {
    agree();
    await requestNewsSync();
    token.mockResolvedValue(null);
    storage.remove(storageKeys.news.registeredAt);

    await requestNewsSync();

    expect(put).toHaveBeenCalledTimes(1);
    expect(del).not.toHaveBeenCalled();
    expect(readRegistration()?.token).toBe('ExponentPushToken[a]');
  });

  it('keeps the token as possibly registered when the request fails, and sends it again next run', async () => {
    agree();
    put.mockRejectedValueOnce(new Error('offline'));

    await requestNewsSync();
    expect(readRegistration()).toEqual({
      token: 'ExponentPushToken[a]',
      locale: null,
      at: null,
    });

    await requestNewsSync();
    expect(put).toHaveBeenCalledTimes(2);
    expect(readRegistration()?.at).toBe(NOW);
  });

  it('runs one request at a time, and a choice made in flight ends in the last state', async () => {
    agree();
    const pending = deferred();
    put.mockReturnValueOnce(pending.promise);

    const first = requestNewsSync();
    await Promise.resolve();
    storage.set(storageKeys.news.enabled, false);
    const second = requestNewsSync();
    pending.resolve();
    await Promise.all([first, second]);

    expect(put).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith('ExponentPushToken[a]');
    expect(readRegistration()).toBeNull();
  });

  it('turns back on after an off that was in flight, and keeps the registration', async () => {
    agree();
    const pending = deferred();
    put.mockReturnValueOnce(pending.promise);

    const first = requestNewsSync();
    await Promise.resolve();
    storage.set(storageKeys.news.enabled, false);
    storage.set(storageKeys.news.enabled, true);
    const second = requestNewsSync();
    pending.resolve();
    await Promise.all([first, second]);

    expect(del).not.toHaveBeenCalled();
    expect(readRegistration()?.token).toBe('ExponentPushToken[a]');
  });
});
