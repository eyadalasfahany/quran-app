import { Directory, File } from 'expo-file-system';

export type RemoteImageCache = {
  /** The file's URI when it is on the device, else null. Reads the disk on each call, so a render never waits on a download. */
  cached: (path: string) => string | null;
  /** The file's URI, downloading it first when needed. Concurrent calls for one path share one download. */
  ensure: (path: string) => Promise<string>;
  /** The address the file is served from. */
  url: (path: string) => string;
};

/**
 * A cache of pictures served from one base address into one folder on the device (ADR 0101, ADR 0158). `path` is the
 * file's place under the base and the folder, with `/` between folders (`"02/07.webp"`). Each download lands in a
 * `.part` file and is moved into place only when complete, so a dropped connection never leaves a half picture. A
 * base address that can change (an environment variable read at each call) is passed as a function.
 */
export function createRemoteImageCache({
  baseUrl,
  directory,
}: {
  baseUrl: string | (() => string);
  directory: () => Directory;
}): RemoteImageCache {
  const base = () => (typeof baseUrl === 'string' ? baseUrl : baseUrl()).replace(/\/+$/, '');
  const inFlight = new Map<string, Promise<string>>();

  // A file's name and the folder it sits in, below the cache's folder.
  const locate = (path: string): { folder: Directory; name: string } => {
    const segments = path.split('/');
    const name = segments.pop() ?? path;
    return { folder: new Directory(directory(), ...segments), name };
  };
  const fileAt = (path: string): File => {
    const { folder, name } = locate(path);
    return new File(folder, name);
  };

  const cached = (path: string): string | null => {
    const file = fileAt(path);
    return file.exists && file.size > 0 ? file.uri : null;
  };

  const url = (path: string): string => `${base()}/${path}`;

  const ensure = (path: string): Promise<string> => {
    const ready = cached(path);
    if (ready !== null) {
      return Promise.resolve(ready);
    }
    const running = inFlight.get(path);
    if (running !== undefined) {
      return running;
    }
    const download = (async () => {
      const { folder, name } = locate(path);
      if (!folder.exists) {
        folder.create({ intermediates: true, idempotent: true });
      }
      const part = new File(folder, `${name}.part`);
      if (part.exists) {
        part.delete();
      }
      try {
        await File.downloadFileAsync(url(path), part, { idempotent: true });
        if (part.size === 0) {
          throw new Error(`Remote image ${path} arrived empty.`);
        }
        const target = fileAt(path);
        part.move(target);
        return target.uri;
      } catch (error) {
        if (part.exists) {
          part.delete();
        }
        throw error;
      }
    })().finally(() => inFlight.delete(path));
    inFlight.set(path, download);
    return download;
  };

  return { cached, ensure, url };
}
