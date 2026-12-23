import type { EarnedBadgeRow } from '@/features/rewards/data/activity-repository';
import type { BadgeDef } from '@/features/rewards/data/catalog-types';

import { badgesEarnedOn, MAX_BADGE_IDS } from './day-badges';

const DAY = '2026-12-10';
const NOON = new Date(2026, 11, 10, 12, 0).getTime();
const NEXT_DAY = new Date(2026, 11, 11, 12, 0).getTime();

/** Only the fields the counting reads: a fixture badge, not a real badge text. */
function fake(id: string, tier: BadgeDef['tier']): BadgeDef {
  return { id, tier } as BadgeDef;
}

function earned(badgeId: string, earnedAt: number): EarnedBadgeRow {
  return { badgeId, earnedAt, celebrated: true };
}

const CATALOG = [
  fake('pages.total.1', 'bronze'),
  fake('pages.total.5', 'silver'),
  fake('streak.reading.7', 'gold'),
  fake('khatma.total.1', 'platinum'),
  fake('dhikr.a.100', 'bronze'),
  fake('dhikr.b.100', 'silver'),
];

describe('badgesEarnedOn', () => {
  it('counts tiers and lists the badges earned on that local day only', () => {
    const rows = [
      earned('pages.total.1', NOON),
      earned('pages.total.5', NOON),
      earned('streak.reading.7', NOON),
      earned('khatma.total.1', NEXT_DAY),
    ];
    const result = badgesEarnedOn(DAY, rows, CATALOG);
    expect(result.tiers).toEqual({ bronze: 1, silver: 1, gold: 1, platinum: 0 });
    expect(result.ids).toEqual(['pages.total.1', 'pages.total.5', 'streak.reading.7']);
  });

  it('leaves out a badge that is not in the catalog from both the tiers and the ids', () => {
    const result = badgesEarnedOn(DAY, [earned('unknown.badge', NOON)], CATALOG);
    expect(result).toEqual({ tiers: { bronze: 0, silver: 0, gold: 0, platinum: 0 }, ids: [] });
  });

  it('reports two dhikr badges with one id once, by count only', () => {
    const result = badgesEarnedOn(DAY, [earned('dhikr.a.100', NOON), earned('dhikr.b.100', NOON)], CATALOG);
    expect(result.ids).toEqual(['dhikr.100']);
    expect(result.tiers).toEqual({ bronze: 1, silver: 1, gold: 0, platinum: 0 });
  });

  it('sorts ids by code unit and keeps at most 500', () => {
    const many: BadgeDef[] = Array.from({ length: 600 }, (_, index) => fake(`pages.total.${index + 1}`, 'bronze'));
    const rows = many.map((def) => earned(def.id, NOON));
    const result = badgesEarnedOn(DAY, rows, many);
    expect(result.ids).toHaveLength(MAX_BADGE_IDS);
    expect(result.ids).toEqual([...result.ids].sort());
  });

  it('counts a quiz medal in its tier, but sends no quiz id (ADR 0140)', () => {
    const catalog = [...CATALOG, fake('quiz.run.10', 'silver'), fake('quiz.category.fixture-category-1.25', 'bronze')];
    const rows = [earned('quiz.run.10', NOON), earned('quiz.category.fixture-category-1.25', NOON)];

    const day = badgesEarnedOn(DAY, rows, catalog);
    expect(day.tiers).toEqual({ bronze: 1, silver: 1, gold: 0, platinum: 0 });
    expect(day.ids).toEqual([]);
  });
});
