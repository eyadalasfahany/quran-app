import { HADITH_COLLECTION_ORDER } from '@/features/hadith/constants';

import { APPROVED_HADITH } from './badge-text';
import type {
  BadgeArt,
  BadgeDef,
  BadgeFamily,
  BadgeRule,
  BadgeTier,
  BadgeText,
  ContentFacts,
  PageSpan,
} from './catalog-types';
import { METRIC_PREFIXES, METRICS, metricId } from './metrics';

// The badge lists. Every number here is a target from `docs/plans/rewards.md` §5.3 (developer, 22 Dec 2026). The page
// ranges, juz, hizb, Seerah eras and dhikr units are read from the content and never typed here.

const TIERS: readonly BadgeTier[] = ['bronze', 'silver', 'gold', 'platinum'];

const PAGES_TOTAL = [1, 2, 5, 10, 20, 50, 100, 200, 300, 400, 500, 604, 1000, 2000, 5000, 10000];
const PAGES_DAY = [1, 2, 5, 10, 20, 40, 60];
const AYAHS_DAY = [10, 100, 1000];
const KHATMA_TOTAL = [1, 2, 3, 5, 10, 25];
const STREAK_READING = [1, 3, 7, 10, 14, 21, 30, 40, 60, 100, 150, 200, 300, 365, 500, 1000];
const STREAK_AZKAR = [1, 7, 30, 100];
const LISTEN_MINUTES = [10, 60, 300, 1000, 5000];
const LISTEN_SURAHS = [1, 10, 50, 114];
const LISTEN_RECITERS = [3, 5, 10];
const AZKAR_CATEGORIES = ['morning', 'evening', 'after_prayer', 'before_sleep', 'after_waking'] as const;
const AZKAR_TARGETS = [1, 7, 30, 100, 365];
const DHIKR_TARGETS = [100, 1000, 10000];
const MISBAHA_TAPS = [100, 1000, 10000, 100000, 1000000];
const MISBAHA_DAYS = [7, 30, 100];
const HADITH_READ = [1, 10, 100, 1000];
/** The ten fawazahmed0 collections (the first ten of the canonical order, ADR 0042). */
const HADITH_BADGE_SLUGS = HADITH_COLLECTION_ORDER.slice(0, 10);
/** The hadith a collection's badge asks for: ten, read in that collection (any days). */
const HADITH_COLLECTION_TARGET = 10;
const DUAS_READ = [1, 10, 50];
const NAMES = [33, 66, 99];
const WORSHIP_GUIDES = ['hajj', 'umrah', 'siyam'] as const;
const PRAYER_GUIDE_PARTS = ['wudu', 'salah', 'fiqh'] as const;
const KAHF_FRIDAYS = [4, 12, 52];
const RAMADAN_READING_DAYS = [1, 5, 10];

/** The families whose badges each have a name of their own, in `rewards.names.<badge id>`. */
const NAMED_FAMILIES: ReadonlySet<BadgeFamily> = new Set<BadgeFamily>([
  'pages.total',
  'pages.day',
  'ayahs.day',
  'streak.reading',
  'streak.azkar',
  'azkar',
  'misbaha',
  'names',
]);

/** The other badges with a name of their own: only the ones a family counts (`<prefix>.<target>`). */
const NAMED_PREFIXES = ['khatma.total.', 'listening.', 'hadith.read.', 'hadith.book.', 'duas.read.', 'occasions.kahf.', 'occasions.ramadan.days.'];

function ownNameOf(id: string, family: BadgeFamily): { ownNameKey: string } | null {
  const named = NAMED_FAMILIES.has(family) || NAMED_PREFIXES.some((prefix) => id.startsWith(prefix));
  return named ? { ownNameKey: `rewards.names.${id}` } : null;
}

/** The tier of the step at `step` out of `TIERS.length - 1` (0 = bronze, 3 = platinum). */
function tierByStep(step: number): BadgeTier {
  return TIERS[Math.min(Math.max(step, 0), TIERS.length - 1)] ?? 'bronze';
}

/** Tiers by a badge's place in its family: the first bronze, then silver and gold, the last platinum. */
function tierAt(index: number, count: number): BadgeTier {
  if (count <= 1) {
    return 'bronze';
  }
  return tierByStep(Math.round((index / (count - 1)) * (TIERS.length - 1)));
}

type Options = { hadith?: BadgeDef['hadith']; tier?: BadgeTier };

function badge(
  id: string,
  family: BadgeFamily,
  art: BadgeArt,
  tier: BadgeTier,
  rule: BadgeRule,
  text: BadgeText,
  options: Options = {},
): BadgeDef {
  return {
    id,
    family,
    art,
    tier: options.tier ?? tier,
    rule,
    text: { ...text, ...ownNameOf(id, family) },
    ...(options.hadith === undefined ? {} : { hadith: options.hadith }),
  };
}

/** A family of numeric targets, in order: one badge per target, tiers by place. */
function countFamily<T extends number>(
  targets: readonly T[],
  make: (target: T, tier: BadgeTier, index: number) => BadgeDef,
): BadgeDef[] {
  return targets.map((target, index) => make(target, tierAt(index, targets.length), index));
}

function pagesTotal(): BadgeDef[] {
  return countFamily(PAGES_TOTAL, (n, tier) =>
    badge(
      `pages.total.${n}`,
      'pages.total',
      'mushaf',
      tier,
      { kind: 'sum', metric: METRICS.quranPages, target: n },
      { titleKey: 'rewards.families.pagesTotal.title', descriptionKey: 'rewards.families.pagesTotal.description', count: n },
    ),
  );
}

function pagesDay(): BadgeDef[] {
  return countFamily(PAGES_DAY, (n, tier) =>
    badge(
      `pages.day.${n}`,
      'pages.day',
      'tower',
      tier,
      { kind: 'best-day', metric: METRICS.quranPages, target: n },
      { titleKey: 'rewards.families.pagesDay.title', descriptionKey: 'rewards.families.pagesDay.description', count: n },
    ),
  );
}

function ayahsDay(): BadgeDef[] {
  return countFamily(AYAHS_DAY, (n, tier) =>
    badge(
      `ayahs.day.${n}`,
      'ayahs.day',
      'ayahs',
      tier,
      { kind: 'best-day', metric: METRICS.quranAyahs, target: n },
      { titleKey: 'rewards.families.ayahsDay.title', descriptionKey: 'rewards.families.ayahsDay.description', count: n },
    ),
  );
}

/** Every surah, with its page range from the content. Each is a badge of its own, shown from the start. */
function surahs(content: ContentFacts): BadgeDef[] {
  const pagesOf = (span: PageSpan) => span.lastPage - span.firstPage + 1;
  const byLength = [...content.chapters].sort((a, b) => pagesOf(a) - pagesOf(b) || a.id - b.id);
  return content.chapters.map((chapter) => {
    const rank = byLength.findIndex((other) => other.id === chapter.id);
    return badge(
      `surah.${chapter.id}`,
      'surah',
      'surah',
      tierAt(rank, byLength.length),
      { kind: 'pages-range', from: chapter.firstPage, to: chapter.lastPage },
      {
        titleKey: 'rewards.families.surah.title',
        descriptionKey: 'rewards.families.surah.description',
        name: chapter.nameArabic,
      },
    );
  });
}

function juzAndHizb(content: ContentFacts): BadgeDef[] {
  // No juz is worth more than another, so every juz has one tier and every hizb (half a juz) the one below it.
  const span = (prefix: 'juz' | 'hizb', tier: BadgeTier, spans: readonly PageSpan[]): BadgeDef[] =>
    spans.map((pages) =>
      badge(
        `${prefix}.${pages.number}`,
        'juz-hizb',
        'juz',
        tier,
        { kind: 'pages-range', from: pages.firstPage, to: pages.lastPage },
        {
          titleKey: `rewards.families.${prefix}.title`,
          descriptionKey: `rewards.families.${prefix}.description`,
          number: pages.number,
        },
      ),
    );
  return [...span('juz', 'silver', content.juz), ...span('hizb', 'bronze', content.hizb)];
}

function khatmas(): BadgeDef[] {
  const total = countFamily(KHATMA_TOTAL, (n, tier) =>
    badge(
      `khatma.total.${n}`,
      'khatma',
      'khatma',
      tier,
      { kind: 'khatma-total', target: n },
      { titleKey: 'rewards.families.khatmaTotal.title', descriptionKey: 'rewards.families.khatmaTotal.description', count: n },
    ),
  );
  const ramadan = badge(
    'khatma.ramadan',
    'khatma',
    'khatma',
    'platinum',
    { kind: 'khatma-ramadan' },
    { titleKey: 'rewards.badges.khatmaRamadan.title', descriptionKey: 'rewards.badges.khatmaRamadan.description' },
  );
  const days30 = badge(
    'khatma.30days',
    'khatma',
    'khatma',
    'gold',
    { kind: 'khatma-window', days: 30 },
    { titleKey: 'rewards.badges.khatma30days.title', descriptionKey: 'rewards.badges.khatma30days.description' },
    { hadith: APPROVED_HADITH.khatma30days },
  );
  const days7 = badge(
    'khatma.7days',
    'khatma',
    'khatma',
    'platinum',
    { kind: 'khatma-window', days: 7 },
    { titleKey: 'rewards.badges.khatma7days.title', descriptionKey: 'rewards.badges.khatma7days.description' },
  );
  return [...total, ramadan, days30, days7];
}

function streaks(): BadgeDef[] {
  const reading = countFamily(STREAK_READING, (n, tier) =>
    badge(
      `streak.reading.${n}`,
      'streak.reading',
      'streak',
      tier,
      { kind: 'streak', source: 'reading', target: n },
      { titleKey: 'rewards.families.streakReading.title', descriptionKey: 'rewards.families.streakReading.description', count: n },
      { hadith: APPROVED_HADITH.streakReading },
    ),
  );
  const azkar = countFamily(STREAK_AZKAR, (n, tier) =>
    badge(
      `streak.azkar.${n}`,
      'streak.azkar',
      'streak',
      tier,
      { kind: 'streak', source: 'azkar', target: n },
      { titleKey: 'rewards.families.streakAzkar.title', descriptionKey: 'rewards.families.streakAzkar.description', count: n },
    ),
  );
  return [...reading, ...azkar];
}

function listening(): BadgeDef[] {
  const minutes = countFamily(LISTEN_MINUTES, (n, tier) =>
    badge(
      `listening.minutes.${n}`,
      'listening',
      'listening',
      tier,
      { kind: 'sum', metric: METRICS.quranListenSeconds, target: n, per: 60 },
      { titleKey: 'rewards.families.listenMinutes.title', descriptionKey: 'rewards.families.listenMinutes.description', count: n },
    ),
  );
  const surahsHeard = countFamily(LISTEN_SURAHS, (n, tier) =>
    badge(
      `listening.surah.${n}`,
      'listening',
      'listening',
      tier,
      { kind: 'distinct', prefix: METRIC_PREFIXES.listenSurah, target: n },
      { titleKey: 'rewards.families.listenSurahs.title', descriptionKey: 'rewards.families.listenSurahs.description', count: n },
    ),
  );
  const reciters = countFamily(LISTEN_RECITERS, (n, tier) =>
    badge(
      `listening.reciters.${n}`,
      'listening',
      'listening',
      tier,
      { kind: 'distinct', prefix: METRIC_PREFIXES.listenReciter, target: n },
      { titleKey: 'rewards.families.listenReciters.title', descriptionKey: 'rewards.families.listenReciters.description', count: n },
    ),
  );
  return [...minutes, ...surahsHeard, ...reciters];
}

function azkar(): BadgeDef[] {
  return AZKAR_CATEGORIES.flatMap((category) => {
    const art: BadgeArt = category === 'evening' || category === 'before_sleep' ? 'evening' : category === 'after_prayer' ? 'prayer' : 'morning';
    return countFamily(AZKAR_TARGETS, (n, tier) =>
      badge(
        `azkar.${category}.${n}`,
        'azkar',
        art,
        tier,
        { kind: 'sum', metric: metricId(METRIC_PREFIXES.azkarSession, category), target: n },
        {
          titleKey: 'rewards.families.azkar.title',
          descriptionKey: 'rewards.families.azkar.description',
          count: n,
          nameKey: `azkar.categories.${category}`,
        },
        category === 'after_prayer' ? { hadith: APPROVED_HADITH.azkarAfterPrayer } : {},
      ),
    );
  });
}

/** One badge per counted dhikr of the installed Azkar and per target. Its name is the dhikr's own text. */
function dhikrs(content: ContentFacts): BadgeDef[] {
  return content.dhikrs.flatMap((unit) =>
    countFamily(DHIKR_TARGETS, (n, tier) =>
      badge(
        `dhikr.${unit.unitKeys[0]}.${n}`,
        'dhikr',
        'misbaha',
        tier,
        { kind: 'sum-of', metrics: unit.unitKeys.map((key) => metricId(METRIC_PREFIXES.dhikr, key)), target: n },
        { titleKey: 'rewards.families.dhikr.title', descriptionKey: 'rewards.families.dhikr.description', count: n, name: unit.text },
      ),
    ),
  );
}

function misbaha(): BadgeDef[] {
  const hadith = { hadith: APPROVED_HADITH.misbaha };
  const taps = countFamily(MISBAHA_TAPS, (n, tier) =>
    badge(
      `misbaha.taps.${n}`,
      'misbaha',
      'misbaha',
      tier,
      { kind: 'sum', metric: METRICS.sibhaTaps, target: n },
      { titleKey: 'rewards.families.misbahaTaps.title', descriptionKey: 'rewards.families.misbahaTaps.description', count: n },
      hadith,
    ),
  );
  const days = countFamily(MISBAHA_DAYS, (n, tier) =>
    badge(
      `misbaha.days.${n}`,
      'misbaha',
      'misbaha',
      tier,
      { kind: 'sum', metric: METRICS.sibhaTarget, target: n },
      { titleKey: 'rewards.families.misbahaDays.title', descriptionKey: 'rewards.families.misbahaDays.description', count: n },
      hadith,
    ),
  );
  return [...taps, ...days];
}

function hadith(): BadgeDef[] {
  const read = countFamily(HADITH_READ, (n, tier) =>
    badge(
      `hadith.read.${n}`,
      'hadith',
      'hadith',
      tier,
      { kind: 'sum', metric: METRICS.hadithRead, target: n },
      { titleKey: 'rewards.families.hadithRead.title', descriptionKey: 'rewards.families.hadithRead.description', count: n },
    ),
  );
  const collections = HADITH_BADGE_SLUGS.map((slug) =>
    badge(
      `hadith.collection.${slug}`,
      'hadith',
      'hadith',
      'bronze',
      { kind: 'sum', metric: metricId(METRIC_PREFIXES.hadithCollection, slug), target: HADITH_COLLECTION_TARGET },
      {
        titleKey: 'rewards.families.hadithCollection.title',
        descriptionKey: 'rewards.families.hadithCollection.description',
        // `number` (not `count`) fills {{formatted}} without making the title a plural: the title is the book's name.
        number: HADITH_COLLECTION_TARGET,
        nameKey: `rewards.collections.${slug}`,
      },
    ),
  );
  const oneBook = badge(
    'hadith.book.40',
    'hadith',
    'hadith',
    'gold',
    { kind: 'sum-best-prefix', prefix: METRIC_PREFIXES.hadithCollection, target: 40 },
    { titleKey: 'rewards.families.hadithBook.title', descriptionKey: 'rewards.families.hadithBook.description', count: 40 },
  );
  return [...read, ...collections, oneBook];
}

function duas(): BadgeDef[] {
  const read = countFamily(DUAS_READ, (n, tier) =>
    badge(
      `duas.read.${n}`,
      'duas',
      'duas',
      tier,
      { kind: 'sum', metric: METRICS.duaRead, target: n },
      { titleKey: 'rewards.families.duasRead.title', descriptionKey: 'rewards.families.duasRead.description', count: n },
    ),
  );
  const first = badge(
    'duas.first',
    'duas',
    'duas',
    'bronze',
    { kind: 'present', source: 'myDua' },
    { titleKey: 'rewards.badges.duaFirst.title', descriptionKey: 'rewards.badges.duaFirst.description' },
  );
  return [...read, first];
}

function names(): BadgeDef[] {
  return countFamily(NAMES, (n, tier) =>
    badge(
      `names.${n}`,
      'names',
      'names',
      tier,
      { kind: 'distinct', prefix: METRIC_PREFIXES.name, target: n },
      { titleKey: 'rewards.families.names.title', descriptionKey: 'rewards.families.names.description', count: n },
      { tier: n === 99 ? 'platinum' : tier },
    ),
  );
}

function seerah(content: ContentFacts): BadgeDef[] {
  const places =
    content.seerahPlaceCount > 0
      ? [
          badge(
            'seerah.places',
            'seerah',
            'seerah',
            'platinum',
            { kind: 'distinct', prefix: METRIC_PREFIXES.seerahPlace, target: content.seerahPlaceCount },
            {
              titleKey: 'rewards.families.seerahPlaces.title',
              descriptionKey: 'rewards.families.seerahPlaces.description',
              count: content.seerahPlaceCount,
            },
          ),
        ]
      : [];
  return places;
}

function guides(): BadgeDef[] {
  const worship = WORSHIP_GUIDES.map((guide) =>
    badge(
      `guides.${guide}`,
      'guides',
      'worship',
      'bronze',
      { kind: 'sum', metric: metricId(METRIC_PREFIXES.guide, guide), target: 1 },
      { titleKey: 'rewards.badges.guide.title', descriptionKey: 'rewards.badges.guide.description', nameKey: `worshipGuide.names.${guide}` },
    ),
  );
  const prayer = PRAYER_GUIDE_PARTS.map((part) =>
    badge(
      `guides.prayer.${part}`,
      'guides',
      'worship',
      'bronze',
      { kind: 'sum', metric: metricId(METRIC_PREFIXES.guide, part), target: 1 },
      {
        titleKey: 'rewards.badges.guide.title',
        descriptionKey: 'rewards.badges.guide.description',
        // The guide's tab keeps its own name (`prayerGuide.parts.fiqh`); the badge's name is the one that says what it is.
        nameKey: part === 'fiqh' ? 'rewards.guideNames.fiqh' : `prayerGuide.parts.${part}`,
      },
    ),
  );
  return [...worship, ...prayer];
}

/** The occasions, from the app's Hijri calendar (a reading day is dated by it, with the user's adjustment). */
function occasions(): BadgeDef[] {
  const kahf = countFamily(KAHF_FRIDAYS, (n, tier) =>
    badge(
      `occasions.kahf.${n}`,
      'occasions',
      'kahf',
      tier,
      { kind: 'day-count', metric: METRICS.kahfFriday, target: n },
      { titleKey: 'rewards.occasions.kahf.title', descriptionKey: 'rewards.occasions.kahf.description', count: n },
    ),
  );
  const ramadanDays = countFamily(RAMADAN_READING_DAYS, (n, tier) =>
    badge(
      `occasions.ramadan.days.${n}`,
      'occasions',
      'fanous',
      tier,
      { kind: 'hijri-month-days', month: 9, target: n },
      { titleKey: 'rewards.occasions.ramadanDays.title', descriptionKey: 'rewards.occasions.ramadanDays.description', count: n },
    ),
  );
  const hijri = (id: string, rule: BadgeRule, key: string, art: BadgeArt): BadgeDef =>
    badge(id, 'occasions', art, 'bronze', rule, {
      titleKey: `rewards.occasions.${key}.title`,
      descriptionKey: `rewards.occasions.${key}.description`,
    });
  return [
    ...kahf,
    ...ramadanDays,
    hijri('occasions.ramadan.all', { kind: 'hijri-days', month: 9, days: 'all' }, 'ramadanAll', 'fanous'),
    hijri('occasions.ramadan.lastTen', { kind: 'hijri-days', month: 9, days: 'lastTen' }, 'ramadanLastTen', 'fanous'),
    hijri('occasions.arafah', { kind: 'hijri-days', month: 12, days: [9] }, 'arafah', 'fanous'),
    hijri('occasions.dhulHijjah.first', { kind: 'hijri-days', month: 12, days: [1] }, 'dhulHijjahFirst', 'fanous'),
    hijri(
      'occasions.dhulHijjah.nine',
      { kind: 'hijri-days', month: 12, days: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
      'dhulHijjahNine',
      'fanous',
    ),
    hijri('occasions.muharram1', { kind: 'hijri-days', month: 1, days: [1] }, 'muharram1', 'fanous'),
    hijri('occasions.ashura', { kind: 'hijri-days', month: 1, days: [10] }, 'ashura', 'fanous'),
  ];
}

function prayer(): BadgeDef[] {
  return [
    badge(
      'prayer.notifications',
      'prayer',
      'prayer',
      'bronze',
      { kind: 'flag', flag: 'prayerNotifications' },
      { titleKey: 'rewards.badges.prayer.title', descriptionKey: 'rewards.badges.prayer.description' },
    ),
  ];
}

/** Quiz medals (ADR 0140, docs/plans/quiz.md §3.1): the tiers are listed by target, as the plan gives them. */
const QUIZ_RUN: readonly (readonly [number, BadgeTier])[] = [
  [3, 'bronze'],
  [5, 'bronze'],
  [10, 'silver'],
  [20, 'silver'],
  [30, 'gold'],
  [50, 'gold'],
  [75, 'platinum'],
  [100, 'platinum'],
];
const QUIZ_TOTAL: readonly (readonly [number, BadgeTier])[] = [
  [10, 'bronze'],
  [50, 'bronze'],
  [100, 'silver'],
  [250, 'silver'],
  [400, 'gold'],
  [600, 'gold'],
  [800, 'platinum'],
  [1000, 'platinum'],
];
const QUIZ_CLIMB: readonly (readonly [number, BadgeTier])[] = [
  [1, 'bronze'],
  [5, 'silver'],
  [20, 'gold'],
  [50, 'platinum'],
];
/** Each category, at these shares of its questions (its target is the share, rounded up). */
const QUIZ_CATEGORY: readonly (readonly [number, BadgeTier])[] = [
  [25, 'bronze'],
  [50, 'silver'],
  [75, 'gold'],
  [100, 'platinum'],
];

/** The 60 quiz medals with the pack installed; none without it (nothing unattainable is listed). */
function quiz(content: ContentFacts): BadgeDef[] {
  if (content.quizCategories.length === 0) {
    return [];
  }
  const run = QUIZ_RUN.map(([n, tier]) =>
    badge(
      `quiz.run.${n}`,
      'quiz.run',
      'explore',
      tier,
      { kind: 'quiz-run', target: n },
      { titleKey: 'rewards.quiz.run.title', descriptionKey: 'rewards.quiz.run.description', count: n },
    ),
  );
  const total = QUIZ_TOTAL.map(([n, tier]) =>
    badge(
      `quiz.total.${n}`,
      'quiz.total',
      'explore',
      tier,
      { kind: 'quiz-total', target: n },
      { titleKey: 'rewards.quiz.total.title', descriptionKey: 'rewards.quiz.total.description', count: n },
    ),
  );
  const climb = QUIZ_CLIMB.map(([n, tier]) =>
    badge(
      `quiz.climb.${n}`,
      'quiz.climb',
      'explore',
      tier,
      { kind: 'quiz-climb', target: n },
      { titleKey: 'rewards.quiz.climb.title', descriptionKey: 'rewards.quiz.climb.description', count: n },
    ),
  );
  const categories = content.quizCategories
    .filter((category) => category.total > 0)
    .flatMap((category) =>
      QUIZ_CATEGORY.map(([percent, tier]) => {
        const target = Math.ceil((category.total * percent) / 100);
        return badge(
          `quiz.category.${category.slug}.${percent}`,
          'quiz.category',
          'explore',
          tier,
          { kind: 'quiz-category', category: category.slug, target },
          {
            titleKey: `rewards.quiz.category.${percent}.title`,
            descriptionKey: 'rewards.quiz.category.description',
            name: category.name,
            number: target,
          },
        );
      }),
    );
  return [...run, ...total, ...climb, ...categories];
}

/**
 * The whole catalog for this content. The ids are stable; the surah, juz, hizb, dhikr and era lists follow the content.
 * Call it once per content read (`catalogFor` caches it).
 */
export function buildCatalog(content: ContentFacts): BadgeDef[] {
  return [
    ...pagesTotal(),
    ...pagesDay(),
    ...ayahsDay(),
    ...surahs(content),
    ...juzAndHizb(content),
    ...khatmas(),
    ...streaks(),
    ...listening(),
    ...azkar(),
    ...dhikrs(content),
    ...misbaha(),
    ...hadith(),
    ...duas(),
    ...names(),
    ...seerah(content),
    ...guides(),
    ...occasions(),
    ...prayer(),
    ...quiz(content),
  ];
}

/**
 * Keeps one badge per id. A duplicate id is a bug: in tests it throws, in the app it is reported and the first badge
 * with that id is kept, so no badge ever replaces another.
 */
export function uniqueBadges(defs: readonly BadgeDef[]): BadgeDef[] {
  const seen = new Set<string>();
  const unique: BadgeDef[] = [];
  for (const def of defs) {
    if (seen.has(def.id)) {
      const message = `Duplicate badge id ${def.id}`;
      if (process.env.NODE_ENV === 'test') {
        throw new Error(message);
      }
      console.warn(message);
      continue;
    }
    seen.add(def.id);
    unique.push(def);
  }
  return unique;
}

const catalogCache = new WeakMap<ContentFacts, readonly BadgeDef[]>();

/** The catalog for a content read, built once per content object. */
export function catalogFor(content: ContentFacts): readonly BadgeDef[] {
  const cached = catalogCache.get(content);
  if (cached !== undefined) {
    return cached;
  }
  const built = uniqueBadges(buildCatalog(content));
  catalogCache.set(content, built);
  return built;
}
