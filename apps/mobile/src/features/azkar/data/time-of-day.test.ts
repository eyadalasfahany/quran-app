import { timeOfDayAzkarCategory } from './time-of-day';

const at = (hours: number, minutes = 0) => new Date(2026, 11, 17, hours, minutes);
const times = { fajr: at(5, 10), asr: at(14, 40) };

describe('timeOfDayAzkarCategory', () => {
  it('picks the morning Azkar from Fajr until Asr', () => {
    expect(timeOfDayAzkarCategory(at(5, 10), times)).toBe('morning');
    expect(timeOfDayAzkarCategory(at(14, 39), times)).toBe('morning');
  });

  it('picks the evening Azkar from Asr until the next Fajr', () => {
    expect(timeOfDayAzkarCategory(at(14, 40), times)).toBe('evening');
    expect(timeOfDayAzkarCategory(at(23, 0), times)).toBe('evening');
    expect(timeOfDayAzkarCategory(at(5, 9), times)).toBe('evening');
  });

  it('splits the day at 04:00 and 15:00 without prayer times', () => {
    expect(timeOfDayAzkarCategory(at(4, 0), null)).toBe('morning');
    expect(timeOfDayAzkarCategory(at(15, 0), null)).toBe('evening');
    expect(timeOfDayAzkarCategory(at(10, 0), { fajr: new Date(Number.NaN), asr: null })).toBe('morning');
  });
});
