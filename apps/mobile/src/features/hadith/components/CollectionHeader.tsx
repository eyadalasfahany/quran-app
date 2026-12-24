import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n/useLocale';
import { ArchPanel, CollectionCover } from '@/shared/ui';

import { collectionSummary } from '../counts';
import { collectionAuthor, collectionTitle, coverTitle } from '../titles';

import type { CollectionRowData } from './CollectionRow';

const TITLE_SIZE = 28;

/**
 * The collection's hero in the arch (frame HadithBooksV2): the cover at hero size, the title as the screen heading, the
 * author and the counts as notes. Used by the books page and by a single-book collection's hadith list.
 */
export function CollectionHeader({
  collection,
  totalHadith,
  booksCount,
  soleBook,
  testID = 'collection-header',
}: {
  collection: Pick<CollectionRowData, 'slug' | 'number' | 'titleAr' | 'titleEn' | 'authorAr' | 'authorEn'>;
  totalHadith: number;
  booksCount: number;
  soleBook: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const author = collectionAuthor(collection, locale);
  const counts = collectionSummary(totalHadith, booksCount, soleBook, locale, t);

  return (
    <ArchPanel
      cover={<CollectionCover size="hero" slug={collection.slug} testID={`${testID}-cover`} title={coverTitle(collection, locale)} />}
      notes={author === null ? [counts] : [author, counts]}
      testID={testID}
      title={collectionTitle(collection, locale, t)}
      titleIsHeader
      titleSize={TITLE_SIZE}
    />
  );
}
