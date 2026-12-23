import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { formatNumber } from '@/core/i18n';
import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import type { HighlightColor } from '@/shared/ui';

import type { ChapterRecord } from '../data/chapters';
import { getChapter } from '../data/chapters';
import { isLastOfRub, rubEndKind, type RubEndKind } from '../data/page-place';
import { getVerseByKey, getVerseRange, type VerseRecord } from '../data/verses';
import { riwayahGroupText, riwayahNumbersLabel, riwayahRowText } from '../riwayah-drawing';
import { LAST_VERSE_ID, type RiwayahRowSource } from '../reading-window';
import { useIsStarting, verseMatch } from '@/features/audio/hooks/useIsStarting';

import { FocusStage } from './FocusStage';

function neighbourKey(chapterId: number, verseNumber: number): string {
  return `${chapterId}:${verseNumber}`;
}

export function FocusReader({
  verseKey,
  fontScale = 1,
  highlightsByVerseId,
  recitedVerseKey = null,
  activeWord = null,
  following = false,
  playing = false,
  onPlay,
  topInset = 0,
  onVerseChange,
  onStep,
  onUserMove,
  onOpenActions,
  riwayah,
}: {
  verseKey: string;
  /** The shown riwayah's text and groups, when it is not Hafs and its text is ready (ADR 0100). */
  riwayah?: RiwayahRowSource;
  fontScale?: number;
  highlightsByVerseId?: ReadonlyMap<number, HighlightColor>;
  /** The ayah being recited, and its recited word. */
  recitedVerseKey?: string | null;
  activeWord?: number | null;
  /** The reader follows the recitation: the stage keeps the recited word in view. */
  following?: boolean;
  playing?: boolean;
  onPlay?: () => void;
  topInset?: number;
  onVerseChange: (verseKey: string) => void;
  /** A previous or next step (button or swipe): lets the reader move the recitation too. */
  onStep?: (verseKey: string, way: 'next' | 'previous') => void;
  /** The reader moved by hand (step, swipe or progress): following pauses. */
  onUserMove?: () => void;
  onOpenActions?: (verseKey: string) => void;
}) {
  const { t } = useTranslation();
  const joiner = t('reader.riwayah.joiner');
  const stage = useMemo(() => {
    try {
      const db = openContentDb().executor;
      if (riwayah !== undefined) {
        const riwayahStage = riwayahStageOf(db, verseKey, riwayah, joiner);
        if (riwayahStage !== null) {
          return riwayahStage;
        }
      }
      const verse = getVerseByKey(db, verseKey);
      if (verse === undefined) {
        return null;
      }
      const chapter = getChapter(db, verse.chapterId);
      if (chapter === undefined) {
        return null;
      }
      const previous =
        verse.verseNumber > 1 ? getVerseByKey(db, neighbourKey(verse.chapterId, verse.verseNumber - 1)) : undefined;
      const next =
        verse.verseNumber < chapter.versesCount
          ? getVerseByKey(db, neighbourKey(verse.chapterId, verse.verseNumber + 1))
          : undefined;
      const afterNext =
        next ?? (verse.id < LAST_VERSE_ID ? getVerseRange(db, verse.id + 1, verse.id + 1)[0] : undefined);
      const rubEnd = isLastOfRub(verse, afterNext) ? rubEndKind(verse.rubElHizb) : null;
      return { chapter, next, previous, rubEnd, verse };
    } catch {
      return null;
    }
  }, [joiner, riwayah, verseKey]);

  // Called before the early return: hooks stay unconditional. The focused ayah's play is starting (ADR 0046).
  const starting = useIsStarting(verseMatch(verseKey));

  if (stage === null) {
    return null;
  }

  const { chapter, next, previous, rubEnd, verse } = stage;
  const riwayahView = 'riwayah' in stage ? stage.riwayah : null;
  const moveTo = (key: string, way: 'next' | 'previous' | null) => {
    onUserMove?.();
    if (way !== null) {
      onStep?.(key, way);
    }
    onVerseChange(key);
  };
  // A tap on a dot names a number of the shown riwayah: the stage that holds that number opens (ADR 0100).
  const selectNumber = (number: number) => {
    if (riwayah === undefined || riwayahView === null) {
      moveTo(neighbourKey(verse.chapterId, number), null);
      return;
    }
    const key = riwayahKeyOfNumber(riwayah, verse.chapterId, number);
    if (key !== null) {
      moveTo(key, null);
    }
  };

  return (
    <FocusStage
      activeWord={riwayahView === null && verse.verseKey === recitedVerseKey ? activeWord : null}
      face={riwayahView?.face}
      numberRange={riwayahView?.numberRange}
      numbers={riwayahView?.numbers}
      unnumbered={riwayahView?.unnumbered}
      fontScale={fontScale}
      following={following}
      highlightColor={highlightsByVerseId?.get(verse.id) ?? null}
      nextNumber={riwayahView === null ? (next?.verseNumber ?? null) : (riwayahView.nextNumber ?? null)}
      nextFace={riwayahView?.nextFace}
      nextText={riwayahView === null ? (next?.textUthmani ?? null) : (riwayahView.nextText ?? null)}
      onDragStart={onUserMove}
      onNext={next === undefined ? undefined : () => moveTo(next.verseKey, 'next')}
      onOpenActions={onOpenActions === undefined ? undefined : () => onOpenActions(verse.verseKey)}
      onPlay={onPlay}
      onPrevious={previous === undefined ? undefined : () => moveTo(previous.verseKey, 'previous')}
      onSelectVerse={selectNumber}
      playing={playing}
      starting={starting}
      previousNumber={riwayahView === null ? (previous?.verseNumber ?? null) : (riwayahView.previousNumber ?? null)}
      previousText={riwayahView === null ? (previous?.textUthmani ?? null) : (riwayahView.previousText ?? null)}
      recited={riwayahView === null && verse.verseKey === recitedVerseKey}
      rubEndKind={rubEnd}
      repeatTarget={{ chapterId: verse.chapterId, verseId: verse.id }}
      textImlaei={riwayahView === null ? verse.textImlaei : null}
      textUthmani={riwayahView === null ? verse.textUthmani : riwayahView.text}
      topInset={topInset}
      verseId={riwayahView === null ? verse.id : undefined}
      verseNumber={riwayahView === null ? verse.verseNumber : riwayahView.verseNumber}
      versesCount={riwayahView === null ? chapter.versesCount : riwayahView.versesCount}
    />
  );
}

type RiwayahStageView = {
  /** The riwayah's face; undefined for the basmala, which is Hafs text (ADR 0142). */
  face?: string;
  text: string;
  /** The riwayah's numbers the stage holds: one, or two for a split. Empty for the unnumbered basmala. */
  numbers: number[];
  numberRange?: string;
  /** The stage's first number, for the progress dots. */
  verseNumber: number;
  /** The riwayah's count of its surah (Focus progress and the position line). */
  versesCount: number;
  unnumbered: boolean;
  previousText?: string;
  previousNumber?: number;
  nextText?: string;
  /** The face of the next ayah: the riwayah's own, also beside the Hafs basmala. */
  nextFace: string;
  nextNumber?: number;
};

type RiwayahStage = {
  chapter: ChapterRecord;
  next: VerseRecord | undefined;
  previous: VerseRecord | undefined;
  rubEnd: RubEndKind | null;
  verse: VerseRecord;
  riwayah: RiwayahStageView;
};

/** The Hafs key of the group that holds a riwayah number of a surah, or null when no group holds it. */
export function riwayahKeyOfNumber(riwayah: RiwayahRowSource, surah: number, number: number): string | null {
  const groups = riwayah.groups(surah) ?? [];
  const group = groups.find((item) => item.ayahs.some((ayah) => ayah.number === number));
  return group === undefined ? null : `${surah}:${group.hafsFirst}`;
}

/**
 * The rub end of a stage whose last Hafs verse is `last`, read like the Hafs stage: the verse after it, across the surah
 * end too (ADR 0100).
 */
function rubEndAfter(db: SqlExecutor, last: VerseRecord, chapter: ChapterRecord): RubEndKind | null {
  const next = last.verseNumber < chapter.versesCount ? getVerseByKey(db, neighbourKey(last.chapterId, last.verseNumber + 1)) : undefined;
  const afterNext = next ?? (last.id < LAST_VERSE_ID ? getVerseRange(db, last.id + 1, last.id + 1)[0] : undefined);
  return isLastOfRub(last, afterNext) ? rubEndKind(last.rubElHizb) : null;
}

/**
 * The Focus stage of a riwayah group (ADR 0100): one stage per group, keyed by the group's first Hafs verse. Next and
 * previous move by group. The unnumbered basmala of Fatiha (1:1 in Warsh and Qalun) is a stage of its own, with no
 * number and no count. Null when the verse is covered by no group and is not that basmala (the Hafs stage then shows).
 */
function riwayahStageOf(db: SqlExecutor, verseKey: string, riwayah: RiwayahRowSource, joiner: string): RiwayahStage | null {
  const verse = getVerseByKey(db, verseKey);
  if (verse === undefined) {
    return null;
  }
  const chapter = getChapter(db, verse.chapterId);
  if (chapter === undefined) {
    return null;
  }
  const groups = riwayah.groups(verse.chapterId);
  const count = riwayah.surahAyahCount(verse.chapterId);
  if (groups === null || count === null) {
    return null;
  }
  const firstVerse = (hafsFirst: number) => getVerseByKey(db, `${verse.chapterId}:${hafsFirst}`);
  const index = groups.findIndex((group) => verse.verseNumber >= group.hafsFirst && verse.verseNumber <= group.hafsLast);
  const group = groups[index];
  const format = (value: number) => formatNumber(value, 'ar');

  if (group === undefined) {
    if (verse.chapterId !== 1 || verse.verseNumber !== 1) {
      return null;
    }
    // The basmala: Hafs text, no number, no count. Next is the riwayah's ayah 1.
    const nextGroup = groups[0];
    const next = nextGroup === undefined ? undefined : firstVerse(nextGroup.hafsFirst);
    const nextNumbers = nextGroup?.ayahs.map((ayah) => ayah.number) ?? [];
    return {
      chapter,
      next,
      previous: undefined,
      rubEnd: rubEndAfter(db, verse, chapter),
      verse,
      riwayah: {
        text: verse.textUthmani,
        numbers: [],
        verseNumber: 1,
        versesCount: count,
        unnumbered: true,
        nextFace: riwayah.face,
        ...(nextGroup === undefined
          ? {}
          : {
              nextText: riwayahGroupText(nextGroup),
              nextNumber: nextNumbers[0],
            }),
      },
    };
  }

  const previousGroup = index > 0 ? groups[index - 1] : undefined;
  const nextGroup = groups[index + 1];
  const first = firstVerse(group.hafsFirst) ?? verse;
  const last = firstVerse(group.hafsLast) ?? first;
  const numbers = group.ayahs.map((ayah) => ayah.number);
  const previousNumbers = previousGroup?.ayahs.map((ayah) => ayah.number) ?? [];
  const nextNumbers = nextGroup?.ayahs.map((ayah) => ayah.number) ?? [];
  // Before the first riwayah group of Fatiha, the previous stage is the basmala (Hafs 1:1), which has no number.
  const basmala = previousGroup === undefined && chapter.id === 1 && group.hafsFirst === 2 ? firstVerse(1) : undefined;
  const previous = previousGroup === undefined ? basmala : firstVerse(previousGroup.hafsFirst);
  const next = nextGroup === undefined ? undefined : firstVerse(nextGroup.hafsFirst);
  const view: RiwayahStageView = {
    face: riwayah.face,
    text: riwayahRowText(group),
    numbers,
    numberRange: numbers.length > 1 ? riwayahNumbersLabel(numbers, format, joiner) : undefined,
    verseNumber: numbers[0] ?? first.verseNumber,
    versesCount: count,
    unnumbered: false,
    nextFace: riwayah.face,
    ...(previousGroup === undefined
      ? basmala === undefined
        ? {}
        : { previousText: basmala.textUthmani }
      : {
          previousText: riwayahGroupText(previousGroup),
          previousNumber: previousNumbers[0],
        }),
    ...(nextGroup === undefined
      ? {}
      : {
          nextText: riwayahGroupText(nextGroup),
          nextNumber: nextNumbers[0],
        }),
  };
  return { chapter, next, previous, rubEnd: rubEndAfter(db, last, chapter), verse: first, riwayah: view };
}
