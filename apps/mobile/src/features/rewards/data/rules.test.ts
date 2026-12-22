import { badgeProgress } from './evaluate';
import { buildCatalog } from './catalog';
import type { BadgeDef } from './catalog-types';
import { METRIC_PREFIXES, METRICS, metricId } from './metrics';
import { MUSHAF_PAGE_COUNT, type MetricTotals, type ReadPageRow, type RewardsSnapshot } from './snapshot';
import { chapterPages, emptySnapshot, fixtureContentFacts } from './__fixtures__/rewards-fixtures';

const catalog = buildCatalog(fixtureContentFacts());

function byId(id: string): BadgeDef {
  const found = catalog.find((badge) => badge.id === id);
  if (found === undefined) {
    throw new Error(`No badge ${id} in the fixture catalog`);
  }
  return found;
}

function metric(name: string, total: number, best = total, days = 1): [string, MetricTotals] {
  return [name, { total, best, days }];
}

function readPagesOf(pages: readonly number[]): Map<number, ReadPageRow> {
  return new Map(pages.map((page) => [page, { timesRead: 1, firstReadAt: 0, lastReadDate: '2026-01-01' }]));
}

function pageRange(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

/**
 * The family rule just below its target is not earned, and at its target it is. `below` and `at` build the two
 * snapshots. Each rule's exact values are checked by its own test below.
 */
function expectBoundary(id: string, below: Partial<RewardsSnapshot>, at: Partial<RewardsSnapshot>): void {
  const def = byId(id);
  const under = badgeProgress(def, emptySnapshot(below));
  const reached = badgeProgress(def, emptySnapshot(at));
  expect({ id, earned: under.earned, below: under.value < under.target }).toEqual({ id, earned: false, below: true });
  expect({ id, earned: reached.earned, value: reached.value, target: reached.target }).toEqual({
    id,
    earned: true,
    value: reached.target,
    target: reached.target,
  });
}

describe('badge rules at target − 1 and at target', () => {
  it('pages.total: the lifetime count of Mushaf pages', () => {
    expectBoundary(
      'pages.total.100',
      { metrics: new Map([metric(METRICS.quranPages, 99)]) },
      { metrics: new Map([metric(METRICS.quranPages, 100)]) },
    );
  });

  it('pages.day: the best single day', () => {
    expectBoundary(
      'pages.day.20',
      { metrics: new Map([metric(METRICS.quranPages, 19, 19)]) },
      { metrics: new Map([metric(METRICS.quranPages, 20, 20)]) },
    );
  });

  it('ayahs.day: the best single day of ayahs', () => {
    expectBoundary(
      'ayahs.day.100',
      { metrics: new Map([metric(METRICS.quranAyahs, 99, 99)]) },
      { metrics: new Map([metric(METRICS.quranAyahs, 100, 100)]) },
    );
  });

  it('surah: every page of the surah was read', () => {
    const { firstPage, lastPage } = chapterPages(2);
    const pages = pageRange(firstPage, lastPage);
    expectBoundary(
      'surah.2',
      { readPages: readPagesOf(pages.slice(1)) },
      { readPages: readPagesOf(pages) },
    );
  });

  it('juz: every page of the juz was read', () => {
    const juz = fixtureContentFacts().juz[0];
    expect(juz).toBeDefined();
    const pagesOfJuz = pageRange(juz?.firstPage ?? 1, juz?.lastPage ?? 1);
    expectBoundary(
      'juz.1',
      { readPages: readPagesOf(pagesOfJuz.slice(1)) },
      { readPages: readPagesOf(pagesOfJuz) },
    );
  });

  it('khatma total: the least-read page, or a completed full plan', () => {
    const everyPage = pageRange(1, MUSHAF_PAGE_COUNT);
    const twice = new Map(everyPage.map((page) => [page, { timesRead: 2, firstReadAt: 0, lastReadDate: '2026-01-01' }]));
    const thrice = new Map(everyPage.map((page) => [page, { timesRead: 3, firstReadAt: 0, lastReadDate: '2026-01-01' }]));
    expectBoundary('khatma.total.3', { readPages: twice }, { readPages: thrice });
  });

  it('khatma total: a completed full plan counts as one khatma', () => {
    expect(badgeProgress(byId('khatma.total.3'), emptySnapshot({ fullPlanDays: [200, 300] })).earned).toBe(false);
    expect(badgeProgress(byId('khatma.total.3'), emptySnapshot({ fullPlanDays: [200, 300, 400] })).earned).toBe(true);
  });

  it('khatma in Ramadan: all 604 pages last read in one Ramadan', () => {
    expectBoundary(
      'khatma.ramadan',
      { ramadanLastReadPages: new Map([[1447, MUSHAF_PAGE_COUNT - 1]]) },
      { ramadanLastReadPages: new Map([[1447, MUSHAF_PAGE_COUNT]]) },
    );
  });

  it('khatma in 30 days: all 604 first reads within 30 days', () => {
    expectBoundary(
      'khatma.30days',
      { firstReadDays: new Array<number>(MUSHAF_PAGE_COUNT - 1).fill(0) },
      { firstReadDays: new Array<number>(MUSHAF_PAGE_COUNT).fill(0) },
    );
  });

  it('khatma in 7 days: a completed full plan of 7 days or fewer', () => {
    expectBoundary('khatma.7days', { fullPlanDays: [8] }, { fullPlanDays: [7] });
  });

  it('streak.reading: the longest run', () => {
    expectBoundary(
      'streak.reading.7',
      { streaks: { readingLongest: 6, azkarLongest: 0 } },
      { streaks: { readingLongest: 7, azkarLongest: 0 } },
    );
  });

  it('streak.azkar: the longest run of morning and evening Azkar', () => {
    expectBoundary(
      'streak.azkar.30',
      { streaks: { readingLongest: 0, azkarLongest: 29 } },
      { streaks: { readingLongest: 0, azkarLongest: 30 } },
    );
  });

  it('listening.minutes: whole minutes of listening', () => {
    expectBoundary(
      'listening.minutes.10',
      { metrics: new Map([metric(METRICS.quranListenSeconds, 599)]) },
      { metrics: new Map([metric(METRICS.quranListenSeconds, 600)]) },
    );
  });

  it('listening.surah and listening.reciters: distinct metrics with a prefix', () => {
    expectBoundary(
      'listening.surah.1',
      { metrics: new Map() },
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.listenSurah, 1), 1)]) },
    );
    expectBoundary(
      'listening.reciters.3',
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.listenReciter, 'a'), 1), metric(metricId(METRIC_PREFIXES.listenReciter, 'b'), 1)]) },
      {
        metrics: new Map([
          metric(metricId(METRIC_PREFIXES.listenReciter, 'a'), 1),
          metric(metricId(METRIC_PREFIXES.listenReciter, 'b'), 1),
          metric(metricId(METRIC_PREFIXES.listenReciter, 'c'), 1),
        ]),
      },
    );
  });

  it('azkar: completions of one session category', () => {
    expectBoundary(
      'azkar.morning.7',
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.azkarSession, 'morning'), 6)]) },
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.azkarSession, 'morning'), 7)]) },
    );
  });

  it('dhikr: the counted repetitions of one dhikr of the content', () => {
    expectBoundary(
      'dhikr.ITEM-COUNTED.100',
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.dhikr, 'ITEM-COUNTED'), 99)]) },
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.dhikr, 'ITEM-COUNTED'), 100)]) },
    );
  });

  it('misbaha: taps and days with the target reached', () => {
    expectBoundary(
      'misbaha.taps.100',
      { metrics: new Map([metric(METRICS.sibhaTaps, 99)]) },
      { metrics: new Map([metric(METRICS.sibhaTaps, 100)]) },
    );
    expectBoundary(
      'misbaha.days.7',
      { metrics: new Map([metric(METRICS.sibhaTarget, 6)]) },
      { metrics: new Map([metric(METRICS.sibhaTarget, 7)]) },
    );
  });

  it('hadith: read, one collection opened, and 40 in one collection', () => {
    expectBoundary(
      'hadith.read.10',
      { metrics: new Map([metric(METRICS.hadithRead, 9)]) },
      { metrics: new Map([metric(METRICS.hadithRead, 10)]) },
    );
    expectBoundary(
      'hadith.collection.bukhari',
      { metrics: new Map() },
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.hadithCollection, 'bukhari'), 1)]) },
    );
    expectBoundary(
      'hadith.book.40',
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.hadithCollection, 'muslim'), 39)]) },
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.hadithCollection, 'muslim'), 40)]) },
    );
  });

  it('duas: read, and the first personal dua', () => {
    expectBoundary(
      'duas.read.10',
      { metrics: new Map([metric(METRICS.duaRead, 9)]) },
      { metrics: new Map([metric(METRICS.duaRead, 10)]) },
    );
    expectBoundary(
      'duas.first',
      { presence: { ...emptySnapshot().presence, myDua: 0 } },
      { presence: { ...emptySnapshot().presence, myDua: 1 } },
    );
  });

  it('names: distinct Names read', () => {
    expectBoundary(
      'names.33',
      { metrics: new Map(pageRange(1, 32).map((index) => metric(metricId(METRIC_PREFIXES.name, index), 1))) },
      { metrics: new Map(pageRange(1, 33).map((index) => metric(metricId(METRIC_PREFIXES.name, index), 1))) },
    );
  });

  it('seerah: the first event, one era, and every place', () => {
    expectBoundary(
      'seerah.first',
      { metrics: new Map() },
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.seerahEvent, 'e1'), 1)]) },
    );
    expectBoundary(
      'seerah.era.bh',
      { metrics: new Map() },
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.seerahLevel, 'bh'), 1)]) },
    );
    expectBoundary(
      'seerah.places',
      { metrics: new Map(pageRange(1, 2).map((index) => metric(metricId(METRIC_PREFIXES.seerahPlace, index), 1))) },
      { metrics: new Map(pageRange(1, 3).map((index) => metric(metricId(METRIC_PREFIXES.seerahPlace, index), 1))) },
    );
  });

  it('guides: a worship guide or a prayer-guide tab read to its end', () => {
    expectBoundary(
      'guides.hajj',
      { metrics: new Map() },
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.guide, 'hajj'), 1)]) },
    );
  });

  it('occasions: al-Kahf on Fridays, reading days of Ramadan, and the Hijri days', () => {
    expectBoundary(
      'occasions.kahf.4',
      { metrics: new Map([metric(METRICS.kahfFriday, 3, 1, 3)]) },
      { metrics: new Map([metric(METRICS.kahfFriday, 4, 1, 4)]) },
    );
    expectBoundary(
      'occasions.ramadan.days.5',
      { hijriReadDays: new Map([['1447-9', new Set([1, 2, 3, 4])]]), hijriMonthLengths: new Map([['1447-9', 30]]) },
      { hijriReadDays: new Map([['1447-9', new Set([1, 2, 3, 4, 5])]]), hijriMonthLengths: new Map([['1447-9', 30]]) },
    );
    expectBoundary(
      'occasions.ramadan.all',
      { hijriReadDays: new Map([['1447-9', new Set(pageRange(1, 28))]]), hijriMonthLengths: new Map([['1447-9', 29]]) },
      { hijriReadDays: new Map([['1447-9', new Set(pageRange(1, 29))]]), hijriMonthLengths: new Map([['1447-9', 29]]) },
    );
    expectBoundary(
      'occasions.ramadan.lastTen',
      { hijriReadDays: new Map([['1447-9', new Set(pageRange(21, 29))]]), hijriMonthLengths: new Map([['1447-9', 30]]) },
      { hijriReadDays: new Map([['1447-9', new Set(pageRange(21, 30))]]), hijriMonthLengths: new Map([['1447-9', 30]]) },
    );
    expectBoundary(
      'occasions.dhulHijjah.nine',
      { hijriReadDays: new Map([['1447-12', new Set(pageRange(1, 8))]]), hijriMonthLengths: new Map([['1447-12', 30]]) },
      { hijriReadDays: new Map([['1447-12', new Set(pageRange(1, 9))]]), hijriMonthLengths: new Map([['1447-12', 30]]) },
    );
    expectBoundary(
      'occasions.arafah',
      { hijriReadDays: new Map([['1447-12', new Set([8])]]), hijriMonthLengths: new Map([['1447-12', 30]]) },
      { hijriReadDays: new Map([['1447-12', new Set([9])]]), hijriMonthLengths: new Map([['1447-12', 30]]) },
    );
  });

  it('prayer: notifications on', () => {
    expectBoundary('prayer.notifications', { prayerNotificationsOn: false }, { prayerNotificationsOn: true });
  });

  it('explore: a Discover entry, a personal feature, and a feature metric', () => {
    expectBoundary('explore.reader.mushaf', { discovered: new Set() }, { discovered: new Set(['reader.mushaf']) });
    expectBoundary(
      'explore.bookmark',
      { presence: { ...emptySnapshot().presence, bookmark: 0 } },
      { presence: { ...emptySnapshot().presence, bookmark: 2 } },
    );
    expectBoundary(
      'explore.qibla',
      { metrics: new Map() },
      { metrics: new Map([metric(metricId(METRIC_PREFIXES.feature, 'qibla'), 1)]) },
    );
  });
});

describe('the khatma and Hijri rules on their own', () => {
  it('a 29-day Ramadan with all 29 days read earns the whole-month badge', () => {
    const snapshot = emptySnapshot({
      hijriReadDays: new Map([['1447-9', new Set(pageRange(1, 29))]]),
      hijriMonthLengths: new Map([['1447-9', 29]]),
    });
    expect(badgeProgress(byId('occasions.ramadan.all'), snapshot)).toEqual({ value: 29, target: 29, earned: true });
  });

  it('the best year is the one reported: a partial 30-day year does not hide a full 29-day one', () => {
    const snapshot = emptySnapshot({
      hijriReadDays: new Map([
        ['1446-9', new Set([1, 2])],
        ['1447-9', new Set(pageRange(1, 29))],
      ]),
      hijriMonthLengths: new Map([
        ['1446-9', 30],
        ['1447-9', 29],
      ]),
    });
    expect(badgeProgress(byId('occasions.ramadan.all'), snapshot)).toEqual({ value: 29, target: 29, earned: true });
  });

  it('a window of 30 days counts first reads, not the whole history', () => {
    const snapshot = emptySnapshot({ firstReadDays: [0, 40, 80] });
    expect(badgeProgress(byId('khatma.30days'), snapshot).value).toBe(1);
  });

  it('a value above the target is capped at the target', () => {
    const snapshot = emptySnapshot({ metrics: new Map([metric(METRICS.quranPages, 500)]) });
    expect(badgeProgress(byId('pages.total.100'), snapshot)).toEqual({ value: 100, target: 100, earned: true });
  });

  it('a target of zero is never earned', () => {
    const def = { ...byId('pages.total.1'), rule: { kind: 'sum', metric: METRICS.quranPages, target: 0 } } as BadgeDef;
    expect(badgeProgress(def, emptySnapshot()).earned).toBe(false);
  });
});

describe('the last ten nights of Ramadan start at the 21st', () => {
  it('a 29-day month needs the 21st to the 29th: nine days', () => {
    const days = Array.from({ length: 9 }, (_, index) => 21 + index);
    const snapshot = emptySnapshot({
      hijriReadDays: new Map([['1447-9', new Set(days)]]),
      hijriMonthLengths: new Map([['1447-9', 29]]),
    });
    expect(badgeProgress(byId('occasions.ramadan.lastTen'), snapshot)).toEqual({ value: 9, target: 9, earned: true });
  });

  it('a 30-day month needs the 21st to the 30th: ten days, and nine are not enough', () => {
    const nine = Array.from({ length: 9 }, (_, index) => 21 + index);
    const ten = Array.from({ length: 10 }, (_, index) => 21 + index);
    const short = emptySnapshot({
      hijriReadDays: new Map([['1447-9', new Set(nine)]]),
      hijriMonthLengths: new Map([['1447-9', 30]]),
    });
    expect(badgeProgress(byId('occasions.ramadan.lastTen'), short)).toEqual({ value: 9, target: 10, earned: false });
    const full = emptySnapshot({
      hijriReadDays: new Map([['1447-9', new Set(ten)]]),
      hijriMonthLengths: new Map([['1447-9', 30]]),
    });
    expect(badgeProgress(byId('occasions.ramadan.lastTen'), full)).toEqual({ value: 10, target: 10, earned: true });
  });
});

describe('the khatma window counts first reads and last reads', () => {
  it('a second khatma done within 7 days earns it through the last reads', () => {
    const snapshot = emptySnapshot({
      firstReadDays: new Array<number>(MUSHAF_PAGE_COUNT).fill(0).map((_, index) => index * 10),
      lastReadDays: new Array<number>(MUSHAF_PAGE_COUNT).fill(500),
    });
    expect(badgeProgress(byId('khatma.7days'), snapshot).earned).toBe(true);
  });

  it('the best of first and last reads is the value, and one day short of the window fails', () => {
    const snapshot = emptySnapshot({
      firstReadDays: [0, 100],
      lastReadDays: new Array<number>(MUSHAF_PAGE_COUNT - 1).fill(1),
    });
    expect(badgeProgress(byId('khatma.30days'), snapshot)).toEqual({
      value: MUSHAF_PAGE_COUNT - 1,
      target: MUSHAF_PAGE_COUNT,
      earned: false,
    });
  });
});

describe('one action earns every badge it reaches', () => {
  it('reaching 100 pages from zero earns 1, 2, 5, 10, 20, 50 and 100, each its own badge', () => {
    const snapshot = emptySnapshot({ metrics: new Map([metric(METRICS.quranPages, 100, 100, 3)]) });
    const earned = catalog
      .filter((def) => def.family === 'pages.total' && badgeProgress(def, snapshot).earned)
      .map((def) => def.id);
    expect(earned).toEqual(['pages.total.1', 'pages.total.2', 'pages.total.5', 'pages.total.10', 'pages.total.20', 'pages.total.50', 'pages.total.100']);
  });

  it('a page that counts for the lifetime total and the best day earns both families', () => {
    const snapshot = emptySnapshot({ metrics: new Map([metric(METRICS.quranPages, 5, 5, 1)]) });
    expect(badgeProgress(byId('pages.total.5'), snapshot).earned).toBe(true);
    expect(badgeProgress(byId('pages.day.5'), snapshot).earned).toBe(true);
  });
});
