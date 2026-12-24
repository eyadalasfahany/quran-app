import {
  FlashList,
  type FlashListRef,
  type ListRenderItemInfo,
  type ViewToken,
} from '@shopify/flash-list';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, useWindowDimensions, type HostInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { openContentDb } from '@/core/db/content/open';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { formatNumber } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import type { HighlightColor } from '@/features/library/data/model';

import { BismillahLine } from './components/BismillahLine';
import { MeasuredRow } from './components/MeasuredRow';
import { ReaderModeFade } from './components/ReaderModeFade';
import { InlineTafsirPassage } from './components/InlineTafsirPassage';
import { ReadingAyahRow } from './components/ReadingAyahRow';
import { SurahHeader } from './components/SurahHeader';
import { readingColumnWidth } from './layout';
import { followedTextScreenTop, rowContentTop } from './follow-position';
import { measureWithin } from './measure-within';
import { estimateReadingRowHeight, heightCacheSignature, ReadingHeightCache } from './reading-heights';
import type { ReadingRow } from './reading-list-types';
import { FOLLOW_VIEW_POSITION, recitedWordOffset } from './word-follow';
import { usePlayerStore } from '@/features/audio/playerStore';
import { useWordFollow } from './useWordFollow';
import { pressedVerseKey, useReaderSelection } from './selection';
import { isLastOfRub, rubEndKind } from './data/page-place';
import { getVerseRange, getVersesByIds, type VerseRecord } from './data/verses';
import { riwayahNumbersLabel } from './riwayah-drawing';
import { RiwayahTafsirLine } from './components/RiwayahTafsirLine';
import {
  anchorRowIndex,
  buildReadingRows,
  LAST_VERSE_ID,
  READING_WINDOW_EXTEND,
  resolveCenterId,
  rowHoldsVerse,
  verseKeyFromRow,
  verseWindowBounds,
  type RiwayahRowSource,
} from './reading-window';

export type ReadingListProps = {
  // Focus mode renders FocusReader; this list only reads.
  mode?: 'reading';
  anchorVerseKey: string;
  fontScale?: number;
  recitedVerseKey?: string | null;
  /** The recited word (1-based) inside the recited ayah, when the reciter has word segments. */
  activeWord?: number | null;
  /** Whether a reciter can play from a row (useAudioAvailable). */
  audioAvailable?: boolean;
  /** The player is playing: the recited row's play control shows pause. */
  playing?: boolean;
  /** The ayah to bring into view: set while the reader follows the recitation, null otherwise. */
  followKey?: string | null;
  /** The continue-reading ayah: grey until the reader scrolls by hand (ReaderScreen clears it). */
  placeVerseKey?: string | null;
  highlightsByVerseId?: ReadonlyMap<number, HighlightColor>;
  khatmaMarkerVerseId?: number | null;
  horizontalGutter?: number;
  topInset?: number;
  bottomInset?: number;
  // Bottom padding inside the scroll, so the last ayah scrolls clear of the reader's mini player bar.
  contentBottomInset?: number;
  onSelectVerseKey: (verseKey: string) => void;
  onOpenAyahActions: (verseKey: string) => void;
  onOpenTafsir?: (verseKey: string) => void;
  /** When true, each ayah row shows tafsir under the Quran text. */
  showInlineTafsir?: boolean;
  /** Saved default tafsir resource; inline rows use it when `showInlineTafsir` is true. */
  tafsirId?: number | null;
  onPlayVerseKey?: (verseKey: string) => void;
  /** Pauses the player; the recited row's play control calls it while playing. */
  onPause?: () => void;
  onVisibleVerseKey?: (verseKey: string) => void;
  /** A drag began: the reader is scrolling by hand, so following pauses. */
  onUserScrollStart?: () => void;
  /** The shown riwayah's text and groups, when it is not Hafs and its text is ready (ADR 0100). */
  riwayah?: RiwayahRowSource;
  testID?: string;
};

// FlashList repeats its initial scroll for 100 ms after its first layout; a scroll of ours waits until that is over.
export const INITIAL_SCROLL_SETTLE_MS = 150;

const NO_HIGHLIGHTS: ReadonlyMap<number, HighlightColor> = new Map();

export function ReadingList({
  anchorVerseKey,
  fontScale = 1,
  recitedVerseKey = null,
  activeWord = null,
  audioAvailable = false,
  playing = false,
  followKey = null,
  placeVerseKey = null,
  highlightsByVerseId = NO_HIGHLIGHTS,
  khatmaMarkerVerseId = null,
  horizontalGutter = 0,
  topInset = 0,
  bottomInset = 0,
  contentBottomInset = 0,
  onSelectVerseKey,
  onOpenAyahActions,
  onOpenTafsir,
  showInlineTafsir = false,
  tafsirId = null,
  onPlayVerseKey,
  onPause,
  onVisibleVerseKey,
  onUserScrollStart,
  riwayah,
  testID,
}: ReadingListProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // The screen pads the side insets (a notch in landscape), so the column is what is left of the window after them.
  const sides = useScreenInsets();
  const columnWidth = readingColumnWidth(windowWidth - sides.start - sides.end, horizontalGutter);
  const listRef = useRef<FlashListRef<ReadingRow>>(null);
  const heightCache = useRef(new ReadingHeightCache());
  const topVerseKeyRef = useRef<string | null>(null);
  const [openedVerseKey, setOpenedVerseKey] = useState(anchorVerseKey);
  const [followedVerseKey, setFollowedVerseKey] = useState<string | null>(null);
  // The anchor moves by the reader's own scroll (its echo matches the top ayah, so nothing re-centres) or from
  // outside (a mode change, a jump). While following, the recited ayah is the anchor and the recitation scrolls.
  const [seenAnchorKey, setSeenAnchorKey] = useState(anchorVerseKey);
  const anchorMoved = seenAnchorKey !== anchorVerseKey;
  if (anchorMoved) {
    setSeenAnchorKey(anchorVerseKey);
  }
  if (followKey === null && anchorMoved && anchorVerseKey !== followedVerseKey && anchorVerseKey !== openedVerseKey) {
    setOpenedVerseKey(anchorVerseKey);
  }
  const openedVerseRef = useRef(openedVerseKey);
  const followingRef = useRef(followKey !== null);
  useLayoutEffect(() => {
    followingRef.current = followKey !== null;
  });
  const onVisibleRef = useRef(onVisibleVerseKey);
  useEffect(() => {
    onVisibleRef.current = onVisibleVerseKey;
  }, [onVisibleVerseKey]);

  const [startExtendCount, setStartExtendCount] = useState(0);
  const [endExtendCount, setEndExtendCount] = useState(0);

  const executor = useMemo(() => openContentDb().executor, []);
  const centerId = useMemo(() => resolveCenterId(executor, openedVerseKey), [executor, openedVerseKey]);

  const windowRange = useMemo(() => {
    const base = verseWindowBounds(centerId);
    return {
      fromId: Math.max(1, base.fromId - startExtendCount * READING_WINDOW_EXTEND),
      toId: Math.min(LAST_VERSE_ID, base.toId + endExtendCount * READING_WINDOW_EXTEND),
    };
  }, [centerId, endExtendCount, startExtendCount]);

  const signature = `${heightCacheSignature(columnWidth, fontScale, 'reading')}:inline=${showInlineTafsir ? 1 : 0}:tafsir=${tafsirId ?? 'none'}`;
  useEffect(() => {
    heightCache.current.clearForSignature(signature);
  }, [signature]);

  const rows = useMemo(() => {
    return buildReadingRows(executor, windowRange.fromId, windowRange.toId, riwayah);
  }, [executor, riwayah, windowRange.fromId, windowRange.toId]);

  const viewportHeight = Math.max(320, windowHeight - topInset - bottomInset);

  // The list opens on its ayah through FlashList's own initial index, which scrolls after the first layout. A scrollToIndex
  // at mount runs before Android has laid the content out: Android clamps it to the top while FlashList draws the rows of
  // the ayah, so the screen stays blank until a drag brings the two together.
  const [initialIndex] = useState(() => Math.max(0, anchorRowIndex(rows, followKey ?? anchorVerseKey)));
  const [settled, setSettled] = useState(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (settleTimer.current !== null) {
        clearTimeout(settleTimer.current);
      }
    },
    [],
  );
  const onLoad = () => {
    settleTimer.current = setTimeout(() => setSettled(true), INITIAL_SCROLL_SETTLE_MS);
  };
  const placed = useRef(false);

  useLayoutEffect(() => {
    const openedChanged = openedVerseRef.current !== openedVerseKey;
    openedVerseRef.current = openedVerseKey;
    if (!placed.current) {
      // The mount: initialScrollIndex places the list.
      placed.current = true;
      topVerseKeyRef.current = anchorVerseKey;
      return;
    }
    // While following, the recitation's scroll (below) moves the list, and the anchor echoes it.
    if (followingRef.current) {
      return;
    }
    // The screen echoes the ayah a scroll just revealed. Pinning that ayah to the
    // top is what made a small drag jump.
    if (!openedChanged && followedVerseKey !== null && anchorVerseKey === followedVerseKey) {
      return;
    }
    if (!openedChanged && followedVerseKey !== null && anchorVerseKey === openedVerseKey) {
      return;
    }
    const index = anchorRowIndex(rows, anchorVerseKey);
    if (index >= 0 && typeof listRef.current?.scrollToIndex === 'function') {
      topVerseKeyRef.current = anchorVerseKey;
      listRef.current.scrollToIndex({ animated: false, index });
    }
  }, [anchorVerseKey, followedVerseKey, openedVerseKey, rows]);

  // Following the recitation: the recited ayah moves to the top third. Animated, or a jump under Reduce Motion.
  // An ayah outside the window recentres the window first; the rows then bring the scroll on the next pass.
  const followIndex = followKey === null ? -1 : anchorRowIndex(rows, followKey);
  if (followKey !== null && followIndex < 0 && openedVerseKey !== followKey) {
    setOpenedVerseKey(followKey);
  }
  const followRow = followIndex < 0 ? undefined : rows[followIndex];
  // The recited word's offset inside the followed ayah's text (the Text the row draws), for the word follow-scroll.
  const followedOffset =
    followRow?.type === 'ayah' && activeWord !== null && followRow.riwayah === undefined
      ? recitedWordOffset(followRow.verse.textUthmani, activeWord)
      : null;
  // The followed row's root: the followed Text is measured inside its own row, which shares the list's content with
  // the row cell (no scroll view between them).
  const followedRowNode = useRef<HostInstance | null>(null);
  // True while FlashList runs the ayah scroll, and before the first one when the list opens on a recitation: no word
  // check measures then.
  const ayahScrolling = useRef(followKey !== null);
  const setFollowedRow = useCallback((node: HostInstance | null) => {
    followedRowNode.current = node;
  }, []);
  const word = useWordFollow({
    bottomInset: contentBottomInset,
    currentOffset: () =>
      typeof listRef.current?.getAbsoluteLastScrollOffset === 'function'
        ? listRef.current.getAbsoluteLastScrollOffset()
        : 0,
    fallbackHeight: viewportHeight - contentBottomInset,
    following: followKey !== null,
    // The on-screen top of the followed Text: the row's content top (layout y plus the first item offset), plus the
    // Text's offset in the row, minus the scroll offset. getAbsoluteLastScrollOffset is the scroll content offset
    // that scrollToOffset takes (it adds the first item offset back, and scrollToOffset skips it by default).
    measureTextTop: (text, done) => {
      const list = listRef.current;
      const row = followedRowNode.current;
      const layout = list !== null && followIndex >= 0 ? list.getLayout(followIndex) : undefined;
      if (ayahScrolling.current || list === null || row === null || layout === undefined) {
        done(null);
        return;
      }
      const rowTop = rowContentTop(layout.y, list.getFirstItemOffset());
      measureWithin(text, row, (textTopInRow) => {
        done(
          textTopInRow === null
            ? null
            : followedTextScreenTop({
                rowTop,
                scrollOffset: list.getAbsoluteLastScrollOffset(),
                textTopInRow,
              }),
        );
      });
    },
    offset: followedOffset,
    reduceMotion,
    scrollTo: (offset, animated) => {
      if (typeof listRef.current?.scrollToOffset === 'function') {
        listRef.current.scrollToOffset({ animated, offset });
      }
    },
    textKey: followKey,
  });
  // The ayah scroll runs once per recited ayah. A window extension (new rows above or below) re-runs this effect, but
  // FlashList keeps the content in place, so scrolling again would restart the animation and move the list.
  const ayahScrolledKey = useRef<string | null>(null);
  useEffect(() => {
    if (followKey === null) {
      ayahScrolledKey.current = null;
      return;
    }
    if (!settled || followIndex < 0 || ayahScrolledKey.current === followKey) {
      return;
    }
    const list = listRef.current;
    if (typeof list?.scrollToIndex !== 'function') {
      return;
    }
    ayahScrolledKey.current = followKey;
    ayahScrolling.current = true;
    word.noteScroll(!reduceMotion);
    if (__DEV__) {
      console.debug('[follow] ayah scroll', { followIndex, followKey, from: list.getAbsoluteLastScrollOffset() });
    }
    // FlashList's scroll to an index takes several steps, and its reported offset is a projection until they
    // finish. Word checks wait for the promise, then for the settle.
    void Promise.resolve(
      list.scrollToIndex({ animated: !reduceMotion, index: followIndex, viewPosition: FOLLOW_VIEW_POSITION }),
    ).finally(() => {
      ayahScrolling.current = false;
      word.noteScroll(!reduceMotion);
    });
  }, [followIndex, followKey, reduceMotion, rows, settled, word]);

  const prevLayoutSignature = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (prevLayoutSignature.current === null) {
      prevLayoutSignature.current = signature;
      return;
    }
    if (prevLayoutSignature.current === signature) {
      return;
    }
    prevLayoutSignature.current = signature;
    const index = rows.findIndex((row) => row.type === 'ayah' && row.verse.verseKey === topVerseKeyRef.current);
    if (index >= 0 && typeof listRef.current?.scrollToIndex === 'function') {
      listRef.current.scrollToIndex({ animated: false, index });
    }
  }, [rows, signature]);

  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken<ReadingRow>[] }) => {
    let topIndex = Number.POSITIVE_INFINITY;
    let topVerseKey: string | undefined;

    for (const token of viewableItems) {
      if (!token.isViewable || token.item === undefined || token.index == null) {
        continue;
      }
      const verseKey = verseKeyFromRow(token.item as ReadingRow);
      if (verseKey === undefined || token.index >= topIndex) {
        continue;
      }
      topIndex = token.index;
      topVerseKey = verseKey;
    }

    if (topVerseKey !== undefined) {
      topVerseKeyRef.current = topVerseKey;
      setFollowedVerseKey(topVerseKey);
      onVisibleRef.current?.(topVerseKey);
    }
  }, [setFollowedVerseKey]);

  const extendStart = () => {
    setStartExtendCount((count) => count + 1);
  };

  const extendEnd = () => {
    setEndExtendCount((count) => count + 1);
  };

  const recordHeight = (rowKey: string, height: number) => {
    heightCache.current.set(rowKey, height);
  };

  // The ayah whose play was tapped and has not started yet (ADR 0046). A verse has no loaded-item fallback, so the tap alone marks it.
  const startingTarget = usePlayerStore((state) => state.startingTarget);
  const startingVerseKey = startingTarget?.kind === 'verse' ? startingTarget.verseKey : null;
  // The ayah whose actions sheet or side panel is open (the same key Mushaf washes).
  const pressedKey = useReaderSelection(pressedVerseKey);

  // FlashList repaints rows only when data or extraData changes; renderItem reads these.
  const rowExtraData = useMemo(
    () => ({ activeWord, audioAvailable, followKey, highlightsByVerseId, khatmaMarkerVerseId, placeVerseKey, playing, pressedKey, recitedVerseKey, riwayah, showInlineTafsir, startingVerseKey, tafsirId }),
    [activeWord, audioAvailable, followKey, highlightsByVerseId, khatmaMarkerVerseId, placeVerseKey, playing, pressedKey, recitedVerseKey, riwayah, showInlineTafsir, startingVerseKey, tafsirId],
  );

  const renderItem = ({ item }: ListRenderItemInfo<ReadingRow>) => {
    if (item.type === 'surah-header') {
      return (
        <MeasuredRow rowKey={item.key} onHeight={recordHeight}>
          <SurahHeader
            ayahCount={riwayah?.surahAyahCount(item.chapter.id) ?? undefined}
            chapter={item.chapter}
            testID={testID ? `${testID}-surah-${item.chapter.id}` : undefined}
          />
        </MeasuredRow>
      );
    }

    if (item.type === 'bismillah') {
      return (
        <MeasuredRow rowKey={item.key} onHeight={recordHeight}>
          <BismillahLine fontScale={fontScale} testID={testID ? `${testID}-bismillah` : undefined} text={item.text} />
        </MeasuredRow>
      );
    }

    const { verse, riwayah: riwayahRow } = item;
    // A Hafs row holds its verse; a riwayah row holds the Hafs verses of its group (consecutive ids in one surah).
    const holdsIds = riwayahRow === undefined ? [verse.id] : consecutiveIds(verse.id, riwayahRow.hafsLast - riwayahRow.hafsFirst + 1);
    const lastId = holdsIds[holdsIds.length - 1] ?? verse.id;
    const lastVerse = lastId === verse.id ? verse : getVerseRange(executor, lastId, lastId)[0] ?? verse;
    const nextVerse = getVerseRange(executor, lastId + 1, lastId + 1)[0];
    const rowRubEnd = isLastOfRub(lastVerse, nextVerse) ? rubEndKind(lastVerse.rubElHizb) : null;
    const recited = recitedVerseKey !== null && rowHoldsVerse(item, recitedVerseKey);
    const openActions = () => onOpenAyahActions(verse.verseKey);
    const openTafsir = onOpenTafsir === undefined ? undefined : () => onOpenTafsir(verse.verseKey);
    // The recited row pauses the player; any other row starts playback from its ayah.
    const recitedPlaying = recited && playing;
    const play = recitedPlaying
      ? onPause
      : onPlayVerseKey === undefined
        ? undefined
        : () => onPlayVerseKey(verse.verseKey);
    const highlightColor = holdsIds.map((id) => highlightsByVerseId.get(id)).find((color) => color !== undefined) ?? null;
    const khatmaMarked = khatmaMarkerVerseId !== null && holdsIds.includes(khatmaMarkerVerseId);
    const followed = followKey !== null && rowHoldsVerse(item, followKey);
    const numberRange =
      riwayahRow !== undefined && riwayahRow.numbers.length > 1
        ? riwayahNumbersLabel(riwayahRow.numbers, (value) => formatNumber(value, 'ar'), t('reader.riwayah.joiner'))
        : undefined;

    // Tafsir of a riwayah row: each Hafs ayah of the group, one after the other, with a line naming them when the counts differ.
    const groupVerses = riwayahRow === undefined || !showInlineTafsir ? [] : getVersesByIds(executor, holdsIds).sort((a, b) => a.id - b.id);
    const inlineTafsir = !showInlineTafsir
      ? undefined
      : riwayahRow === undefined
        ? (
            <InlineTafsirPassage
              executor={executor}
              fontScale={fontScale}
              resourceId={tafsirId}
              testID={testID ? `${testID}-inline-tafsir-${verse.verseKey}` : undefined}
              verse={verse}
            />
          )
        : (
            <>
              <RiwayahTafsirLine hafsNumbers={holdsIds.map((_, index) => riwayahRow.hafsFirst + index)} riwayahNumbers={riwayahRow.numbers} />
              {groupVerses.map((groupVerse: VerseRecord) => (
                <InlineTafsirPassage
                  executor={executor}
                  fontScale={fontScale}
                  key={groupVerse.verseKey}
                  resourceId={tafsirId}
                  testID={testID ? `${testID}-inline-tafsir-${groupVerse.verseKey}` : undefined}
                  verse={groupVerse}
                />
              ))}
            </>
          );

    return (
      <MeasuredRow rowKey={item.key} onHeight={recordHeight}>
        <ReadingAyahRow
          activeWord={riwayahRow === undefined ? activeWord : null}
          verseId={riwayahRow === undefined ? verse.id : undefined}
          audioAvailable={audioAvailable}
          face={riwayahRow?.face}
          fontScale={fontScale}
          followedText={followed ? word.textProps(verse.verseKey) : undefined}
          highlightColor={highlightColor}
          inlineTafsir={inlineTafsir}
          khatmaMarked={khatmaMarked}
          numberRange={numberRange}
          onLongPress={openActions}
          onOpenActions={openActions}
          onOpenTafsir={openTafsir}
          onPlay={play}
          onPress={() => onSelectVerseKey(verse.verseKey)}
          placeMarked={placeVerseKey !== null && rowHoldsVerse(item, placeVerseKey)}
          playing={recitedPlaying}
          pressed={pressedKey !== null && rowHoldsVerse(item, pressedKey)}
          recited={recited}
          rubEndKind={rowRubEnd}
          rowRef={followed ? setFollowedRow : undefined}
          starting={startingVerseKey !== null && rowHoldsVerse(item, startingVerseKey)}
          tafsirInlineActive={showInlineTafsir}
          testID={testID ? `${testID}-ayah-${verse.verseKey}` : undefined}
          textImlaei={riwayahRow === undefined ? verse.textImlaei : null}
          textUthmani={riwayahRow === undefined ? verse.textUthmani : riwayahRow.text}
          verseNumber={riwayahRow === undefined ? verse.verseNumber : (riwayahRow.numbers[0] ?? verse.verseNumber)}
        />
      </MeasuredRow>
    );
  };

  const overrideItemLayout = (layout: { span?: number; size?: number }, item: ReadingRow) => {
    const cached = heightCache.current.get(item.key);
    layout.size = cached ?? estimateReadingRowHeight('reading', viewportHeight);
  };

  return (
    <ReaderModeFade mode="reading" testID={`${testID ?? 'reading-list'}-fade`}>
      {/* The toolbar floats over the top inset, so the list starts below it like the Mushaf list. */}
      <View style={{ alignItems: 'center', flex: 1, paddingBottom: bottomInset, paddingTop: topInset, width: '100%' }}>
        <View {...word.viewportProps} style={{ flex: 1, maxWidth: columnWidth, width: '100%' }}>
          <FlashList
            contentContainerStyle={{ paddingBottom: contentBottomInset, paddingHorizontal: theme.space[5] }}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            data={rows}
            drawDistance={viewportHeight * 2}
            extraData={rowExtraData}
            initialScrollIndex={initialIndex}
            keyExtractor={(item) => item.key}
            maintainVisibleContentPosition={{ autoscrollToTopThreshold: 10 }}
            onEndReached={extendEnd}
            onEndReachedThreshold={0.6}
            onLoad={onLoad}
            onScrollBeginDrag={onUserScrollStart}
            onStartReached={extendStart}
            onStartReachedThreshold={0.6}
            onViewableItemsChanged={onViewableItemsChanged}
            overrideItemLayout={overrideItemLayout}
            ref={listRef}
            renderItem={renderItem}
            // A tap on the toolbar in landscape is also iOS's «scroll to top» (MushafScrollView).
            scrollsToTop={false}
            testID={testID}
            viewabilityConfig={{ itemVisiblePercentThreshold: 40 }}
          />
        </View>
      </View>
    </ReaderModeFade>
  );
}

/** The ids of `count` verses from `firstId`: the verses of one surah have consecutive ids (the Hafs verse ids). */
function consecutiveIds(firstId: number, count: number): number[] {
  return Array.from({ length: Math.max(1, count) }, (_, index) => firstId + index);
}
