import { KAABA, pointAlongBearing, qiblaLine } from './qibla-line';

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
    const [start, end] = qiblaLine(origin);
    expect(start).toEqual(origin);
    expect(end).toEqual(KAABA);
  });
});
