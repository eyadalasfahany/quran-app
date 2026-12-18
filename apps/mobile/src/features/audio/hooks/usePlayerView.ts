import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { openContentDb } from '@/core/db/content/open';
import { formatNumber } from '@/core/i18n/numbers';
import { useLocale } from '@/core/i18n/useLocale';
import { getChapter } from '@/features/reader/data/chapters';
import { getVerseRange, verseKeyToId } from '@/features/reader/data/verses';
import { getWords } from '@/features/reader/data/words';

import type { AyahWord } from '../components/NowPlayingAyah';
import { recitationStyle } from '../data/reciters';
import { recitationStyleKey, wordStates } from '../player-view';
import { usePlayerStore, type PlayerErrorCode } from '../playerStore';
import { usePlayerNames } from './usePlayerNames';

export type PlayerView = {
  reciterName: string;
  surahName: string;
  styleLabel: string | null;
  isPlaying: boolean;
  positionMs: number;
  durationMs: number;
  stepsEnabled: boolean;
  error: PlayerErrorCode | null;
  ayah: { words: AyahWord[]; counter: string; label: string } | null;
  versesCount: number;
};

// Everything the full player shows, read once per change. Reads the content database only; the player's own
// state comes from playerStore. Nothing here touches personal data.
export function usePlayerView(): PlayerView {
  const { t } = useTranslation();
  const locale = useLocale();
  const status = usePlayerStore((state) => state.status);
  const chapterId = usePlayerStore((state) => state.chapterId);
  const positionMs = usePlayerStore((state) => state.positionMs);
  const durationMs = usePlayerStore((state) => state.durationMs);
  const error = usePlayerStore((state) => state.error);
  const activeVerseId = usePlayerStore((state) => state.activeVerseId);
  const activeWord = usePlayerStore((state) => state.activeWord);
  const repeatFrom = usePlayerStore((state) => state.repeat?.fromVerseId ?? null);

  const db = useMemo(() => openContentDb().executor, []);
  const { reciter, reciterName, chapterName } = usePlayerNames();
  const chapter = useMemo(() => (chapterId === null ? undefined : getChapter(db, chapterId)), [db, chapterId]);

  const surahName = chapterName === null ? '' : t('player.surah', { name: chapterName });
  const styleKey = reciter === undefined ? null : recitationStyleKey(recitationStyle(db, reciter.resourceId));

  // Before any ayah is recited, the card shows the one playback will start from: the repeat range's first ayah, or
  // the surah's first. shortcut: a resume from a saved mid-surah position still shows that start ayah until the
  // first timing lands; read the position's ayah from the timings if that proves confusing.
  const shownVerseId = useMemo(() => {
    if (activeVerseId !== null) {
      return activeVerseId;
    }
    if (repeatFrom !== null) {
      return repeatFrom;
    }
    return chapterId === null ? null : (verseKeyToId(db, `${chapterId}:1`) ?? null);
  }, [activeVerseId, chapterId, db, repeatFrom]);

  const verse = useMemo(() => {
    if (shownVerseId === null) {
      return undefined;
    }
    return getVerseRange(db, shownVerseId, shownVerseId)[0];
  }, [db, shownVerseId]);

  const ayah = useMemo(() => {
    if (verse === undefined || shownVerseId === null) {
      return null;
    }
    // The active word is an index into the ayah's word characters; ayah end marks are not part of the count.
    const words = getWords(db, shownVerseId).filter((word) => word.charType === 'word');
    const states = wordStates(words.length, activeVerseId === null ? null : activeWord);
    const number = formatNumber(verse.verseNumber, locale);
    const imlaei = words.map((word) => word.textImlaei).join(' ');
    return {
      words: words.map((word, index) => ({ text: word.textUthmani, state: states[index] ?? 'upcoming' })),
      counter: t('player.ayahCounter', { number, total: formatNumber(chapter?.versesCount ?? 0, locale) }),
      label: `${imlaei} ${t('ui.ayahNumber', { number })}`,
    };
  }, [activeVerseId, activeWord, chapter?.versesCount, db, locale, shownVerseId, t, verse]);

  return {
    reciterName,
    surahName,
    styleLabel: styleKey === null ? null : t(styleKey),
    isPlaying: status === 'playing' || status === 'loading',
    positionMs,
    durationMs,
    stepsEnabled: activeVerseId !== null,
    error,
    ayah,
    versesCount: chapter?.versesCount ?? 0,
  };
}
