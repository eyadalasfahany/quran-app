import { streakBandOf } from './streak-band';

describe('streakBandOf', () => {
  it.each([
    [0, 'none'],
    [1, '1_6'],
    [6, '1_6'],
    [7, '7_29'],
    [29, '7_29'],
    [30, '30_99'],
    [99, '30_99'],
    [100, '100_plus'],
    [365, '100_plus'],
  ] as const)('%i days is band %s', (days, band) => {
    expect(streakBandOf(days)).toBe(band);
  });
});
