/**
 * The category choice of a room. An empty list means every category (the contract's `categories: []`); the picker shows
 * every category on in that case. Choosing all of them again goes back to empty, so the room keeps meaning «all».
 */
export function effectiveCategories(selected: readonly string[], allSlugs: readonly string[]): string[] {
  return selected.length === 0 ? [...allSlugs] : [...selected];
}

/** The stored choice after one category is switched on or off, from the effective list. */
export function toggleCategory(selected: readonly string[], slug: string, allSlugs: readonly string[]): string[] {
  const current = effectiveCategories(selected, allSlugs);
  const next = current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug];
  const everyOne = allSlugs.every((item) => next.includes(item)) && next.length === allSlugs.length;
  return everyOne ? [] : next;
}
