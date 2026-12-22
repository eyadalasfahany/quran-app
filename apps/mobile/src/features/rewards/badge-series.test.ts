import type { BadgeDef } from './data/catalog-types';
import { nextInSeries } from './badge-series';
import type { BadgeView } from './state/contract';

function view(id: string, family: BadgeDef['family'], state: BadgeView['state']): BadgeView {
  return {
    def: { id, family, art: 'juz', tier: 'bronze', hidden: false, rule: { kind: 'sum', metric: 'm', target: 1 }, text: { titleKey: 'k', descriptionKey: 'k' } },
    state,
    progress: { value: 0, target: 1, earned: state === 'earned' },
    earnedAt: null,
  };
}

describe('nextInSeries', () => {
  it('returns the next unearned level of the same family, skipping earned levels', () => {
    const badges = [view('a', 'juz-hizb', 'earned'), view('b', 'juz-hizb', 'earned'), view('c', 'juz-hizb', 'locked'), view('d', 'juz-hizb', 'locked')];
    expect(nextInSeries(badges, 'a')?.def.id).toBe('c');
  });

  it('never returns a badge of another family', () => {
    const badges = [view('a', 'juz-hizb', 'earned'), view('x', 'khatma', 'locked')];
    expect(nextInSeries(badges, 'a')).toBeNull();
  });

  it('returns null for the last level, or an unknown id', () => {
    const badges = [view('a', 'juz-hizb', 'locked')];
    expect(nextInSeries(badges, 'a')).toBeNull();
    expect(nextInSeries(badges, 'zzz')).toBeNull();
  });
});
