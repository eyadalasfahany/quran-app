import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { announcementHref, announcementIcon, DESTINATION_ICONS, STATIC_DESTINATIONS } from './destination';

const APP_DIR = join(__dirname, '../../../app');

/** The route file an href lands on: an exact file or folder per segment, else the folder's `[param]` entry. */
function routeFile(href: string): string | null {
  const segments = href.split('?')[0]!.split('/').filter(Boolean);
  let dir = APP_DIR;
  for (const [index, segment] of segments.entries()) {
    const last = index === segments.length - 1;
    const dynamic = readdirSync(dir).find((entry) => entry.startsWith('['));
    const exact = existsSync(join(dir, segment)) || existsSync(join(dir, `${segment}.tsx`));
    const name = exact ? segment : dynamic?.replace(/\.tsx$/, '');
    if (name === undefined) {
      return null;
    }
    if (last) {
      const file = [join(dir, `${name}.tsx`), join(dir, name, 'index.tsx')].find((candidate) => existsSync(candidate));
      return file ?? null;
    }
    dir = join(dir, name);
  }
  return null;
}

describe('announcementHref', () => {
  it.each(Object.keys(STATIC_DESTINATIONS))('maps %s to a route under app/', (destination) => {
    const href = announcementHref(destination, null);
    expect(href).not.toBeNull();
    expect(routeFile(String(href))).not.toBeNull();
  });

  it.each(['tafsir', 'ayah'])('maps %s with a verse to its sheet route', (destination) => {
    const href = announcementHref(destination, '1:2');
    expect(href).toBe(`/${destination}/1:2`);
    expect(routeFile(String(href))).toBe(join(APP_DIR, destination, '[verseKey].tsx'));
  });

  it('hides the button for a verse destination without a verse', () => {
    expect(announcementHref('tafsir', null)).toBeNull();
    expect(announcementHref('ayah', null)).toBeNull();
  });

  it.each(['115:1', '0:1', '1:0', '1', 'abc', '1:2:3'])('hides the button for the invalid verse %s', (verseKey) => {
    expect(announcementHref('tafsir', verseKey)).toBeNull();
  });

  it('hides the button for none and for a destination this app does not know', () => {
    expect(announcementHref('none', null)).toBeNull();
    expect(announcementHref('future_thing', null)).toBeNull();
    expect(announcementHref('toString', null)).toBeNull();
  });
});

describe('announcementIcon', () => {
  const SPARKLES = { ios: 'sparkles', android: 'auto_awesome' };

  it.each([
    ['tafsir', { ios: 'book', android: 'menu_book' }],
    ['ayah', { ios: 'book', android: 'menu_book' }],
    ['seerah', { ios: 'map', android: 'map' }],
    ['hadith', { ios: 'quote.opening', android: 'format_quote' }],
    ['azkar', { ios: 'circle.dotted', android: 'scatter_plot' }],
    ['duas', { ios: 'hands.sparkles', android: 'volunteer_activism' }],
    ['prayer_guide', { ios: 'figure.stand', android: 'accessibility_new' }],
    ['salah', { ios: 'moon.stars', android: 'mosque' }],
    ['daily_goals', { ios: 'checkmark.circle', android: 'check_circle' }],
    ['reader_settings', { ios: 'slider.horizontal.3', android: 'tune' }],
    ['discover', SPARKLES],
    ['quiz', { ios: 'questionmark.circle', android: 'quiz' }],
    ['rewards', { ios: 'rosette', android: 'workspace_premium' }],
    ['fiqh', { ios: 'text.bubble', android: 'chat' }],
    ['none', SPARKLES],
  ])('gives %s the Menu icon for its feature', (destination, icon) => {
    expect(announcementIcon(destination)).toEqual(icon);
  });

  it('covers every destination the contract has', () => {
    expect(Object.keys(DESTINATION_ICONS).sort()).toEqual(
      [...Object.keys(STATIC_DESTINATIONS), 'none', 'tafsir', 'ayah'].sort(),
    );
  });

  it.each(['future_thing', 'toString'])('gives the unknown value %s the sparkles', (destination) => {
    expect(announcementIcon(destination)).toEqual(SPARKLES);
  });
});
