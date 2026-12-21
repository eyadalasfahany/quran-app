import { shiftLocalDay, toHijri } from './hijri-date';
import { nextHijriAnniversary } from './next-hijri-anniversary';

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / DAY_MS);
}

describe('nextHijriAnniversary', () => {
  it('lands 354 or 355 days later on the same Hijri month and day', () => {
    const from = new Date(2026, 11, 21, 12, 0, 0, 0);
    const start = toHijri(from, 0);
    expect(start).not.toBeNull();
    const next = nextHijriAnniversary(from, 0);
    const landed = toHijri(next, 0);
    expect(landed?.month).toBe(start?.month);
    expect(landed?.day).toBe(start?.day);
    expect([354, 355]).toContain(daysBetween(from, next));
  });

  it('uses day 29 when the saved day is 30 and next year that month has 29 days', () => {
    let found: Date | null = null;
    const cursor = new Date(2024, 0, 1, 12, 0, 0, 0);
    for (let i = 0; i < 800 && found === null; i += 1) {
      const hijri = toHijri(cursor, 0);
      if (hijri?.day === 30) {
        const next = nextHijriAnniversary(cursor, 0);
        const landed = toHijri(next, 0);
        if (landed?.day === 29 && landed.month === hijri.month) {
          found = cursor;
          expect(landed.year).toBe(hijri.year + 1);
        }
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    expect(found).not.toBeNull();
  });

  it('always returns a date 350–360 days after from', () => {
    const samples = [
      new Date(2025, 0, 15, 12),
      new Date(2026, 5, 1, 12),
      new Date(2026, 11, 21, 12),
      new Date(2027, 2, 10, 12),
    ];
    for (const from of samples) {
      const next = nextHijriAnniversary(from, 0);
      const days = daysBetween(from, next);
      expect(days).toBeGreaterThanOrEqual(350);
      expect(days).toBeLessThanOrEqual(360);
      expect(shiftLocalDay(from, days).getTime()).toBe(next.getTime());
    }
  });
});
