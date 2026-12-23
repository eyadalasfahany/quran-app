import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { formatNumber, type Locale } from '@/core/i18n';
import type { SvgMushafKey } from '@/core/mushaf-pack';
import { groupOf, hafsAyahsOf, isRiwayahTextKey, riwayahNumbersOf, type RiwayahGroup, type RiwayahTextKey } from '@/core/riwayah-text';

import { riwayahGroupText, riwayahNumbersLabel } from './riwayah-drawing';
import { useShownRiwayahText } from './riwayah-reading';
import type { RiwayahRowSource } from './reading-window';

/**
 * What a screen draws for one Hafs verse in the shown riwayah (ADR 0100). Every ayah screen (tafsir, ayah actions, word
 * meanings, share, home) reads it through `useRiwayahVerse`, so no screen computes the mapping itself.
 */
export type ShownRiwayahVerse = {
  /** The riwayah text of the group, each ayah's text and mark, as stored. */
  text: string;
  /** The same text without the marks, each ayah as stored, for a card that draws its own ornament (the home cards). */
  plainText: string;
  /** The expo-font family the text is drawn in. */
  face: string;
  /** The riwayah's own ayah numbers of the group: [253, 254] for a split, [1, 2] for a merge, [5] otherwise. */
  numbers: number[];
  /** The numbers as one label: «٢٥٣–٢٥٤», «١ و٢», «٥». */
  numberLabel: string;
  /** The Hafs ayahs the group covers, in order. */
  hafsNumbers: number[];
  /**
   * The Hafs ayah the panel acts on: the requested ayah for Hafs numbering, the group's first Hafs ayah for riwayah
   * numbering (ADR 0100). Marks, play, tafsir and share all resolve to it.
   */
  hafsAyah: number;
  riwayahKey: RiwayahTextKey;
  group: RiwayahGroup;
};

/**
 * Which numbering a key is in (ADR 0100). Hafs keys (Reading, Focus, the Hafs text) are Hafs ayahs. A riwayah page tap
 * carries the riwayah's own ayah number, which is resolved to its group's Hafs ayah.
 */
export type RiwayahNumbering = 'hafs' | 'riwayah';

/** The group that holds a riwayah ayah of its own numbering (the number the riwayah prints), or undefined. */
export function groupOfNumber(groups: readonly RiwayahGroup[], riwayahAyah: number): RiwayahGroup | undefined {
  return groups.find((group) => group.ayahs.some((ayah) => ayah.number === riwayahAyah));
}

/**
 * The pure rule behind `useRiwayahVerse`. Null for Hafs, for a riwayah whose text is not ready (no source), for a surah
 * whose groups cannot be read, and for a Hafs ayah no riwayah ayah covers (Hafs 1:1 in Warsh and Qalun).
 */
export function riwayahVerseOf(input: {
  source: RiwayahRowSource | undefined;
  shown: SvgMushafKey;
  surah: number;
  ayah: number;
  numbering?: RiwayahNumbering;
  formatNumber: (value: number) => string;
  joiner: string;
}): ShownRiwayahVerse | null {
  if (input.source === undefined || !isRiwayahTextKey(input.shown)) {
    return null;
  }
  let groups: RiwayahGroup[] | null;
  try {
    groups = input.source.groups(input.surah);
  } catch {
    return null;
  }
  if (groups === null) {
    return null;
  }
  const riwayahNumbering = input.numbering === 'riwayah';
  const group = riwayahNumbering ? groupOfNumber(groups, input.ayah) : groupOf(groups, input.ayah);
  if (group === undefined) {
    return null;
  }
  const numbers = riwayahNumbersOf(group);
  return {
    face: input.source.face,
    group,
    hafsAyah: riwayahNumbering ? group.hafsFirst : input.ayah,
    hafsNumbers: hafsAyahsOf(group),
    numberLabel: riwayahNumbersLabel(numbers, input.formatNumber, input.joiner),
    numbers,
    riwayahKey: input.shown,
    plainText: group.ayahs.map((ayah) => ayah.text).join(' '),
    text: riwayahGroupText(group),
  };
}

/**
 * The riwayah's version of a Hafs verse, or null when Hafs is what to draw. Never throws: a read error gives null, so the
 * caller draws Hafs.
 */
export function useRiwayahVerse(
  surah: number,
  ayah: number,
  shown: SvgMushafKey,
  numbering: RiwayahNumbering = 'hafs',
): ShownRiwayahVerse | null {
  const { t, i18n } = useTranslation();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';
  const { source } = useShownRiwayahText(shown);
  const joiner = t('reader.riwayah.joiner');
  return useMemo(() => {
    try {
      return riwayahVerseOf({
        ayah,
        formatNumber: (value) => formatNumber(value, locale),
        joiner,
        numbering,
        shown,
        source,
        surah,
      });
    } catch {
      return null;
    }
  }, [ayah, joiner, locale, numbering, shown, source, surah]);
}

/**
 * The riwayah's groups of a surah, in order, for the ayah stepper (ADR 0100). Null when the riwayah text is not ready or
 * the surah cannot be read.
 */
export function useRiwayahSurahGroups(surah: number, shown: SvgMushafKey): RiwayahGroup[] | null {
  const { source } = useShownRiwayahText(shown);
  return useMemo(() => {
    if (source === undefined || !isRiwayahTextKey(shown)) {
      return null;
    }
    try {
      return source.groups(surah);
    } catch {
      return null;
    }
  }, [shown, source, surah]);
}

/**
 * The keys the ayah stepper moves to, in riwayah numbering (ADR 0100): the first riwayah ayah of the group before and
 * after the group that holds `riwayahAyah`. Undefined where there is no such group.
 */
export function riwayahStepKeys(
  groups: readonly RiwayahGroup[],
  surah: number,
  riwayahAyah: number,
): { previous: string | undefined; next: string | undefined } {
  const index = groups.findIndex((group) => group.ayahs.some((ayah) => ayah.number === riwayahAyah));
  const before = index > 0 ? groups[index - 1]?.ayahs[0] : undefined;
  const after = index >= 0 ? groups[index + 1]?.ayahs[0] : undefined;
  return {
    next: after === undefined ? undefined : `${surah}:${after.number}`,
    previous: before === undefined ? undefined : `${surah}:${before.number}`,
  };
}

/** The riwayah's own key of an ayah, split into surah and ayah; null for a key that is not `surah:ayah`. */
function keyParts(key: string): { surah: number; ayah: number } | null {
  const [surah, ayah] = key.split(':').map(Number);
  return surah === undefined || ayah === undefined || !Number.isInteger(surah) || !Number.isInteger(ayah) ? null : { ayah, surah };
}

/**
 * A riwayah page key to the Hafs key the reader stores (ADR 0100): the group's first Hafs ayah. The key comes back
 * unchanged for Hafs, when the text is not ready or cannot be read, and when no group holds the number.
 */
export function hafsKeyOfPage(source: RiwayahRowSource | undefined, shown: SvgMushafKey, key: string): string {
  const parts = keyParts(key);
  if (parts === null || source === undefined || !isRiwayahTextKey(shown)) {
    return key;
  }
  try {
    const groups = source.groups(parts.surah);
    const group = groups === null ? undefined : groupOfNumber(groups, parts.ayah);
    return group === undefined ? key : `${parts.surah}:${group.hafsFirst}`;
  } catch {
    return key;
  }
}

/**
 * A Hafs key to the riwayah page key the list is given: the group's first riwayah ayah. Hafs 1:1 in Warsh and Qalun has
 * no group, so it stays 1:1. The key comes back unchanged for Hafs, when the text is not ready or cannot be read.
 */
export function pageKeyOfHafs(source: RiwayahRowSource | undefined, shown: SvgMushafKey, key: string): string {
  const parts = keyParts(key);
  if (parts === null || source === undefined || !isRiwayahTextKey(shown)) {
    return key;
  }
  try {
    const groups = source.groups(parts.surah);
    const group = groups === null ? undefined : groupOf(groups, parts.ayah);
    const first = group?.ayahs[0];
    return first === undefined ? key : `${parts.surah}:${first.number}`;
  } catch {
    return key;
  }
}

/** The list's anchor on a riwayah page: the page key it was given for a Hafs key, kept while that key stays on screen. */
export type RiwayahListAnchor = { shown: SvgMushafKey; hafsKey: string; pageKey: string };
