import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { chapterDisplayName, type ChapterRecord } from '@/features/reader/data/chapters';
import type { WordRecord } from '@/features/reader/data/words';
import { UiText } from '@/shared/ui';

import { quranWordWindow } from '../all/quranWindow';

import { SearchAllRow } from './SearchAllRow';
import { UthmaniHighlightText } from './UthmaniHighlightText';

/**
 * A verse in «الكل» (ADR 0159 §6): its reference, then a window of whole words around the first match, drawn in the Quran
 * text as stored. «…» shows where the window is cut. The words themselves are never changed.
 */
export function SearchAllQuranRow({
  chapter,
  ayah,
  words,
  highlightedPositions,
  onPress,
  testID,
}: {
  chapter: ChapterRecord;
  ayah: number;
  words: WordRecord[];
  highlightedPositions: readonly number[];
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const window = quranWordWindow(words, highlightedPositions);
  const reference = t('search.resultReference', { ayah: formatNumber(ayah, locale), surah: chapterDisplayName(chapter, locale) });

  return (
    <SearchAllRow
      accessibilityLabel={t('common.a11yPair', { label: window.words.map((word) => word.textImlaei).join(' '), title: reference })}
      caption={reference}
      onPress={onPress}
      testID={testID}
    >
      {/* A row, so React Native mirrors it: the cut before the window sits at the start, the cut after at the end. */}
      <View style={{ flexDirection: 'row' }}>
        {window.cutBefore ? <UiText tone="muted" variant="subhead" style={{ alignSelf: 'flex-start', marginEnd: theme.space[1], marginTop: theme.space[3] }}>…</UiText> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <UthmaniHighlightText
            highlightedPositions={window.highlightedPositions}
            testID={testID === undefined ? undefined : `${testID}-words`}
            words={window.words}
          />
        </View>
        {window.cutAfter ? <UiText tone="muted" variant="subhead" style={{ alignSelf: 'flex-end', marginBottom: theme.space[3], marginStart: theme.space[1] }}>…</UiText> : null}
      </View>
    </SearchAllRow>
  );
}
