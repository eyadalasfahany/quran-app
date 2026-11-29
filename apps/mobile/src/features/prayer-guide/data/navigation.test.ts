import { GUIDE_STEPS } from './steps';
import { nextAction, nextPosition, previousPosition } from './navigation';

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

  it('names the primary action by position', () => {
    expect(nextAction({ part: 'wudu', index: 0 })).toBe('next');
    expect(nextAction({ part: 'wudu', index: WUDU_LAST })).toBe('toSalah');
    expect(nextAction({ part: 'salah', index: 3 })).toBe('next');
    expect(nextAction({ part: 'salah', index: SALAH_LAST })).toBe('finish');
  });
});
