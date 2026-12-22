import type { Directory as ExpoDirectory } from 'expo-file-system';

import { Directory, failPendingDownloads, fileSize, nthDownload, pendingDownloads, putFile, resetFakeFiles } from './cache-fake-file-system';
import { createCachedFiles, createLimiter } from './cached-files';

jest.mock('expo-file-system', () => jest.requireActual<typeof import('./cache-fake-file-system')>('./cache-fake-file-system'));

const folder = new Directory('file:///cache/test') as unknown as ExpoDirectory;
const cache = createCachedFiles<string>({
  directory: () => folder,
  fileName: (key) => `${key}.bin`,
  url: (key) => `https://example.test/${key}.bin`,
  maxConcurrent: 4,
});

const flush = () => new Promise((resolve) => setImmediate(resolve));

afterEach(async () => {
  failPendingDownloads();
  await new Promise((resolve) => setImmediate(resolve));
});

beforeEach(() => {
  resetFakeFiles();
});

describe('createCachedFiles', () => {
  it('reports nothing cached for a missing or empty file', () => {
    expect(cache.cachedUri('a')).toBeNull();
    putFile('file:///cache/test/a.bin', 0);
    expect(cache.cachedUri('a')).toBeNull();
  });

  it('returns a cached file without downloading it', async () => {
    putFile('file:///cache/test/a.bin', 40);

    await expect(cache.ensure('a')).resolves.toBe('file:///cache/test/a.bin');
    expect(pendingDownloads()).toHaveLength(0);
  });

  it('downloads into a .part file and moves it into place when complete', async () => {
    const result = cache.ensure('b');
    await flush();

    expect(pendingDownloads()).toHaveLength(1);
    expect(nthDownload(0)).toMatchObject({ url: 'https://example.test/b.bin', destination: 'file:///cache/test/b.bin.part' });
    nthDownload(0).complete(300);

    await expect(result).resolves.toBe('file:///cache/test/b.bin');
    expect(fileSize('file:///cache/test/b.bin')).toBe(300);
    expect(fileSize('file:///cache/test/b.bin.part')).toBeNull();
  });

  it('shares one download between concurrent calls for the same key', async () => {
    const first = cache.ensure('c');
    const second = cache.ensure('c');
    await flush();

    expect(pendingDownloads()).toHaveLength(1);
    nthDownload(0).complete();
    await expect(Promise.all([first, second])).resolves.toEqual([
      'file:///cache/test/c.bin',
      'file:///cache/test/c.bin',
    ]);
  });

  it('treats an empty download as a failure and leaves no file', async () => {
    const result = cache.ensure('d');
    await flush();
    nthDownload(0).complete(0);

    await expect(result).rejects.toThrow('arrived empty');
    expect(cache.cachedUri('d')).toBeNull();
    expect(fileSize('file:///cache/test/d.bin.part')).toBeNull();
  });

  it('clears the partial file after a failed download, and the next call tries again', async () => {
    const failed = cache.ensure('e');
    await flush();
    nthDownload(0).fail();
    await expect(failed).rejects.toThrow('Network request failed.');
    expect(fileSize('file:///cache/test/e.bin.part')).toBeNull();

    const retry = cache.ensure('e');
    await flush();
    expect(pendingDownloads()).toHaveLength(2);
    nthDownload(1).complete();
    await expect(retry).resolves.toBe('file:///cache/test/e.bin');
  });

  it('runs at most four downloads at once and starts the next as one finishes', async () => {
    const keys = ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'];
    const all = keys.map((key) => cache.ensure(key));
    await flush();

    expect(pendingDownloads()).toHaveLength(4);
    nthDownload(0).complete();
    await flush();
    expect(pendingDownloads()).toHaveLength(5);

    pendingDownloads().forEach((download) => download.complete());
    await flush();
    pendingDownloads().forEach((download) => download.complete());
    await expect(Promise.all(all)).resolves.toHaveLength(6);
  });

  it('creates the folder the first time it is needed', async () => {
    const result = cache.ensure('f');
    await flush();
    expect((folder as unknown as Directory).exists).toBe(true);
    nthDownload(0).complete();
    await result;
  });
});

describe('createLimiter', () => {
  it('runs tasks in the order they came, never more than the limit', async () => {
    const limit = createLimiter(2);
    const order: string[] = [];
    const finish: (() => void)[] = [];
    const task = (name: string) =>
      limit(
        () =>
          new Promise<void>((resolve) => {
            order.push(name);
            finish.push(resolve);
          }),
      );

    const tasks = ['a', 'b', 'c'].map(task);
    await flush();
    expect(order).toEqual(['a', 'b']);
    finish[0]?.();
    await flush();
    expect(order).toEqual(['a', 'b', 'c']);
    finish.slice(1).forEach((done) => done());
    await Promise.all(tasks);
  });
});
