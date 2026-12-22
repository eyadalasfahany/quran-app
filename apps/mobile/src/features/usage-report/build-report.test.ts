import type { SqlExecutor } from '@/core/db/sql-executor';
import {
  addActivity,
  insertEarnedBadges,
  markActivity,
  recordItemOnce,
  type RewardsStore,
} from '@/features/rewards/data/activity-repository';
import { fixtureContentFacts, openRewardsUserDb } from '@/features/rewards/data/__fixtures__/rewards-fixtures';
import { catalogFor } from '@/features/rewards/data/catalog';
import type { BadgeDef } from '@/features/rewards/data/catalog-types';
import { METRICS } from '@/features/rewards/data/metrics';

import { buildReportBody } from './build-report';

const DAY = '2026-12-10';

function noon(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1, 12, 0).getTime();
}

function fake(id: string, tier: BadgeDef['tier']): BadgeDef {
  return { id, tier } as BadgeDef;
}

describe('buildReportBody', () => {
  let opened: ReturnType<typeof openRewardsUserDb>;
  let db: SqlExecutor;
  let store: RewardsStore;

  beforeEach(() => {
    opened = openRewardsUserDb();
    db = opened.executor;
    store = { db, now: () => noon(DAY) };
  });

  afterEach(() => {
    opened.database.close();
  });

  const catalog = [fake('pages.total.1', 'bronze'), fake('pages.total.5', 'silver'), fake('dhikr.a.100', 'gold'), fake('dhikr.b.100', 'gold')];

  function build(overrides: Partial<Parameters<typeof buildReportBody>[0]> = {}) {
    return buildReportBody({ store, date: DAY, previousDate: null, platform: 'ios', catalog, pauses: [], ...overrides });
  }

  it('maps every activity metric to its field and converts seconds to whole minutes', () => {
    addActivity(METRICS.quranPages, 4, { db, now: () => noon(DAY) });
    addActivity(METRICS.quranAyahs, 31, { db, now: () => noon(DAY) });
    addActivity(METRICS.quranReadSeconds, 125, { db, now: () => noon(DAY) });
    addActivity(METRICS.quranListenSeconds, 3600, { db, now: () => noon(DAY) });
    addActivity(METRICS.sibhaTaps, 99, { db, now: () => noon(DAY) });
    addActivity('azkar_session:morning', 1, { db, now: () => noon(DAY) });
    addActivity('azkar_session:evening', 1, { db, now: () => noon(DAY) });
    addActivity(METRICS.hadithRead, 3, { db, now: () => noon(DAY) });
    addActivity(METRICS.duaRead, 2, { db, now: () => noon(DAY) });

    const body = build();
    expect(body).toMatchObject({
      date: DAY,
      platform: 'ios',
      pages: 4,
      ayahs: 31,
      reading_minutes: 2,
      listening_minutes: 60,
      tasbih: 99,
      azkar_sessions: 2,
      hadith_read: 3,
      duas_read: 2,
    });
  });

  it('is all zeros on a day with no rows', () => {
    expect(build()).toMatchObject({
      pages: 0,
      ayahs: 0,
      reading_minutes: 0,
      listening_minutes: 0,
      tasbih: 0,
      azkar_sessions: 0,
      hadith_read: 0,
      duas_read: 0,
      badges: { bronze: 0, silver: 0, gold: 0, platinum: 0 },
      badge_ids: [],
      streak_band: 'none',
    });
  });

  it('does not count item bookkeeping rows in the totals', () => {
    recordItemOnce('hadith:fixture:1', [METRICS.hadithRead], { db, now: () => noon(DAY) });
    expect(build().hadith_read).toBe(1);
  });

  it('counts the badges earned that day by tier, with de-duplicated sorted ids', () => {
    insertEarnedBadges(['pages.total.5', 'pages.total.1', 'dhikr.a.100', 'dhikr.b.100', 'unknown'], false, {
      db,
      now: () => noon(DAY),
    });
    const body = build();
    expect(body.badges).toEqual({ bronze: 1, silver: 1, gold: 2, platinum: 0 });
    expect(body.badge_ids).toEqual(['dhikr.100', 'pages.total.1', 'pages.total.5']);
  });

  it('takes the streak band from the reading days of the engine', () => {
    for (let offset = 0; offset < 7; offset += 1) {
      const date = `2026-12-${String(4 + offset).padStart(2, '0')}`;
      markActivity(METRICS.readingDay, { db, now: () => noon(date) });
    }
    expect(build({ date: '2026-12-10' }).streak_band).toBe('7_29');
    expect(build({ date: '2026-12-09' }).streak_band).toBe('1_6');
  });

  it('sets the week and month flags from the previous day reported', () => {
    expect(build({ previousDate: '2026-12-18' })).toMatchObject({ first_of_week: false, first_of_month: false });
    expect(build({ previousDate: '2026-11-30' })).toMatchObject({ first_of_week: true, first_of_month: true });
    expect(build({ previousDate: null })).toMatchObject({ first_of_week: true, first_of_month: true });
  });

  it('works with the real content catalog', () => {
    const real = catalogFor(fixtureContentFacts());
    expect(build({ catalog: real }).badge_ids).toEqual([]);
  });
});
