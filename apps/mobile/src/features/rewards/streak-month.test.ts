import { creditedDays, localDay, monthCells, monthTitleOf, recentDayStates } from './streak-month';

describe('monthCells', () => {
  it('starts the grid on Saturday in Arabic (weekStart 6) and pads to whole weeks', () => {
    // 1 Dec 2026 is a Tuesday. Saturday-first: Sat, Sun, Mon are blank, so Tuesday is the fourth cell.
    const cells = monthCells(2026, 12, 6, new Map(), '2026-12-22');
    expect(cells.slice(0, 3).every((cell) => cell.kind === 'blank')).toBe(true);
    expect(cells[3]).toMatchObject({ kind: 'day', date: '2026-12-01', day: 1 });
    expect(cells.length % 7).toBe(0);
    expect(cells.filter((cell) => cell.kind === 'day')).toHaveLength(31);
  });

  it('starts on Sunday in English (weekStart 0)', () => {
    const cells = monthCells(2026, 12, 0, new Map(), '2026-12-22');
    expect(cells[2]).toMatchObject({ kind: 'day', day: 1 });
  });

  it('gives each day its state and marks days after today as future', () => {
    const states = new Map([['2026-12-05', 'read' as const]]);
    const cells = monthCells(2026, 12, 0, states, '2026-12-22');
    const day5 = cells.find((cell) => cell.kind === 'day' && cell.day === 5);
    const day30 = cells.find((cell) => cell.kind === 'day' && cell.day === 30);
    expect(day5).toMatchObject({ state: 'read', future: false });
    expect(day30).toMatchObject({ state: 'none', future: true });
  });

  it('keeps a leap February at 29 days', () => {
    const cells = monthCells(2028, 2, 0, new Map(), '2028-03-01');
    expect(cells.filter((cell) => cell.kind === 'day')).toHaveLength(29);
  });
});

describe('recentDayStates', () => {
  it('returns seven states ending today, oldest first, with none for missing days', () => {
    const states = new Map([
      ['2026-12-22', 'read' as const],
      ['2026-12-20', 'paused' as const],
    ]);
    expect(recentDayStates(states, '2026-12-22')).toEqual(['none', 'none', 'none', 'none', 'paused', 'none', 'read']);
  });

  it('crosses a month boundary by date, not by position in a grid', () => {
    const states = new Map([['2026-11-29', 'missed' as const]]);
    expect(recentDayStates(states, '2026-12-02')[3]).toBe('missed');
  });
});

describe('localDay and creditedDays', () => {
  it('formats the local day with a zero-padded month and day', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });

  it('keeps only the read and made-up days', () => {
    const states = new Map([
      ['2026-12-01', 'read' as const],
      ['2026-12-02', 'makeup' as const],
      ['2026-12-03', 'paused' as const],
    ]);
    expect(creditedDays(states)).toEqual(['2026-12-01', '2026-12-02']);
  });
});

describe('monthTitleOf', () => {
  it('names the month in Arabic with the year in the given digits', () => {
    const arabicDigits = (value: number) => String(value).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)] ?? digit);
    expect(monthTitleOf(2026, 12, 'ar', arabicDigits)).toBe('ديسمبر ٢٠٢٦');
  });

  it('names the month in English', () => {
    expect(monthTitleOf(2026, 12, 'en', String)).toBe('December 2026');
  });
});
