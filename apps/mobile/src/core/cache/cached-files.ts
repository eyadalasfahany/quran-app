import { File, type Directory } from 'expo-file-system';

export type CachedFiles<Key extends string> = {
  /** The local URI when the file is already on the device, else null. Never downloads. */
  cachedUri(key: Key): string | null;
  /**
   * The local URI, downloading the file first when needed. Concurrent calls for one key share one download, and at
   * most `maxConcurrent` downloads run at once. The download lands in a `.part` file and is moved into place only when
   * complete, so a dropped connection never leaves a half file. A failure leaves nothing behind: the next call tries again.
   */
  ensure(key: Key): Promise<string>;
};

export type CachedFilesOptions<Key extends string> = {
  /** Where the files live. Called on each use, so the folder is created only when needed. */
  directory: () => Directory;
  fileName: (key: Key) => string;
  url: (key: Key) => string;
  maxConcurrent?: number;
};

/**
 * Downloads files on demand into a cache folder, once each. A shared helper for artwork that is shown only when it is
 * needed, so nothing is fetched ahead of use.
 */
export function createCachedFiles<Key extends string>(options: CachedFilesOptions<Key>): CachedFiles<Key> {
  const { directory, fileName, url, maxConcurrent = 4 } = options;
  const inFlight = new Map<Key, Promise<string>>();
  const limit = createLimiter(maxConcurrent);

  const fileFor = (key: Key): File => new File(directory(), fileName(key));

  function cachedUri(key: Key): string | null {
    const file = fileFor(key);
    return file.exists && file.size > 0 ? file.uri : null;
  }

  function ensure(key: Key): Promise<string> {
    const cached = cachedUri(key);
    if (cached !== null) {
      return Promise.resolve(cached);
    }
    const running = inFlight.get(key);
    if (running !== undefined) {
      return running;
    }
    const download = limit(async () => {
      // Another call may have finished this file while this one waited in the queue.
      const ready = cachedUri(key);
      if (ready !== null) {
        return ready;
      }
      const folder = directory();
      if (!folder.exists) {
        folder.create({ intermediates: true, idempotent: true });
      }
      const target = fileFor(key);
      const part = new File(folder, `${fileName(key)}.part`);
      if (part.exists) {
        part.delete();
      }
      try {
        await File.downloadFileAsync(url(key), part, { idempotent: true });
        if (part.size === 0) {
          throw new Error(`Cached file ${key} arrived empty.`);
        }
        part.move(target);
        return target.uri;
      } catch (error) {
        if (part.exists) {
          part.delete();
        }
        throw error;
      }
    }).finally(() => inFlight.delete(key));
    inFlight.set(key, download);
    return download;
  }

  return { cachedUri, ensure };
}

/** Runs at most `max` tasks at once; the rest wait in the order they came. */
export function createLimiter(max: number): <T>(task: () => Promise<T>) => Promise<T> {
  let active = 0;
  const waiting: (() => void)[] = [];

  const startNext = () => {
    if (active >= max) {
      return;
    }
    const start = waiting.shift();
    if (start === undefined) {
      return;
    }
    active += 1;
    start();
  };

  return <T>(task: () => Promise<T>): Promise<T> =>
    new Promise<void>((start) => {
      waiting.push(start);
      startNext();
    }).then(() =>
      task().finally(() => {
        active -= 1;
        startNext();
      }),
    );
}
