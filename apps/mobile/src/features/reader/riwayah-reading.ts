import { useMemo } from 'react';

import {
  clearInstalledRiwayahText,
  closeRiwayahText,
  isRiwayahTextKey,
  RIWAYAH_TEXT_FAMILY,
  useRiwayahText,
  type RiwayahTextKey,
  type RiwayahTextReader,
} from '@/core/riwayah-text';
import type { SvgMushafKey } from '@/core/mushaf-pack';

import { formatNumber } from '@/core/i18n';

import { riwayahNumbersLabel } from './riwayah-drawing';
import type { RiwayahRowSource } from './reading-window';

/**
 * The row source of a ready riwayah. A read that throws (a damaged pack) gives null for that surah, so it draws Hafs and
 * never throws into render.
 */
export function riwayahRowSourceOf(reader: RiwayahTextReader, face: string): RiwayahRowSource {
  return {
    face,
    surahAyahCount: (surah) => {
      try {
        return reader.surahAyahCount(surah);
      } catch {
        closeRiwayahText(reader.key);
        clearInstalledRiwayahText(reader.key);
        return null;
      }
    },
    groups: (surah) => {
      try {
        return reader.groups(surah);
      } catch {
        // The pack cannot be read: close it and clear its record once, so it is downloaded again; this surah draws Hafs.
        closeRiwayahText(reader.key);
        clearInstalledRiwayahText(reader.key);
        return null;
      }
    },
  };
}

/**
 * The position a verse shows while the riwayah's text is drawn (ADR 0100): the riwayah's number (a range for a group of
 * two) and its count of the surah. Undefined when the riwayah cannot place the verse (Hafs numbers then show); null for
 * the unnumbered basmala, which has no position.
 */
export function riwayahPlaceOf(
  riwayah: RiwayahRowSource,
  verse: { chapterId: number; verseNumber: number },
  locale: 'ar' | 'en',
  joiner: string,
): { current: string; total: string } | null | undefined {
  const groups = riwayah.groups(verse.chapterId);
  const count = riwayah.surahAyahCount(verse.chapterId);
  if (groups === null || count === null) {
    return undefined;
  }
  const group = groups.find((item) => verse.verseNumber >= item.hafsFirst && verse.verseNumber <= item.hafsLast);
  if (group === undefined) {
    return verse.chapterId === 1 && verse.verseNumber === 1 ? null : undefined;
  }
  const numbers = group.ayahs.map((ayah) => ayah.number);
  const format = (value: number) => formatNumber(value, locale);
  return {
    current: numbers.length > 1 ? riwayahNumbersLabel(numbers, format, joiner) : format(numbers[0] ?? verse.verseNumber),
    total: format(count),
  };
}

export type ShownRiwayahText = {
  /** The text source for the reading rows and Focus stages; undefined for Hafs, or while the text is not ready. */
  source: RiwayahRowSource | undefined;
  /** The riwayah's ayah numbers and their links to Hafs: there as soon as the pack opens, before its font. */
  numbering: RiwayahRowSource | undefined;
  /** The riwayah whose text is missing from the device while it is shown, for the «يُعرض نص حفص» note; null otherwise. */
  missingKey: RiwayahTextKey | null;
};

/**
 * The text Reading and Focus draw for the shown riwayah (ADR 0100). Hafs, and a riwayah with no text pack, draw the Hafs
 * text. A riwayah whose text is not ready yet shows Hafs and says so; when it becomes ready the rows switch in place.
 */
export function useShownRiwayahText(shown: SvgMushafKey): ShownRiwayahText {
  const key = isRiwayahTextKey(shown) ? shown : null;
  // The hook is called unconditionally; with no riwayah key (Hafs) it opens nothing and reads nothing ready.
  const text = useRiwayahText(key);
  const ready = key !== null && text.status === 'ready' && text.reader !== null && text.fontFamily !== null;
  const reader = ready ? text.reader : null;
  const fontFamily = ready ? text.fontFamily : null;
  const source = useMemo<RiwayahRowSource | undefined>(
    () => (reader === null || fontFamily === null ? undefined : riwayahRowSourceOf(reader, fontFamily)),
    [fontFamily, reader],
  );
  const numberingReader = text.numbering;
  const numbering = useMemo<RiwayahRowSource | undefined>(
    () => (key === null || numberingReader === null ? undefined : riwayahRowSourceOf(numberingReader, RIWAYAH_TEXT_FAMILY[key])),
    [key, numberingReader],
  );
  return { source, numbering, missingKey: key !== null && !ready && text.status !== 'loading' ? key : null };
}

