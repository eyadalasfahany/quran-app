/**
 * The calm routes where a badge celebration may open (`rewards.md` §5.3, R9). An allowlist, so a new route is quiet
 * until someone adds it here. The tabs all share the URL `/`, so the check reads the route segments (`useSegments`),
 * which tell the tabs apart. The lists a reader comes back to after reading (the Mushaf tab, the Azkar, Hadith and Dua
 * lists) are here, so the badge shows as soon as they leave the page. A sheet, the reader, the player, an Azkar session, the misbaha, a hadith
 * or a dua is never in this list, so it never opens there; the celebration waits and is never dropped.
 */
const CALM_ROUTES: readonly (readonly string[])[] = [
  ['(main)', '(home)'],
  ['(main)', '(mushaf)'],
  ['(main)', '(my-quran)'],
  ['(main)', '(menu)'],
  ['azkar'],
  ['hadith'],
  ['duas'],
  ['rewards'],
  ['khatma'],
  ['discover'],
  // The quiz home only: the question screen (`quiz/play`) is not calm, so a medal waits until the reader leaves it.
  ['quiz'],
];

/** Whether a badge celebration may open on the route with these segments. */
export function canCelebrate(segments: readonly string[]): boolean {
  return CALM_ROUTES.some((route) => route.length === segments.length && route.every((part, index) => part === segments[index]));
}
