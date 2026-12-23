const DHIKR_PREFIX = 'dhikr.';
const QUIZ_PREFIX = 'quiz.';

/**
 * The id a badge has in the daily totals (ADR 0137). A dhikr badge is reported by its count only, so the server never
 * learns which dhikr was said; a quiz badge is never reported (ADR 0140: what a person knows stays on the phone); every
 * other badge keeps its catalog id. Null when the badge is counted by its tier only.
 */
export function reportedBadgeId(id: string): string | null {
  if (id.startsWith(QUIZ_PREFIX)) {
    return null;
  }
  return id.startsWith(DHIKR_PREFIX) ? `${DHIKR_PREFIX}${id.slice(id.lastIndexOf('.') + 1)}` : id;
}
