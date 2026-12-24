import type { TFunction } from 'i18next';

import type { Locale } from '@/core/i18n';

import { duaTopicCategoryId, parseDuaCategoryId } from './categories';
import { categoryName } from './category-labels';
import type { DuaCategory, SourcedChapter } from './model';
import type { DuaTopic } from './topics';

/**
 * The Duas home tiles and category headings (screens/, #DuasHomeCategories and #DuasCategory; ADR 0092 decision 1).
 * The home lists, in order: the Quranic duas, the five hadith dua books, the HadeethEnc groups as received, then the topics
 * that hold at least one dua. Masnun and Hisn duas sit inside their topics (ADR 0105), so no Masnun tile is listed; the
 * `masnun:<id>` routes still open for old links and favourites. Every tile's id is its route id (`quran`, `hadithbook:…`,
 * `hadeethenc:…`, `topic:<id>`).
 */

export type DuaHomeTile = {
  /** The route id the tile opens (`duaCategoryHeading` reads it back). */
  id: string;
  name: string;
  count: number;
};

/** The tiles of the Duas home, in display order. A category or topic with no item is never listed. */
export function duaHomeTiles(
  categories: readonly DuaCategory[],
  topics: readonly DuaTopic[],
  t: TFunction,
  locale: Locale,
): DuaHomeTile[] {
  const byKind = (kind: DuaCategory['kind']) => categories.filter((category) => category.kind === kind);
  const categoryTiles = (list: readonly DuaCategory[]): DuaHomeTile[] =>
    list.map((category) => ({ id: category.id, name: categoryName(category, t, locale), count: category.count }));

  return [
    ...categoryTiles(byKind('quran')),
    ...categoryTiles(byKind('hadithbook')),
    ...categoryTiles(byKind('hadeethenc')),
    ...topics.map((topic) => ({
      id: duaTopicCategoryId(topic.id),
      name: t(`azkar.categories.${topic.id}` as never),
      count: topic.count,
    })),
  ];
}

/** A hadith book tile: the tile plus the collection its cover is drawn from (`parseDuaCategoryId`). */
export type DuaHadithBookTile = DuaHomeTile & { collectionSlug: string };

/** The Duas home's three groups (ADR 0149 decision 4): the Quranic duas, the hadith books, then the topics. */
export type DuaHomeGroups = {
  quran: DuaHomeTile[];
  hadithBooks: DuaHadithBookTile[];
  /** The HadeethEnc groups (as received), then the topics: the topics grid. */
  topics: DuaHomeTile[];
};

/**
 * Splits the Duas home tiles (`duaHomeTiles`) into its three groups by each tile's route id. Order is kept inside each
 * group, and every tile lands in exactly one group, so the groups joined in order are the tiles again. A tile whose id
 * is not a book or the Quran is a topic tile.
 */
export function duaHomeGroups(tiles: readonly DuaHomeTile[]): DuaHomeGroups {
  const groups: DuaHomeGroups = { quran: [], hadithBooks: [], topics: [] };
  for (const tile of tiles) {
    const parsed = parseDuaCategoryId(tile.id);
    if (parsed?.kind === 'quran') {
      groups.quran.push(tile);
    } else if (parsed?.kind === 'hadithbook') {
      groups.hadithBooks.push({ ...tile, collectionSlug: parsed.collectionSlug });
    } else {
      groups.topics.push(tile);
    }
  }
  return groups;
}

/**
 * The heading of one category page: its name and count. A `topic:<id>` route reads the topic list; every other route
 * reads the category list. Undefined for an id no category or topic has (the screen shows the Duas title).
 */
export function duaCategoryHeading(
  categoryId: string,
  categories: readonly DuaCategory[],
  topics: readonly DuaTopic[],
  t: TFunction,
  locale: Locale,
  hisnChapters: readonly SourcedChapter[] = [],
): { title: string; count: number } | undefined {
  const parsed = parseDuaCategoryId(categoryId);
  if (parsed?.kind === 'topic') {
    const topic = topics.find((candidate) => candidate.id === parsed.topicId);
    return topic === undefined ? undefined : { title: t(`azkar.categories.${topic.id}` as never), count: topic.count };
  }
  if (parsed?.kind === 'sunnahhisn') {
    // A Hisn chapter's title is its group title as received (ADR 0105).
    const chapter = hisnChapters.find((candidate) => candidate.id === parsed.groupId);
    return chapter === undefined ? undefined : { title: chapter.title, count: chapter.count };
  }
  const category = categories.find((candidate) => candidate.id === categoryId);
  return category === undefined ? undefined : { title: categoryName(category, t, locale), count: category.count };
}
