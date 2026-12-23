import { dayLabelKey, legendStates } from './day-labels';

describe('dayLabelKey', () => {
  it('names reading days with the reading words', () => {
    expect(dayLabelKey('reading', 'read')).toBe('rewards.day.read');
    expect(dayLabelKey('reading', 'makeup')).toBe('rewards.day.makeup');
    expect(dayLabelKey('reading', 'missed')).toBe('rewards.day.missed');
  });

  it('names Azkar days with «أتممت» and «لم تتم», never the reading words', () => {
    expect(dayLabelKey('azkar', 'read')).toBe('rewards.day.done');
    expect(dayLabelKey('azkar', 'missed')).toBe('rewards.day.notDone');
  });

  it('has no name for a day with no state, so it is never announced as missed', () => {
    expect(dayLabelKey('reading', 'none')).toBeNull();
    expect(dayLabelKey('azkar', 'none')).toBeNull();
  });
});

describe('legendStates', () => {
  it('lists the made-up day only for reading', () => {
    expect(legendStates('reading')).toContain('makeup');
    expect(legendStates('azkar')).not.toContain('makeup');
  });
});
