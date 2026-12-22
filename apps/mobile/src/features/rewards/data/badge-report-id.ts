const DHIKR_PREFIX = 'dhikr.';

/**
 * The id a badge has in the daily totals (ADR 0137). A dhikr badge is reported by its count only, so the server never
 * learns which dhikr was said; every other badge keeps its catalog id.
 */
export function reportedBadgeId(id: string): string {
  return id.startsWith(DHIKR_PREFIX) ? `${DHIKR_PREFIX}${id.slice(id.lastIndexOf('.') + 1)}` : id;
}
