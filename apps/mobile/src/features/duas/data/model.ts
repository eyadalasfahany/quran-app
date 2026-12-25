import type { AzkarSegment } from '@/features/azkar/data/model';

export type QuranicDuaSummary = {
  duaKey: string;
  position: number;
  surah: number;
  verseFrom: number;
  verseTo: number | null;
  /** ADR 0093: word positions of a partial-verse span (null = whole verses). */
  wordFrom: number | null;
  wordTo: number | null;
};

export type QuranicDuaDetail = QuranicDuaSummary & {
  total: number;
};

export type PropheticDuaGroup = {
  id: number;
  title: string;
  position: number;
};

export type PropheticDuaSummary = {
  duaKey: string;
  position: number;
  groupId: number | null;
  title: string;
};

export type PropheticDuaDetail = PropheticDuaSummary & {
  hadeeth: string;
  attribution: string;
  grade: string | null;
  explanation: string | null;
  reference: string | null;
  /** Parsed from `dua_hadith.hints` (see `parseDuaHints`). Empty when the dua has none. */
  hints: readonly string[];
  sourceUrl: string;
  index: number;
  total: number;
};

export type PropheticDuaSection = {
  groupId: number | null;
  title: string | null;
  items: PropheticDuaSummary[];
};

/**
 * A Duas category (ADR 0091). Names come from sources only: Taybah writes no theme. `quran` and `hisn` take their
 * name from an i18n key; a HadeethEnc group carries its title as received.
 */
export type DuaCategoryKind = 'quran' | 'hadeethenc' | 'hisn' | 'hadithbook' | 'masnun' | 'sunnahhisn' | 'topic';

/**
 * The installed pack a category reads from: Hisn duas read the `azkar` pack, hadith books the hadith collection pack
 * (ADR 0091 part 4), the rest the `duas` pack.
 */
export type DuaCategorySource = 'duas' | 'azkar' | 'hadith';

export type DuaCategory = {
  /** `quran`, `hadeethenc:<groupId>` or `hisn:<topicId>`. Used in the route (`routes.ts`). */
  id: string;
  kind: DuaCategoryKind;
  /** The i18n key of the name, for `quran` and `hisn` (`azkar.categories.<topicId>`). Null for `hadeethenc`. */
  titleKey: string | null;
  /** The HadeethEnc group title as received, or the hadith book's collection name in Arabic (null when empty). Null for `quran` and `hisn`. */
  title: string | null;
  /** The number of duas in the category. Always at least 1: an empty category is never listed. */
  count: number;
  sourceKind: DuaCategorySource;
  /** `hadithbook` only: the book number as stored (text). Names the book's fallback «كتاب {n}». */
  bookNumber?: string;
  /**
   * `hadithbook` only: the English name of the book's collection (the hadith pack's `title_en`), shown in English. Null
   * when the pack has none. The Arabic name is `title`, which is the collection's name (not the book's).
   */
  titleEn?: string | null;
};

/** A Hisn dua card: an Azkar entry shown in Duas. Opens the Azkar reader (ADR 0091 §3). */
export type HisnDuaItem = {
  kind: 'hisn';
  entryKey: string;
  chapterTitle: string | null;
  preview: string | null;
  quranRefs: { surah: number; verseFrom: number; verseTo: number }[];
  bookNumber: string;
};

/** The source of a Duas v2 sourced dua (ADR 0105). `hadith` is a reviewed excerpt of one hadith with no group (ADR 0154). */
export type SourcedOrigin = 'masnun' | 'sunnah_hisn' | 'hadeethenc' | 'hadith';

/** One ordered piece of a sourced dua: a text block, or a Quran quote with its word range (ADR 0093). */
export type SourcedSegment = Pick<
  AzkarSegment,
  'position' | 'kind' | 'textAr' | 'quranSurah' | 'quranVerseFrom' | 'quranVerseTo' | 'wordFrom' | 'wordTo'
>;

/** A sourced dua in a list: its key, group, origin and the preview text (never a Quran quote). */
export type SourcedDuaSummary = {
  duaKey: string;
  position: number;
  groupId: number | null;
  origin: SourcedOrigin;
  preview: string;
};

/** A Quran span a Masnun or Hisn group holds (ADR 0105 addendum): read from `content.db`, shown as a Quran span. */
export type QuranSpanRef = {
  surah: number;
  verseFrom: number;
  verseTo: number | null;
  wordFrom: number | null;
  wordTo: number | null;
};

/** A Quran-span entry of a group. Its `quranSpan` tells it apart from a sourced summary. */
export type QuranSpanDuaSummary = { duaKey: string; position: number; groupId: number; quranSpan: QuranSpanRef };

/** One entry of a group's list: a sourced dua, or a Quran span (`'quranSpan' in entry`). */
export type GroupDuaEntry = SourcedDuaSummary | QuranSpanDuaSummary;

/** A sourced dua's detail. `textAr` is the display text, stored as is. */
export type SourcedDuaDetail = {
  itemId: number;
  resourceId: number;
  duaKey: string;
  position: number;
  groupId: number | null;
  origin: SourcedOrigin;
  textAr: string;
  instructionAr: string | null;
  textEn: string | null;
  reference: string | null;
  segments: SourcedSegment[];
  hasFullHadith: boolean;
};

/** A Masnun or Hisn chapter (ADR 0105): a top-level group of the source, with its count of sourced duas. */
export type SourcedChapter = { id: number; title: string; position: number; count: number };

/** A HadeethEnc dua card. Its title is the only text shown in the list. */
export type HadithDuaItem = {
  kind: 'hadith';
  duaKey: string;
  preview: string;
};

/**
 * A Quranic dua card: the stored verse text in the Quran face (never truncated) and its surah and verses. `text` is
 * empty when the verses are missing from the pack.
 */
export type QuranDuaItem = {
  kind: 'quran';
  duaKey: string;
  text: string;
  quranReference: string | null;
};

/**
 * A favourite's Duas category, for its muted line (the favourites list). A Quranic dua is «من القرآن الكريم», a Hisn
 * dua its topic, a prophetic dua its HadeethEnc group title as received.
 */
export type DuaFavoriteCategory =
  | { kind: 'quran' }
  | { kind: 'hisn'; topicId: string }
  | { kind: 'hadeethenc'; title: string | null }
  | { kind: 'masnun'; title: string | null }
  | { kind: 'sunnahhisn'; title: string | null };

/** A Duas v2 sourced dua card (ADR 0105). `preview` is the display text, or its text blocks when it quotes the Quran. */
export type SourcedDuaItem = {
  kind: 'sourced';
  duaKey: string;
  origin: SourcedOrigin;
  preview: string;
};

/** A hadith in a hadith-book category (ADR 0091 part 4). Opens the hadith reader. `preview` is the stored `text_ar`. */
export type HadithEntryItem = {
  kind: 'hadith-entry';
  slug: string;
  hadithNumber: string;
  preview: string;
};

/**
 * A hadith dua-book chapter in a topic (ADR 0092 decision 10). Opens the chapter in the hadith reader. `title` is the
 * chapter's Arabic title (null when empty); `count` is its hadith count.
 */
export type HadithChapterItem = {
  kind: 'hadith-chapter';
  slug: string;
  bookNumber: string;
  chapterNumber: number;
  /** The ids the hadith reader route needs (`hadithHref.chapter`). */
  bookId: number;
  chapterId: number;
  title: string | null;
  count: number;
};

export type DuaCategoryItem = HisnDuaItem | HadithDuaItem | QuranDuaItem | HadithEntryItem | HadithChapterItem | SourcedDuaItem;
