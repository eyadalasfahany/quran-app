import { Coordinates, Madhab } from 'adhan';

import { methodForCountry, prayerParams } from './calculation-method';

describe('methodForCountry', () => {
  it.each([
    ['SA', 'UmmAlQura', false],
    ['EG', 'Egyptian', false],
    ['AE', 'Dubai', false],
    ['QA', 'Qatar', false],
    ['KW', 'Kuwait', false],
    ['TR', 'Turkey', false],
    ['US', 'NorthAmerica', false],
    ['CA', 'NorthAmerica', false],
    ['SG', 'Singapore', false],
    ['MY', 'Singapore', false],
    ['ID', 'Singapore', false],
    ['PK', 'Karachi', true],
    ['IN', 'Karachi', true],
    ['IR', 'MuslimWorldLeague', false],
    ['GB', 'MuslimWorldLeague', false],
    [undefined, 'MuslimWorldLeague', false],
    ['eg', 'Egyptian', false],
  ])('maps %s to %s (hanafiAsr %s)', (iso, method, hanafiAsr) => {
    expect(methodForCountry(iso)).toEqual({ method, hanafiAsr });
  });
});

describe('prayerParams', () => {
  it('uses the Egyptian angles for Egypt', () => {
    const params = prayerParams(new Coordinates(30.0444, 31.2357), 'EG', new Date(2026, 9, 31, 12));
    expect(params.fajrAngle).toBe(19.5);
    expect(params.ishaAngle).toBe(17.5);
  });

  it('uses the Hanafi madhab for Pakistan', () => {
    const params = prayerParams(new Coordinates(24.8607, 67.0011), 'PK', new Date(2026, 9, 31, 12));
    expect(params.madhab).toBe(Madhab.Hanafi);
  });
});
