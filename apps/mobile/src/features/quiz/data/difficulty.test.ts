import { bandOf, difficultyAt, nextDifficultyStart } from './difficulty';

describe('difficultyAt', () => {
  it('is easy for 1 to 10, medium for 11 to 25, hard from 26', () => {
    expect(difficultyAt(1)).toBe(1);
    expect(difficultyAt(10)).toBe(1);
    expect(difficultyAt(11)).toBe(2);
    expect(difficultyAt(25)).toBe(2);
    expect(difficultyAt(26)).toBe(3);
    expect(difficultyAt(400)).toBe(3);
  });
});

describe('nextDifficultyStart', () => {
  it('gives the next change, and null on the hard questions', () => {
    expect(nextDifficultyStart(1)).toBe(11);
    expect(nextDifficultyStart(10)).toBe(11);
    expect(nextDifficultyStart(11)).toBe(26);
    expect(nextDifficultyStart(25)).toBe(26);
    expect(nextDifficultyStart(26)).toBeNull();
  });
});

describe('bandOf', () => {
  it('gives the band of each number, open-ended for the hard questions', () => {
    expect(bandOf(3)).toEqual({ start: 1, end: 10 });
    expect(bandOf(10)).toEqual({ start: 1, end: 10 });
    expect(bandOf(11)).toEqual({ start: 11, end: 25 });
    expect(bandOf(25)).toEqual({ start: 11, end: 25 });
    expect(bandOf(30)).toEqual({ start: 26, end: null });
  });
});
