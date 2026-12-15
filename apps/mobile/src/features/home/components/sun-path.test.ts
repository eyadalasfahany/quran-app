import { sunArcPoint, sunPosition, SUN_ARC } from './sun-path';

// Fixed local times: sunrise 06:30, Maghrib 17:40, Fajr 05:00 (the same day).
const times = {
  fajr: new Date(2026, 11, 14, 5, 0),
  maghrib: new Date(2026, 11, 14, 17, 40),
  sunrise: new Date(2026, 11, 14, 6, 30),
};

describe('sunPosition', () => {
  it('is day from sunrise to Maghrib, at the fraction of that time', () => {
    const noon = sunPosition(new Date(2026, 11, 14, 12, 0), times);
    expect(noon.phase).toBe('day');
    expect(noon.fraction).toBeCloseTo((12 * 60 - 390) / (17 * 60 + 40 - 390), 5);
  });

  it('is day at the start and end of the daylight arc', () => {
    expect(sunPosition(times.sunrise, times)).toEqual({ phase: 'day', fraction: 0 });
    expect(sunPosition(new Date(2026, 11, 14, 17, 39), times).fraction).toBeCloseTo(1, 1);
  });

  it('is night from Maghrib until the next Fajr', () => {
    const evening = sunPosition(new Date(2026, 11, 14, 19, 40), times);
    expect(evening.phase).toBe('night');
    expect(evening.fraction).toBeCloseTo((2 * 60) / (11 * 60 + 20), 5);
  });

  it('is night after midnight, before today\'s Fajr, from the previous Maghrib', () => {
    const late = sunPosition(new Date(2026, 11, 15, 2, 0), times);
    expect(late.phase).toBe('night');
    expect(late.fraction).toBeGreaterThan(0.5);
    expect(late.fraction).toBeLessThan(1);
  });

  it('clamps the fraction to 0 and 1 between Fajr and sunrise', () => {
    expect(sunPosition(new Date(2026, 11, 14, 6, 0), times)).toEqual({ phase: 'day', fraction: 0 });
  });

  it('is day in mid-afternoon (Asr-ish), with fraction between noon and Maghrib', () => {
    const asrish = sunPosition(new Date(2026, 11, 14, 14, 30), times);
    expect(asrish.phase).toBe('day');
    expect(asrish.fraction).toBeGreaterThan(0.5);
    expect(asrish.fraction).toBeLessThan(1);
    expect(asrish.fraction).toBeCloseTo((14 * 60 + 30 - 390) / (17 * 60 + 40 - 390), 5);
  });
});

describe('sunArcPoint', () => {
  it('puts the start and finish ends on the baseline, 34 pt in from each edge', () => {
    expect(sunArcPoint(0, 350)).toEqual({ x: SUN_ARC.inset, y: SUN_ARC.baseY });
    expect(sunArcPoint(1, 350).x).toBeCloseTo(350 - SUN_ARC.inset, 6);
    expect(sunArcPoint(1, 350).y).toBeCloseTo(SUN_ARC.baseY, 6);
  });

  it('puts the midpoint at the centre, at the top of the arc', () => {
    const top = sunArcPoint(0.5, 350);
    expect(top.x).toBeCloseTo(175, 6);
    expect(top.y).toBeCloseTo(SUN_ARC.apexY, 6);
  });

  it('places the frame’s current-prayer dot (fraction 0.78 on a 350 pt box) on the arc', () => {
    const point = sunArcPoint(0.78, 350);
    expect(point.x).toBeCloseTo(284, 0);
    expect(point.y).toBeCloseTo(53.4, 0);
  });

  it('clamps fractions outside 0 to 1', () => {
    expect(sunArcPoint(-1, 350)).toEqual(sunArcPoint(0, 350));
    expect(sunArcPoint(3, 350)).toEqual(sunArcPoint(1, 350));
  });
});
