import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Card, EmptyState, QuranText, SkeletonGroup, UiText } from '@/shared/ui';

import { SheetScrollView } from '../components/SheetScrollView';
import type { WordRecord } from '../data/words';
import { AyahStepper } from './AyahStepper';
import {
  highlightedPositions,
  type EntryQuranWords,
  type WordMeaningEntry as WordMeaningEntryRecord,
  type WordMeaningSpan,
} from './word-meanings-data';
import { HighlightedAyahText } from './HighlightedAyahText';
import { TafsirTextSkeleton } from './TafsirTextSkeleton';
import { WordMeaningEntry } from './WordMeaningEntry';

const EMPTY_ICON = { ios: 'book.closed', android: 'menu_book' } as const;

/**
 * The «معاني الكلمات» tab (ADR 0123). It has the tafsir tab's layout: the ayah card with its explained words shaded,
 * then one entry per word in source order, the credit, and the ayah stepper.
 */
export function WordMeaningsPanel({
  verseId,
  verseNumber,
  textUthmani,
  ayahLabel,
  words,
  installed,
  syncing,
  onRetry,
  entries,
  spans,
  fontScale = 1,
  bodyFontSize,
  onPrevious,
  onNext,
  riwayah,
  testID = 'word-meanings-panel',
}: {
  verseId: number;
  verseNumber: number;
  // Uthmani text exactly as stored; the fallback when the ayah's words are not available.
  textUthmani: string;
  // Screen readers hear the Imla'i text and the ayah number.
  ayahLabel?: string;
  /** The ayah's words (char_type 'word') in position order. */
  words: readonly WordRecord[];
  /** The word meanings pack is installed. Until it is: the loading placeholder while `syncing`, then the retry. */
  installed: boolean;
  syncing: boolean;
  onRetry: () => void;
  /** The entries of this ayah, in ordinal order. */
  // Each entry with its words from the app's Quran text (null when a word is missing: the book's own quote shows).
  entries: readonly (WordMeaningEntryRecord & { quran?: EntryQuranWords | null })[];
  /** Every entry that touches this ayah, for the highlight. */
  spans: readonly WordMeaningSpan[];
  fontScale?: number;
  /** The body style's font size, shared with the tafsir passage. */
  bodyFontSize?: number;
  onPrevious?: () => void;
  onNext?: () => void;
  /**
   * The shown riwayah's text of this ayah's group (ADR 0100), drawn as stored in its face. No words are shaded: the
   * Hafs word positions do not apply to it.
   */
  riwayah?: { text: string; face: string };
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const highlighted = useMemo(() => highlightedPositions(spans, verseId, words.length), [spans, verseId, words.length]);

  // The sheet's floating bar sits over the scroll, so the scroll keeps clear of it.
  const scrollBottom = theme.size.touchTarget * 2;
  // The credit line matches the tafsir credit.
  const credit = { style: { lineHeight: theme.size.creditLineHeight }, variant: 'label' as const, weight: 400 as const };

  let list;
  if (!installed && !syncing) {
    list = (
      <EmptyState
        action={{ label: t('reader.meanings.retry'), onPress: onRetry }}
        body={t('reader.meanings.emptyBody')}
        icon={EMPTY_ICON}
        testID={`${testID}-empty`}
        title={t('reader.meanings.emptyTitle')}
      />
    );
  } else if (!installed) {
    list = (
      <SkeletonGroup testID={`${testID}-loading`}>
        <TafsirTextSkeleton testID={`${testID}-skeleton`} />
      </SkeletonGroup>
    );
  } else if (entries.length === 0) {
    list = (
      <UiText testID={`${testID}-none`} tone="muted">
        {t('reader.meanings.none')}
      </UiText>
    );
  } else {
    list = (
      <View accessibilityLabel={t('reader.meanings.label')} accessibilityRole="list" style={{ gap: theme.space[3] }} testID={`${testID}-entries`}>
        {entries.map((entry) => (
          <WordMeaningEntry
            bodyFontSize={bodyFontSize}
            fontScale={fontScale}
            key={`${entry.verseId}-${entry.ordinal}`}
            meaning={entry.meaning}
            testID={`${testID}-entry-${entry.ordinal}`}
            word={entry.quran?.uthmani ?? entry.word}
            wordLabel={entry.quran?.imlaei}
          />
        ))}
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }} testID={testID}>
      <SheetScrollView contentContainerStyle={{ gap: theme.size.sheetGap, paddingBottom: scrollBottom }}>
        <Card
          accessibilityLabel={ayahLabel}
          accessible={ayahLabel !== undefined}
          radius="card"
          style={{ paddingVertical: theme.space[3] }}
          testID={`${testID}-ayah`}
          tone="page"
        >
          {riwayah === undefined ? (
            <HighlightedAyahText
              fontScale={fontScale}
              highlighted={highlighted}
              testID={`${testID}-ayah-block`}
              textUthmani={textUthmani}
              verseNumber={verseNumber}
              words={words}
            />
          ) : (
            <QuranText face={riwayah.face} fontScale={fontScale} testID={`${testID}-ayah-block`} variant="quranPanel">
              <Text testID={`${testID}-ayah-text`}>{riwayah.text}</Text>
            </QuranText>
          )}
        </Card>
        {list}
        <UiText testID={`${testID}-source`} tone="muted" {...credit}>
          {t('reader.meanings.credit')}
        </UiText>
      </SheetScrollView>
      <AyahStepper
        onNext={onNext}
        onPrevious={onPrevious}
        testID={`${testID}-steps`}
      />
    </View>
  );
}
