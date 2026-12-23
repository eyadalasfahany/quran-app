import { act, render } from '@testing-library/react-native';
import { createElement } from 'react';
import { AppState } from 'react-native';

import { useNetworkStatus } from '@/core/network/network-state';
import { useCatalogVersion } from '@/core/sync/catalog-version';
import { storage, storageKeys } from '@/core/storage/mmkv';
import {
  CONTENT_SYNC_FOREGROUND_MS,
  CONTENT_SYNC_INCOMPLETE_RETRY_MS,
  CONTENT_SYNC_RUN_TIMEOUT_MS,
  createContentSyncScheduler,
  shouldSyncOnForeground,
  useContentSync,
} from '@/core/sync/use-content-sync';

function flush(): Promise<void> {
  return act(async () => {
    for (let step = 0; step < 8; step += 1) {
      await Promise.resolve();
    }
  });
}

describe('content sync trigger', () => {
  afterEach(() => {
    storage.remove(storageKeys.contentLastSyncAt);
    useCatalogVersion.setState({ syncSettled: false });
    jest.restoreAllMocks();
  });

  it('retries on foreground only after more than six hours', () => {
    const now = 10_000_000;
    expect(shouldSyncOnForeground(undefined, now)).toBe(true);
    expect(shouldSyncOnForeground(String(now - CONTENT_SYNC_FOREGROUND_MS), now)).toBe(false);
    expect(shouldSyncOnForeground(String(now - CONTENT_SYNC_FOREGROUND_MS - 1), now)).toBe(true);
  });

  it('does not run two syncs at once and records a successful run', async () => {
    const now = 50_000;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const scheduler = createContentSyncScheduler(async () => {
      calls += 1;
      await gate;
    }, () => now);

    scheduler.start();
    scheduler.start();
    await Promise.resolve();
    expect(calls).toBe(1);

    release();
    await flush();
    expect(storage.getString(storageKeys.contentLastSyncAt)).toBe(String(now));

    scheduler.onForeground();
    await Promise.resolve();
    expect(calls).toBe(1);

    storage.set(storageKeys.contentLastSyncAt, String(now - CONTENT_SYNC_FOREGROUND_MS - 1));
    scheduler.onForeground();
    await Promise.resolve();
    expect(calls).toBe(2);
  });

  it('swallows a network error and leaves the foreground timer unset', async () => {
    const scheduler = createContentSyncScheduler(async () => {
      throw new Error('offline');
    }, () => 5);

    scheduler.start();
    await flush();

    expect(storage.getString(storageKeys.contentLastSyncAt)).toBeUndefined();
  });

  it('starts once when the database is ready', async () => {
    const run = jest.fn(async () => undefined);
    const listeners: ((state: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      listeners.push(handler as (state: string) => void);
      return { remove: jest.fn() } as ReturnType<typeof AppState.addEventListener>;
    });

    await render(createElement(() => {
      useContentSync(run);
      return null;
    }));
    await flush();

    expect(run).toHaveBeenCalledTimes(1);
    listeners[0]?.('background');
    listeners[0]?.('active');
    await flush();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('marks the catalogue settled once a run succeeds', async () => {
    const scheduler = createContentSyncScheduler(async () => undefined, () => 5);
    expect(useCatalogVersion.getState().syncSettled).toBe(false);

    scheduler.start();
    await flush();

    expect(useCatalogVersion.getState().syncSettled).toBe(true);
  });

  it('gives up on a hung run after the run timeout, so the next foreground sync can start', async () => {
    jest.useFakeTimers();
    try {
      const now = 90_000_000;
      let calls = 0;
      const scheduler = createContentSyncScheduler(() => {
        calls += 1;
        // The first run never settles; the second one finishes.
        return calls === 1 ? new Promise<void>(() => undefined) : Promise.resolve();
      }, () => now);

      scheduler.start();
      await flush();
      expect(calls).toBe(1);

      // Still inside the timeout: a foreground sync is not allowed to start a second run.
      scheduler.onForeground();
      await flush();
      expect(calls).toBe(1);

      await act(async () => {
        await jest.advanceTimersByTimeAsync(CONTENT_SYNC_RUN_TIMEOUT_MS);
      });
      expect(useCatalogVersion.getState().syncSettled).toBe(true);

      storage.remove(storageKeys.contentLastSyncAt);
      scheduler.onForeground();
      await flush();

      expect(calls).toBe(2);
      expect(storage.getString(storageKeys.contentLastSyncAt)).toBe(String(now));
    } finally {
      jest.useRealTimers();
    }
  });

  it('marks the catalogue settled even when the run fails, so an empty list is not loading forever', async () => {
    const scheduler = createContentSyncScheduler(async () => {
      throw new Error('offline');
    }, () => 5);

    scheduler.start();
    await flush();

    expect(useCatalogVersion.getState().syncSettled).toBe(true);
  });

  const incomplete = { resources: [{ resourceId: 9, status: 'failed' as const, reason: 'network' }] };

  it('finishes a sync that left a pack behind as soon as the connection is back', async () => {
    const run = jest.fn().mockResolvedValueOnce(incomplete).mockResolvedValue({ resources: [] });
    const scheduler = createContentSyncScheduler(run, () => 5);

    scheduler.start();
    await flush();
    scheduler.onReconnect();
    await flush();
    expect(run).toHaveBeenCalledTimes(2);

    // Complete now: another reconnect does nothing.
    scheduler.onReconnect();
    await flush();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('tries an incomplete sync again on foreground after a quarter of an hour', async () => {
    let now = 90_000_000;
    const run = jest.fn().mockResolvedValue(incomplete);
    const scheduler = createContentSyncScheduler(run, () => now);

    scheduler.start();
    await flush();
    scheduler.onForeground();
    await flush();
    expect(run).toHaveBeenCalledTimes(1);

    now += CONTENT_SYNC_INCOMPLETE_RETRY_MS + 1;
    scheduler.onForeground();
    await flush();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('retries when the device comes back online, whatever the network type', async () => {
    const run = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ resources: [] });
    await render(createElement(() => {
      useContentSync(run);
      return null;
    }));
    await flush();
    await act(async () => useNetworkStatus.setState({ online: false, changedAt: 0 }));
    await act(async () => useNetworkStatus.setState({ online: true, changedAt: 1 }));
    await flush();
    expect(run).toHaveBeenCalledTimes(2);
  });
});
