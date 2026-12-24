import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n/useLocale';
import { IndexCard } from '@/shared/ui';

import { countHadith } from '../counts';
import { chapterTitle } from '../titles';

const TITLE_SIZE = 20;

/**
 * A chapter of a book (frame HadithChapters): a thin wrapper on IndexCard. The arch badge carries the chapter number,
 * the full title is never cut (no line limit), the hadith count is the meta line, and a chevron ends the row.
 */
export function ChapterRow({
  chapter,
  onPress,
  testID = 'chapter-row',
}: {
  chapter: { chapterNumber: number; titleAr: string | null; hadithCount: number };
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const title = chapterTitle(chapter, locale, t);
  const count = countHadith(chapter.hadithCount, locale, t);

  return (
    <IndexCard
      accessibilityLabel={`${title}, ${count}`}
      chevron
      meta={count}
      number={chapter.chapterNumber}
      onPress={onPress}
      testID={testID}
      title={title}
      titleLines={0}
      titleSize={TITLE_SIZE}
    />
  );
}
