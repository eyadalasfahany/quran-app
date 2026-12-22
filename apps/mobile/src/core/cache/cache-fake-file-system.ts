// An in-memory stand-in for the parts of expo-file-system that the on-demand file cache uses (File, Directory, Paths
// and File.downloadFileAsync). Tests complete or fail each download by hand through `pendingDownloads()`.

type Part = string | Directory | File;

const files = new Map<string, number>();
const directories = new Set<string>();

export type PendingDownload = {
  url: string;
  destination: string;
  complete(bytes?: number): void;
  fail(message?: string): void;
};

const pending: PendingDownload[] = [];

function joinUri(parts: readonly Part[]): string {
  return parts
    .map((part) => (typeof part === 'string' ? part : part.uri))
    .map((part, index) => (index === 0 ? part.replace(/\/+$/, '') : part.replace(/^\/+|\/+$/g, '')))
    .join('/');
}

export class Directory {
  readonly uri: string;

  constructor(...parts: Part[]) {
    this.uri = joinUri(parts);
  }

  get exists(): boolean {
    return directories.has(this.uri);
  }

  create(options?: { intermediates?: boolean; idempotent?: boolean }): void {
    if (this.exists && !options?.idempotent) {
      throw new Error(`Directory already exists: ${this.uri}`);
    }
    directories.add(this.uri);
  }
}

export class File {
  readonly uri: string;

  constructor(...parts: Part[]) {
    this.uri = joinUri(parts);
  }

  get exists(): boolean {
    return files.has(this.uri);
  }

  get size(): number {
    return files.get(this.uri) ?? 0;
  }

  delete(): void {
    files.delete(this.uri);
  }

  move(destination: File): void {
    files.set(destination.uri, this.size);
    files.delete(this.uri);
  }

  static downloadFileAsync(url: string, destination: File): Promise<File> {
    return new Promise<File>((resolve, reject) => {
      pending.push({
        url,
        destination: destination.uri,
        complete: (bytes = 512) => {
          files.set(destination.uri, bytes);
          resolve(destination);
        },
        fail: (message = 'Network request failed.') => {
          // A dropped connection can leave a partial file behind; the cache must clear it.
          files.set(destination.uri, 10);
          reject(new Error(message));
        },
      });
    });
  }
}

export const Paths = {
  cache: new Directory('file:///cache'),
  document: new Directory('file:///documents'),
};

export function pendingDownloads(): PendingDownload[] {
  return pending;
}

/** The download started `index`th; throws when there is none, so a test fails at the missing download. */
export function nthDownload(index: number): PendingDownload {
  const download = pending[index];
  if (download === undefined) {
    throw new Error(`No download number ${index}.`);
  }
  return download;
}

/** Test control: a file already on "disk". */
export function putFile(uri: string, size: number): void {
  files.set(uri, size);
}

export function fileSize(uri: string): number | null {
  return files.get(uri) ?? null;
}

/**
 * Test control: fails every download still running, so its slot in the cache's queue is freed. A test that leaves a
 * download open would otherwise hold one of the four slots for the rest of its file. Downloads that already finished
 * ignore this.
 */
export function failPendingDownloads(): void {
  for (const download of pending) {
    download.fail('Test ended.');
  }
}

export function resetFakeFiles(): void {
  files.clear();
  directories.clear();
  pending.length = 0;
}
