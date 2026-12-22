import type { SqlExecutor } from '@/core/db/sql-executor';
import type { HijriDate } from '@/features/hijri/data/hijri-date';
import { OTHER_PLACE_ID } from '@/features/seerah/types';

import { localDateKey } from './activity-repository';
import { SEERAH_ERAS, type ChapterSpan, type ContentFacts, type PageSpan } from './catalog-types';
import { mergeDhikrs, type DhikrItem } from './dhikr-units';

/** The mushaf has 604 pages (ADR 0090). */
export const MUSHAF_PAGE_COUNT = 604;

const DAY_MS = 86_400_000;
const RAMADAN = 9;

export type MetricTotals = {
  total: number;
  best: number;
  days: number;
};

export type ReadPageRow = {
  timesRead: number;
  firstReadAt: number;
  lastReadDate: string;
};

/** Rows that say a personal feature was used at least once. */
export type PresenceCounts = Record<'bookmark' | 'note' | 'highlight' | 'khatma' | 'reminder' | 'reciterFavourite' | 'zakat' | 'download' | 'myDua', number>;

export type StreakInput = {
  readingLongest: number;
  azkarLongest: number;
};

/** Everything the rules need, read once. Evaluating a catalog against it never touches a database. */
export type RewardsSnapshot = {
  now: number;
  /** One entry per metric name in `activity_days`. */
  metrics: ReadonlyMap<string, MetricTotals>;
  readPages: ReadonlyMap<number, ReadPageRow>;
  presence: PresenceCounts;
  /** Days from the start date to the completion day, both included, for each completed full-Quran plan. */
  fullPlanDays: readonly number[];
  streaks: StreakInput;
  discovered: ReadonlySet<string>;
  prayerNotificationsOn: boolean;
  /** Reading days by Hijri month, keyed `${year}-${month}`, holding the day numbers. */
  hijriReadDays: ReadonlyMap<string, ReadonlySet<number>>;
  /** The length of each Hijri month in `hijriReadDays`, keyed the same way. */
  hijriMonthLengths: ReadonlyMap<string, number>;
  /** For each Hijri year: how many pages have their last read in that year's Ramadan. */
  ramadanLastReadPages: ReadonlyMap<number, number>;
  /** The day index of every page's first read, ascending (`dayIndex`). */
  firstReadDays: readonly number[];
  /** The day index of every page's last read, ascending (`dayIndex`). */
  lastReadDays: readonly number[];
  content: ContentFacts;
};

export type BuildSnapshotInput = {
  db: SqlExecutor;
  contentDb: SqlExecutor;
  streaks: StreakInput;
  discoverDone: ReadonlySet<string>;
  prayerNotificationsOn: boolean;
  /** The app's Hijri date for a local day, with the user's adjustment; null when the calendar is unavailable. */
  hijriOf: (date: Date) => HijriDate | null;
  now: number;
  /** The content facts from an earlier read of the same installed content; read from `contentDb` when absent. */
  content?: ContentFacts;
};

/** A local calendar day at noon, from its 'YYYY-MM-DD' key. */
export function dateFromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1, 12, 0, 0, 0);
}

/** A whole-day number for a local 'YYYY-MM-DD' key, so differences count days across DST changes. */
export function dayIndex(key: string): number {
  const [year, month, day] = key.split('-').map(Number);
  return Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1) / DAY_MS;
}

export function hijriKey(year: number, month: number): string {
  return `${year}-${month}`;
}

function shiftDay(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12, 0, 0, 0);
}

/**
 * The number of days in the Hijri month of `hijri`, found from the app's own calendar: step back to its first day, then
 * count the days that still read as that month. Returns 0 when the calendar is unavailable.
 */
export function hijriMonthLength(hijriOf: (date: Date) => HijriDate | null, date: Date, hijri: HijriDate): number {
  const first = shiftDay(date, -(hijri.day - 1));
  let length = 0;
  while (length < 32) {
    const current = hijriOf(shiftDay(first, length));
    if (current === null || current.year !== hijri.year || current.month !== hijri.month) {
      break;
    }
    length += 1;
  }
  return length >= 29 ? length : 0;
}

function readMetrics(db: SqlExecutor): Map<string, MetricTotals> {
  const rows = db.all<{ metric: string; total: number; best: number; days: number }>(
    `SELECT metric, SUM(value) AS total, MAX(value) AS best, COUNT(*) AS days
     FROM activity_days
     WHERE metric NOT LIKE 'item:%'
     GROUP BY metric`,
  );
  return new Map(rows.map((row) => [row.metric, { total: row.total, best: row.best, days: row.days }]));
}

function readPageRows(db: SqlExecutor): Map<number, ReadPageRow> {
  const rows = db.all<{ page: number; timesRead: number; firstReadAt: number; lastReadDate: string }>(
    `SELECT page, times_read AS timesRead, first_read_at AS firstReadAt, last_read_date AS lastReadDate
     FROM read_pages`,
  );
  return new Map(rows.map((row) => [row.page, { timesRead: row.timesRead, firstReadAt: row.firstReadAt, lastReadDate: row.lastReadDate }]));
}

function count(db: SqlExecutor, sql: string): number {
  return db.get<{ count: number }>(sql)?.count ?? 0;
}

function readPresence(db: SqlExecutor): PresenceCounts {
  return {
    bookmark: count(db, 'SELECT COUNT(*) AS count FROM bookmarks WHERE deleted_at IS NULL'),
    note: count(db, 'SELECT COUNT(*) AS count FROM notes WHERE deleted_at IS NULL'),
    highlight: count(db, 'SELECT COUNT(*) AS count FROM highlights WHERE deleted_at IS NULL'),
    khatma: count(db, 'SELECT COUNT(*) AS count FROM khatma_plans WHERE deleted_at IS NULL'),
    reminder: count(
      db,
      `SELECT (SELECT COUNT(*) FROM azkar_reminders WHERE enabled = 1) + (SELECT COUNT(*) FROM khatma_reminders WHERE enabled = 1) AS count`,
    ),
    reciterFavourite: count(db, 'SELECT COUNT(*) AS count FROM reciter_favorites'),
    zakat: count(db, 'SELECT COUNT(*) AS count FROM zakat_date'),
    download: count(db, "SELECT COUNT(*) AS count FROM downloads WHERE status = 'done'"),
    myDua: count(db, 'SELECT COUNT(*) AS count FROM my_duas'),
  };
}

function readFullPlanDays(db: SqlExecutor): number[] {
  const rows = db.all<{ startDate: string; completedAt: number | null }>(
    `SELECT start_date AS startDate, completed_at AS completedAt
     FROM khatma_plans
     WHERE status = 'completed' AND start_verse_id = 1 AND end_verse_id = 6236 AND deleted_at IS NULL`,
  );
  return rows.flatMap((row) =>
    row.completedAt === null ? [] : [dayIndex(localDateKey(row.completedAt)) - dayIndex(row.startDate) + 1],
  );
}

/** The counted items (3 or more) of the session categories, with their segments in order. */
function readDhikrItems(contentDb: SqlExecutor): DhikrItem[] {
  const rows = contentDb.all<{ unitKey: string; text: string | null; surah: number | null; verseFrom: number | null; verseTo: number | null }>(
    `SELECT i.item_key AS unitKey, s.text_ar AS text, s.quran_surah AS surah, s.quran_verse_from AS verseFrom,
       s.quran_verse_to AS verseTo
     FROM azkar_items i
     JOIN azkar_segments s ON s.resource_id = i.resource_id AND s.item_id = i.id
     WHERE i.kind = 'recitation' AND i.required_count >= 3 AND i.repeat_group IS NULL
       AND EXISTS (
         SELECT 1 FROM azkar_entry_categories ec
         JOIN azkar_categories c ON c.resource_id = ec.resource_id AND c.id = ec.category_id
         WHERE ec.resource_id = i.resource_id AND ec.entry_id = i.entry_id AND c.kind = 'session')
     ORDER BY i.item_key, s.position`,
  );
  const items = new Map<string, DhikrItem['segments'][number][]>();
  for (const { unitKey, ...segment } of rows) {
    items.set(unitKey, [...(items.get(unitKey) ?? []), segment]);
  }
  return [...items].map(([unitKey, segments]) => ({ unitKey, segments }));
}

/** The eras and places the events really have, so no Seerah badge waits for something that cannot be opened. */
function readSeerahFacts(contentDb: SqlExecutor): Pick<ContentFacts, 'seerahEras' | 'seerahPlaceCount'> {
  const events = contentDb.all<{ era: string | null; placeId: number | null; also: string }>(
    'SELECT era, place_id AS placeId, also FROM seerah_events',
  );
  const others = contentDb.all<{ id: number }>('SELECT id FROM seerah_places WHERE slug = ?', [OTHER_PLACE_ID]);
  const eras = new Set(events.map((event) => event.era));
  const places = new Set(events.flatMap((event) => [...(event.placeId === null ? [] : [event.placeId]), ...(JSON.parse(event.also) as number[])]));
  for (const { id } of others) {
    places.delete(id);
  }
  return { seerahEras: SEERAH_ERAS.filter((era) => eras.has(era)), seerahPlaceCount: places.size };
}

function readContentFacts(contentDb: SqlExecutor): ContentFacts {
  const chapters = contentDb
    .all<{ id: number; nameArabic: string; firstPage: number; lastPage: number }>(
      `SELECT id, name_arabic AS nameArabic, page_start AS firstPage, page_end AS lastPage
       FROM chapters ORDER BY id`,
    )
    .map((row): ChapterSpan => ({ ...row, number: row.id }));
  const spans = (column: 'juz' | 'hizb'): PageSpan[] =>
    contentDb.all<PageSpan>(
      `SELECT ${column} AS number, MIN(page) AS firstPage, MAX(page) AS lastPage
       FROM verses GROUP BY ${column} ORDER BY ${column}`,
    );
  const nameOf = new Map(chapters.map((chapter) => [chapter.id, chapter.nameArabic]));
  return {
    chapters,
    juz: spans('juz'),
    hizb: spans('hizb'),
    dhikrs: mergeDhikrs(readDhikrItems(contentDb), (surah) => nameOf.get(surah)),
    ...readSeerahFacts(contentDb),
  };
}

/** Counts the Hijri reading days, their months' lengths and the Ramadan last-reads, using the app's own calendar. */
function hijriFacts(
  hijriOf: (date: Date) => HijriDate | null,
  readingDates: readonly string[],
  pages: ReadonlyMap<number, ReadPageRow>,
): Pick<RewardsSnapshot, 'hijriReadDays' | 'hijriMonthLengths' | 'ramadanLastReadPages'> {
  const hijriReadDays = new Map<string, Set<number>>();
  const hijriMonthLengths = new Map<string, number>();
  for (const key of readingDates) {
    const date = dateFromKey(key);
    const hijri = hijriOf(date);
    if (hijri === null) {
      continue;
    }
    const monthKey = hijriKey(hijri.year, hijri.month);
    const days = hijriReadDays.get(monthKey) ?? new Set<number>();
    days.add(hijri.day);
    hijriReadDays.set(monthKey, days);
    if (!hijriMonthLengths.has(monthKey)) {
      const length = hijriMonthLength(hijriOf, date, hijri);
      if (length > 0) {
        hijriMonthLengths.set(monthKey, length);
      }
    }
  }

  const ramadanLastReadPages = new Map<number, number>();
  for (const row of pages.values()) {
    const hijri = hijriOf(dateFromKey(row.lastReadDate));
    if (hijri !== null && hijri.month === RAMADAN) {
      ramadanLastReadPages.set(hijri.year, (ramadanLastReadPages.get(hijri.year) ?? 0) + 1);
    }
  }
  return { hijriReadDays, hijriMonthLengths, ramadanLastReadPages };
}

/**
 * Reads everything the rules need, once: one `GROUP BY metric` over `activity_days`, the read pages, the personal
 * tables, and the content's page ranges, dhikr units and Seerah eras. Nothing here is hard-coded from the content.
 */
export function buildSnapshot(input: BuildSnapshotInput): RewardsSnapshot {
  const { db, contentDb, hijriOf } = input;
  const pages = readPageRows(db);
  const readingDates = db
    .all<{ date: string }>("SELECT date FROM activity_days WHERE metric = 'reading_day' AND value > 0 ORDER BY date")
    .map((row) => row.date);
  const firstReadDays = [...pages.values()].map((row) => dayIndex(localDateKey(row.firstReadAt))).sort((a, b) => a - b);
  const lastReadDays = [...pages.values()].map((row) => dayIndex(row.lastReadDate)).sort((a, b) => a - b);

  return {
    now: input.now,
    metrics: readMetrics(db),
    readPages: pages,
    presence: readPresence(db),
    fullPlanDays: readFullPlanDays(db),
    streaks: input.streaks,
    discovered: input.discoverDone,
    prayerNotificationsOn: input.prayerNotificationsOn,
    ...hijriFacts(hijriOf, readingDates, pages),
    firstReadDays,
    lastReadDays,
    content: input.content ?? readContentFacts(contentDb),
  };
}
