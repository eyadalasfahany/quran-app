import type { BadgeDef, HadithRef } from './catalog-types';

/**
 * The hadith each badge may cite, by number only (`docs/plans/rewards-hadith.md`, approved by the developer, 22 Dec 2026).
 * `number` is the app's own number for the hadith. No other badge carries a hadith.
 */
export const APPROVED_HADITH = {
  /** Reading streak: Muslim 783, the app's number 1830. */
  streakReading: { collection: 'muslim', number: 1830 },
  /** Misbaha: Bukhari 6405. */
  misbaha: { collection: 'bukhari', number: 6405 },
  /** After-prayer Azkar: Muslim 597, the app's number 1352. */
  azkarAfterPrayer: { collection: 'muslim', number: 1352 },
  /** The 30-day khatma: Bukhari 5052. */
  khatma30days: { collection: 'bukhari', number: 5052 },
} as const satisfies Record<string, HadithRef>;

/** The plural forms every count-based key must have in both locales (Arabic has all six). */
export const PLURAL_SUFFIXES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;

/** The i18n keys one badge reads: its title, its description and any translated name. */
export function textKeysOf(def: BadgeDef): string[] {
  const keys = [def.text.titleKey, def.text.descriptionKey];
  if (def.text.ownNameKey !== undefined) {
    keys.push(def.text.ownNameKey);
  }
  if (def.text.nameKey !== undefined) {
    keys.push(def.text.nameKey);
  }
  return keys;
}

/** The hadith references in the catalog, de-duplicated. The tests compare them with `APPROVED_HADITH`. */
export function hadithRefsOf(defs: readonly BadgeDef[]): HadithRef[] {
  const seen = new Map<string, HadithRef>();
  for (const def of defs) {
    if (def.hadith !== undefined) {
      seen.set(`${def.hadith.collection}:${def.hadith.number}`, def.hadith);
    }
  }
  return [...seen.values()];
}
