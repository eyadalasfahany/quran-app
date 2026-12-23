import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';

import { TAB_INTROS } from './tab-intros';
import { TAB_INTRO_IDS } from './tab-intro-state';

function lookup(source: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((node, segment) => {
    if (node === null || typeof node !== 'object') {
      return undefined;
    }
    return (node as Record<string, unknown>)[segment];
  }, source);
}

function keysOf(entry: (typeof TAB_INTROS)[keyof typeof TAB_INTROS]): string[] {
  return [
    entry.titleKey,
    entry.lineKey,
    ...entry.rows.flatMap((row) => [row.titleKey, row.lineKey]),
  ];
}

describe('TAB_INTROS', () => {
  it('has an entry for every tab intro id, and no other', () => {
    expect(Object.keys(TAB_INTROS).sort()).toEqual([...TAB_INTRO_IDS].sort());
    for (const id of TAB_INTRO_IDS) {
      expect(TAB_INTROS[id].id).toBe(id);
    }
  });

  it('gives each intro three rows with an icon', () => {
    for (const id of TAB_INTRO_IDS) {
      const { rows, icon } = TAB_INTROS[id];
      expect(rows).toHaveLength(3);
      expect(icon.ios).toEqual(expect.any(String));
      expect(icon.android).toEqual(expect.any(String));
      for (const row of rows) {
        expect(row.icon.ios).toEqual(expect.any(String));
        expect(row.icon.android).toEqual(expect.any(String));
      }
    }
  });

  it('gives each row one of the five Redesign v2 tones', () => {
    const tones = ['gold', 'green', 'blue', 'rose', 'neutral'];
    for (const id of TAB_INTRO_IDS) {
      for (const row of TAB_INTROS[id].rows) {
        expect(tones).toContain(row.tone);
      }
    }
  });

  it('takes the row tones from each frame', () => {
    const tonesOf = (id: (typeof TAB_INTRO_IDS)[number]) => TAB_INTROS[id].rows.map((row) => row.tone);
    expect(tonesOf('home')).toEqual(['green', 'neutral', 'gold']);
    expect(tonesOf('mushaf')).toEqual(['green', 'blue', 'neutral']);
    expect(tonesOf('my-quran')).toEqual(['gold', 'rose', 'neutral']);
    expect(tonesOf('listen')).toEqual(['green', 'blue', 'neutral']);
    expect(tonesOf('menu')).toEqual(['gold', 'gold', 'blue']);
  });

  it('takes each tab icon from the tab bar', () => {
    expect(TAB_INTROS.home.icon).toEqual({ ios: 'house', android: 'home' });
    expect(TAB_INTROS.mushaf.icon).toEqual({ ios: 'book', android: 'menu_book' });
    expect(TAB_INTROS['my-quran'].icon).toEqual({ ios: 'person.crop.circle', android: 'account_circle' });
    expect(TAB_INTROS.listen.icon).toEqual({ ios: 'headphones', android: 'headphones' });
    expect(TAB_INTROS.menu.icon).toEqual({ ios: 'square.grid.2x2', android: 'grid_view' });
  });

  it('builds its keys under onboarding.tabIntro', () => {
    expect(TAB_INTROS['my-quran'].titleKey).toBe('onboarding.tabIntro.myQuran.title');
    expect(TAB_INTROS['my-quran'].rows[2].lineKey).toBe('onboarding.tabIntro.myQuran.rows.2.line');
    expect(TAB_INTROS.menu.rows[0].titleKey).toBe('onboarding.tabIntro.menu.rows.0.title');
  });

  it.each([
    ['ar', ar],
    ['en', en],
  ])('has a non-empty string for every key in %s.json', (_, locale) => {
    for (const id of TAB_INTRO_IDS) {
      for (const key of keysOf(TAB_INTROS[id])) {
        const value = lookup(locale, key);
        expect(typeof value === 'string' && value.length > 0).toBe(true);
      }
    }
    const ok = lookup(locale, 'onboarding.tabIntro.ok');
    expect(typeof ok === 'string' && ok.length > 0).toBe(true);
  });
});
