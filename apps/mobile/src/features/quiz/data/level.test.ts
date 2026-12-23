import type { BadgeTier } from '@/features/rewards/data/catalog-types';

import { knowledgeLevel, LEVEL_THRESHOLDS, TIER_WEIGHT } from './level';

function repeat(tier: BadgeTier, count: number): BadgeTier[] {
  return Array.from({ length: count }, () => tier);
}

describe('knowledgeLevel', () => {
  it('weighs bronze 1, silver 2, gold 3 and platinum 4', () => {
    expect(TIER_WEIGHT).toEqual({ bronze: 1, silver: 2, gold: 3, platinum: 4 });
  });

  it('is level 1 with no medal, at 0 of the way to level 2', () => {
    expect(knowledgeLevel([])).toEqual({
      level: 1,
      fraction: 0,
      counts: { bronze: 0, silver: 0, gold: 0, platinum: 0 },
    });
  });

  it('moves up at each threshold and reports the fraction towards the next', () => {
    // 3 points: level 2 exactly.
    expect(knowledgeLevel(repeat('bronze', 3)).level).toBe(2);
    expect(knowledgeLevel(repeat('bronze', 2)).level).toBe(1);
    expect(knowledgeLevel(repeat('bronze', 2)).fraction).toBeCloseTo(2 / 3);

    // Silver 2 + bronze 1 = 3 points; level 2 with 0 towards level 3 (8 points).
    expect(knowledgeLevel(['silver', 'bronze'])).toMatchObject({ level: 2, fraction: 0 });
  });

  it('counts each tier', () => {
    const result = knowledgeLevel(['bronze', 'gold', 'gold', 'platinum']);
    expect(result.counts).toEqual({ bronze: 1, silver: 0, gold: 2, platinum: 1 });
  });

  it('reaches level 10 at 150 points, with fraction 1', () => {
    expect(LEVEL_THRESHOLDS[9]).toBe(150);
    // 60 medals in all: 15 of each tier, 150 points.
    const all: BadgeTier[] = [...repeat('bronze', 15), ...repeat('silver', 15), ...repeat('gold', 15), ...repeat('platinum', 15)];
    expect(knowledgeLevel(all)).toEqual({
      level: 10,
      fraction: 1,
      counts: { bronze: 15, silver: 15, gold: 15, platinum: 15 },
    });
  });

  it('stays at level 10 beyond 150 points, without going over 1', () => {
    expect(knowledgeLevel(repeat('platinum', 60))).toMatchObject({ level: 10, fraction: 1 });
  });

  it('gives the fraction between two thresholds', () => {
    // 25 points is level 5 exactly; 33 points is 8 of the 15 towards level 6 (40).
    expect(knowledgeLevel(repeat('bronze', 25)).level).toBe(5);
    const mixed: BadgeTier[] = [...repeat('platinum', 8), 'bronze']; // 33
    expect(knowledgeLevel(mixed).level).toBe(5);
    expect(knowledgeLevel(mixed).fraction).toBeCloseTo((33 - 25) / (40 - 25));
  });
});
