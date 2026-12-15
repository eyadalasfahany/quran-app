// Opens one hadith (ADR 0113, developer 8 Dec 2026): a collection that is not downloaded opens the usual download sheet
// first, and the hadith opens when the download completes.
import { router } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

import { hadithHref } from '../routes';

// The barrel, not './hooks', so tests that mock '@/features/hadith/hooks' also cover this hook.
import { useHadithCatalog, useInstalledHadithCollections } from '.';

type PendingHadith = { slug: string; hadithNumber: string };

/**
 * Returns `open(slug, hadithNumber)`. The hadith opens in its reader when the collection is installed. Otherwise the
 * download sheet of that collection opens, and the hadith opens once it is installed (the reader taps again if the
 * download is cancelled). A collection the catalogue does not know does nothing.
 */
export function useOpenHadith(): (slug: string, hadithNumber: string) => void {
  const installed = useInstalledHadithCollections();
  const catalog = useHadithCatalog();
  // The hadith waiting for its download. A ref: setting it renders nothing, and the effect below reads it on install.
  const pendingRef = useRef<PendingHadith | null>(null);

  // When the awaited collection becomes installed, open its hadith once, then forget the wait.
  useEffect(() => {
    const pending = pendingRef.current;
    if (pending !== null && installed.some((collection) => collection.slug === pending.slug)) {
      pendingRef.current = null;
      router.push(hadithHref.reader(pending.slug, pending.hadithNumber));
    }
  }, [installed]);

  return useCallback(
    (slug: string, hadithNumber: string) => {
      if (installed.some((collection) => collection.slug === slug)) {
        router.push(hadithHref.reader(slug, hadithNumber));
        return;
      }
      const entry = catalog.find((item) => item.slug === slug);
      if (entry === undefined) {
        return;
      }
      pendingRef.current = { slug, hadithNumber };
      router.push(hadithHref.downloads(entry.resourceId));
    },
    [catalog, installed],
  );
}
