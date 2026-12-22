import type { DhikrUnit } from './catalog-types';

/** One counted item of a session, with its segments in order, as the content stores them. */
export type DhikrItem = {
  unitKey: string;
  segments: readonly { text: string | null; surah: number | null; verseFrom: number | null; verseTo: number | null }[];
};

const MARKS = /[\p{M}\u0640]/gu;
const NOT_LETTERS = /[^\p{L}\p{N}]+/gu;

/** The words of a text without marks and punctuation. Used only to compare two dhikr; it is never shown or stored. */
export function comparisonKey(text: string): string {
  return text.replace(MARKS, '').replace(NOT_LETTERS, ' ').trim();
}

/**
 * The dhikr the badges count. The same words said in several sessions (after prayer, before sleep) are one dhikr with
 * every item's key, so they give one set of badges and their counts add up. A joining «و» at the start does not make
 * another dhikr when the same words also stand without it. A recitation of surahs is named by the surahs.
 */
export function mergeDhikrs(items: readonly DhikrItem[], surahName: (surah: number) => string | undefined): DhikrUnit[] {
  const read = items.map((item) => {
    const verses = item.segments.filter((segment) => segment.surah !== null);
    if (verses.length > 0) {
      const refs = verses.map((segment) => `${segment.surah}:${segment.verseFrom}-${segment.verseTo}`);
      const names = [...new Set(verses.map((segment) => surahName(segment.surah ?? 0) ?? ''))].filter((name) => name !== '');
      return { unitKey: item.unitKey, key: `quran ${refs.join(' ')}`, text: names.join('، ') };
    }
    const text = item.segments.map((segment) => segment.text ?? '').join('');
    return { unitKey: item.unitKey, key: comparisonKey(text), text };
  });

  const keys = new Set(read.map((unit) => unit.key));
  const groups = new Map<string, { unitKeys: Set<string>; text: string }>();
  for (const unit of read) {
    if (unit.key === '' || unit.text === '') {
      continue;
    }
    const withoutJoin = unit.key.startsWith('و') ? unit.key.slice(1) : unit.key;
    const key = keys.has(withoutJoin) ? withoutJoin : unit.key;
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, { unitKeys: new Set([unit.unitKey]), text: unit.text });
      continue;
    }
    group.unitKeys.add(unit.unitKey);
    if (unit.text.length < group.text.length) {
      group.text = unit.text;
    }
  }
  return [...groups.values()].map(({ unitKeys, text }) => ({ unitKeys: [...unitKeys].sort(), text }));
}
