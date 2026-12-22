/**
 * The calm routes where a badge celebration may open (`rewards.md` §5.3, R9). An allowlist, so a new route is quiet
 * until someone adds it here. The tabs all share the URL `/`, so the check reads the route segments (`useSegments`),
 * which tell Home, My Quran and the menu apart. A sheet, the reader, the player, an Azkar session, the misbaha, a hadith
 * or a dua is never in this list, so it never opens there; the celebration waits and is never dropped.
 */
const CALM_ROUTES: readonly (readonly string[])[] = [
  ['(main)', '(home)'],
  ['(main)', '(my-quran)'],
  ['(main)', '(menu)'],
  ['rewards'],
  ['khatma'],
  ['discover'],
];

/** Whether a badge celebration may open on the route with these segments. */
export function canCelebrate(segments: readonly string[]): boolean {
  return CALM_ROUTES.some((route) => route.length === segments.length && route.every((part, index) => part === segments[index]));
}
