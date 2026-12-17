import { skyAsrBare, skyNight } from '../art/home-v2-art';

import { daySkyXml, NIGHT_ART, nightSkyXml, sunArcPoint, sunPosition, sunSkyLeft, SUN_ARC } from './sun-path';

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

  it("is night after midnight, before today's Fajr, from the previous Maghrib", () => {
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
  it('centres the 310 pt sky art in the path', () => {
    expect(sunSkyLeft(350)).toBe(20);
    expect(sunSkyLeft(310)).toBe(0);
  });

  it('puts the ends on the SVG baseline (frame dots at 34 / 316 on a 350 path)', () => {
    const start = sunArcPoint(0, 350);
    const end = sunArcPoint(1, 350);
    expect(start.x).toBeCloseTo(20 + SUN_ARC.endInset, 5);
    expect(end.x).toBeCloseTo(20 + SUN_ARC.artWidth - SUN_ARC.endInset, 5);
    expect(start.y).toBeCloseTo(end.y, 5);
    expect(start.y).toBeCloseTo(SUN_ARC.artTop + SUN_ARC.baseSvgY * (SUN_ARC.artHeight / SUN_ARC.viewBoxHeight), 5);
  });

  it('puts the midpoint on the SVG apex', () => {
    const top = sunArcPoint(0.5, 350);
    expect(top.x).toBeCloseTo(20 + SUN_ARC.centerSvgX, 5);
    expect(top.y).toBeCloseTo(SUN_ARC.artTop + SUN_ARC.apexSvgY * (SUN_ARC.artHeight / SUN_ARC.viewBoxHeight), 5);
  });

  it('places an afternoon fraction on the ellipse (on the stroke)', () => {
    const point = sunArcPoint(0.78, 350);
    const skyLeft = 20;
    const rx = SUN_ARC.centerSvgX - SUN_ARC.endInset;
    const ry = SUN_ARC.baseSvgY - SUN_ARC.apexSvgY;
    const angle = Math.PI * 0.78;
    expect(point.x).toBeCloseTo(skyLeft + SUN_ARC.centerSvgX - rx * Math.cos(angle), 5);
    expect(point.y).toBeCloseTo(
      SUN_ARC.artTop + (SUN_ARC.baseSvgY - ry * Math.sin(angle)) * (SUN_ARC.artHeight / SUN_ARC.viewBoxHeight),
      5,
    );
  });

  it('clamps fractions outside 0 to 1', () => {
    expect(sunArcPoint(-1, 350)).toEqual(sunArcPoint(0, 350));
    expect(sunArcPoint(3, 350)).toEqual(sunArcPoint(1, 350));
  });
});

describe('daySkyXml', () => {
  it('draws no elapsed stroke at sunrise and starts it at the start end of the art', () => {
    expect(daySkyXml(skyAsrBare, 0, true)).toBe(skyAsrBare);
    expect(daySkyXml(skyAsrBare, 0.5, true)).toContain('M296 150.386 A141 92 0 0 0 155.00 58.39');
    expect(daySkyXml(skyAsrBare, 0.5, false)).toContain('M14 150.386 A141 92 0 0 1 155.00 58.39');
  });

  it('keeps the bare art free of the baked sun, glow and elapsed stroke', () => {
    expect(skyAsrBare).not.toContain('id="Vector"');
    expect(skyAsrBare).not.toContain('Vector_3');
  });
});

describe('nightSkyXml', () => {
  it('removes the baked moon glow, ring, fixed stroke and split dotted arc', () => {
    const xml = nightSkyXml(skyNight, 0, true);
    for (const id of ['Vector_29', 'Vector_30', 'Vector_31', 'Vector_33']) {
      expect(skyNight).toContain(`id="${id}"`);
      expect(xml).not.toContain(`id="${id}"`);
    }
    expect(xml).toContain('id="Vector_32"');
    expect(xml).toContain('M14 155.955 A141 92 0 0 1 296 155.955');
    expect(xml).not.toContain('url(#elapsed)');
  });

  it('draws the elapsed stroke from the Maghrib end to «now» on the night baseline', () => {
    expect(nightSkyXml(skyNight, 0.5, true)).toContain('M296 155.955 A141 92 0 0 0 155.00 63.96');
    expect(nightSkyXml(skyNight, 0.5, false)).toContain('M14 155.955 A141 92 0 0 1 155.00 63.96');
  });

  it('places the night art so its baseline and apex meet the day arc points', () => {
    const scale = SUN_ARC.artHeight / SUN_ARC.viewBoxHeight;
    expect(NIGHT_ART.top + 155.955 * scale).toBeCloseTo(sunArcPoint(0, 350).y, 5);
    expect(NIGHT_ART.top + (155.955 - 92) * scale).toBeCloseTo(sunArcPoint(0.5, 350).y, 2);
  });
});
