import { Fragment, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View, type HostInstance } from 'react-native';

import { formatNumber, type Locale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import {
  AyahEndMark,
  GoldFrame,
  highlightFill,
  QuranText,
  SurahCartouche,
  useContrastColors,
  type HighlightColor,
} from '@/shared/ui';
import { useScreenReaderEnabled } from '@/shared/useScreenReaderEnabled';

import type { ChapterRecord } from '../data/chapters';
import { isLastOfRub, rubEndKind } from '../data/page-place';
import type { VerseRecord } from '../data/verses';
import { MUSHAF_WORD_SPACE, surahRuns, type SurahRun } from '../mushaf-paragraph';
import type { TextLine } from '../word-follow';
import type { WordFollow } from '../useWordFollow';
import { BismillahLine } from './BismillahLine';
import { RecitedWords } from './RecitedWords';
import { RubEndMark } from './RubEndMark';

/** Padding inside the double gold frame, from the Mushaf phone frame. */
const FRAME_CONTENT = {
  gap: 18,
  paddingBottom: 26,
  paddingHorizontal: 18,
  paddingTop: 22,
} as const;

// A justified paragraph's short last line follows the layout direction, and the shared Quran style's 'ltr' would put it
// on the left on Android. Right-aligned text keeps 'ltr', because iOS mirrors textAlign 'right' under 'rtl'.
const JUSTIFIED_PARAGRAPH = { direction: 'rtl', width: '100%' } as const;

export function HafsMushafPage({
  verses,
  followingVerse = null,
  chapters,
  fontScale = 1,
  recitedVerseKey = null,
  recitedWord = null,
  highlightsByVerseId,
  khatmaMarkerVerseId = null,
  placeVerseKey = null,
  onPressVerse,
  onOpenActions,
  onTapPage,
  focusVerseKey = null,
  onFocusRunLayout,
  follow,
  followKey = null,
  onRunLines,
  testID,
}: {
  verses: readonly VerseRecord[];
  /** The ayah after the last on this page, when the rub-end check spans a page break. */
  followingVerse?: VerseRecord | null;
  chapters: ReadonlyMap<number, ChapterRecord>;
  fontScale?: number;
  /** The ayah the player is reciting. Ayah level only: the Mushaf text is one paragraph per surah. */
  recitedVerseKey?: string | null;
  /** The recited word's 1-based position in that ayah, when its timings have word segments. */
  recitedWord?: number | null;
  /** The reader's saved highlight colour per verse id. */
  highlightsByVerseId?: ReadonlyMap<number, HighlightColor>;
  khatmaMarkerVerseId?: number | null;
  /** The reader's place, washed until the first drag or a mode change (ADR 0070). Not stored. */
  placeVerseKey?: string | null;
  onPressVerse?: (verseKey: string) => void;
  onOpenActions?: (verseKey: string) => void;
  /** A tap on an ayah or its marker toggles the Mushaf controls (ADR 0104), unless a screen reader is on. */
  onTapPage?: () => void;
  /** The ayah the reader opened at. The surah paragraph holding it reports its view once laid out. */
  focusVerseKey?: string | null;
  onFocusRunLayout?: (run: HostInstance | null) => void;
  /** The word follow-scroll: the paragraph holding `followKey` reports its lines to it. */
  follow?: WordFollow;
  followKey?: string | null;
  /** Each paragraph's host Text and its laid-out lines, once laid out (the Mushaf list measures the top ayah). */
  onRunLines?: (run: SurahRun, text: HostInstance, lines: readonly TextLine[]) => void;
  testID?: string;
}) {
  const { t, i18n } = useTranslation();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';
  const focusRunRef = useRef<HostInstance>(null);
  // The host Text of each paragraph, keyed by its first ayah, so its layout can be reported with its node.
  const paragraphNodes = useRef(new Map<string, HostInstance>());
  const theme = useTheme();
  const colors = useContrastColors();
  const screenReader = useScreenReaderEnabled();
  const tapToggles = onTapPage !== undefined && !screenReader;
  // The ayah under a held finger, washed so the reader knows a long press will open it (ADR 0104). Immediate: Text has
  // no press delay (only Pressable's unstable_pressDelay), so a finger starting a scroll can flash it briefly.
  const [touchedVerseKey, setTouchedVerseKey] = useState<string | null>(null);
  const nextByVerseKey = useMemo(() => {
    const map = new Map<string, VerseRecord | null>();
    verses.forEach((verse, index) => {
      map.set(verse.verseKey, verses[index + 1] ?? followingVerse ?? null);
    });
    return map;
  }, [followingVerse, verses]);

  return (
    <GoldFrame contentStyle={{ alignItems: 'center', ...FRAME_CONTENT }} testID={testID} variant="page">
      {surahRuns(verses).map((run) => {
        const [first] = run;
        // The paragraph holding the followed ayah reports its lines to the word follow-scroll.
        const followed = follow !== undefined && followKey !== null && run.some((verse) => verse.verseKey === followKey);
        const followProps = followed ? follow.textProps(first.verseKey) : undefined;
        const chapter = first.verseNumber === 1 ? chapters.get(first.chapterId) : undefined;
        const showBismillah = chapter !== undefined && chapter.bismillahPre === 1 && chapter.id !== 1;
        const holdsFocus = focusVerseKey !== null && run.some((verse) => verse.verseKey === focusVerseKey);
        return (
          <View
            key={first.id}
            onLayout={holdsFocus ? () => onFocusRunLayout?.(focusRunRef.current) : undefined}
            ref={holdsFocus ? focusRunRef : undefined}
            style={{ alignItems: 'center', gap: theme.space[3], width: '100%' }}
            testID={testID && holdsFocus ? `${testID}-focus-run` : undefined}
          >
            {chapter === undefined ? null : (
              <SurahCartouche
                name={t('reader.surahTitle', { name: chapter.nameArabic })}
                testID={testID ? `${testID}-surah-${chapter.id}` : undefined}
                variant="compact"
              />
            )}
            {showBismillah && chapter.bismillahText !== null ? (
              <BismillahLine
                fontScale={fontScale}
                testID={testID ? `${testID}-bismillah-${chapter.id}` : undefined}
                text={chapter.bismillahText}
                typeToken="quranMushaf"
              />
            ) : null}
            <QuranText
              align="justify"
              fontScale={fontScale}
              onTextLayout={(event) => {
                followProps?.onTextLayout(event);
                const node = paragraphNodes.current.get(first.verseKey);
                if (node !== undefined) {
                  onRunLines?.(run, node, event.nativeEvent.lines);
                }
              }}
              ref={(node: HostInstance | null) => {
                followProps?.ref(node);
                if (node === null) {
                  paragraphNodes.current.delete(first.verseKey);
                } else {
                  paragraphNodes.current.set(first.verseKey, node);
                }
              }}
              style={JUSTIFIED_PARAGRAPH}
              testID={testID ? `${testID}-text-${first.verseKey}` : undefined}
              variant="quranMushaf"
            >
              {run.map((verse, index) => {
                const recited = recitedVerseKey === verse.verseKey;
                const marked = recited;
                const khatmaMarked = khatmaMarkerVerseId === verse.id && !marked;
                // The reader's highlight colour fills the ayah; the selection wash shows only without one (ADR 0012).
                const highlight = highlightsByVerseId?.get(verse.id) ?? null;
                const background =
                  highlightFill(colors, highlight) ??
                  (marked || verse.verseKey === placeVerseKey || verse.verseKey === touchedVerseKey ? colors.highlightActive : undefined);
                const ayahLabel = t('ui.ayahNumber', { number: formatNumber(verse.verseNumber, locale) });
                const accessibilityLabel =
                  highlight === null
                    ? `${verse.textUthmani} ${ayahLabel}`
                    : `${verse.textUthmani} ${ayahLabel} ${t(`ui.highlight.${highlight}`)}`;
                return (
                  <Fragment key={verse.id}>
                    {index > 0 ? MUSHAF_WORD_SPACE : null}
                    <Text
                      accessibilityHint={recited ? t('player.nowPlaying') : undefined}
                      accessibilityLabel={accessibilityLabel}
                      accessibilityState={{ selected: marked }}
                      onLongPress={onOpenActions ? () => onOpenActions(verse.verseKey) : undefined}
                      onPress={tapToggles ? onTapPage : onPressVerse ? () => onPressVerse(verse.verseKey) : undefined}
                      onPressIn={onOpenActions ? () => setTouchedVerseKey(verse.verseKey) : undefined}
                      onPressOut={onOpenActions ? () => setTouchedVerseKey(null) : undefined}
                      style={background === undefined ? null : { backgroundColor: background }}
                      testID={testID ? `${testID}-ayah-${verse.verseKey}` : undefined}
                    >
                      {recited && recitedWord !== null ? (
                        <RecitedWords
                          activeWord={recitedWord}
                          testID={testID ? `${testID}-ayah-${verse.verseKey}` : undefined}
                          text={verse.textUthmani}
                        />
                      ) : (
                        verse.textUthmani
                      )}
                    </Text>
                    {MUSHAF_WORD_SPACE}
                    <AyahEndMark
                      active={marked}
                      khatmaMarked={khatmaMarked}
                      number={verse.verseNumber}
                      onPress={tapToggles ? onTapPage : onOpenActions ? () => onOpenActions(verse.verseKey) : undefined}
                      testID={testID ? `${testID}-marker-${verse.verseKey}` : undefined}
                    />
                    {isLastOfRub(verse, nextByVerseKey.get(verse.verseKey)) ? (
                      <RubEndMark
                        kind={rubEndKind(verse.rubElHizb)}
                        testID={testID ? `${testID}-rub-end-${verse.verseKey}` : undefined}
                        variant="inline"
                      />
                    ) : null}
                  </Fragment>
                );
              })}
            </QuranText>
          </View>
        );
      })}
    </GoldFrame>
  );
}
