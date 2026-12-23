import { useMemo } from 'react';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { getCollection, getHadith } from '@/features/hadith/data';

import type { HadithRef } from '../data/catalog-types';
import { approvedQuote } from '../data/hadith-quotes';

/** An approved hadith as the app's own collection holds it. `textAr` is the approved quote only; null when the collection is not installed or its text differs. */
export type ApprovedHadith = {
  collectionSlug: string;
  /** The app's number for the hadith, as text. */
  number: string;
  textAr: string | null;
  bookTitleAr: string | null;
  collectionTitleAr: string | null;
};

/**
 * The text of a badge's approved hadith, read from the app's content database (never typed in code). With no content
 * the result has no text: the card then shows only the collection and the number.
 */
export function useApprovedHadith(ref: HadithRef | undefined): ApprovedHadith | null {
  const { ready } = useContentDb();
  return useMemo(() => {
    if (ref === undefined) {
      return null;
    }
    const number = String(ref.number);
    const base: ApprovedHadith = {
      collectionSlug: ref.collection,
      number,
      textAr: null,
      bookTitleAr: null,
      collectionTitleAr: null,
    };
    if (!ready) {
      return base;
    }
    try {
      const db = openContentDb().executor;
      const collection = getCollection(db, ref.collection);
      const hadith = getHadith(db, ref.collection, number);
      return {
        ...base,
        textAr: approvedQuote(ref, hadith?.textAr ?? null),
        bookTitleAr: hadith?.book.titleAr ?? null,
        collectionTitleAr: collection?.titleAr ?? null,
      };
    } catch {
      return base;
    }
  }, [ready, ref]);
}
