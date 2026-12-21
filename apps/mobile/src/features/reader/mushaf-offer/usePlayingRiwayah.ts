import { useSvgMushafPack, type SvgMushafKey } from '@/core/mushaf-pack';

import { usePlayerRiwayahKey } from './usePlayerRiwayahKey';

/**
 * The player's riwayah, only when its mushaf pack is installed: the reader shows that mushaf while the recitation plays.
 * Null otherwise, so the reader falls back to Hafs (the declined behaviour).
 */
export function usePlayingRiwayah(): SvgMushafKey | null {
  const key = usePlayerRiwayahKey();
  const pack = useSvgMushafPack(key ?? 'hafs');
  return key !== null && pack.status === 'installed' ? key : null;
}
