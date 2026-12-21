import type { ReciterEntry } from './reciter-list';

// The riwayat in the order the Listen list shows them (screens/, #RecitersByRiwayah).
export const RIWAYAH_GROUP_ORDER = ['hafs', 'shubah', 'warsh', 'qalun', 'duri'] as const;
export type RiwayahGroupKey = (typeof RIWAYAH_GROUP_ORDER)[number];

/** The group of a catalogue riwayah key. Null, empty or unknown keys go to Hafs (the default riwayah). */
export function riwayahGroupOf(riwayahKey: string | null): RiwayahGroupKey {
  const known = RIWAYAH_GROUP_ORDER.find((key) => key === riwayahKey);
  return known ?? 'hafs';
}

export type ReciterGroup = { key: RiwayahGroupKey; reciters: ReciterEntry[] };

/** Groups in RIWAYAH_GROUP_ORDER, reciters in catalogue order inside a group, empty groups left out. */
export function groupRecitersByRiwayah(reciters: readonly ReciterEntry[]): ReciterGroup[] {
  return RIWAYAH_GROUP_ORDER.map((key) => ({
    key,
    reciters: reciters.filter((reciter) => riwayahGroupOf(reciter.riwayahKey) === key),
  })).filter((group) => group.reciters.length > 0);
}

/** A row of the flattened list: a section header, or one reciter. */
export type ReciterListItem =
  | { kind: 'header'; key: RiwayahGroupKey; count: number }
  | { kind: 'reciter'; reciter: ReciterEntry };

/** The header of each group, followed by its reciters, for a FlatList. */
export function flattenReciterGroups(groups: readonly ReciterGroup[]): ReciterListItem[] {
  return groups.flatMap((group): ReciterListItem[] => [
    { kind: 'header', key: group.key, count: group.reciters.length },
    ...group.reciters.map((reciter): ReciterListItem => ({ kind: 'reciter', reciter })),
  ]);
}

/** Installed with no audio files: the reciter has nothing to play (the frame's disabled row). */
export function isReciterUnavailable(reciter: Pick<ReciterEntry, 'installed' | 'audioFileCount'>): boolean {
  return reciter.installed && reciter.audioFileCount === 0;
}

/** Installed with some but not all of the 114 surahs. */
export function isPartialRecording(reciter: Pick<ReciterEntry, 'installed' | 'audioFileCount'>): boolean {
  return reciter.installed && reciter.audioFileCount > 0 && reciter.audioFileCount < 114;
}
