import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { chapterDisplayName, type ChapterRecord } from '@/features/reader/data/chapters';
import type { VerseRecord } from '@/features/reader/data/verses';
import type { WordRecord } from '@/features/reader/data/words';
import { Card, UiText } from '@/shared/ui';

import { UthmaniHighlightText } from './UthmaniHighlightText';

// An ayah match in search, from the Search frame: a card with the reference «الفاتحة · ١» above the ayah,
// its matched words outlined.
export function SearchResultRow({
  verse,
  chapter,
  words,
  highlightedPositions,
  onPress,
  showPlace = false,
  testID,
}: {
  verse: VerseRecord;
  chapter: ChapterRecord;
  words: WordRecord[];
  highlightedPositions: readonly number[];
  onPress: () => void;
  /** Adds «الجزء · الحزب · الربع» at the other end of the reference row (All, or a number or word search). */
  showPlace?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const ayah = formatNumber(verse.verseNumber, locale);
  const reference = t('search.resultReference', { ayah, surah: chapterDisplayName(chapter, locale) });
  const line = `${verse.textImlaei ?? ''} ${t('ui.ayahNumber', { number: ayah })}`.trim();
  const placeText = showPlace
    ? t('search.versePlace', {
        juz: formatNumber(verse.juz, locale),
        hizb: formatNumber(verse.hizb, locale),
        rub: formatNumber(verse.rubElHizb, locale),
      })
    : null;
  const accessibilityLabel = t('common.a11yPair', {
    label: line,
    title: placeText === null ? reference : `${reference} · ${placeText}`,
  });

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? theme.opacity.pressed : 1 })}
      testID={testID}
    >
      <Card padding={3} radius="lg" style={{ gap: placeText === null ? theme.space[1] : theme.space[2] }}>
        <View
          style={{
            columnGap: theme.space[2],
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            rowGap: theme.space[1],
          }}
        >
          <UiText tone="muted" variant="label" weight={600}>
            {reference}
          </UiText>
          {placeText === null ? null : (
            <UiText tone="muted" variant="label" weight={400}>
              {placeText}
            </UiText>
          )}
        </View>
        <UthmaniHighlightText
          highlightedPositions={highlightedPositions}
          testID={testID ? `${testID}-text` : undefined}
          words={words}
        />
      </Card>
    </Pressable>
  );
}
