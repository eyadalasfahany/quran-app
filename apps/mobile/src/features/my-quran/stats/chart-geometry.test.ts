import { axisTop, axisValues, axisWidth, barHeight, barWidth, indexAt, PLOT_HEIGHT } from './chart-geometry';

describe('axisTop', () => {
  it('tops out at the largest known value, rounded up', () => {
    expect(axisTop([8, null, 3])).toBe(8);
    expect(axisTop([7.2])).toBe(8);
  });

  it('is never below 2, so the axis labels stay distinct when every value is zero or one', () => {
    expect(axisTop([])).toBe(2);
    expect(axisTop([0, null])).toBe(2);
    expect(axisTop([1])).toBe(2);
  });
});

describe('axisValues', () => {
  it.each([1, 2, 3, 8, 9, 120000])('gives three distinct whole numbers for a top of %s (or its minimum)', (value) => {
    const top = axisTop([value]);
    const [first, half, zero] = axisValues(top);
    expect(new Set([first, half, zero]).size).toBe(3);
    expect(Number.isInteger(half)).toBe(true);
    expect(zero).toBe(0);
  });

  it('halves a large top rounded down', () => {
    expect(axisValues(120000)).toEqual([120000, 60000, 0]);
  });
});

describe('axisWidth', () => {
  it('is the frame\'s 26 pt for short labels', () => {
    expect(axisWidth(1)).toBe(26);
  });

  it('grows with a six-digit label so it is not clipped', () => {
    expect(axisWidth(6)).toBeGreaterThan(26);
    expect(axisWidth(6)).toBe(50);
  });
});

describe('barHeight', () => {
  it('draws the largest value to the plot height', () => {
    expect(barHeight(8, 8)).toBe(PLOT_HEIGHT);
  });

  it('draws nothing for unknown and zero values', () => {
    expect(barHeight(null, 8)).toBe(0);
    expect(barHeight(0, 8)).toBe(0);
  });

  it('draws at least 1 pt for a tiny positive value', () => {
    expect(barHeight(0.01, 1000)).toBe(1);
  });

  it('never grows past the plot', () => {
    expect(barHeight(50, 8)).toBe(PLOT_HEIGHT);
  });
});

describe('barWidth', () => {
  it('is 22 pt in a wide slot', () => {
    expect(barWidth(40)).toBe(22);
  });

  it('leaves a 2 pt gap in a dense slot', () => {
    expect(barWidth(10)).toBe(8);
  });

  it('never goes under 2 pt', () => {
    expect(barWidth(0)).toBe(2);
  });
});

describe('indexAt', () => {
  it('finds the bar under a touch in English, from the left', () => {
    expect(indexAt(5, 70, 7, false)).toBe(0);
    expect(indexAt(65, 70, 7, false)).toBe(6);
  });

  it('runs from the right in Arabic: the leftmost slot is the last bar', () => {
    expect(indexAt(5, 70, 7, true)).toBe(6);
    expect(indexAt(65, 70, 7, true)).toBe(0);
  });

  it('clamps a touch past either edge to the nearest bar', () => {
    expect(indexAt(-20, 70, 7, false)).toBe(0);
    expect(indexAt(500, 70, 7, false)).toBe(6);
  });

  it('returns the first bar before the chart is measured', () => {
    expect(indexAt(10, 0, 7, false)).toBe(0);
  });
});
