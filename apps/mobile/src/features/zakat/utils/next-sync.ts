const HOUR_MS = 60 * 60 * 1000;
/** The server syncs the metal prices every 8 hours (zakat calculator §4). */
const SYNC_EVERY_HOURS = 8;

/** Whole hours until the next server sync after `fetched`, counted from `now`; never below 0. */
export function nextSyncHours(fetched: Date, now: Date): number {
  const remaining = fetched.getTime() + SYNC_EVERY_HOURS * HOUR_MS - now.getTime();
  return Math.max(0, Math.ceil(remaining / HOUR_MS));
}
