import type { ReaderUnit } from './reader-units';
import { firstArabicText, quranRefs, type QuranPreviewRef } from './preview';

/** One dhikr card on the category screen: an entry, shown once, with its first unit's key for the reader. */
export type CategoryCard = {
  entryKey: string;
  /** The unit the card opens in the reader. */
  unitKey: string;
  /** The first Arabic text segment, or null. */
  preview: string | null;
  /** Every Quran passage of the entry in order (empty when it has none), shown even when there is a text preview. */
  quranRefs: QuranPreviewRef[];
  /** The sourced count of the entry's first unit, or null. Never defaulted. */
  requiredCount: number | null;
  /** True when every unit of the entry is completed in the current period. */
  done: boolean;
  /** Every unit of the entry, for marking the card done by hand. */
  units: { unitKey: string; requiredCount: number | null }[];
};

/**
 * Groups reader units into one card per entry, in unit order. `completed` holds the completed unit keys of the
 * current period.
 */
export function buildCategoryCards(units: readonly ReaderUnit[], completed: ReadonlySet<string>): CategoryCard[] {
  const byEntry = new Map<string, ReaderUnit[]>();
  for (const unit of units) {
    const list = byEntry.get(unit.entryKey) ?? [];
    list.push(unit);
    byEntry.set(unit.entryKey, list);
  }

  const cards: CategoryCard[] = [];
  for (const [entryKey, entryUnits] of byEntry) {
    const first = entryUnits[0];
    if (first === undefined) {
      continue;
    }
    const preview = firstArabicText(first.body);
    cards.push({
      entryKey,
      unitKey: first.unitKey,
      preview,
      quranRefs: quranRefs(first.body),
      requiredCount: first.requiredCount,
      done: entryUnits.every((unit) => completed.has(unit.unitKey)),
      units: entryUnits.map((unit) => ({ unitKey: unit.unitKey, requiredCount: unit.requiredCount })),
    });
  }
  return cards;
}
