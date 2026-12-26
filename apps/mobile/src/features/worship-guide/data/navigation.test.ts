import { worshipBookRoute, nextAction, nextIndex, previousIndex } from './navigation';
import { WORSHIP_STEPS } from './steps';

describe('worship guide navigation', () => {
  it('has no previous step on the first one, and steps back otherwise', () => {
    expect(previousIndex(0)).toBeNull();
    expect(previousIndex(1)).toBe(0);
    expect(previousIndex(4)).toBe(3);
  });

  it('steps forward through every tab and ends on the last step', () => {
    for (const tab of ['hajj', 'umrah', 'siyam'] as const) {
      const last = WORSHIP_STEPS[tab].length - 1;
      expect(nextIndex(tab, 0)).toBe(1);
      expect(nextIndex(tab, last - 1)).toBe(last);
      expect(nextIndex(tab, last)).toBeNull();
    }
  });

  it('labels every step next except the last, which finishes', () => {
    for (const tab of ['hajj', 'umrah', 'siyam'] as const) {
      const last = WORSHIP_STEPS[tab].length - 1;
      expect(nextAction(tab, 0)).toBe('next');
      expect(nextAction(tab, last - 1)).toBe('next');
      expect(nextAction(tab, last)).toBe('finish');
    }
  });
});

describe('worshipBookRoute', () => {
  it('opens a booklet, or one of its chapters by index', () => {
    expect(worshipBookRoute('tahqiq')).toBe('/worship-guide/book/tahqiq');
    expect(worshipBookRoute('tahqiq', 4)).toBe('/worship-guide/book/tahqiq/4');
  });
});
