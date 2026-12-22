import { storage, storageKeys } from '@/core/storage/mmkv';

import {
  clearRegistration,
  confirmRegistration,
  queueDelete,
  readPendingDeletes,
  readRegistration,
  setNewsEnabled,
  setPossibleRegistration,
  subscribeNewsEnabled,
  unqueueDelete,
} from './state';

describe('news state', () => {
  beforeEach(() => {
    storage.clearAll();
  });

  it('keeps a possible registration without a date until the server confirms it', () => {
    setPossibleRegistration('ExponentPushToken[a]');
    expect(readRegistration()).toEqual({
      token: 'ExponentPushToken[a]',
      locale: null,
      at: null,
    });

    confirmRegistration('ar', 123);
    expect(readRegistration()).toEqual({
      token: 'ExponentPushToken[a]',
      locale: 'ar',
      at: 123,
    });

    clearRegistration();
    expect(readRegistration()).toBeNull();
  });

  it('queues each token once and removes it', () => {
    queueDelete('a');
    queueDelete('a');
    queueDelete('b');
    expect(readPendingDeletes()).toEqual(['a', 'b']);

    unqueueDelete('a');
    expect(readPendingDeletes()).toEqual(['b']);
  });

  it('ignores a corrupt queue instead of failing', () => {
    storage.set(storageKeys.news.pendingDeletes, '{not json');
    expect(readPendingDeletes()).toEqual([]);
  });

  it('tells subscribers when the choice changes, and stops after unsubscribing', () => {
    const listener = jest.fn();
    const stop = subscribeNewsEnabled(listener);

    setNewsEnabled(true);
    expect(listener).toHaveBeenCalledTimes(1);

    stop();
    setNewsEnabled(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
