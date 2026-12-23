import {
  sibhaBeadCount,
  sibhaFilledBeads,
  sibhaLap,
  sibhaRingSize,
  sibhaString,
  sibhaStringSpacing,
  SIBHA_BEAD_COUNT,
  SIBHA_RING_MIN,
  SIBHA_RING_SIZE,
} from './ring-layout';

describe('sibhaBeadCount', () => {
  it.each([
    [33, 33],
    [99, 99],
    [100, 100],
    [7, 7],
    [null, 33],
    [101, 100],
    [1000, 100],
  ])('a target of %s puts %s beads on the string', (target, beads) => {
    expect(sibhaBeadCount(target)).toBe(beads);
  });
});

describe('sibhaString', () => {
  it('makes one lap one round: the round is the target, or 33 without one', () => {
    expect(sibhaString(null)).toEqual({ beads: 33, round: 33 });
    expect(sibhaString(99)).toEqual({ beads: 99, round: 99 });
    expect(sibhaString(1000)).toEqual({ beads: 100, round: 1000 });
  });

  it('shares a long round out over its 100 beads', () => {
    expect(sibhaFilledBeads(1, 100, 1000)).toBe(1);
    expect(sibhaFilledBeads(10, 100, 1000)).toBe(1);
    expect(sibhaFilledBeads(11, 100, 1000)).toBe(2);
    expect(sibhaFilledBeads(1000, 100, 1000)).toBe(100);
    expect(sibhaFilledBeads(1001, 100, 1000)).toBe(1);
  });
});

describe('sibhaLap', () => {
  it.each([
    [0, 33, 0],
    [33, 33, 0],
    [34, 33, 1],
    [1000, 1000, 0],
    [1001, 1000, 1],
  ])('count %i on a %i round is in lap %i', (count, round, lap) => {
    expect(sibhaLap(count, round)).toBe(lap);
  });
});

describe('sibhaStringSpacing', () => {
  it('reproduces Figma\'s 33-bead string: a 9.84° step, a 15° gap and 11 pt beads', () => {
    const { gap, radius, step } = sibhaStringSpacing(33);
    expect(step).toBeCloseTo(315 / 32, 6);
    expect(gap).toBeCloseTo(15, 6);
    expect(radius).toBe(11);
  });

  it.each([7, 33, 99, 100])('fills the 330° beside the imam exactly with %i beads and the gap', (beads) => {
    const { gap, step } = sibhaStringSpacing(beads);
    expect((beads - 1) * step + gap).toBeCloseTo(330, 6);
  });

  it('shrinks the beads for a longer string so they still sit side by side, and never grows them past 11', () => {
    expect(sibhaStringSpacing(100).radius).toBeLessThan(4);
    expect(sibhaStringSpacing(7).radius).toBe(11);
  });
});

describe('sibhaRingSize', () => {
  it('draws the 300 frame size when the space allows it', () => {
    expect(sibhaRingSize(360)).toBe(SIBHA_RING_SIZE);
    expect(sibhaRingSize(300)).toBe(300);
  });

  it('shrinks to the space below 300', () => {
    expect(sibhaRingSize(230)).toBe(230);
    expect(sibhaRingSize(201.6)).toBe(202);
  });

  it('never draws under the 160 minimum', () => {
    expect(sibhaRingSize(120)).toBe(SIBHA_RING_MIN);
  });

  it('draws the frame size before the first layout', () => {
    expect(sibhaRingSize(0)).toBe(SIBHA_RING_SIZE);
  });
});

describe('sibhaFilledBeads on a longer string', () => {
  it('runs one lap per round of the target', () => {
    expect(sibhaFilledBeads(40, 100)).toBe(40);
    expect(sibhaFilledBeads(100, 100)).toBe(100);
    expect(sibhaFilledBeads(101, 100)).toBe(1);
  });
});

describe('sibhaFilledBeads', () => {
  it.each([
    [0, 0],
    [1, 1],
    [7, 7],
    [33, 33],
    [34, 1],
    [66, 33],
    [67, 1],
  ])('fills %i beads of the string at count %i', (count, filled) => {
    expect(sibhaFilledBeads(count)).toBe(filled);
  });

  it('keeps every filled bead within the string of 33', () => {
    for (let count = 1; count <= 200; count += 1) {
      const filled = sibhaFilledBeads(count);
      expect(filled).toBeGreaterThanOrEqual(1);
      expect(filled).toBeLessThanOrEqual(SIBHA_BEAD_COUNT);
    }
  });
});
