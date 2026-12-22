import { buildCatalog } from './data/catalog';
import { fixtureContentFacts } from './data/__fixtures__/rewards-fixtures';
import { isTranslationKey } from './translation-key';

describe('isTranslationKey', () => {
  it('accepts a key that exists in Arabic, and a plural base key', () => {
    expect(isTranslationKey('rewards.screen.title')).toBe(true);
    expect(isTranslationKey('rewards.families.pagesTotal.title')).toBe(true);
  });

  it('refuses a key that was never written', () => {
    expect(isTranslationKey('rewards.no.such.key')).toBe(false);
  });

  it('accepts every title and description key the badge catalog uses', () => {
    const missing = buildCatalog(fixtureContentFacts()).flatMap((def) =>
      [def.text.titleKey, def.text.descriptionKey, def.text.nameKey].filter(
        (key): key is string => key !== undefined && !isTranslationKey(key),
      ),
    );
    expect(missing).toEqual([]);
  });
});
