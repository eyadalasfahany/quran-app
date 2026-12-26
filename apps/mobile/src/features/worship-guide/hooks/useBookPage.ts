import { useEffect, useState } from 'react';

import { cachedBookPage, ensureBookPage } from '../data/bookPages';

export type BookPageState = { status: 'ready'; uri: string } | { status: 'loading' } | { status: 'unavailable' };

/**
 * One page picture of a booklet: ready from the device, loading while it downloads, unavailable when it cannot be had
 * (offline before its first download). A cached page is read on render. A result is kept in state tagged with its page
 * and attempt, so a change of page, or a retry, never shows the previous outcome. `retry` asks again.
 */
export function useBookPage(bookId: string, page: number): { state: BookPageState; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ tag: string; state: BookPageState } | null>(null);
  const tag = `${bookId}:${page}:${attempt}`;
  const cached = cachedBookPage(bookId, page);

  useEffect(() => {
    if (cachedBookPage(bookId, page) !== null) {
      return;
    }
    let active = true;
    const own = `${bookId}:${page}:${attempt}`;
    ensureBookPage(bookId, page).then(
      (uri) => active && setResult({ tag: own, state: { status: 'ready', uri } }),
      () => active && setResult({ tag: own, state: { status: 'unavailable' } }),
    );
    return () => {
      active = false;
    };
  }, [bookId, page, attempt]);

  const retry = () => setAttempt((value) => value + 1);

  if (cached !== null) {
    return { state: { status: 'ready', uri: cached }, retry };
  }
  return { state: result?.tag === tag ? result.state : { status: 'loading' }, retry };
}
