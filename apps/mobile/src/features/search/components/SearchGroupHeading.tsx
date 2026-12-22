import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { chapterDisplayName, type ChapterRecord } from '@/features/reader/data/chapters';
import { UiText } from '@/shared/ui';

import type { SearchFilter } from '../searchFilter';

const PLACE_LABEL_KEY = {
  juz: 'search.place.juz',
  hizb: 'search.place.hizb',
  rub: 'search.place.rub',
  ayah: 'search.place.ayah',
} as const;

/** A heading in the grouped Quran results: «الجزء ١ · آيتان», or «الآية رقم ٥ · في ١٠٩ سور» for a number. */
export function SearchGroupHeading({
  place,
  n,
  count,
  chapter,
  variant,
}: {
  place: Exclude<SearchFilter, 'all'>;
  n: number;
  count: number;
  chapter?: ChapterRecord;
  variant: 'group' | 'ayahNumber';
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const label =
    place === 'surah'
      ? chapter === undefined
        ? formatNumber(n, locale)
        : t('reader.surahTitle', { name: chapterDisplayName(chapter, locale) })
      : t(PLACE_LABEL_KEY[place], { n: formatNumber(n, locale) });
  const text =
    variant === 'ayahNumber'
      ? t('search.ayahInSurahs', { label, count, n: formatNumber(count, locale) })
      : t('search.groupHeading', { label, count, n: formatNumber(count, locale) });

  return (
    <UiText
      accessibilityRole="header"
      style={{ paddingTop: theme.space[3] }}
      tone="muted"
      variant="subhead"
      weight={600}
    >
      {text}
    </UiText>
  );
}
