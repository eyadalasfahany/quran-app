import type { BadgeDef, BadgeTier } from '../data/catalog-types';
import type { EarnedBadgeRow } from '../data/activity-repository';
import type { BadgeView, Celebration } from './contract';

const TIER_RANK: Record<BadgeTier, number> = { bronze: 1, silver: 2, gold: 3, platinum: 4 };

/**
 * What the celebration queue holds, or null. The backfill summary comes first (one, by count). Then every earned badge of
 * the catalog that is not celebrated yet, the best tier first and then in catalog order. Nothing is cut off.
 */
export function celebrationFor(input: {
  catalog: readonly BadgeDef[];
  earned: readonly EarnedBadgeRow[];
  badges: ReadonlyMap<string, BadgeView>;
  backfillCount: number;
}): Celebration | null {
  if (input.backfillCount > 0) {
    return { kind: 'backfill', count: input.backfillCount };
  }
  const order = new Map(input.catalog.map((def, index) => [def.id, index]));
  const queue: { view: BadgeView; index: number }[] = [];
  for (const row of input.earned) {
    const index = order.get(row.badgeId);
    const view = input.badges.get(row.badgeId);
    if (row.celebrated || index === undefined || view === undefined || view.state !== 'earned') {
      continue;
    }
    queue.push({ view, index });
  }
  if (queue.length === 0) {
    return null;
  }
  queue.sort((a, b) => TIER_RANK[b.view.def.tier] - TIER_RANK[a.view.def.tier] || a.index - b.index);
  return { kind: 'badges', badges: queue.map((entry) => entry.view) };
}
