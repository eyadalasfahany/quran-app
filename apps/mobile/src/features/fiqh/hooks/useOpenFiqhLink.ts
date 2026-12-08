// Tap on a link in a fiqh answer (ADR 0113, developer 8 Dec 2026: a hadith whose book is not downloaded opens the usual
// download sheet first, and the hadith opens when the download completes).
import { router } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

import { readHref } from '@/core/navigation/read-href';
import { useHadithCatalog, useInstalledHadithCollections } from '@/features/hadith/hooks';
import { hadithHref } from '@/features/hadith/routes';

import type { FiqhQuoteLink } from '../api/fiqh-api';

type PendingHadith = { slug: string; hadithNumber: string };

/**
 * Returns the tap handler for a link. An ayah opens the reader at that verse. A hadith opens its reader when the
 * collection is installed. Otherwise the download sheet of that collection opens, and the hadith opens once the
 * collection is installed (the reader taps again if the download is cancelled). A collection the catalogue does not
 * know does nothing.
 */
export function useOpenFiqhLink(): (link: FiqhQuoteLink) => void {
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
    (link: FiqhQuoteLink) => {
      if (link.kind === 'ayah') {
        if (link.verse_key !== null) {
          router.push(readHref(link.verse_key));
        }
        return;
      }

      const slug = link.collection;
      const hadithNumber = link.hadith_number;
      if (slug === null || hadithNumber === null) {
        return;
      }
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
