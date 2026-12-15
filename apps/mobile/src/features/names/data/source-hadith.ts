/**
 * The hadith each names list is taken from, so its source line opens that hadith (developer, 15 Dec 2026).
 * shortcut: keyed by list slug in code, not carried in the names pack; move it into the pack if a second list ships.
 */
const SOURCE_HADITH: Record<string, { collection: string; hadithNumber: string }> = {
  tirmidhi: { collection: 'tirmidhi', hadithNumber: '3507' },
};

export function namesSourceHadith(listSlug: string | undefined): { collection: string; hadithNumber: string } | undefined {
  return listSlug === undefined ? undefined : SOURCE_HADITH[listSlug];
}
