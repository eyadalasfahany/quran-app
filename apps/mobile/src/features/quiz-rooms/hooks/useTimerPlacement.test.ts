import { isRectInside } from './useTimerPlacement';

const VIEW = { x: 0, y: 100, width: 320, height: 500 };

describe('isRectInside', () => {
  it('is true for a ring wholly inside the viewport', () => {
    expect(isRectInside({ x: 100, y: 200, width: 104, height: 104 }, VIEW)).toBe(true);
  });

  it('is false when the ring starts above the viewport (scrolled past it)', () => {
    expect(isRectInside({ x: 100, y: 50, width: 104, height: 104 }, VIEW)).toBe(false);
  });

  it('is false when the ring ends below the viewport (a long question on a small window)', () => {
    expect(isRectInside({ x: 100, y: 540, width: 104, height: 104 }, VIEW)).toBe(false);
  });

  it('is false when the ring sits wider than the viewport (landscape split)', () => {
    expect(isRectInside({ x: -20, y: 200, width: 104, height: 104 }, VIEW)).toBe(false);
  });
});
