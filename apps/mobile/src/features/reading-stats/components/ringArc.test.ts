import { ringArcPath } from './ringArc';

const base = { cx: 36, cy: 36, radius: 31 };

describe('ringArcPath', () => {
  it('is empty when nothing is read', () => {
    expect(ringArcPath({ ...base, fraction: 0, clockwise: true })).toBeNull();
  });

  it('starts at twelve o’clock and runs clockwise in LTR', () => {
    // A quarter turn ends at three o'clock: x = cx + r, y = cy.
    expect(ringArcPath({ ...base, fraction: 0.25, clockwise: true })).toBe('M36 5 A31 31 0 0 1 67 36');
  });

  it('runs counter-clockwise in RTL', () => {
    expect(ringArcPath({ ...base, fraction: 0.25, clockwise: false })).toBe('M36 5 A31 31 0 0 0 5 36');
  });

  it('uses the large-arc flag past half a turn', () => {
    expect(ringArcPath({ ...base, fraction: 0.6, clockwise: true })).toContain('A31 31 0 1 1');
    expect(ringArcPath({ ...base, fraction: 0.4, clockwise: true })).toContain('A31 31 0 0 1');
  });

  it('draws a full ring from two arcs at one turn', () => {
    const path = ringArcPath({ ...base, fraction: 1, clockwise: true });

    expect(path).toBe('M36 5 A31 31 0 1 1 36 67 A31 31 0 1 1 36 5');
  });

  it('clamps fractions above one to a full ring', () => {
    expect(ringArcPath({ ...base, fraction: 3, clockwise: true })).toBe(
      ringArcPath({ ...base, fraction: 1, clockwise: true }),
    );
  });
});
