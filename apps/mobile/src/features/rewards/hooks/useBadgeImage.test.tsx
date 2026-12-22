import { act, renderHook } from '@testing-library/react-native';

import { failPendingDownloads, fileSize, nthDownload, pendingDownloads, putFile, resetFakeFiles } from '@/core/cache/cache-fake-file-system';

import type { BadgeTier } from '../art/badge-images';

import { useBadgeImage } from './useBadgeImage';

jest.mock('expo-file-system', () => jest.requireActual<typeof import('@/core/cache/cache-fake-file-system')>('@/core/cache/cache-fake-file-system'));

const PATH = 'file:///cache/rewards/v1/mushaf-gold.webp';
const flush = () => new Promise((resolve) => setImmediate(resolve));
const settle = () => act(async () => {
  await flush();
});

afterEach(async () => {
  failPendingDownloads();
  await new Promise((resolve) => setImmediate(resolve));
});

beforeEach(() => {
  resetFakeFiles();
});

describe('useBadgeImage', () => {
  it('shows a cached sculpture at once, with no download', async () => {
    putFile(PATH, 900);
    const { result } = await renderHook(() => useBadgeImage('mushaf', 'gold', true));

    expect(result.current).toEqual({ uri: PATH, fromCache: true, failed: false });
    expect(pendingDownloads()).toHaveLength(0);
  });

  it('never downloads for a badge that is not earned', async () => {
    const { result } = await renderHook(() => useBadgeImage('mushaf', 'gold', false));
    await settle();

    expect(result.current).toEqual({ uri: null, fromCache: false, failed: false });
    expect(pendingDownloads()).toHaveLength(0);
  });

  it('downloads an earned sculpture that is not cached yet', async () => {
    const { result } = await renderHook(() => useBadgeImage('mushaf', 'gold', true));
    await settle();
    expect(result.current.uri).toBeNull();
    expect(pendingDownloads()).toHaveLength(1);

    await act(async () => {
      nthDownload(0).complete();
      await flush();
    });

    expect(result.current).toEqual({ uri: PATH, fromCache: false, failed: false });
  });

  it('marks an empty download as failed', async () => {
    const { result } = await renderHook(() => useBadgeImage('mushaf', 'gold', true));
    await settle();

    await act(async () => {
      nthDownload(0).complete(0);
      await flush();
    });

    expect(result.current).toEqual({ uri: null, fromCache: false, failed: true });
    expect(fileSize(PATH)).toBeNull();
  });

  it('retries a failure when the badge is shown again, once, and not in a loop', async () => {
    const view = await renderHook(({ enabled }: { enabled: boolean }) => useBadgeImage('mushaf', 'gold', enabled), {
      initialProps: { enabled: true },
    });
    await settle();
    await act(async () => {
      nthDownload(0).fail();
      await flush();
    });
    expect(view.result.current.failed).toBe(true);
    expect(pendingDownloads()).toHaveLength(1);

    await act(async () => {
      view.rerender({ enabled: false });
    });
    await act(async () => {
      view.rerender({ enabled: true });
    });
    await settle();
    expect(pendingDownloads()).toHaveLength(2);

    await act(async () => {
      nthDownload(1).complete();
      await flush();
    });
    expect(view.result.current).toEqual({ uri: PATH, fromCache: false, failed: false });
  });

  it('lets a download finish into the cache after unmount, without updating state', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { unmount } = await renderHook(() => useBadgeImage('mushaf', 'gold', true));
    await settle();

    await act(async () => {
      unmount();
    });
    await act(async () => {
      nthDownload(0).complete();
      await flush();
    });

    expect(fileSize(PATH)).toBe(512);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('reads the new sculpture when the badge changes', async () => {
    putFile(PATH, 900);
    const view = await renderHook(({ tier }: { tier: BadgeTier }) => useBadgeImage('mushaf', tier, true), {
      initialProps: { tier: 'gold' as BadgeTier },
    });
    expect(view.result.current.uri).toBe(PATH);

    await act(async () => {
      view.rerender({ tier: 'silver' });
    });
    await settle();
    expect(view.result.current).toEqual({ uri: null, fromCache: false, failed: false });
    expect(pendingDownloads()).toHaveLength(1);
    expect(nthDownload(0).url).toBe('https://audio.taybah-app.com/rewards/v1/mushaf-silver.webp');
  });
});
