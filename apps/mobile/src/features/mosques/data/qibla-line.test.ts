import { KAABA, metresBetween, pointAlongBearing, qiblaLine } from './qibla-line';

describe('pointAlongBearing', () => {
  it('moves north when the bearing is 0', () => {
    const end = pointAlongBearing({ lat: 30, lng: 31 }, 0, 20_000);
    expect(end.lat).toBeGreaterThan(30);
    expect(end.lng).toBeCloseTo(31, 2);
  });

  it('moves east when the bearing is 90', () => {
    const end = pointAlongBearing({ lat: 30, lng: 31 }, 90, 20_000);
    expect(end.lng).toBeGreaterThan(31);
    expect(end.lat).toBeCloseTo(30, 2);
  });
});

describe('qiblaLine', () => {
  it('starts at the reader and ends at the Kaaba', () => {
    const origin = { lat: 30.0585, lng: 31.492 };
    const line = qiblaLine(origin);
    expect(line[0]).toEqual(origin);
    expect(line.at(-1)).toEqual(KAABA);
    // The last computed point runs into the Kaaba, so the line has no jump at its end.
    expect(metresBetween(line.at(-2)!, KAABA)).toBeLessThan(metresBetween(origin, KAABA) * 0.07);
  });

  it('leaves New York toward the north-east, the way the compass points', () => {
    const origin = { lat: 40.7128, lng: -74.006 };
    const next = qiblaLine(origin)[1]!;
    const east = (next.lng - origin.lng) * Math.cos((origin.lat * Math.PI) / 180);
    expect((Math.atan2(east, next.lat - origin.lat) * 180) / Math.PI).toBeCloseTo(58.5, 0);
  });
});
