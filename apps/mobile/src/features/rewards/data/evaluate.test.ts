import { toHijri, type HijriDate } from '@/features/hijri/data/hijri-date';

import { catalogFor } from './catalog';
import { evaluateBadges, nearestBadges } from './evaluate';
import { METRIC_PREFIXES, METRICS, metricId } from './metrics';
import { buildSnapshot, MUSHAF_PAGE_COUNT, type BuildSnapshotInput, type RewardsSnapshot } from './snapshot';
import { emptySnapshot, fixtureContentFacts, fixtureQuizCategories, openRewardsContentDb, openRewardsUserDb } from './__fixtures__/rewards-fixtures';
import { EMPTY_QUIZ_TOTALS } from '@/features/quiz/data/types';

const hijriOf = (date: Date): HijriDate | null => toHijri(date, 0);

function metric(name: string, total: number, best = total, days = 1): [string, { total: number; best: number; days: number }] {
  return [name, { total, best, days }];
}

describe('evaluateBadges', () => {
  it('returns the newly earned ids in catalog order, and nothing already earned', () => {
    const snapshot = emptySnapshot({ metrics: new Map([metric(METRICS.quranPages, 20, 20, 1)]) });
    expect(evaluateBadges(snapshot, new Set(['pages.total.1']))).toEqual([
      'pages.total.2',
      'pages.total.5',
      'pages.total.10',
      'pages.total.20',
      'pages.day.1',
      'pages.day.2',
      'pages.day.5',
      'pages.day.10',
      'pages.day.20',
    ]);
  });

  it('earns nothing when the same snapshot is evaluated a second time with the first result recorded', () => {
    const snapshot = emptySnapshot({ metrics: new Map([metric(METRICS.quranPages, 100, 100, 3)]) });
    const first = evaluateBadges(snapshot, new Set());
    expect(first.length).toBeGreaterThan(0);
    expect(evaluateBadges(snapshot, new Set(first))).toEqual([]);
  });

  it('never takes an earned badge back, even when the snapshot no longer meets it', () => {
    const earned = new Set(['pages.total.100']);
    expect(evaluateBadges(emptySnapshot(), earned)).not.toContain('pages.total.100');
  });
});

describe('nearestBadges', () => {
  it('shows badges with progress first, one per series', () => {
    const snapshot = emptySnapshot({
      metrics: new Map([metric(METRICS.quranPages, 9, 9, 2), metric(METRICS.quranListenSeconds, 300)]),
    });
    const nearest = nearestBadges(snapshot, new Set(), 4);
    const ids = nearest.map((item) => item.badge.id);
    expect(ids).toHaveLength(4);
    // Started badges come first; any others fill the rest with zero progress.
    expect(nearest.slice(0, 2).every((item) => item.progress.value > 0)).toBe(true);
    expect(ids.filter((id) => id.startsWith('pages.'))).toHaveLength(1);
  });

  it('shows the quiz medals as one series, so one of them at a time', () => {
    const snapshot = emptySnapshot({
      quiz: { ...EMPTY_QUIZ_TOTALS, bestRun: 2, rightTotal: 5, rightByCategory: new Map([['fixture-category-1', 1]]) },
      content: { ...fixtureContentFacts(), quizCategories: fixtureQuizCategories(1) },
    });
    const quiz = nearestBadges(snapshot, new Set(), 6).filter((item) => item.badge.id.startsWith('quiz.'));
    expect(quiz).toHaveLength(1);
  });

  it('leaves out earned badges and returns nothing for n of zero', () => {
    const snapshot = emptySnapshot({ metrics: new Map([metric(METRICS.quranPages, 1)]) });
    expect(nearestBadges(snapshot, new Set(['pages.total.1']), 5).map((item) => item.badge.id)).not.toContain('pages.total.1');
    expect(nearestBadges(snapshot, new Set(), 0)).toEqual([]);
  });
});

/** A local day key for the n-th day after 1 January 2000. */
function dayKey(n: number): string {
  const day = new Date(2000, 0, 1 + n, 12);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}

describe('the catalog on a large database', () => {
  it('evaluates the whole catalog in under 20 ms on 40,000 activity rows, with the snapshot timed separately', () => {
    const contentDb = openRewardsContentDb();
    const userDb = openRewardsUserDb();
    const executor = userDb.executor;
    const metrics = [METRICS.quranPages, METRICS.quranAyahs, METRICS.sibhaTaps, METRICS.quranListenSeconds];
    executor.transaction(() => {
      // Four metrics a day for 10,000 days: 40,000 rows, each (date, metric) pair unique.
      for (let index = 0; index < 40_000; index += 1) {
        executor.run('INSERT INTO activity_days (date, metric, value, updated_at) VALUES (?, ?, ?, 0)', [
          dayKey(Math.floor(index / metrics.length)),
          metrics[index % metrics.length] ?? METRICS.quranPages,
          1 + (index % 7),
        ]);
      }
    });
    executor.transaction(() => {
      for (let index = 0; index < 20_000; index += 1) {
        executor.run('INSERT INTO activity_days (date, metric, value, updated_at) VALUES (?, ?, 1, 0)', [
          dayKey(index),
          `${METRIC_PREFIXES.item}hadith:bukhari:${index}`,
        ]);
      }
    });
    const input: BuildSnapshotInput = {
      db: executor,
      contentDb: contentDb.executor,
      streaks: { readingLongest: 3, azkarLongest: 1 },
      prayerNotificationsOn: true,
      hijriOf,
      now: 0,
    };

    const snapshotStart = performance.now();
    const snapshot: RewardsSnapshot = buildSnapshot(input);
    const snapshotMs = performance.now() - snapshotStart;

    expect([...snapshot.metrics.keys()].some((metric) => metric.startsWith(METRIC_PREFIXES.item))).toBe(false);
    expect(evaluateBadges(snapshot, new Set()).length).toBeGreaterThan(0);

    const timings: number[] = [];
    for (let run = 0; run < 7; run += 1) {
      const start = performance.now();
      evaluateBadges(snapshot, new Set());
      timings.push(performance.now() - start);
    }
    timings.sort((a, b) => a - b);
    const median = timings[Math.floor(timings.length / 2)] ?? Number.POSITIVE_INFINITY;
    // Reported in the build log: the catalog is built once per content read, so the median is the warm cost.
    process.stdout.write(`rewards timing: snapshot ${snapshotMs.toFixed(1)} ms, evaluate median ${median.toFixed(2)} ms, catalog ${catalogFor(snapshot.content).length} badges\n`);
    expect(median).toBeLessThan(20);
    expect(snapshot.readPages.size).toBeLessThanOrEqual(MUSHAF_PAGE_COUNT);
    userDb.database.close();
    contentDb.database.close();
  });

  it('the fixture content has the expected number of Seerah places', () => {
    expect(fixtureContentFacts().seerahPlaceCount).toBe(3);
    expect(metricId(METRIC_PREFIXES.seerahPlace, 1)).toBe('seerah_place:1');
  });
});
