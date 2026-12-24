import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import type { ChapterRecord } from '@/features/reader/data/chapters';

import { IndexCard } from '@/shared/ui/IndexCard';

/** One surah as an index card: its number, name, «مكية · ٧ آيات» and first page. Used by the index and its ayah jump. */
export function SurahCard({ chapter, onPress, testID }: { chapter: ChapterRecord; onPress: () => void; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const place = t(`library.surah.revelation.${chapter.revelationPlace}`);
  const meta = t('library.surah.meta', { count: chapter.versesCount, n: formatNumber(chapter.versesCount, locale), place });
  const page = t('library.surah.page', { page: formatNumber(chapter.pageStart, locale) });

  return (
    <IndexCard
      accessibilityLabel={t('common.a11yPair', { label: chapter.nameArabic, title: `${meta}، ${page}` })}
      meta={meta}
      number={chapter.id}
      onPress={onPress}
      testID={testID}
      title={chapter.nameArabic}
      trailing={page}
    />
  );
}
