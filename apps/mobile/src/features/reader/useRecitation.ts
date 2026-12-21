import { useMemo } from 'react';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { usePlayerStore, type PlayerStatus } from '@/features/audio/playerStore';

import { idToVerseKey } from './data/verses';

export type Recitation = {
  status: PlayerStatus;
  /** The ayah being recited (the player's activeVerseId as a verse key), null when none. A riwayah ayah is never here. */
  recitedVerseKey: string | null;
  /** The riwayah ayah being recited as `surah:ayah` (step 14), for the riwayah's own mushaf pages; null otherwise. */
  recitedRiwayahKey: string | null;
  /** The word being recited, 1-based, when the ayah has word segments. */
  activeWord: number | null;
};

/** The player's recited ayah and word, read as verse keys for the reader's lists. */
export function useRecitation(executor: SqlExecutor | null): Recitation {
  const status = usePlayerStore((state) => state.status);
  const activeVerseId = usePlayerStore((state) => state.activeVerseId);
  const activeWord = usePlayerStore((state) => state.activeWord);
  const activeRiwayahAyah = usePlayerStore((state) => state.activeRiwayahAyah);
  const chapterId = usePlayerStore((state) => state.chapterId);
  const recitedVerseKey = useMemo(
    () => (executor === null || activeVerseId === null ? null : (idToVerseKey(executor, activeVerseId) ?? null)),
    [activeVerseId, executor],
  );
  const recitedRiwayahKey =
    chapterId === null || activeRiwayahAyah === null ? null : `${chapterId}:${activeRiwayahAyah}`;
  return { activeWord, recitedRiwayahKey, recitedVerseKey, status };
}
