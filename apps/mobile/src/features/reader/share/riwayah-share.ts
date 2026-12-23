import type { RiwayahGroup } from '@/core/riwayah-text';

import { riwayahGroupText } from '../riwayah-drawing';
import type { AyahImagePart } from './ayah-image-text';
import type { AyahRange } from './ayah-range';

/**
 * The image's ayat for the selected riwayah groups (ADR 0100): each group's text as stored, groups joined by one space.
 * The same rule as the reading rows (riwayahGroupText), so the image and the screen agree.
 */
export function riwayahImageText(groups: readonly RiwayahGroup[]): string {
  return groups.map(riwayahGroupText).join(' ');
}

/** The selected groups' ayahs, one part each: the text as stored and its own mark, which the card draws in the accent. */
export function riwayahImageParts(groups: readonly RiwayahGroup[]): AyahImagePart[] {
  return groups.flatMap((group) => group.ayahs.map((ayah) => ({ marker: ayah.mark, text: ayah.text })));
}

/**
 * The riwayah's own numbers for a range of groups: from the first ayah of the first group to the last ayah of the last
 * group. A range of groups is numbered as the riwayah numbers it (253–254), not as Hafs.
 */
export function riwayahDisplayRange(groups: readonly RiwayahGroup[], range: AyahRange): AyahRange {
  const first = groups[range.start - 1]?.ayahs[0]?.number ?? range.start;
  const last = groups[range.end - 1]?.ayahs.at(-1)?.number ?? range.end;
  return { end: last, start: first };
}

/**
 * The group (1-based unit) that holds a Hafs ayah, so the range starts on the riwayah ayah the reader tapped. Falls back
 * to the first unit when no group covers it.
 */
export function riwayahUnitOf(groups: readonly RiwayahGroup[], hafsAyah: number): number {
  const index = groups.findIndex((group) => hafsAyah >= group.hafsFirst && hafsAyah <= group.hafsLast);
  return index < 0 ? 1 : index + 1;
}
