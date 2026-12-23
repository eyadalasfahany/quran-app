import type { BadgeDef, BadgeTier } from '@/features/rewards/data/catalog-types';
import { reportedBadgeId } from '@/features/rewards/data/badge-report-id';
import { localDateKey, type EarnedBadgeRow } from '@/features/rewards/data/activity-repository';

/** The server refuses more than this many ids in one report. */
export const MAX_BADGE_IDS = 500;

export type DayBadges = {
  tiers: Record<BadgeTier, number>;
  /** Reported ids, de-duplicated, sorted by code unit, at most MAX_BADGE_IDS. */
  ids: string[];
};

/**
 * The badges earned on `date` (ADR 0137). A badge id missing from the catalog counts for nothing. Each catalogued badge
 * counts once in its tier; the ids are the reported ids, so two dhikr badges that map to one id are listed once.
 */
export function badgesEarnedOn(date: string, earned: readonly EarnedBadgeRow[], catalog: readonly BadgeDef[]): DayBadges {
  const byId = new Map(catalog.map((def) => [def.id, def]));
  const tiers: Record<BadgeTier, number> = { bronze: 0, silver: 0, gold: 0, platinum: 0 };
  const ids = new Set<string>();

  for (const row of earned) {
    if (localDateKey(row.earnedAt) !== date) {
      continue;
    }
    const def = byId.get(row.badgeId);
    if (def === undefined) {
      continue;
    }
    tiers[def.tier] += 1;
    const reported = reportedBadgeId(def.id);
    if (reported !== null) {
      ids.add(reported);
    }
  }

  return { tiers, ids: [...ids].sort().slice(0, MAX_BADGE_IDS) };
}
