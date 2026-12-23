import fs from 'node:fs';
import path from 'node:path';

import { canCelebrate } from './celebration-routes';

const APP_DIR = path.resolve(__dirname, '../../../app');

/** Every route file under app/, as the segments `useSegments` reports for it (groups kept, `index` dropped). */
function routeSegments(dir: string, prefix: string[] = []): string[][] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return routeSegments(full, [...prefix, entry.name]);
    }
    const name = entry.name.replace(/\.tsx?$/, '');
    if (name.startsWith('_')) {
      return [];
    }
    return [name === 'index' ? prefix : [...prefix, name]];
  });
}

const CALM = new Set(['(main)/(home)', '(main)/(mushaf)', 'azkar', 'hadith', 'duas', '(main)/(my-quran)', '(main)/(menu)', 'rewards', 'khatma', 'discover', 'quiz']);

describe('canCelebrate', () => {
  it('opens on the Home, My Quran and menu tabs, the rewards screen, the khatma list and Discover', () => {
    expect(canCelebrate(['(main)', '(home)'])).toBe(true);
    expect(canCelebrate(['(main)', '(my-quran)'])).toBe(true);
    expect(canCelebrate(['(main)', '(menu)'])).toBe(true);
    expect(canCelebrate(['rewards'])).toBe(true);
    expect(canCelebrate(['khatma'])).toBe(true);
    expect(canCelebrate(['discover'])).toBe(true);
  });

  it('opens on the lists a reader comes back to after reading', () => {
    expect(canCelebrate(['(main)', '(mushaf)'])).toBe(true);
    expect(canCelebrate(['azkar'])).toBe(true);
    expect(canCelebrate(['hadith'])).toBe(true);
    expect(canCelebrate(['duas'])).toBe(true);
  });

  it('never opens in the reader, the player, an Azkar session, the misbaha, a hadith or a dua', () => {
    expect(canCelebrate(['read', '[verseKey]'])).toBe(false);
    expect(canCelebrate(['player'])).toBe(false);
    expect(canCelebrate(['azkar', 'read', '[categoryId]'])).toBe(false);
    expect(canCelebrate(['sibha'])).toBe(false);
    expect(canCelebrate(['hadith', '[collection]', 'hadith', '[number]'])).toBe(false);
    expect(canCelebrate(['duas', 'quran', '[duaKey]'])).toBe(false);
  });

  it('opens on the quiz home, and never on a question (quiz/play, ADR 0140)', () => {
    expect(canCelebrate(['quiz'])).toBe(true);
    expect(canCelebrate(['quiz', 'play'])).toBe(false);
  });

  it('never opens on a sheet, or on the other tabs', () => {
    expect(canCelebrate(['reader-settings'])).toBe(false);
    expect(canCelebrate(['(main)', '(listen)'])).toBe(false);
    expect(canCelebrate(['(main)', '(fiqh)'])).toBe(false);
    expect(canCelebrate(['salah'])).toBe(false);
  });

  it('is false for the empty segments of the first launch, and for sub-routes of the calm screens', () => {
    expect(canCelebrate([])).toBe(false);
    expect(canCelebrate(['khatma', '[id]'])).toBe(false);
    expect(canCelebrate(['rewards', 'streak'])).toBe(false);
    expect(canCelebrate(['rewards', 'badge', '[id]'])).toBe(false);
  });

  it('answers for every route in app/: only the calm routes open', () => {
    const routes = routeSegments(APP_DIR);
    expect(routes.length).toBeGreaterThan(50);
    for (const segments of routes) {
      const expected = CALM.has(segments.join('/'));
      expect({ route: segments.join('/'), open: canCelebrate(segments) }).toEqual({ route: segments.join('/'), open: expected });
    }
  });
});
