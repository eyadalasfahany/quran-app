import type { BadgeDef, BadgeFamily } from './catalog-types';
import { catalogFor } from './catalog';
import { ruleValue } from './rules';
import type { RewardsSnapshot } from './snapshot';

export type BadgeProgress = {
  /** Capped at the target. */
  value: number;
  target: number;
  earned: boolean;
};

export type NearBadge = {
  badge: BadgeDef;
  progress: BadgeProgress;
};

/** The progress of one badge against a snapshot. A target of zero is never earned. */
export function badgeProgress(def: BadgeDef, snapshot: RewardsSnapshot): BadgeProgress {
  const { value, target } = ruleValue(def.rule, snapshot);
  const capped = Math.min(Math.max(value, 0), target);
  return { value: capped, target, earned: target > 0 && capped >= target };
}

/** The families that share one series: the nearest-badge list shows one badge per series. */
function seriesOf(family: BadgeFamily): string {
  if (family === 'pages.total' || family === 'pages.day') {
    return 'pages';
  }
  if (family.startsWith('quiz.')) {
    return 'quiz';
  }
  if (family === 'streak.reading' || family === 'streak.azkar') {
    return 'streak';
  }
  return family;
}

/**
 * The badges that were newly earned: not in `earnedIds` and met by the snapshot, in catalog order. An earned badge is
 * never taken back, and evaluating twice earns nothing new (the caller records the returned ids).
 */
export function evaluateBadges(snapshot: RewardsSnapshot, earnedIds: ReadonlySet<string>): string[] {
  const newlyEarned: string[] = [];
  for (const def of catalogFor(snapshot.content)) {
    if (earnedIds.has(def.id)) {
      continue;
    }
    if (badgeProgress(def, snapshot).earned) {
      newlyEarned.push(def.id);
    }
  }
  return newlyEarned;
}

/**
 * The next badges to work towards: not earned, with progress first (highest value over target), then the
 * rest in catalog order. At most one badge per series, so the list does not show six pages badges in a row.
 */
export function nearestBadges(snapshot: RewardsSnapshot, earnedIds: ReadonlySet<string>, n: number): NearBadge[] {
  if (n <= 0) {
    return [];
  }
  const candidates: (NearBadge & { order: number })[] = [];
  catalogFor(snapshot.content).forEach((badge, order) => {
    if (earnedIds.has(badge.id)) {
      return;
    }
    candidates.push({ badge, progress: badgeProgress(badge, snapshot), order });
  });
  candidates.sort((a, b) => {
    const aStarted = a.progress.value > 0 ? 1 : 0;
    const bStarted = b.progress.value > 0 ? 1 : 0;
    if (aStarted !== bStarted) {
      return bStarted - aStarted;
    }
    const aRatio = a.progress.value / Math.max(a.progress.target, 1);
    const bRatio = b.progress.value / Math.max(b.progress.target, 1);
    return bRatio - aRatio || a.order - b.order;
  });

  const picked: NearBadge[] = [];
  const series = new Set<string>();
  for (const candidate of candidates) {
    const key = seriesOf(candidate.badge.family);
    if (series.has(key)) {
      continue;
    }
    series.add(key);
    picked.push({ badge: candidate.badge, progress: candidate.progress });
    if (picked.length === n) {
      break;
    }
  }
  return picked;
}
