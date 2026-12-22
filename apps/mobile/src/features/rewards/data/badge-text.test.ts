import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';

import { PLURAL_SUFFIXES, textKeysOf } from './badge-text';
import { buildCatalog } from './catalog';
import { fixtureContentFacts } from './__fixtures__/rewards-fixtures';

type Dictionary = Record<string, unknown>;

/** The value at a dotted key, or undefined when the path is missing. */
function valueAt(dictionary: Dictionary, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => {
    if (node === null || typeof node !== 'object') {
      return undefined;
    }
    return (node as Dictionary)[part];
  }, dictionary);
}

const LOCALES: Record<'ar' | 'en', Dictionary> = { ar: ar as Dictionary, en: en as Dictionary };
const catalog = buildCatalog(fixtureContentFacts());

describe('badge copy in both locales', () => {
  it('has a string for every plain key a badge reads, in both locales', () => {
    for (const def of catalog) {
      for (const key of textKeysOf(def)) {
        if (def.text.count !== undefined && key === def.text.titleKey) {
          continue; // a count-based title has plural forms, checked below
        }
        for (const [name, dictionary] of Object.entries(LOCALES)) {
          expect({ id: def.id, locale: name, key, ok: typeof valueAt(dictionary, key) === 'string' }).toEqual({
            id: def.id,
            locale: name,
            key,
            ok: true,
          });
        }
      }
    }
  });

  it('has all six Arabic plural forms, and the English one and other, for every count-based title', () => {
    for (const def of catalog) {
      if (def.text.count === undefined) {
        continue;
      }
      for (const suffix of PLURAL_SUFFIXES) {
        const arabic = valueAt(LOCALES.ar, `${def.text.titleKey}_${suffix}`);
        expect({ id: def.id, suffix, ok: typeof arabic === 'string' && arabic.length > 0 }).toEqual({ id: def.id, suffix, ok: true });
      }
      for (const suffix of ['one', 'other'] as const) {
        const english = valueAt(LOCALES.en, `${def.text.titleKey}_${suffix}`);
        expect({ id: def.id, suffix, ok: typeof english === 'string' && english.length > 0 }).toEqual({ id: def.id, suffix, ok: true });
      }
    }
  });

  it('puts the formatted number (Arabic digits in Arabic) in the plural forms of every count-based title', () => {
    const titleKeys = new Set(catalog.filter((def) => def.text.count !== undefined).map((def) => def.text.titleKey));
    expect(titleKeys.size).toBeGreaterThan(15);
    for (const key of titleKeys) {
      const forms = PLURAL_SUFFIXES.map((suffix) => valueAt(LOCALES.ar, `${key}_${suffix}`));
      const withCount = forms.filter((form) => typeof form === 'string' && form.includes('{{formatted}}'));
      expect({ key, withCount: withCount.length > 0 }).toEqual({ key, withCount: true });
    }
  });

  it('has a translated name for every badge that names a collection, a guide or a category', () => {
    const named = catalog.filter((def) => def.text.nameKey !== undefined);
    expect(named.length).toBeGreaterThan(0);
    for (const def of named) {
      for (const [name, dictionary] of Object.entries(LOCALES)) {
        const key = def.text.nameKey ?? '';
        expect({ id: def.id, locale: name, ok: typeof valueAt(dictionary, key) === 'string' }).toEqual({
          id: def.id,
          locale: name,
          ok: true,
        });
      }
    }
  });

  it('has the same rewards sections in both locales', () => {
    const arabic = valueAt(LOCALES.ar, 'rewards') as Dictionary;
    const english = valueAt(LOCALES.en, 'rewards') as Dictionary;
    expect(Object.keys(arabic).sort()).toEqual(Object.keys(english).sort());
  });
});
