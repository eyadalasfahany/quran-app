import { GUIDE_STEPS } from './steps';
import { nextAction, nextPosition, parsePrayerGuidePosition, previousPosition } from './navigation';

const WUDU_LAST = GUIDE_STEPS.wudu.length - 1;
const SALAH_LAST = GUIDE_STEPS.salah.length - 1;

describe('guide navigation', () => {
  it('has ten wudu steps and seventeen salah steps', () => {
    expect(GUIDE_STEPS.wudu).toHaveLength(10);
    expect(GUIDE_STEPS.salah).toHaveLength(17);
  });

  it('has no previous step on the first wudu step', () => {
    expect(previousPosition({ part: 'wudu', index: 0 })).toBeNull();
  });

  it('moves one step inside a part', () => {
    expect(nextPosition({ part: 'wudu', index: 2 })).toEqual({ part: 'wudu', index: 3 });
    expect(previousPosition({ part: 'salah', index: 5 })).toEqual({ part: 'salah', index: 4 });
  });

  it('carries the last wudu step into salah step 0, both ways', () => {
    expect(nextPosition({ part: 'wudu', index: WUDU_LAST })).toEqual({ part: 'salah', index: 0 });
    expect(previousPosition({ part: 'salah', index: 0 })).toEqual({ part: 'wudu', index: WUDU_LAST });
  });

  it('ends after the last salah step', () => {
    expect(nextPosition({ part: 'salah', index: SALAH_LAST })).toBeNull();
  });

  it('does not chain into fiqh from the last salah step', () => {
    expect(nextPosition({ part: 'salah', index: SALAH_LAST })).toBeNull();
    expect(nextPosition({ part: 'fiqh', index: 0 })).toBeNull();
    expect(previousPosition({ part: 'fiqh', index: 0 })).toBeNull();
  });

  it('moves through fiqh topics and ends after the last one', () => {
    expect(nextPosition({ part: 'fiqh', index: 0 }, 9)).toEqual({ part: 'fiqh', index: 1 });
    expect(previousPosition({ part: 'fiqh', index: 3 })).toEqual({ part: 'fiqh', index: 2 });
    expect(nextPosition({ part: 'fiqh', index: 8 }, 9)).toBeNull();
    expect(nextAction({ part: 'fiqh', index: 0 }, 9)).toBe('nextTopic');
    expect(nextAction({ part: 'fiqh', index: 8 }, 9)).toBe('finish');
    expect(nextAction({ part: 'fiqh', index: 0 }, 0)).toBe('finish');
  });

  it('names the primary action by position', () => {
    expect(nextAction({ part: 'wudu', index: 0 })).toBe('next');
    expect(nextAction({ part: 'wudu', index: WUDU_LAST })).toBe('toSalah');
    expect(nextAction({ part: 'salah', index: 3 })).toBe('next');
    expect(nextAction({ part: 'salah', index: SALAH_LAST })).toBe('finish');
  });

  it('moves inside النوافل and ends after its last step, without chaining to or from salah', () => {
    expect(GUIDE_STEPS.nafl.map((step) => step.id)).toEqual(['istikhara', 'hajah']);
    expect(nextPosition({ part: 'nafl', index: 0 })).toEqual({ part: 'nafl', index: 1 });
    expect(previousPosition({ part: 'nafl', index: 1 })).toEqual({ part: 'nafl', index: 0 });
    expect(previousPosition({ part: 'nafl', index: 0 })).toBeNull();
    expect(nextPosition({ part: 'nafl', index: 1 })).toBeNull();
    expect(nextAction({ part: 'nafl', index: 0 })).toBe('next');
    expect(nextAction({ part: 'nafl', index: 1 })).toBe('finish');
  });
});

describe('parsePrayerGuidePosition (ADR 0159 §6)', () => {
  it('opens the part at the step named in the link', () => {
    const salah = GUIDE_STEPS.salah;
    const second = salah[1]?.id ?? '';
    expect(parsePrayerGuidePosition('salah', second)).toEqual({ part: 'salah', index: 1 });
  });

  it('opens the part at its first step when the step is missing or unknown', () => {
    expect(parsePrayerGuidePosition('wudu')).toEqual({ part: 'wudu', index: 0 });
    expect(parsePrayerGuidePosition('wudu', 'no-such-step')).toEqual({ part: 'wudu', index: 0 });
  });

  it('ignores a bad part, and reads the first value of an array', () => {
    expect(parsePrayerGuidePosition('mosque')).toBeNull();
    expect(parsePrayerGuidePosition(undefined)).toBeNull();
    expect(parsePrayerGuidePosition(['nafl', 'salah'])).toEqual({ part: 'nafl', index: 0 });
    expect(parsePrayerGuidePosition('fiqh', 'anything')).toEqual({ part: 'fiqh', index: 0 });
  });
});
