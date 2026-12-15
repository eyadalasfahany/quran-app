import { timelineElapsedIndex, timelineStates } from './timeline-state';

const at = (hour: number, minute = 0) => new Date(2026, 11, 14, hour, minute);
const dayTimes = [at(5, 2), at(11, 54), at(15, 12), at(17, 38), at(19, 0)];

describe('timelineStates', () => {
  it('marks the prayers before now done, the next one next and the rest later', () => {
    expect(timelineStates(dayTimes, at(13, 52))).toEqual(['done', 'done', 'next', 'later', 'later']);
  });

  it('treats a prayer at the exact moment as done', () => {
    expect(timelineStates(dayTimes, at(15, 12))).toEqual(['done', 'done', 'done', 'next', 'later']);
  });

  it('has no next prayer after Isha', () => {
    expect(timelineStates(dayTimes, at(23, 0))).toEqual(['done', 'done', 'done', 'done', 'done']);
  });

  it('has the next prayer first before Fajr', () => {
    expect(timelineStates(dayTimes, at(1, 0))).toEqual(['next', 'later', 'later', 'later', 'later']);
  });
});

describe('timelineElapsedIndex', () => {
  it('is the last done prayer, or zero before any is done', () => {
    expect(timelineElapsedIndex(['done', 'done', 'next', 'later', 'later'])).toBe(1);
    expect(timelineElapsedIndex(['next', 'later', 'later', 'later', 'later'])).toBe(0);
    expect(timelineElapsedIndex(['done', 'done', 'done', 'done', 'done'])).toBe(4);
  });
});
