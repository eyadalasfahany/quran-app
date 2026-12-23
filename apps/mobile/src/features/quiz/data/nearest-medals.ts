import type { BadgeView } from '@/features/rewards/state/contract';

/**
 * The quiz medals nearest to being earned (docs/plans/quiz.md §4.0): the unearned `quiz.` badges closest by progress, one per
 * family, so the two shown come from different families. Ties keep the catalog's id order.
 */
export function nearestQuizBadges(badges: readonly BadgeView[], count = 2): BadgeView[] {
  const fraction = (view: BadgeView) => (view.progress.target > 0 ? view.progress.value / view.progress.target : 0);
  const candidates = badges
    .filter((view) => view.state !== 'earned' && view.def.id.startsWith('quiz.'))
    .sort((a, b) => fraction(b) - fraction(a) || a.def.id.localeCompare(b.def.id));

  const families = new Set<string>();
  const chosen: BadgeView[] = [];
  for (const view of candidates) {
    if (families.has(view.def.family)) {
      continue;
    }
    families.add(view.def.family);
    chosen.push(view);
    if (chosen.length === count) {
      break;
    }
  }
  return chosen;
}
