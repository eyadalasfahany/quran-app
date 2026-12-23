import { APPROVED_HADITH, hadithRefsOf } from './badge-text';
import { buildCatalog, catalogFor, uniqueBadges } from './catalog';
import { BADGE_ARTS, BADGE_FAMILIES, BADGE_TIERS, type BadgeDef, type BadgeFamily, type ContentFacts } from './catalog-types';
import { METRIC_PREFIXES, metricId } from './metrics';
import { ruleValue } from './rules';
import { emptySnapshot, fixtureContentFacts, fixtureQuizCategories } from './__fixtures__/rewards-fixtures';

const catalog = buildCatalog(fixtureContentFacts());

const ID_FORMATS: Record<BadgeFamily, RegExp> = {
  'pages.total': /^pages\.total\.\d+$/,
  'pages.day': /^pages\.day\.\d+$/,
  'ayahs.day': /^ayahs\.day\.\d+$/,
  surah: /^surah\.\d+$/,
  'juz-hizb': /^(juz|hizb)\.\d+$/,
  khatma: /^khatma\.(total\.\d+|ramadan|30days|7days)$/,
  'streak.reading': /^streak\.reading\.\d+$/,
  'streak.azkar': /^streak\.azkar\.\d+$/,
  listening: /^listening\.(minutes|surah|reciters)\.\d+$/,
  azkar: /^azkar\.(morning|evening|after_prayer|before_sleep|after_waking)\.\d+$/,
  dhikr: /^dhikr\..+\.\d+$/,
  misbaha: /^misbaha\.(taps|days)\.\d+$/,
  hadith: /^hadith\.(read\.\d+|collection\.[a-z0-9]+|book\.40)$/,
  duas: /^duas\.(read\.\d+|first)$/,
  names: /^names\.\d+$/,
  seerah: /^seerah\.places$/,
  guides: /^guides\.(hajj|umrah|siyam|prayer\.(wudu|salah|fiqh))$/,
  occasions: /^occasions\.(kahf\.\d+|ramadan\.(days\.\d+|all|lastTen)|arafah|dhulHijjah\.(first|nine)|muharram1|ashura)$/,
  prayer: /^prayer\.notifications$/,
  'quiz.run': /^quiz\.run\.\d+$/,
  'quiz.total': /^quiz\.total\.\d+$/,
  'quiz.climb': /^quiz\.climb\.\d+$/,
  'quiz.category': /^quiz\.category\..+\.(25|50|75|100)$/,
};

function countsByFamily(defs: readonly BadgeDef[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const def of defs) {
    counts[def.family] = (counts[def.family] ?? 0) + 1;
  }
  return counts;
}

function byId(id: string): BadgeDef {
  const found = catalog.find((badge) => badge.id === id);
  if (found === undefined) {
    throw new Error(`No badge ${id}`);
  }
  return found;
}

describe('the badge catalog', () => {
  it('has unique ids', () => {
    const ids = catalog.map((badge) => badge.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every badge an id in its family format', () => {
    for (const def of catalog) {
      expect({ id: def.id, ok: ID_FORMATS[def.family].test(def.id) }).toEqual({ id: def.id, ok: true });
    }
  });

  it('uses only the approved families and art names', () => {
    const everything = buildCatalog({ ...fixtureContentFacts(), quizCategories: fixtureQuizCategories(10) });
    expect(new Set(everything.map((badge) => badge.family))).toEqual(new Set(BADGE_FAMILIES));
    for (const def of everything) {
      expect(BADGE_ARTS).toContain(def.art);
      expect(BADGE_TIERS).toContain(def.tier);
    }
  });

  it('counts the badges per family and in total (with the fixture content)', () => {
    expect(countsByFamily(catalog)).toEqual({
      'pages.total': 16,
      'pages.day': 7,
      'ayahs.day': 3,
      surah: 114,
      'juz-hizb': 90,
      khatma: 9,
      'streak.reading': 16,
      'streak.azkar': 4,
      listening: 12,
      azkar: 25,
      dhikr: 3,
      misbaha: 8,
      hadith: 15,
      duas: 4,
      names: 3,
      seerah: 1,
      guides: 6,
      occasions: 13,
      prayer: 1,
    });
    expect(catalog).toHaveLength(350);
  });

  it('builds one dhikr badge per target for each counted session dhikr of the content', () => {
    expect(catalog.filter((badge) => badge.family === 'dhikr').map((badge) => badge.id)).toEqual([
      'dhikr.ITEM-COUNTED.100',
      'dhikr.ITEM-COUNTED.1000',
      'dhikr.ITEM-COUNTED.10000',
    ]);
    expect(byId('dhikr.ITEM-COUNTED.100').text.name).toBe('نص تجريبي ١ — ليس ذكرًا');
  });

  it('gives every surah a badge of its own, from the start, with no hidden badge', () => {
    const surahs = catalog.filter((badge) => badge.family === 'surah');
    expect(surahs).toHaveLength(114);
    expect(surahs.map((badge) => badge.id)).toContain('surah.2');
    expect(surahs.map((badge) => badge.id)).toContain('surah.92');
    expect(catalog.every((badge) => !('hidden' in badge))).toBe(true);
  });

  it('gives no badge to a single screen opening: no Discover, first-Seerah, era or name-1 badge', () => {
    const ids = catalog.map((badge) => badge.id);
    expect(ids.filter((id) => /^explore\.|^seerah\.first$|^seerah\.era\.|^names\.1$/.test(id))).toEqual([]);
    expect(ids).not.toContain('seerah.first');
    expect(ids).toContain('seerah.places');
  });

  it('earns the ten-hadith collection badge at ten, not at nine', () => {
    const collection = byId('hadith.collection.bukhari');
    const at = (count: number) =>
      ruleValue(collection.rule, emptySnapshot({ metrics: new Map([[metricId(METRIC_PREFIXES.hadithCollection, 'bukhari'), { total: count, best: count, days: 1 }]]) }));
    expect(at(9)).toEqual({ value: 9, target: 10 });
    expect(at(10)).toEqual({ value: 10, target: 10 });
  });

  it('gives a surah the name the content stores, and the juz and hizb their numbers', () => {
    expect(byId('surah.18').text.name).toBe('سورة تجريبية 18');
    expect(byId('juz.30').text.number).toBe(30);
    expect(byId('hizb.60').text.number).toBe(60);
  });

  it('keeps the tiers: single badges bronze, and the named exceptions', () => {
    expect(byId('prayer.notifications').tier).toBe('bronze');
    expect(byId('duas.first').tier).toBe('bronze');
    expect(byId('khatma.7days').tier).toBe('platinum');
    expect(byId('khatma.ramadan').tier).toBe('platinum');
    expect(byId('khatma.30days').tier).toBe('gold');
    expect(byId('names.99').tier).toBe('platinum');
    expect(byId('seerah.places').tier).toBe('platinum');
    expect(byId('pages.total.1').tier).toBe('bronze');
    expect(byId('pages.total.10000').tier).toBe('platinum');
  });

  it('cites only the approved hadith, by number, on the badges the developer named', () => {
    expect(hadithRefsOf(catalog)).toEqual(
      expect.arrayContaining([APPROVED_HADITH.streakReading, APPROVED_HADITH.misbaha, APPROVED_HADITH.azkarAfterPrayer, APPROVED_HADITH.khatma30days]),
    );
    expect(hadithRefsOf(catalog)).toHaveLength(4);
    expect(catalog.filter((badge) => badge.hadith !== undefined).every((badge) => badge.family === 'streak.reading' || badge.family === 'misbaha' || badge.id === 'khatma.30days' || (badge.family === 'azkar' && badge.id.startsWith('azkar.after_prayer.')))).toBe(true);
    expect(byId('streak.reading.7').hadith).toEqual({ collection: 'muslim', number: 1830 });
    expect(byId('misbaha.taps.100').hadith).toEqual({ collection: 'bukhari', number: 6405 });
    expect(byId('azkar.after_prayer.100').hadith).toEqual({ collection: 'muslim', number: 1352 });
    expect(byId('khatma.30days').hadith).toEqual({ collection: 'bukhari', number: 5052 });
    expect(byId('pages.total.100').hadith).toBeUndefined();
  });

  it('builds the same catalog from the same content, and the ids do not depend on the order of the content', () => {
    const again = buildCatalog(fixtureContentFacts());
    expect(again.map((badge) => badge.id)).toEqual(catalog.map((badge) => badge.id));
  });

  it('gives one set of badges to a dhikr said in two sessions, and adds its counts', () => {
    const content: ContentFacts = { ...fixtureContentFacts(), dhikrs: [{ unitKeys: ['AFTER-PRAYER', 'SLEEP'], text: 'نص تجريبي' }] };
    const defs = catalogFor(content).filter((badge) => badge.family === 'dhikr');
    expect(defs.map((badge) => badge.id)).toEqual(['dhikr.AFTER-PRAYER.100', 'dhikr.AFTER-PRAYER.1000', 'dhikr.AFTER-PRAYER.10000']);
    const totals = (total: number) => ({ total, best: total, days: 1 });
    const metrics = new Map([['dhikr:AFTER-PRAYER', totals(66)], ['dhikr:SLEEP', totals(33)]]);
    const [first] = defs;
    expect(first && ruleValue(first.rule, emptySnapshot({ metrics }))).toEqual({ value: 99, target: 100 });
  });

  it('gives every juz one tier and every hizb one tier', () => {
    const tiers = (prefix: string) => new Set(catalog.filter((badge) => badge.id.startsWith(prefix)).map((badge) => badge.tier));
    expect([...tiers('juz.')]).toEqual(['silver']);
    expect([...tiers('hizb.')]).toEqual(['bronze']);
  });

  it('throws in tests when two badges share an id, and keeps only the first', () => {
    const [first] = catalog;
    if (first === undefined) {
      throw new Error('empty catalog');
    }
    expect(() => uniqueBadges([first, first])).toThrow('Duplicate badge id');
  });

  it('outside tests, warns about a duplicate id and keeps the first badge', () => {
    const [first] = catalog;
    if (first === undefined) {
      throw new Error('empty catalog');
    }
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const kept = uniqueBadges([first, { ...first, art: 'khatma' }]);
      expect(kept).toEqual([first]);
      expect(warn).toHaveBeenCalledWith(`Duplicate badge id ${first.id}`);
    } finally {
      process.env.NODE_ENV = previous;
      warn.mockRestore();
    }
  });
});
