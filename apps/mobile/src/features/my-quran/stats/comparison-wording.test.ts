import { comparisonWording } from './comparison-wording';

describe('comparisonWording', () => {
  it('is null without a comparison', () => {
    expect(comparisonWording(null)).toBeNull();
  });

  it('names the difference when this period is higher', () => {
    expect(comparisonWording({ current: 33, previous: 24 })).toEqual({ kind: 'higher', count: 9 });
  });

  it('says the same as before when the two are equal, including both zero', () => {
    expect(comparisonWording({ current: 24, previous: 24 })).toEqual({ kind: 'equal' });
    expect(comparisonWording({ current: 0, previous: 0 })).toEqual({ kind: 'equal' });
  });

  it('names only the earlier value when this period is lower, never the gap', () => {
    expect(comparisonWording({ current: 5, previous: 24 })).toEqual({ kind: 'lower', count: 24 });
  });
});
