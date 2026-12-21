import { renderHook } from '@testing-library/react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { usePlayerStore } from '@/features/audio/playerStore';

import { useRecitation } from './useRecitation';

// Verse ids and ayah numbers are placeholders; the verse key lookup is stubbed, so no Quran text is read.
const executor = {
  get: () => ({ verseKey: '1:2' }),
} as unknown as SqlExecutor;

beforeEach(() => {
  usePlayerStore.getState().reset();
});

describe('useRecitation', () => {
  it('reads a Hafs ayah as the verse key and no riwayah key', async () => {
    usePlayerStore.setState({ activeVerseId: 7, activeWord: 2, chapterId: 1, status: 'playing' });
    const { result } = await renderHook(() => useRecitation(null));
    expect(result.current.recitedRiwayahKey).toBeNull();
    expect(result.current.recitedVerseKey).toBeNull();
    expect(result.current.activeWord).toBe(2);
  });

  it('reads a riwayah ayah as surah:ayah and never as a Hafs verse key', async () => {
    usePlayerStore.setState({ activeRiwayahAyah: 3, activeVerseId: null, activeWord: 4, chapterId: 2, status: 'playing' });
    const { result } = await renderHook(() => useRecitation(executor));
    expect(result.current.recitedRiwayahKey).toBe('2:3');
    expect(result.current.recitedVerseKey).toBeNull();
    expect(result.current.activeWord).toBe(4);
  });

  it('is null for a riwayah ayah with no surah', async () => {
    usePlayerStore.setState({ activeRiwayahAyah: 3, chapterId: null });
    const { result } = await renderHook(() => useRecitation(executor));
    expect(result.current.recitedRiwayahKey).toBeNull();
  });
});
