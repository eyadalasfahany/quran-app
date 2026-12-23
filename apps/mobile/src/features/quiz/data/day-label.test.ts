import { dayKindOf, answerDayLabel } from './day-label';

const noon = (year: number, month: number, day: number) => new Date(year, month, day, 12, 0, 0).getTime();

describe('dayKindOf', () => {
  const now = noon(2026, 11, 23);

  it('is today for an answer on the same local day', () => {
    expect(dayKindOf(noon(2026, 11, 23), now)).toBe('today');
  });

  it('is yesterday for the day before, across a month boundary', () => {
    expect(dayKindOf(noon(2026, 11, 22), now)).toBe('yesterday');
    expect(dayKindOf(noon(2026, 10, 30), noon(2026, 10, 31))).toBe('yesterday');
  });

  it('is earlier for anything older', () => {
    expect(dayKindOf(noon(2026, 11, 21), now)).toBe('earlier');
  });
});

describe('answerDayLabel', () => {
  const now = noon(2026, 11, 23);
  const t = ((key: string) => key) as never;

  it('uses the today and yesterday words', () => {
    expect(answerDayLabel(t, noon(2026, 11, 23), now, 'ar')).toBe('quiz.answers.today');
    expect(answerDayLabel(t, noon(2026, 11, 22), now, 'ar')).toBe('quiz.answers.yesterday');
  });

  it('uses the Hijri date for an earlier day', () => {
    expect(answerDayLabel(t, noon(2026, 11, 10), now, 'ar')).toMatch(/\S/);
    expect(answerDayLabel(t, noon(2026, 11, 10), now, 'ar')).not.toContain('quiz.answers');
  });
});
