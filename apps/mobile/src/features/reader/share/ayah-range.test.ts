import {
  MAX_SHARE_AYAT,
  canStep,
  endLimit,
  initialRange,
  maxEnd,
  stepEnd,
  stepStart,
} from './ayah-range';

// Al-Fatiha has 7 ayat and Al-Baqarah 286. The surah end, the 10-ayah cap and the fit limit are the edges these tests walk.
const LONG_SURAH = 286;

describe('ayah range', () => {
  it('starts on one ayah', () => {
    expect(MAX_SHARE_AYAT).toBe(10);
    expect(initialRange(5)).toEqual({ start: 5, end: 5 });
  });

  describe('maxEnd', () => {
    it('is start + 9 when nothing else limits it', () => {
      expect(maxEnd(1, LONG_SURAH, null)).toBe(10);
      expect(maxEnd(20, LONG_SURAH, null)).toBe(29);
    });

    it('stops at the last ayah of the surah', () => {
      expect(maxEnd(3, 7, null)).toBe(7);
      expect(maxEnd(280, LONG_SURAH, null)).toBe(LONG_SURAH);
    });

    it('stops at the fit limit', () => {
      expect(maxEnd(1, LONG_SURAH, 5)).toBe(5);
    });

    it('is never below start, even when the fit limit is lower', () => {
      expect(maxEnd(3, LONG_SURAH, 1)).toBe(3);
      expect(maxEnd(3, LONG_SURAH, 0)).toBe(3);
    });
  });

  describe('stepStart', () => {
    it('moves start by one ayah', () => {
      expect(stepStart({ start: 2, end: 2 }, 1, 7)).toEqual({ start: 3, end: 3 });
      expect(stepStart({ start: 2, end: 4 }, -1, 7)).toEqual({ start: 1, end: 4 });
    });

    it('clamps start to 1 and to the surah length', () => {
      expect(stepStart({ start: 1, end: 1 }, -1, 7)).toEqual({ start: 1, end: 1 });
      expect(stepStart({ start: 7, end: 7 }, 1, 7)).toEqual({ start: 7, end: 7 });
    });

    it('pushes end up to start when start passes it', () => {
      expect(stepStart({ start: 3, end: 3 }, 1, LONG_SURAH)).toEqual({ start: 4, end: 4 });
      expect(stepStart({ start: 3, end: 4 }, 1, LONG_SURAH)).toEqual({ start: 4, end: 4 });
    });

    it('leaves end alone when start moves without passing it', () => {
      expect(stepStart({ start: 2, end: 5 }, 1, LONG_SURAH)).toEqual({ start: 3, end: 5 });
    });

    it('pulls end down to start + 9 when the range is already 10 ayat', () => {
      expect(stepStart({ start: 5, end: 14 }, -1, LONG_SURAH)).toEqual({ start: 4, end: 13 });
    });
  });

  describe('stepEnd', () => {
    it('moves end by one ayah', () => {
      expect(stepEnd({ start: 1, end: 1 }, 1, LONG_SURAH, null)).toEqual({ start: 1, end: 2 });
      expect(stepEnd({ start: 1, end: 3 }, -1, LONG_SURAH, null)).toEqual({ start: 1, end: 2 });
    });

    it('never goes below start', () => {
      expect(stepEnd({ start: 4, end: 4 }, -1, LONG_SURAH, null)).toEqual({ start: 4, end: 4 });
    });

    it('stops at 10 ayat', () => {
      expect(stepEnd({ start: 1, end: 10 }, 1, LONG_SURAH, null)).toEqual({ start: 1, end: 10 });
    });

    it('stops at the surah end', () => {
      expect(stepEnd({ start: 1, end: 7 }, 1, 7, null)).toEqual({ start: 1, end: 7 });
    });

    it('stops at the fit limit', () => {
      expect(stepEnd({ start: 1, end: 3 }, 1, LONG_SURAH, 3)).toEqual({ start: 1, end: 3 });
      expect(stepEnd({ start: 1, end: 2 }, 1, LONG_SURAH, 3)).toEqual({ start: 1, end: 3 });
    });
  });

  describe('canStep', () => {
    it('reports every direction at the start of a surah', () => {
      expect(canStep({ start: 1, end: 1 }, 7, null)).toEqual({ startDown: false, startUp: true, endDown: false, endUp: true });
    });

    it('reports nothing up at the end of a surah', () => {
      expect(canStep({ start: 7, end: 7 }, 7, null)).toEqual({ startDown: true, startUp: false, endDown: false, endUp: false });
    });

    it('reports end down when the range has more than one ayah', () => {
      expect(canStep({ start: 2, end: 4 }, LONG_SURAH, null).endDown).toBe(true);
    });

    it('reports end up false at the 10-ayah cap', () => {
      expect(canStep({ start: 1, end: 10 }, LONG_SURAH, null).endUp).toBe(false);
    });

    it('reports end up false at the fit limit', () => {
      expect(canStep({ start: 1, end: 3 }, LONG_SURAH, 3).endUp).toBe(false);
    });
  });

  describe('endLimit', () => {
    it("is 'count' at 10 ayat", () => {
      expect(endLimit({ start: 1, end: 10 }, LONG_SURAH, null)).toBe('count');
    });

    it("is 'fit' at the fit limit", () => {
      expect(endLimit({ start: 1, end: 3 }, LONG_SURAH, 3)).toBe('fit');
    });

    it('is null when end can still grow', () => {
      expect(endLimit({ start: 1, end: 2 }, LONG_SURAH, null)).toBeNull();
      expect(endLimit({ start: 1, end: 5 }, LONG_SURAH, 9)).toBeNull();
    });

    it('is null at the surah end, even at 10 ayat or the fit limit', () => {
      expect(endLimit({ start: 1, end: 7 }, 7, null)).toBeNull();
      expect(endLimit({ start: 1, end: 7 }, 7, 3)).toBeNull();
    });
  });
});
