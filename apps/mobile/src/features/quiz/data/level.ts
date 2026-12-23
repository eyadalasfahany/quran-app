import type { BadgeTier } from '@/features/rewards/data/catalog-types';

/** A medal's weight: bronze 1 to platinum 4. The 60 quiz medals give 150 in all (docs/plans/quiz.md §3.2). */
export const TIER_WEIGHT: Record<BadgeTier, number> = {
  bronze: 1,
  silver: 2,
  gold: 3,
  platinum: 4,
};

/** The weight each level needs; index 0 is level 1. Level 10 needs 150. */
export const LEVEL_THRESHOLDS: readonly number[] = [0, 3, 8, 15, 25, 40, 60, 85, 115, 150];

export const MAX_LEVEL = LEVEL_THRESHOLDS.length;

export type KnowledgeLevel = {
  /** 1 to 10. Levels have numbers, never titles. */
  level: number;
  /** 0 to 1 towards the next level; 1 at level 10. */
  fraction: number;
  /** Earned quiz medals by tier. */
  counts: Record<BadgeTier, number>;
};

/** The knowledge level from the earned quiz medals (their tiers, one entry per medal). Computed, never stored. */
export function knowledgeLevel(earnedTiers: readonly BadgeTier[]): KnowledgeLevel {
  const counts: Record<BadgeTier, number> = { bronze: 0, silver: 0, gold: 0, platinum: 0 };
  let weight = 0;
  for (const tier of earnedTiers) {
    counts[tier] += 1;
    weight += TIER_WEIGHT[tier];
  }
  let level = 1;
  for (let index = 0; index < LEVEL_THRESHOLDS.length; index += 1) {
    if (weight >= (LEVEL_THRESHOLDS[index] ?? 0)) {
      level = index + 1;
    }
  }
  if (level === MAX_LEVEL) {
    return { level, fraction: 1, counts };
  }
  const from = LEVEL_THRESHOLDS[level - 1] ?? 0;
  const to = LEVEL_THRESHOLDS[level] ?? from + 1;
  const fraction = Math.min(1, Math.max(0, (weight - from) / (to - from)));
  return { level, fraction, counts };
}
