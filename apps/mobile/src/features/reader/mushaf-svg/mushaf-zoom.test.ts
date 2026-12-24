import { clampMushafZoom, effectiveZoom, minMushafZoom, pinchMushafZoom, stepMushafZoom, zoomAvailable } from './mushaf-zoom';

describe('clampMushafZoom (settings)', () => {
  it('reads a missing or non-numeric value as 1', () => {
    expect(clampMushafZoom(undefined)).toBe(1);
    expect(clampMushafZoom(null)).toBe(1);
    expect(clampMushafZoom('1.5')).toBe(1);
    expect(clampMushafZoom(Number.NaN)).toBe(1);
  });

  it('snaps to 25% steps', () => {
    expect(clampMushafZoom(1.37)).toBe(1.25);
    expect(clampMushafZoom(1.4)).toBe(1.5);
    expect(clampMushafZoom(1.75)).toBe(1.75);
  });

  it('clamps to [1, 3]', () => {
    expect(clampMushafZoom(4)).toBe(3);
    expect(clampMushafZoom(0.4)).toBe(0.5);
    expect(clampMushafZoom(-4)).toBe(0.5);
  });
});

describe('pinchMushafZoom', () => {
  it('multiplies the start by the pinch and snaps', () => {
    expect(pinchMushafZoom(1, 1.3, 1)).toBe(1.25);
    expect(pinchMushafZoom(1.5, 1.2, 1)).toBe(1.75);
  });

  it('holds at the limits', () => {
    expect(pinchMushafZoom(1, 0.4, 1)).toBe(1);
    expect(pinchMushafZoom(2, 3, 1)).toBe(3);
  });
});

describe('stepMushafZoom', () => {
  it('steps by 25% each way and stops at the limits', () => {
    expect(stepMushafZoom(1, 1)).toBe(1.25);
    expect(stepMushafZoom(1.25, -1)).toBe(1);
    expect(stepMushafZoom(0.5, -1)).toBe(0.5);
    expect(stepMushafZoom(2, 1)).toBe(2.25);
    expect(stepMushafZoom(3, 1)).toBe(3);
  });
});

describe('zoomAvailable', () => {
  it('needs both word boxes and contours', () => {
    expect(zoomAvailable({ hasWordBoxes: true, hasWordContours: true })).toBe(true);
    expect(zoomAvailable({ hasWordBoxes: true, hasWordContours: false })).toBe(false);
    expect(zoomAvailable({ hasWordBoxes: false, hasWordContours: true })).toBe(false);
    expect(zoomAvailable(null)).toBe(false);
  });
});

describe('effectiveZoom', () => {
  it('keeps the stored zoom when available and draws 100% when not', () => {
    expect(effectiveZoom(1.5, true, 1)).toBe(1.5);
    expect(effectiveZoom(1.5, false, 1)).toBe(1);
  });
});

describe('zooming out (ADR 0145)', () => {
  it.each([
    ['an iPad in landscape', { height: 834, width: 1194 }, 0.5],
    ['an iPad in portrait', { height: 1194, width: 834 }, 0.5],
    ['a landscape phone', { height: 402, width: 874 }, 0.5],
    ['a portrait phone, where the page already fits', { height: 844, width: 390 }, 1],
  ])('allows %s', (_name, window, min) => {
    expect(minMushafZoom(window)).toBe(min);
  });

  it('pinches and draws no smaller than the smallest zoom of the window', () => {
    expect(pinchMushafZoom(1, 0.4, 0.5)).toBe(0.5);
    expect(pinchMushafZoom(1, 0.75, 0.5)).toBe(0.75);
    expect(effectiveZoom(0.5, true, 0.5)).toBe(0.5);
    expect(effectiveZoom(0.5, true, 1)).toBe(1);
    expect(effectiveZoom(0.5, false, 0.5)).toBe(1);
  });
});
