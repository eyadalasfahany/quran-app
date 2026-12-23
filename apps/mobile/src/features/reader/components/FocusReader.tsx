import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';
import type { HighlightColor } from '@/shared/ui';

import { getChapter } from '../data/chapters';
import { isLastOfRub, rubEndKind } from '../data/page-place';
import { getVerseByKey, getVerseRange } from '../data/verses';
import { LAST_VERSE_ID } from '../reading-window';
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
}: {
  verseKey: string;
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
  const stage = useMemo(() => {
    try {
      const db = openContentDb().executor;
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
  }, [verseKey]);

  // Called before the early return: hooks stay unconditional. The focused ayah's play is starting (ADR 0046).
  const starting = useIsStarting(verseMatch(verseKey));

  if (stage === null) {
    return null;
  }

  const { chapter, next, previous, rubEnd, verse } = stage;
  const moveTo = (key: string, way: 'next' | 'previous' | null) => {
    onUserMove?.();
    if (way !== null) {
      onStep?.(key, way);
    }
    onVerseChange(key);
  };

  return (
    <FocusStage
      activeWord={verse.verseKey === recitedVerseKey ? activeWord : null}
      fontScale={fontScale}
      following={following}
      highlightColor={highlightsByVerseId?.get(verse.id) ?? null}
      nextNumber={next?.verseNumber ?? null}
      nextText={next?.textUthmani ?? null}
      onDragStart={onUserMove}
      onNext={next === undefined ? undefined : () => moveTo(next.verseKey, 'next')}
      onOpenActions={onOpenActions === undefined ? undefined : () => onOpenActions(verse.verseKey)}
      onPlay={onPlay}
      onPrevious={previous === undefined ? undefined : () => moveTo(previous.verseKey, 'previous')}
      onSelectVerse={(number) => moveTo(neighbourKey(verse.chapterId, number), null)}
      playing={playing}
      starting={starting}
      previousNumber={previous?.verseNumber ?? null}
      previousText={previous?.textUthmani ?? null}
      recited={verse.verseKey === recitedVerseKey}
      rubEndKind={rubEnd}
      repeatTarget={{ chapterId: verse.chapterId, verseId: verse.id }}
      textImlaei={verse.textImlaei}
      textUthmani={verse.textUthmani}
      topInset={topInset}
      verseId={verse.id}
      verseNumber={verse.verseNumber}
      versesCount={chapter.versesCount}
    />
  );
}
