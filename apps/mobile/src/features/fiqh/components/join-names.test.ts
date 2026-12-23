// The list join for the opening line: one, two, and three or more names (ADR 0127).
import { joinNames } from './join-names';

// Stand-in strings with the same shape as the real keys; the real values are checked in FiqhOpeningLine.test.tsx.
const t = (key: string) => {
  if (key === 'fiqh.opening.listSeparator') {
    return ', ';
  }
  if (key === 'fiqh.opening.listLast') {
    return ' and ';
  }
  return key;
};

describe('joinNames', () => {
  it('returns one name as it is', () => {
    expect(joinNames(['Hanafi books'], t)).toBe('Hanafi books');
  });

  it('joins two names with the last-join word only', () => {
    expect(joinNames(['Hanafi books', 'fatwas'], t)).toBe('Hanafi books and fatwas');
  });

  it('joins three or more names with the separator, and the last-join word before the last name', () => {
    expect(joinNames(['A', 'B', 'C'], t)).toBe('A, B and C');
    expect(joinNames(['A', 'B', 'C', 'D', 'E'], t)).toBe('A, B, C, D and E');
  });

  it('returns an empty string for no names', () => {
    expect(joinNames([], t)).toBe('');
  });
});
