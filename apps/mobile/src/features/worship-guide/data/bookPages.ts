import { Directory, Paths } from 'expo-file-system';

import { createRemoteImageCache } from '@/core/files/remote-image-cache';

/** The page pictures of a booklet published only as a PDF (ADR 0158), served from Taybah's own host. */
const PAGES_BASE_URL = 'https://audio.taybah-app.com/guide/books/v1';
const MAX_PAGE = 99;

const cache = createRemoteImageCache({
  baseUrl: PAGES_BASE_URL,
  directory: () => new Directory(Paths.document, 'worship-books', 'v1'),
});

/** The file of one page below the books folder: `<bookId>/<NN>.webp`, NN two digits from 01. */
export function bookPagePath(bookId: string, page: number): string {
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) {
    throw new RangeError(`Booklet page ${page} is outside 1 to ${MAX_PAGE}.`);
  }
  return `${bookId}/${String(page).padStart(2, '0')}.webp`;
}

/** Where a page is served. */
export function bookPageUrl(bookId: string, page: number): string {
  return cache.url(bookPagePath(bookId, page));
}

/** The page's local file URI when it has been downloaded, else null. */
export function cachedBookPage(bookId: string, page: number): string | null {
  return cache.cached(bookPagePath(bookId, page));
}

/** The page's local URI, downloading it first when needed. Concurrent calls share one download. */
export function ensureBookPage(bookId: string, page: number): Promise<string> {
  return cache.ensure(bookPagePath(bookId, page));
}
