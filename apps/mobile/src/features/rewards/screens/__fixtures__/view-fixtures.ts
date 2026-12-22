import type { BadgeDef, BadgeFamily } from '../../data/catalog-types';
import type { BadgeView, RewardsView, StreaksView } from '../../state/contract';

/** Placeholder badges for screen tests: their titles are fixture text, never a dhikr or a hadith. */
export function fixtureDef(id: string, family: BadgeFamily, overrides: Partial<BadgeDef> = {}): BadgeDef {
  return {
    id,
    family,
    art: 'mushaf',
    tier: 'bronze',
    hidden: false,
    rule: { kind: 'sum', metric: 'pages.read', target: 10 },
    text: { titleKey: 'rewards.families.surah.title', descriptionKey: 'rewards.families.surah.description', name: `FIXTURE name ${id}` },
    ...overrides,
  };
}

export function fixtureBadge(id: string, family: BadgeFamily, state: BadgeView['state'], overrides: Partial<BadgeDef> = {}): BadgeView {
  return {
    def: fixtureDef(id, family, overrides),
    state,
    progress: { value: state === 'earned' ? 10 : 4, target: 10, earned: state === 'earned' },
    earnedAt: state === 'earned' ? 1_700_000_000_000 : null,
  };
}

export const fixtureStreaks: StreaksView = {
  reading: { current: 14, longest: 40, total: 112, todayDone: true, atRisk: 'none' },
  azkar: { current: 8, longest: 21, total: 30, todayDone: false, atRisk: 'today' },
  azkarToday: { morning: true, evening: false },
  activePause: null,
};

/** A view with `count` badges of the surah family, the first `earned` of them earned. */
export function fixtureView(count: number, earned: number): RewardsView {
  const badges = Array.from({ length: count }, (_, index) =>
    fixtureBadge(`surah.${index}`, 'surah', index < earned ? 'earned' : 'locked'),
  );
  const nearest = badges.filter((badge) => badge.state !== 'earned').slice(0, 3);
  return { streaks: fixtureStreaks, badges, nearest, earnedCount: earned, total: count };
}
