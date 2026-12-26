import { Directory } from 'expo-file-system';

import { createRemoteImageCache } from './remote-image-cache';

// An in-memory stand-in for the parts of expo-file-system the cache uses: folders, files with sizes, a download that
// writes its bytes, and move. The download is driven by each test through `mockDownloads`.
const mockDisk = new Map<string, number>();
const mockFolders = new Set<string>();
const mockDownloads: { url: string; part: string; resolve: () => void; reject: (error: Error) => void }[] = [];
const mockDownloadBytes = { value: 1234 };

jest.mock('expo-file-system', () => {
  const join = (parts: unknown[]) =>
    parts
      .map((part) => (typeof part === 'string' ? part : (part as { uri: string }).uri))
      .map((part, index) => (index === 0 ? part.replace(/\/+$/, '') : part.replace(/^\/+|\/+$/g, '')))
      .join('/');

  class Directory {
    readonly uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return mockFolders.has(this.uri);
    }
    create() {
      mockFolders.add(this.uri);
    }
  }

  class File {
    readonly uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return mockDisk.has(this.uri);
    }
    get size() {
      return mockDisk.get(this.uri) ?? 0;
    }
    delete() {
      mockDisk.delete(this.uri);
    }
    move(target: File) {
      mockDisk.set(target.uri, mockDisk.get(this.uri) ?? 0);
      mockDisk.delete(this.uri);
    }
    static downloadFileAsync(url: string, destination: File) {
      return new Promise<void>((resolve, reject) => {
        mockDownloads.push({
          url,
          part: destination.uri,
          resolve: () => {
            mockDisk.set(destination.uri, mockDownloadBytes.value);
            resolve();
          },
          reject,
        });
      });
    }
  }

  return { Directory, File, Paths: { document: new Directory('file:///documents') } };
});

const ROOT = 'file:///documents/cache-fixture/v1';

function cacheWith(baseUrl: string | (() => string) = 'https://cdn.example/fixture/') {
  return createRemoteImageCache({ baseUrl, directory: () => new Directory(ROOT) });
}

beforeEach(() => {
  mockDisk.clear();
  mockFolders.clear();
  mockDownloads.length = 0;
  mockDownloadBytes.value = 1234;
});

describe('createRemoteImageCache', () => {
  it('builds the address from the base, without a doubled slash', () => {
    expect(cacheWith().url('a.webp')).toBe('https://cdn.example/fixture/a.webp');
    expect(cacheWith('https://cdn.example/fixture').url('b/01.webp')).toBe('https://cdn.example/fixture/b/01.webp');
  });

  it('reads a base address that changes between calls', () => {
    let base = 'https://one.example';
    const cache = cacheWith(() => base);
    expect(cache.url('x.webp')).toBe('https://one.example/x.webp');
    base = 'https://two.example/';
    expect(cache.url('x.webp')).toBe('https://two.example/x.webp');
  });

  it('reports nothing cached until the file is on the device', () => {
    expect(cacheWith().cached('a.webp')).toBeNull();
    mockDisk.set(`${ROOT}/a.webp`, 10);
    expect(cacheWith().cached('a.webp')).toBe(`${ROOT}/a.webp`);
  });

  it('treats an empty file as not cached', () => {
    mockDisk.set(`${ROOT}/a.webp`, 0);
    expect(cacheWith().cached('a.webp')).toBeNull();
  });

  it('mockDownloads into a part file and moves it into place when complete', async () => {
    const cache = cacheWith();
    const pending = cache.ensure('01/02.webp');

    expect(mockDownloads).toHaveLength(1);
    expect(mockDownloads[0]?.url).toBe('https://cdn.example/fixture/01/02.webp');
    expect(mockDownloads[0]?.part).toBe(`${ROOT}/01/02.webp.part`);
    expect(mockFolders.has(`${ROOT}/01`)).toBe(true);

    mockDownloads[0]?.resolve();
    await expect(pending).resolves.toBe(`${ROOT}/01/02.webp`);
    expect(mockDisk.has(`${ROOT}/01/02.webp.part`)).toBe(false);
    expect(cache.cached('01/02.webp')).toBe(`${ROOT}/01/02.webp`);
  });

  it('shares one download between concurrent calls for the same path', async () => {
    const cache = cacheWith();
    const first = cache.ensure('a.webp');
    const second = cache.ensure('a.webp');

    expect(mockDownloads).toHaveLength(1);
    mockDownloads[0]?.resolve();
    await expect(Promise.all([first, second])).resolves.toEqual([`${ROOT}/a.webp`, `${ROOT}/a.webp`]);
  });

  it('answers at once from the device without downloading', async () => {
    mockDisk.set(`${ROOT}/a.webp`, 5);
    await expect(cacheWith().ensure('a.webp')).resolves.toBe(`${ROOT}/a.webp`);
    expect(mockDownloads).toHaveLength(0);
  });

  it('removes the part file and rejects when the download fails', async () => {
    const cache = cacheWith();
    const pending = cache.ensure('a.webp');
    mockDisk.set(`${ROOT}/a.webp.part`, 3);

    mockDownloads[0]?.reject(new Error('offline'));
    await expect(pending).rejects.toThrow('offline');
    expect(mockDisk.has(`${ROOT}/a.webp.part`)).toBe(false);
    expect(cache.cached('a.webp')).toBeNull();
  });

  it('rejects an empty download and keeps no file', async () => {
    mockDownloadBytes.value = 0;
    const cache = cacheWith();
    const pending = cache.ensure('a.webp');

    mockDownloads[0]?.resolve();
    await expect(pending).rejects.toThrow('arrived empty');
    expect(cache.cached('a.webp')).toBeNull();
  });

  it('starts a fresh download after a failed one', async () => {
    const cache = cacheWith();
    const failed = cache.ensure('a.webp');
    mockDownloads[0]?.reject(new Error('offline'));
    await expect(failed).rejects.toThrow();

    const retry = cache.ensure('a.webp');
    expect(mockDownloads).toHaveLength(2);
    mockDownloads[1]?.resolve();
    await expect(retry).resolves.toBe(`${ROOT}/a.webp`);
  });
});
