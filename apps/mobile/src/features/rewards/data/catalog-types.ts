import type { QuizCategory } from '@/features/quiz/data/types';

/**
 * Types of the badge catalog (`docs/plans/rewards.md` §5.3). A badge is data: its rule is a discriminated union the engine
 * reads, never a function. The ids are stored in `badges_earned`, so they never change.
 */

export const BADGE_TIERS = ['bronze', 'silver', 'gold', 'platinum'] as const;
export type BadgeTier = (typeof BADGE_TIERS)[number];

/** The 20 sculptures in `design-assets/rewards/` (`<art>-<tier>.webp`). */
export const BADGE_ARTS = [
  'mushaf',
  'khatma',
  'misbaha',
  'streak',
  'fanous',
  'hadith',
  'explore',
  'surah',
  'juz',
  'ayahs',
  'tower',
  'listening',
  'morning',
  'evening',
  'worship',
  'seerah',
  'kahf',
  'names',
  'duas',
  'prayer',
] as const;
export type BadgeArt = (typeof BADGE_ARTS)[number];

/** The families, confirmed by the developer. Do not add or drop one without his word. */
export const BADGE_FAMILIES = [
  'pages.total',
  'pages.day',
  'ayahs.day',
  'surah',
  'juz-hizb',
  'khatma',
  'streak.reading',
  'streak.azkar',
  'listening',
  'azkar',
  'dhikr',
  'misbaha',
  'hadith',
  'duas',
  'names',
  'seerah',
  'guides',
  'occasions',
  'prayer',
  'quiz.run',
  'quiz.total',
  'quiz.climb',
  'quiz.category',
] as const;
export type BadgeFamily = (typeof BADGE_FAMILIES)[number];

/** Hadith references by number only (`docs/plans/rewards-hadith.md`). `number` is the app's own number. */
export type HadithRef = {
  collection: 'bukhari' | 'muslim';
  number: number;
};

/**
 * What the screen needs to write the badge's words. The keys are i18n keys in `rewards` (or an existing key named
 * by `nameKey`). `count` picks the plural form and fills `{{formatted}}` through `formatNumber`, `number` an ordinal (`{{number}}`), `name` a name taken from
 * the content as it is stored (a surah, a dhikr), and `nameKey` a name that is itself a translated key.
 *
 * `ownNameKey` is the badge's own name («نور الألف»). When it is there it is the title, and the text of `titleKey`, which
 * states the exact number, opens the description instead.
 */
export type BadgeText = {
  titleKey: string;
  ownNameKey?: string;
  descriptionKey: string;
  count?: number;
  number?: number;
  name?: string;
  nameKey?: string;
};

/** The personal tables the presence rules read: one row or more means the feature was used. */
export const PRESENCE_SOURCES = ['myDua'] as const;
export type PresenceSource = (typeof PRESENCE_SOURCES)[number];

/** The data of a rule, never a function. Targets are whole numbers. */
export type BadgeRule =
  /** The total of a metric over all days. `per` divides it (seconds to minutes). */
  | { kind: 'sum'; metric: string; target: number; per?: number }
  /** The total of several metrics together (one dhikr said in several sessions). */
  | { kind: 'sum-of'; metrics: readonly string[]; target: number }
  /** The best single day of a metric. */
  | { kind: 'best-day'; metric: string; target: number }
  /** The number of days on which a metric is above zero. */
  | { kind: 'day-count'; metric: string; target: number }
  /** How many distinct metrics start with a prefix (a reciter, a Name, a place). */
  | { kind: 'distinct'; prefix: string; target: number }
  /** The largest total of any one metric with the prefix (one collection). */
  | { kind: 'sum-best-prefix'; prefix: string; target: number }
  /** Mushaf pages read in the inclusive range; the target is the range's page count. */
  | { kind: 'pages-range'; from: number; to: number }
  /** The larger of the least-read page's count and the completed full-Quran khatma plans. */
  | { kind: 'khatma-total'; target: number }
  /** All 604 pages' last read fall in one Ramadan. */
  | { kind: 'khatma-ramadan' }
  /** All 604 pages read within `days` days, or a completed full plan that took no longer. */
  | { kind: 'khatma-window'; days: number }
  /** The longest run of days; the streak numbers come from the streak engine. */
  | { kind: 'streak'; source: 'reading' | 'azkar'; target: number }
  /** Days of one Hijri month with a reading day, in the best year. */
  | { kind: 'hijri-month-days'; month: number; target: number }
  /** Specific days of one Hijri month (or all, or the last ten) read in one year. */
  | { kind: 'hijri-days'; month: number; days: readonly number[] | 'all' | 'lastTen' }
  /** A personal table has at least one row. */
  | { kind: 'present'; source: PresenceSource }
  /** Prayer notifications are on. */
  | { kind: 'flag'; flag: 'prayerNotifications' }
  /** The most correct answers in one climb (quiz, ADR 0140). */
  | { kind: 'quiz-run'; target: number }
  /** The distinct questions ever answered right (quiz). */
  | { kind: 'quiz-total'; target: number }
  /** The climbs that reached the hard questions (quiz). */
  | { kind: 'quiz-climb'; target: number }
  /** The distinct questions of one category ever answered right (quiz). `target` is the category's share of its questions. */
  | { kind: 'quiz-category'; category: string; target: number };

export type HadithBadgeRef = HadithRef;

export type BadgeDef = {
  id: string;
  family: BadgeFamily;
  art: BadgeArt;
  tier: BadgeTier;
  rule: BadgeRule;
  text: BadgeText;
  hadith?: HadithRef;
};

/** A surah or a juz or hizb: its mushaf page range, from the content database. */
export type PageSpan = {
  number: number;
  firstPage: number;
  lastPage: number;
};

export type ChapterSpan = PageSpan & {
  id: number;
  nameArabic: string;
};

/** One counted dhikr: its text as the content stores it, and the key of every session item that holds the same words. */
export type DhikrUnit = {
  /** Sorted. The first one names the badge. */
  unitKeys: readonly string[];
  text: string;
};

/** Everything the catalog needs from `content.db`, read once by the snapshot. */
export type ContentFacts = {
  chapters: readonly ChapterSpan[];
  juz: readonly PageSpan[];
  hizb: readonly PageSpan[];
  dhikrs: readonly DhikrUnit[];
  /** The places that have an event: only these can be visited, so only these count. */
  seerahPlaceCount: number;
  /** The quiz categories of the installed pack (empty when it is not installed: then no quiz badge is in the catalog). */
  quizCategories: readonly QuizCategory[];
};
