import { firstDayOfWeek } from './week-start';

const RealLocale = Intl.Locale;

// Intl.Locale is read-only in the typings, so the test swaps it through defineProperty.
function setIntlLocale(value: unknown) {
  Object.defineProperty(Intl, 'Locale', { configurable: true, writable: true, value });
}

afterEach(() => {
  setIntlLocale(RealLocale);
});

describe('firstDayOfWeek', () => {
  it('converts the locale week data (1 = Monday … 7 = Sunday) to 0 = Sunday … 6 = Saturday', () => {
    class FakeLocale {
      getWeekInfo() {
        return { firstDay: 6 }; // Saturday
      }
    }
    setIntlLocale(FakeLocale);
    expect(firstDayOfWeek('xx-XX')).toBe(6);

    class SundayLocale {
      getWeekInfo() {
        return { firstDay: 7 }; // Sunday
      }
    }
    setIntlLocale(SundayLocale);
    expect(firstDayOfWeek('xx-XX')).toBe(0);
  });

  it('reads the weekInfo property when getWeekInfo is missing', () => {
    class PropertyLocale {
      weekInfo = { firstDay: 1 }; // Monday
    }
    setIntlLocale(PropertyLocale);
    expect(firstDayOfWeek('xx-XX')).toBe(1);
  });

  it('uses the real locale data when available: German starts on Monday', () => {
    expect(firstDayOfWeek('de-DE')).toBe(1);
  });

  it('falls back to Saturday for Arabic when Intl.Locale throws', () => {
    setIntlLocale(class {
      constructor() {
        throw new Error('unsupported');
      }
    });
    expect(firstDayOfWeek('ar')).toBe(6);
    expect(firstDayOfWeek('ar-SA')).toBe(6);
  });

  it('falls back to Sunday for other languages when Intl.Locale throws', () => {
    setIntlLocale(class {
      constructor() {
        throw new Error('unsupported');
      }
    });
    expect(firstDayOfWeek('en-US')).toBe(0);
    expect(firstDayOfWeek('de-DE')).toBe(0);
  });

  it('falls back when the locale has no week data', () => {
    class NoInfoLocale {}
    setIntlLocale(NoInfoLocale);
    expect(firstDayOfWeek('ar')).toBe(6);
    expect(firstDayOfWeek('en')).toBe(0);
  });
});
