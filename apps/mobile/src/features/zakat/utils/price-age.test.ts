import { priceAge } from './price-age';

const NOW = new Date('2026-12-21T12:00:00Z');

describe('priceAge', () => {
  it('gives 0 hours and not stale for a fetch time in the future', () => {
    expect(priceAge('2026-12-21T13:00:00Z', NOW)).toEqual({ hours: 0, stale: false });
  });

  it('is stale after 24 hours', () => {
    expect(priceAge('2026-12-20T11:00:00Z', NOW)).toEqual({ hours: 25, stale: true });
  });

  it('is not stale at 2 hours', () => {
    expect(priceAge('2026-12-21T10:00:00Z', NOW)).toEqual({ hours: 2, stale: false });
  });
});
