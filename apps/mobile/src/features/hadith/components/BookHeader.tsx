import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n/useLocale';
import { ArchPanel, CollectionCover } from '@/shared/ui';

import { countChapters, countHadith } from '../counts';
import { formatHadithNumber } from '../format';
import type { HadithBook, HadithCollection } from '../types';
import { bookTitle, collectionTitle, coverTitle } from '../titles';

const TITLE_SIZE = 42;
const TITLE_LINES = 2;

/**
 * The book's hero in the arch (frame HadithChaptersV2): the collection's small cover, the eyebrow «{collection} ·
 * الكتاب {n}», the book title as the screen heading (two lines at most), and the hadith count.
 */
export function BookHeader({
  book,
  collection,
  chaptersCount = 0,
  testID = 'book-header',
}: {
  book: Pick<HadithBook, 'bookNumber' | 'titleAr' | 'titleEn' | 'hadithCount'>;
  collection: Pick<HadithCollection, 'slug' | 'number' | 'titleAr' | 'titleEn'>;
  /** The chapters listed below; none for a flat book. */
  chaptersCount?: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const hadith = countHadith(book.hadithCount, locale, t);

  return (
    <ArchPanel
      cover={<CollectionCover size="tile" slug={collection.slug} testID={`${testID}-cover`} title={coverTitle(collection, locale)} />}
      eyebrow={t('hadith.list.bookEyebrow', { collection: collectionTitle(collection, locale, t), number: formatHadithNumber(book.bookNumber, locale) })}
      notes={[chaptersCount > 0 ? t('hadith.count.bookSummary', { hadith, chapters: countChapters(chaptersCount, locale, t) }) : hadith]}
      testID={testID}
      title={bookTitle(book, locale, t)}
      titleIsHeader
      titleLines={TITLE_LINES}
      titleSize={TITLE_SIZE}
    />
  );
}
