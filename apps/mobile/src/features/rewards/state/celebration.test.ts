import { catalogFor } from '../data/catalog';
import { emptySnapshot, fixtureContentFacts } from '../data/__fixtures__/rewards-fixtures';
import { badgeProgress } from '../data/evaluate';
import type { EarnedBadgeRow } from '../data/activity-repository';
import type { BadgeView } from './contract';
import { celebrationFor } from './celebration';

const catalog = catalogFor(fixtureContentFacts());
const snapshot = emptySnapshot();

function viewOf(id: string): BadgeView {
  const def = catalog.find((entry) => entry.id === id);
  if (def === undefined) {
    throw new Error(`no badge ${id}`);
  }
  return { def, state: 'earned', progress: badgeProgress(def, snapshot), earnedAt: 1 };
}

function views(ids: string[]): Map<string, BadgeView> {
  return new Map(ids.map((id) => [id, viewOf(id)]));
}

const row = (badgeId: string, celebrated = false): EarnedBadgeRow => ({ badgeId, earnedAt: 1, celebrated });

describe('celebrationFor', () => {
  it('is null when nothing is waiting', () => {
    expect(celebrationFor({ catalog, earned: [row('pages.total.1', true)], badges: views(['pages.total.1']), backfillCount: 0 })).toBeNull();
  });

  it('lists every waiting badge, the best tier first and then catalog order', () => {
    const ids = ['pages.total.1', 'pages.total.100', 'khatma.7days', 'surah.1'];
    const result = celebrationFor({
      catalog,
      earned: ids.map((id) => row(id)),
      badges: views(ids),
      backfillCount: 0,
    });
    expect(result?.kind).toBe('badges');
    const order = result?.kind === 'badges' ? result.badges.map((badge) => badge.def.id) : [];
    expect(order).toHaveLength(ids.length);
    const tiers = result?.kind === 'badges' ? result.badges.map((badge) => badge.def.tier) : [];
    const rank = { bronze: 1, silver: 2, gold: 3, platinum: 4 } as const;
    const ranks = tiers.map((tier) => rank[tier]);
    expect(ranks).toEqual([...ranks].sort((a, b) => b - a));
  });

  it('leaves out a badge that is not in the catalog any more', () => {
    const result = celebrationFor({
      catalog,
      earned: [row('retired.badge'), row('pages.total.1')],
      badges: views(['pages.total.1']),
      backfillCount: 0,
    });
    expect(result).toEqual({ kind: 'badges', badges: [viewOf('pages.total.1')] });
  });

  it('shows the backfill summary first, by count', () => {
    expect(
      celebrationFor({ catalog, earned: [row('pages.total.1')], badges: views(['pages.total.1']), backfillCount: 12 }),
    ).toEqual({ kind: 'backfill', count: 12 });
  });
});
