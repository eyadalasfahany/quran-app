import type { BadgeView } from './state/contract';

/**
 * The next level of the same series: the first later badge of the same family, in catalog order, that is not earned yet.
 * Null when every later level is earned, or when the badge is the family's last.
 */
export function nextInSeries(badges: readonly BadgeView[], id: string): BadgeView | null {
  const index = badges.findIndex((view) => view.def.id === id);
  const current = badges[index];
  if (current === undefined) {
    return null;
  }
  return (
    badges.slice(index + 1).find((view) => view.def.family === current.def.family && view.state !== 'earned') ?? null
  );
}
