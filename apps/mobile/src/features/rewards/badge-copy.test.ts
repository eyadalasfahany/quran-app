import type { TFunction } from 'i18next';

import { i18n } from '@/core/i18n';

import { badgeDescription, badgeStatusLabel, badgeTitle } from './badge-copy';
import { buildCatalog } from './data/catalog';
import type { BadgeDef } from './data/catalog-types';
import { fixtureContentFacts } from './data/__fixtures__/rewards-fixtures';

const ar = i18n.getFixedT('ar') as unknown as TFunction;
const en = i18n.getFixedT('en') as unknown as TFunction;

function def(overrides: Partial<BadgeDef['text']>): BadgeDef {
  return {
    id: 'test.badge',
    family: 'pages.total',
    art: 'mushaf',
    tier: 'bronze',
    rule: { kind: 'sum', metric: 'pages.read', target: 10 },
    text: { titleKey: 'rewards.families.pagesTotal.title', descriptionKey: 'rewards.families.pagesTotal.description', ...overrides },
  };
}

describe('badgeTitle', () => {
  it('picks the plural form from count and fills the formatted number in Arabic digits', () => {
    expect(badgeTitle(ar, 'ar', def({ count: 10 }))).toBe('١٠ صفحات من المصحف');
  });

  it('uses the English plural form and Western digits in English', () => {
    expect(badgeTitle(en, 'en', def({ count: 10 }))).toContain('10');
    expect(badgeTitle(en, 'en', def({ count: 10 }))).not.toContain('١');
  });

  it('uses the singular form for count one', () => {
    expect(badgeTitle(ar, 'ar', def({ count: 1 }))).toBe('صفحة واحدة من المصحف');
  });

  it('formats a number the same way for a title with a number field', () => {
    const juz = {
      ...def({}),
      family: 'juz-hizb' as const,
      text: { titleKey: 'rewards.families.juz.title', descriptionKey: 'rewards.families.juz.description', number: 20 },
    };
    expect(badgeTitle(ar, 'ar', juz)).toBe('الجزء ٢٠');
  });

  it('translates a nameKey and places it as the name', () => {
    const guide = {
      ...def({}),
      family: 'guides' as const,
      text: { titleKey: 'rewards.badges.guide.title', descriptionKey: 'rewards.badges.guide.description', nameKey: 'rewards.guideNames.fiqh' },
    };
    expect(badgeTitle(ar, 'ar', guide)).toBe('أحكام الصلاة');
    expect(badgeTitle(en, 'en', guide)).toBe('Prayer Rulings');
  });

  it('uses a stored name as it is, never translated', () => {
    const surah = {
      ...def({}),
      family: 'surah' as const,
      text: { titleKey: 'rewards.families.surah.title', descriptionKey: 'rewards.families.surah.description', name: 'FIXTURE name 1' },
    };
    expect(badgeTitle(ar, 'ar', surah)).toBe('سورة FIXTURE name 1');
  });
});

describe('badgeDescription', () => {
  it('returns the description key translated', () => {
    expect(badgeDescription(ar, 'ar', def({ count: 2 }))).toBe(i18n.getFixedT('ar')('rewards.families.pagesTotal.description'));
  });
});

describe('a badge with a name of its own', () => {
  const named = def({ count: 1000, ownNameKey: 'rewards.names.pages.total.1000' });

  it('shows its name as the title and states the exact number first in the description', () => {
    expect(badgeTitle(ar, 'ar', named)).toBe('نور الألف');
    expect(badgeDescription(ar, 'ar', named)).toMatch(/^١٠٠٠ صفحة من المصحف\. /);
    expect(badgeTitle(en, 'en', named)).toBe('A Thousand Pages of Light');
    expect(badgeDescription(en, 'en', named)).toMatch(/^1000 /);
  });

  it.each([
    ['ar', ar],
    ['en', en],
  ] as const)('gives every badge of the catalog a title no other badge has (%s)', (locale, t) => {
    const byTitle = new Map<string, string[]>();
    for (const badge of buildCatalog(fixtureContentFacts())) {
      const title = badgeTitle(t, locale, badge);
      byTitle.set(title, [...(byTitle.get(title) ?? []), badge.id]);
    }
    expect(byTitle.has('')).toBe(false);
    expect([...byTitle].filter(([, ids]) => ids.length > 1)).toEqual([]);
  });
});

describe('every badge says how to earn it', () => {
  it.each([
    ['ar', ar],
    ['en', en],
  ] as const)('gives every badge of the catalog a non-empty description in %s', (locale, t) => {
    const empty = buildCatalog(fixtureContentFacts())
      .filter((badge) => badgeDescription(t, locale, badge).trim() === '')
      .map((badge) => badge.id);
    expect(empty).toEqual([]);
  });
});

describe('badgeStatusLabel', () => {
  it('names each state in Arabic', () => {
    expect(badgeStatusLabel(ar, 'earned')).toBe('حصلت عليه');
    expect(badgeStatusLabel(ar, 'locked')).toBe('لم تحصل عليه بعد');
  });
});
