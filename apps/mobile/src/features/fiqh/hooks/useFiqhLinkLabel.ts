// The reader's words for a link in a fiqh answer (ADR 0113): «آية · <surah> <ayah>» and «حديث · <title> <number>».
import { useCallback } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { formatNumber, type Locale } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { collectionRowDataFor } from '@/features/hadith/collection-row-data';
import { formatHadithNumber } from '@/features/hadith/format';
import { useHadithCatalog, useInstalledHadithCollections } from '@/features/hadith/hooks';
import type { HadithCatalogEntry, HadithCollection } from '@/features/hadith/types';
import { collectionTitle } from '@/features/hadith/titles';
import { chapterDisplayName, getChapter, type ChapterRecord } from '@/features/reader/data/chapters';

import type { FiqhQuoteLink } from '../api/fiqh-api';

/**
 * Returns the label of a link, or null when the link cannot be named: an ayah whose surah the content database does not
 * have, or a hadith whose collection the catalogue does not know. A null label drops the link (`textLinks`), so no
 * underline and no button show for it. The surah name follows the UI language (ADR 0045).
 */
export function useFiqhLinkLabel(): (link: FiqhQuoteLink) => string | null {
  const { t } = useTranslation();
  const locale = useLocale();
  // Until the content database is open an ayah cannot be named, so its link is dropped for now; the labels follow it.
  const { ready } = useContentDb();
  const installed = useInstalledHadithCollections();
  const catalog = useHadithCatalog();

  return useCallback(
    (link: FiqhQuoteLink) =>
      link.kind === 'ayah'
        ? (ready ? ayahLabel(link.verse_key, locale, t) : null)
        : hadithLabel(link.collection, link.hadith_number, locale, t, catalog, installed),
    [t, locale, ready, installed, catalog],
  );
}

function readChapter(surah: number): ChapterRecord | undefined {
  try {
    return getChapter(openContentDb().executor, surah);
  } catch {
    return undefined;
  }
}

function ayahLabel(verseKey: string | null, locale: Locale, t: TFunction): string | null {
  if (verseKey === null) {
    return null;
  }
  const [surahText, ayahText] = verseKey.split(':');
  const surah = Number(surahText);
  const ayah = Number(ayahText);
  if (!Number.isInteger(surah) || !Number.isInteger(ayah)) {
    return null;
  }
  const chapter = readChapter(surah);
  if (chapter === undefined) {
    return null;
  }
  const reference = t('fiqh.link.ayahRef', {
    surah: chapterDisplayName(chapter, locale),
    ayah: formatNumber(ayah, locale),
  });
  return t('fiqh.link.ayah', { reference });
}

function hadithLabel(
  slug: string | null,
  hadithNumber: string | null,
  locale: Locale,
  t: TFunction,
  catalog: HadithCatalogEntry[],
  installed: HadithCollection[],
): string | null {
  if (slug === null || hadithNumber === null) {
    return null;
  }
  const entry = catalog.find((item) => item.slug === slug);
  if (entry === undefined) {
    return null;
  }
  const row = collectionRowDataFor(
    entry,
    installed.find((collection) => collection.resourceId === entry.resourceId),
  );
  const reference = t('fiqh.link.hadithRef', {
    title: collectionTitle(row, locale, t),
    number: formatHadithNumber(hadithNumber, locale),
  });
  return t('fiqh.link.hadith', { reference });
}
