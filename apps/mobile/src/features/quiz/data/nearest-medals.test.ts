import type { BadgeView } from '@/features/rewards/state/contract';

import { nearestQuizBadges } from './nearest-medals';

// Only the fields the function reads; the rest of a view is not needed here.
function view(id: string, family: string, value: number, target: number, state: 'earned' | 'locked' = 'locked'): BadgeView {
  return { def: { id, family }, state, progress: { value, target }, earnedAt: null } as unknown as BadgeView;
}

describe('nearestQuizBadges', () => {
  it('takes the two closest unearned quiz medals from different families', () => {
    const near = nearestQuizBadges([
      view('quiz.run.10', 'quiz.run', 6, 10),
      view('quiz.run.20', 'quiz.run', 9, 20),
      view('quiz.total.250', 'quiz.total', 118, 250),
      view('quiz.climb.5', 'quiz.climb', 1, 5),
    ]);
    expect(near.map((entry) => entry.def.id)).toEqual(['quiz.run.10', 'quiz.total.250']);
  });

  it('skips earned medals and medals that are not quiz medals', () => {
    const near = nearestQuizBadges([
      view('quiz.run.3', 'quiz.run', 3, 3, 'earned'),
      view('pages.total.100', 'pages.total', 99, 100),
      view('quiz.total.10', 'quiz.total', 1, 10),
    ]);
    expect(near.map((entry) => entry.def.id)).toEqual(['quiz.total.10']);
  });

  it('returns nothing when no quiz medal is left', () => {
    expect(nearestQuizBadges([])).toEqual([]);
  });

  it('breaks a tie by id, so the order is stable', () => {
    const near = nearestQuizBadges([view('quiz.total.b', 'quiz.total', 0, 10), view('quiz.run.a', 'quiz.run', 0, 10)], 2);
    expect(near.map((entry) => entry.def.id)).toEqual(['quiz.run.a', 'quiz.total.b']);
  });
});
