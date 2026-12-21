const HOUR_MS = 60 * 60 * 1000;
/** A saved price older than this is shown with a note that it may be out of date. */
const STALE_AFTER_HOURS = 24;

/** How old a saved price is. A fetch time in the future (a clock change) counts as 0 hours. */
export function priceAge(fetchedAt: string, now: Date): { hours: number; stale: boolean } {
  const hours = Math.max(0, (now.getTime() - Date.parse(fetchedAt)) / HOUR_MS);
  if (Number.isNaN(hours)) {
    return { hours: 0, stale: false };
  }
  return { hours, stale: hours > STALE_AFTER_HOURS };
}
