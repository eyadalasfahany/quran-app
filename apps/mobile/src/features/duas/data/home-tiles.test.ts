import type { TFunction } from 'i18next';

import { i18n, type Locale } from '@/core/i18n';

import { duaCategoryHeading, duaHomeGroups, duaHomeTiles, type DuaHomeTile } from './home-tiles';
import type { DuaCategory } from './model';
import type { DuaTopic } from './topics';

async function tFor(locale: Locale): Promise<TFunction> {
  await i18n.changeLanguage(locale);
  return i18n.getFixedT(locale);
}

// Fixture names only: no dua text is written here.
const QURAN: DuaCategory = { id: 'quran', kind: 'quran', titleKey: 'duas.categories.quran', title: null, count: 28, sourceKind: 'duas' };
const BOOK_48: DuaCategory = {
  id: 'hadithbook:muslim:48',
  kind: 'hadithbook',
  titleKey: null,
  title: 'FIXTURE book title',
  count: 3,
  sourceKind: 'hadith',
  bookNumber: '48',
  titleEn: 'FIXTURE book title en',
};
const GROUP: DuaCategory = { id: 'hadeethenc:7', kind: 'hadeethenc', titleKey: null, title: 'FIXTURE group title', count: 5, sourceKind: 'duas' };
const MASNUN: DuaCategory = { id: 'masnun:20', kind: 'masnun', titleKey: null, title: 'FIXTURE masnun category', count: 2, sourceKind: 'duas' };
const HISN_ONLY: DuaCategory = { id: 'hisn:morning', kind: 'hisn', titleKey: 'azkar.categories.morning', title: null, count: 9, sourceKind: 'azkar' };

const PRAYER: DuaTopic = { id: 'prayer', count: 4 };
const MORNING: DuaTopic = { id: 'morning-topic', count: 2 };

describe('duaHomeTiles', () => {
  it('lists the Quranic duas, then the hadith books, the HadeethEnc groups, then the topics', async () => {
    const t = await tFor('ar');
    const tiles = duaHomeTiles([GROUP, BOOK_48, QURAN], [PRAYER, MORNING], t, 'ar');

    expect(tiles.map((tile) => tile.id)).toEqual(['quran', 'hadithbook:muslim:48', 'hadeethenc:7', 'topic:prayer', 'topic:morning-topic']);
  });

  it('lists no Masnun tile: Masnun duas sit inside their topics (ADR 0105)', async () => {
    const t = await tFor('ar');
    const tiles = duaHomeTiles([MASNUN, GROUP, QURAN], [PRAYER], t, 'ar');

    expect(tiles.map((tile) => tile.id)).toEqual(['quran', 'hadeethenc:7', 'topic:prayer']);
  });

  it('keeps the order of the remaining tiles when Masnun categories are given', async () => {
    const t = await tFor('ar');
    const MASNUN_2: DuaCategory = { ...MASNUN, id: 'masnun:21', title: 'FIXTURE masnun category 2' };
    const tiles = duaHomeTiles([MASNUN_2, MASNUN, GROUP, BOOK_48, QURAN], [MORNING, PRAYER], t, 'ar');

    expect(tiles.map((tile) => tile.id)).toEqual([
      'quran',
      'hadithbook:muslim:48',
      'hadeethenc:7',
      'topic:morning-topic',
      'topic:prayer',
    ]);
  });

  it('names each tile from its source, and carries its count', async () => {
    const t = await tFor('ar');
    const tiles = duaHomeTiles([QURAN, BOOK_48, GROUP], [PRAYER], t, 'ar');

    expect(tiles).toEqual([
      { id: 'quran', name: 'من القرآن الكريم', count: 28 },
      { id: 'hadithbook:muslim:48', name: 'FIXTURE book title', count: 3 },
      { id: 'hadeethenc:7', name: 'FIXTURE group title', count: 5 },
      { id: 'topic:prayer', name: 'الصلاة', count: 4 },
    ]);
  });

  it('names a hadith book in English from its English title', async () => {
    const t = await tFor('en');
    const tiles = duaHomeTiles([BOOK_48], [], t, 'en');

    expect(tiles[0]?.name).toBe('FIXTURE book title en');
  });

  it('never lists a Hisn-only category: its duas are in the topics', async () => {
    const t = await tFor('ar');
    const tiles = duaHomeTiles([HISN_ONLY, QURAN], [], t, 'ar');

    expect(tiles.map((tile) => tile.id)).toEqual(['quran']);
  });

  it('returns no tiles for an empty catalogue', async () => {
    const t = await tFor('ar');
    expect(duaHomeTiles([], [], t, 'ar')).toEqual([]);
  });
});

describe('duaCategoryHeading', () => {
  it('reads a topic page from the topic list: its name and count', async () => {
    const t = await tFor('ar');
    expect(duaCategoryHeading('topic:prayer', [], [PRAYER], t, 'ar')).toEqual({ title: 'الصلاة', count: 4 });
  });

  it('returns undefined for a topic that is not listed', async () => {
    const t = await tFor('ar');
    expect(duaCategoryHeading('topic:unknown', [QURAN], [PRAYER], t, 'ar')).toBeUndefined();
  });

  it('reads a category page from the category list: its name and count', async () => {
    const t = await tFor('ar');
    expect(duaCategoryHeading('quran', [QURAN], [], t, 'ar')).toEqual({ title: 'من القرآن الكريم', count: 28 });
    expect(duaCategoryHeading('hadeethenc:7', [GROUP], [], t, 'ar')).toEqual({ title: 'FIXTURE group title', count: 5 });
  });

  it('reads a Hisn category by its route id, as the Azkar topic name', async () => {
    const t = await tFor('ar');
    expect(duaCategoryHeading('hisn:morning', [HISN_ONLY], [], t, 'ar')).toEqual({ title: 'أذكار الصباح', count: 9 });
  });

  it('returns undefined for an id no category has', async () => {
    const t = await tFor('ar');
    expect(duaCategoryHeading('hisn:unknown', [QURAN], [], t, 'ar')).toBeUndefined();
    expect(duaCategoryHeading('not-a-route', [], [], t, 'ar')).toBeUndefined();
  });
});

describe('duaHomeGroups', () => {
  const tiles: DuaHomeTile[] = [
    { id: 'quran', name: 'FIXTURE quran', count: 28 },
    { id: 'hadithbook:muslim:48', name: 'FIXTURE book A', count: 3 },
    { id: 'hadithbook:bukhari:12', name: 'FIXTURE book B', count: 4 },
    { id: 'hadeethenc:7', name: 'FIXTURE group 7', count: 5 },
    { id: 'topic:prayer', name: 'FIXTURE topic prayer', count: 4 },
    { id: 'topic:morning-topic', name: 'FIXTURE topic morning', count: 2 },
  ];

  it('splits the tiles into the Quranic duas, the hadith books and the topics', () => {
    const groups = duaHomeGroups(tiles);

    expect(groups.quran).toEqual([tiles[0]]);
    expect(groups.hadithBooks).toEqual([
      { ...tiles[1], collectionSlug: 'muslim' },
      { ...tiles[2], collectionSlug: 'bukhari' },
    ]);
    expect(groups.topics).toEqual([tiles[3], tiles[4], tiles[5]]);
  });

  it('joins the three groups back to the same tiles, in the same order, with none lost or repeated', async () => {
    await i18n.changeLanguage('ar');
    const t = i18n.getFixedT('ar');
    const categories: DuaCategory[] = [GROUP, BOOK_48, QURAN, MASNUN, HISN_ONLY];
    const topicList = [MORNING, PRAYER];
    const home = duaHomeTiles(categories, topicList, t, 'ar');
    const groups = duaHomeGroups(home);

    const joined = [...groups.quran, ...groups.hadithBooks.map(({ collectionSlug: _slug, ...tile }) => tile), ...groups.topics];
    expect(joined).toEqual(home);
    expect(joined).toHaveLength(home.length);
    expect(groups.hadithBooks[0]?.collectionSlug).toBe('muslim');
  });

  it('keeps the HadeethEnc groups ahead of the topics in the topics group', () => {
    const groups = duaHomeGroups(tiles);

    expect(groups.topics.map((tile) => tile.id)).toEqual(['hadeethenc:7', 'topic:prayer', 'topic:morning-topic']);
  });

  it('returns empty groups for no tiles, so no heading is drawn', () => {
    expect(duaHomeGroups([])).toEqual({ quran: [], hadithBooks: [], topics: [] });
  });

  it('leaves the Quran group empty when no Quranic duas are listed', () => {
    const groups = duaHomeGroups(tiles.slice(1));

    expect(groups.quran).toEqual([]);
    expect(groups.hadithBooks).toHaveLength(2);
  });
});
