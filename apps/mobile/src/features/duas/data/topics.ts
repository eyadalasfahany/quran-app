import type { SqlExecutor } from '@/core/db/sql-executor';
import { hadithResourceId } from '@/features/hadith/data';

import { activeDuasResourceId } from './active-resource';
import { DUA_TOPIC_ORDER } from './topic-order';
import { getQuranicDuaText, getQuranicDuaTextsBatch, listQuranicDuas } from './content-repository';
import type { DuaCategoryItem, GroupDuaEntry, QuranSpanRef } from './model';
import { existingDuaLinkKeys, readDuaLinkEntries } from './sourced-repository';

/**
 * Duas topics across sources (ADR 0092 decisions 1, 2 and 10). A topic gathers the Quranic duas, the hadith dua-book
 * chapters and the Hisn duas that config/duas_topics.php and the Azkar topics put under it. Each item appears in its
 * topic and still in its source category. A topic with no item is never listed. Hadith chapters are read from the
 * hadith packs on the device; nothing is copied into the duas pack.
 */

export type DuaTopic = {
  /** The shared topic id (config azkar_topics.php `topics`). The route id is `topic:<id>`. */
  id: string;
  /** The number of items in the topic, across the three sources. Always at least 1. */
  count: number;
};

/** `dua`: a Duas v2 dua key (ADR 0105 addendum), such as a Hisn dua under its topic. */
export type DuaTopicLinkTargetKind = 'quran' | 'hadith_chapter' | 'dua';

type TopicLinkRow = {
  topicId: string;
  targetKind: DuaTopicLinkTargetKind | string;
  targetKey: string;
  position: number;
};

type ResolvedHadithChapter = {
  collectionSlug: string;
  bookNumber: string;
  chapterNumber: number;
  bookId: number;
  chapterId: number;
  /** The title as shown (display only; see `displayChapterTitle`). Null when there is none. */
  title: string | null;
  hadithCount: number;
};

/** The generic sub-heading Hadith sources use for a chapter that only says «this is one more section of the one above». */
const GENERIC_CHAPTER_TITLE = /^باب منه\.?$/;

function isGenericChapterTitle(title: string | null): boolean {
  return title !== null && GENERIC_CHAPTER_TITLE.test(title.trim());
}

/**
 * The title a Duas topic row shows for a hadith chapter (display only; the stored title is never changed). A generic
 * «باب منه» title shows the nearest earlier chapter of the same book whose title is not generic; with none, the book's title.
 * Falls back to the chapter's own title when the book has no title either, so a row is never blank because of this rule.
 */
function displayChapterTitle(
  bookChapters: readonly { chapterNumber: number; titleAr: string | null; bookTitle: string | null }[],
  chapter: { chapterNumber: number; titleAr: string | null; bookTitle: string | null },
): string | null {
  if (!isGenericChapterTitle(chapter.titleAr)) {
    return chapter.titleAr === null || chapter.titleAr.trim() === '' ? null : chapter.titleAr;
  }
  const earlier = bookChapters
    .filter((candidate) => candidate.chapterNumber < chapter.chapterNumber && candidate.titleAr !== null && candidate.titleAr.trim() !== '' && !isGenericChapterTitle(candidate.titleAr))
    .sort((a, b) => b.chapterNumber - a.chapterNumber)[0];
  if (earlier !== undefined) {
    return earlier.titleAr;
  }
  const bookTitle = chapter.bookTitle;
  return bookTitle === null || bookTitle.trim() === '' ? chapter.titleAr : bookTitle;
}

const HADITH_CHAPTER_KEY = /^hadithchapter:([a-z0-9]+):([0-9]+):([0-9]+)$/;

/** Every topic link of one duas resource, in position order, or of one topic when `topicId` is given. */
function listTopicLinkRows(db: SqlExecutor, resourceId: number, topicId?: string): TopicLinkRow[] {
  if (resourceId === -1) {
    return [];
  }
  if (topicId === undefined) {
    return db.all<TopicLinkRow>(
      `SELECT topic_id AS topicId, target_kind AS targetKind, target_key AS targetKey, position
       FROM dua_topic_links
       WHERE resource_id = ?
       ORDER BY position, id`,
      [resourceId],
    );
  }
  return db.all<TopicLinkRow>(
    `SELECT topic_id AS topicId, target_kind AS targetKind, target_key AS targetKey, position
     FROM dua_topic_links
     WHERE resource_id = ? AND topic_id = ?
     ORDER BY position, id`,
    [resourceId, topicId],
  );
}

/**
 * The hadith dua-book chapters among `keys`, resolved through the hadith pack of each collection. One query per collection,
 * never per key. A key is absent when it is malformed, its collection or book is not installed, or its chapter holds no
 * hadith (the chapter is then not shown).
 */
function resolveHadithChapters(db: SqlExecutor, keys: readonly string[]): Map<string, ResolvedHadithChapter> {
  const resolved = new Map<string, ResolvedHadithChapter>();
  const byCollection = new Map<string, { bookNumber: string; chapterNumber: number; key: string }[]>();
  for (const key of keys) {
    const match = HADITH_CHAPTER_KEY.exec(key);
    if (match === null) {
      continue;
    }
    const collectionSlug = match[1] ?? '';
    const list = byCollection.get(collectionSlug) ?? [];
    list.push({ bookNumber: match[2] ?? '', chapterNumber: Number(match[3]), key });
    byCollection.set(collectionSlug, list);
  }

  for (const [collectionSlug, wanted] of byCollection) {
    const resourceId = hadithResourceId(db, collectionSlug);
    if (resourceId === undefined) {
      continue;
    }
    const bookNumbers = [...new Set(wanted.map((item) => item.bookNumber))];
    // Every chapter of these books: a «باب منه» title shows the nearest earlier chapter's title, which may be outside `wanted`.
    const rows = db.all<{
      bookId: number;
      bookNumber: string;
      bookTitle: string | null;
      chapterId: number;
      chapterNumber: number;
      titleAr: string | null;
      hadithCount: number;
    }>(
      `SELECT b.id AS bookId, b.book_number AS bookNumber, b.title_ar AS bookTitle, ch.id AS chapterId,
              ch.chapter_number AS chapterNumber, ch.title_ar AS titleAr, ch.hadith_count AS hadithCount
       FROM hadith_books b
       JOIN hadith_chapters ch ON ch.resource_id = b.resource_id AND ch.book_id = b.id
       WHERE b.resource_id = ? AND b.book_number IN (${bookNumbers.map(() => '?').join(', ')})
       ORDER BY b.position, b.id, ch.position, ch.id`,
      [resourceId, ...bookNumbers],
    );
    const chaptersByBook = new Map<number, typeof rows>();
    for (const row of rows) {
      const list = chaptersByBook.get(row.bookId) ?? [];
      list.push(row);
      chaptersByBook.set(row.bookId, list);
    }
    for (const item of wanted) {
      // The first row in position order, as the single-chapter lookup took it.
      const row = rows.find((candidate) => candidate.bookNumber === item.bookNumber && candidate.chapterNumber === item.chapterNumber);
      if (row !== undefined && row.hadithCount >= 1) {
        resolved.set(item.key, {
          collectionSlug,
          bookNumber: item.bookNumber,
          chapterNumber: item.chapterNumber,
          bookId: row.bookId,
          chapterId: row.chapterId,
          title: displayChapterTitle(chaptersByBook.get(row.bookId) ?? [], row),
          hadithCount: row.hadithCount,
        });
      }
    }
  }
  return resolved;
}

/**
 * The topics that hold at least one item, in config order (DUA_TOPIC_ORDER), then any other id. A Quranic link counts only when its dua
 * is accepted in the duas pack; a hadith link only when its chapter resolves; a dua link only when its Duas v2 dua is in the
 * pack (ADR 0105 addendum: Hisn duas sit under their topics this way). The Azkar Hisn entries are not listed here. Reads a
 * fixed number of queries whatever the number of links, and resolves no item text.
 */
export function listDuaTopics(db: SqlExecutor): DuaTopic[] {
  const resourceId = activeDuasResourceId(db);
  const links = listTopicLinkRows(db, resourceId);
  const counts = new Map<string, number>();
  const add = (topicId: string): void => {
    counts.set(topicId, (counts.get(topicId) ?? 0) + 1);
  };

  const quranKeys = new Set(listQuranicDuas(db).map((dua) => dua.duaKey));
  const chapters = resolveHadithChapters(db, links.filter((link) => link.targetKind === 'hadith_chapter').map((link) => link.targetKey));
  const duaKeys = existingDuaLinkKeys(db, resourceId, links.filter((link) => link.targetKind === 'dua').map((link) => link.targetKey));
  for (const link of links) {
    if (link.targetKind === 'quran' && quranKeys.has(link.targetKey)) {
      add(link.topicId);
    } else if (link.targetKind === 'hadith_chapter' && chapters.has(link.targetKey)) {
      add(link.topicId);
    } else if (link.targetKind === 'dua' && duaKeys.has(link.targetKey)) {
      add(link.topicId);
    }
  }

  const ordered = DUA_TOPIC_ORDER.filter((id) => (counts.get(id) ?? 0) > 0);
  const unlisted = [...counts.keys()].filter((id) => !DUA_TOPIC_ORDER.includes(id)).sort();
  return [...ordered, ...unlisted].map((id) => ({ id, count: counts.get(id) ?? 0 }));
}

/**
 * The items of one topic, in a stable order: the Quranic duas (Mushaf order), then the hadith dua-book chapters
 * (config position order), then the Duas v2 duas linked to the topic (link position order). Unknown or empty topics return [].
 * A fixed number of queries whatever the number of links: keys are read in batches, and Quran texts in one batch.
 */
export function listDuaTopicItems(
  db: SqlExecutor,
  topicId: string,
  quranReference: (ref: { surah: number; verseFrom: number; verseTo: number }) => string | null = () => null,
): DuaCategoryItem[] {
  const resourceId = activeDuasResourceId(db);
  const links = listTopicLinkRows(db, resourceId, topicId);

  const quranKeys = new Set(links.filter((link) => link.targetKind === 'quran').map((link) => link.targetKey));
  const quranDuas = listQuranicDuas(db).filter((dua) => quranKeys.has(dua.duaKey));
  const chapters = resolveHadithChapters(db, links.filter((link) => link.targetKind === 'hadith_chapter').map((link) => link.targetKey));
  const duaLinks = links.filter((link) => link.targetKind === 'dua');
  const entries = readDuaLinkEntries(db, resourceId, duaLinks.map((link) => link.targetKey));
  const spanEntries = duaLinks.flatMap((link) => {
    const entry = entries.get(link.targetKey);
    return entry !== undefined && 'quranSpan' in entry ? [entry] : [];
  });

  // One Quran text batch for the Quranic duas and the Quran spans of the dua links, in that order.
  const quranTexts = getQuranicDuaTextsBatch(db, [...quranDuas, ...spanEntries.map((entry) => entry.quranSpan)]);
  const quranCard = (duaKey: string, span: QuranSpanRef, text: string): DuaCategoryItem => ({
    kind: 'quran',
    duaKey,
    text,
    quranReference: quranReference({ surah: span.surah, verseFrom: span.verseFrom, verseTo: span.verseTo ?? span.verseFrom }),
  });

  const items: DuaCategoryItem[] = quranDuas.map((dua, index) =>
    quranCard(dua.duaKey, dua, quranTexts[index] ?? ''),
  );

  for (const link of links) {
    if (link.targetKind !== 'hadith_chapter') {
      continue;
    }
    const chapter = chapters.get(link.targetKey);
    if (chapter !== undefined) {
      items.push({
        kind: 'hadith-chapter',
        slug: chapter.collectionSlug,
        bookNumber: chapter.bookNumber,
        chapterNumber: chapter.chapterNumber,
        bookId: chapter.bookId,
        chapterId: chapter.chapterId,
        title: chapter.title,
        count: chapter.hadithCount,
      });
    }
  }

  const spanTextByKey = new Map(spanEntries.map((entry, index) => [entry.duaKey, quranTexts[quranDuas.length + index] ?? ''] as const));
  for (const link of duaLinks) {
    const entry = entries.get(link.targetKey);
    if (entry === undefined) {
      continue;
    }
    if ('quranSpan' in entry) {
      items.push(quranCard(entry.duaKey, entry.quranSpan, spanTextByKey.get(entry.duaKey) ?? ''));
    } else {
      items.push({ kind: 'sourced', duaKey: entry.duaKey, origin: entry.origin, preview: entry.preview });
    }
  }

  return items;
}

/**
 * One entry as a card (ADR 0105 addendum): a sourced dua shows its display text; a Quran span shows its stored verse text
 * in the Quran face, through `content.db` only.
 */
export function groupEntryItem(
  db: SqlExecutor,
  entry: GroupDuaEntry,
  quranReference: (ref: { surah: number; verseFrom: number; verseTo: number }) => string | null,
): DuaCategoryItem {
  if ('quranSpan' in entry) {
    const span = entry.quranSpan;
    return {
      kind: 'quran',
      duaKey: entry.duaKey,
      text: getQuranicDuaText(db, span),
      quranReference: quranReference({ surah: span.surah, verseFrom: span.verseFrom, verseTo: span.verseTo ?? span.verseFrom }),
    };
  }
  return { kind: 'sourced', duaKey: entry.duaKey, origin: entry.origin, preview: entry.preview };
}
