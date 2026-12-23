import { createHarness, faultyExecutor, type Harness } from './__fixtures__/engine-harness';
import type { RewardsEngine } from './engine';
import type { Celebration } from './contract';
import { catalogFor } from '../data/catalog';
import { fixtureContentFacts } from '../data/__fixtures__/rewards-fixtures';
import { FLUSH_DELAY_MS } from '../recording/buffer';
import { recordAnswer } from '@/features/quiz/data/answers-repository';
import { fixtureQuestions, loadQuizFixture } from '@/features/quiz/data/__fixtures__/quiz-pack';
import { MIN_PAGE_MS } from '../recording/page-turns';
import { EVALUATION_THROTTLE_MS } from './engine';

const NOON = new Date(2026, 0, 8, 12, 0).getTime();

/** Pages 1..100 in a mixed order (37 is coprime with 100, so this visits each once). */
const MIXED_100 = Array.from({ length: 100 }, (_, index) => ((index * 37) % 100) + 1);

function badgeIds(celebration: Celebration | null): string[] {
  return celebration?.kind === 'badges' ? celebration.badges.map((badge) => badge.def.id) : [];
}

function earnedRows(h: Harness): { badge_id: string; earned_at: number; celebrated: number }[] {
  return h.db.all<{ badge_id: string; earned_at: number; celebrated: number }>(
    'SELECT badge_id, earned_at, celebrated FROM badges_earned ORDER BY badge_id',
  );
}

function countOf(h: Harness, metric: string): number {
  return h.db.get<{ total: number | null }>('SELECT SUM(value) AS total FROM activity_days WHERE metric = ?', [metric])?.total ?? 0;
}

async function settle(h: Harness): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    await h.settle();
  }
}

describe('RewardsEngine', () => {
  let h: Harness;

  beforeEach(() => {
    jest.useFakeTimers({ now: NOON });
    h = createHarness();
  });

  afterEach(() => {
    h.database.close();
  });

  async function started(engine: RewardsEngine = h.makeEngine()): Promise<RewardsEngine> {
    engine.start();
    await settle(h);
    return engine;
  }

  it('counts 100 pages read in mixed order as exactly 100, and stores and celebrates the seven page badges', async () => {
    const engine = await started();
    h.readPages([...MIXED_100, 200]);
    jest.advanceTimersByTime(EVALUATION_THROTTLE_MS);

    expect(countOf(h, 'quran_pages')).toBe(100);
    expect(h.db.get<{ count: number }>('SELECT COUNT(*) AS count FROM read_pages')?.count).toBe(100);
    const pageBadges = earnedRows(h).filter((row) => row.badge_id.startsWith('pages.total.'));
    expect(pageBadges.map((row) => row.badge_id).sort()).toEqual(
      ['pages.total.1', 'pages.total.2', 'pages.total.5', 'pages.total.10', 'pages.total.20', 'pages.total.50', 'pages.total.100'].sort(),
    );
    expect(badgeIds(engine.celebration)).toEqual(expect.arrayContaining(pageBadges.map((row) => row.badge_id)));
    expect(engine.rewards?.earnedCount).toBeLessThanOrEqual(engine.rewards?.total ?? 0);
  });

  it('orders the celebration best tier first', async () => {
    const engine = await started();
    h.readPages([...MIXED_100, 200]);
    jest.advanceTimersByTime(EVALUATION_THROTTLE_MS);

    const tiers = engine.celebration?.kind === 'badges' ? engine.celebration.badges.map((badge) => badge.def.tier) : [];
    const rank = { bronze: 1, silver: 2, gold: 3, platinum: 4 };
    const ranks = tiers.map((tier) => rank[tier]);
    expect(ranks).toEqual([...ranks].sort((a, b) => b - a));
  });

  it('earns a badge once: a second evaluation keeps the first date and adds nothing', async () => {
    const engine = await started();
    h.readPages([1, 2, 200]);
    jest.advanceTimersByTime(EVALUATION_THROTTLE_MS);
    const first = earnedRows(h);

    jest.setSystemTime(NOON + 5 * 86_400_000);
    engine.evaluateNow();
    engine.evaluateNow();

    expect(earnedRows(h)).toEqual(first);
    const firstDate = first.find((row) => row.badge_id === 'pages.total.1')?.earned_at ?? 0;
    expect(firstDate).toBeGreaterThan(NOON);
    expect(firstDate).toBeLessThan(NOON + 5 * 86_400_000);
  });

  it('keeps the celebration queue across a restart between earning and celebrating', async () => {
    const first = await started();
    h.readPages([1, 2, 3, 200]);
    jest.advanceTimersByTime(EVALUATION_THROTTLE_MS);
    const queued = badgeIds(first.celebration);
    expect(queued.length).toBeGreaterThan(0);
    first.stop();

    const second = await started(h.makeEngine());
    expect(badgeIds(second.celebration)).toEqual(queued);
    second.finishCelebration(second.celebration as Celebration);
    expect(second.celebration).toBeNull();

    const third = await started(h.makeEngine());
    expect(third.celebration).toBeNull();
  });

  it('keeps a badge earned while a celebration is open for the next one, and finishes exactly the shown ids', async () => {
    const engine = await started();
    h.readPages([1, 2, 3, 200]);
    jest.advanceTimersByTime(EVALUATION_THROTTLE_MS);
    const shown = engine.celebration as Celebration;
    expect(badgeIds(shown)).toEqual(expect.arrayContaining(['pages.total.1', 'pages.total.2']));

    h.readPages([4, 5, 6, 7, 201]);
    jest.advanceTimersByTime(EVALUATION_THROTTLE_MS);
    engine.finishCelebration(shown);

    const next = badgeIds(engine.celebration);
    expect(next).toContain('pages.total.5');
    expect(next).not.toContain('pages.total.1');
    expect(next).not.toContain('pages.total.2');
  });

  it('backfills past Azkar sessions once, as one summary with the earned count, and never twice', async () => {
    const past = new Date(2026, 0, 7, 8, 0).getTime();
    h.completeSession('morning', past, '2026-01-07');
    const engine = await started();

    expect(h.db.get<{ value: number }>("SELECT value FROM activity_days WHERE metric = 'azkar_session:morning' AND date = '2026-01-07'")?.value).toBe(1);
    const row = earnedRows(h).find((entry) => entry.badge_id === 'azkar.morning.1');
    expect(row?.celebrated).toBe(1);
    const count = h.flags.getCount();
    expect(count).toBeGreaterThan(0);
    expect(engine.celebration).toEqual({ kind: 'backfill', count });

    engine.finishCelebration(engine.celebration as Celebration);
    expect(engine.celebration).toBeNull();

    const later = await started(h.makeEngine());
    expect(h.flags.getCount()).toBe(0);
    expect(later.celebration).toBeNull();
    expect(h.db.get<{ value: number }>("SELECT value FROM activity_days WHERE metric = 'azkar_session:morning'")?.value).toBe(1);
  });

  it('shows no summary on a new install with nothing earned', async () => {
    const engine = await started();
    expect(h.flags.isDone()).toBe(true);
    expect(h.flags.getCount()).toBe(0);
    expect(engine.celebration).toBeNull();
  });

  it('grants the prayer-notification badge in the backfill when the device already has it on', async () => {
    h.prayerOn.value = true;
    await started();
    expect(earnedRows(h).find((row) => row.badge_id === 'prayer.notifications')?.celebrated).toBe(1);
  });

  it('empties everything after the personal data is cleared', async () => {
    const engine = await started();
    h.readPages([1, 2, 200]);
    jest.advanceTimersByTime(EVALUATION_THROTTLE_MS);
    expect(engine.rewards?.earnedCount).toBeGreaterThan(0);

    h.database.exec('DELETE FROM activity_days; DELETE FROM read_pages; DELETE FROM badges_earned; DELETE FROM azkar_progress;');
    h.buffer.drop();
    h.flags.values.clear();
    engine.reset();
    await settle(h);

    expect(engine.rewards?.earnedCount).toBe(0);
    expect(engine.streakView?.reading.current).toBe(0);
    expect(engine.celebration).toBeNull();
    expect(h.flags.isDone()).toBe(true);
    expect(h.flags.getCount()).toBe(0);
  });

  it('grants what the device still holds after a clear, with no summary', async () => {
    h.prayerOn.value = true;
    const engine = await started();
    h.database.exec('DELETE FROM badges_earned;');
    h.flags.values.clear();
    engine.reset();
    await settle(h);
    expect(earnedRows(h)).toHaveLength(1);
    expect(engine.celebration).toBeNull();
  });

  it('still refreshes at midnight after the personal data is cleared', async () => {
    jest.setSystemTime(new Date(2026, 0, 8, 23, 59, 30));
    const engine = await started();
    engine.reset();
    await settle(h);
    h.setActivity('2026-01-08', 'azkar_session:morning', 1);
    engine.refreshStreaks();
    expect(engine.streakView?.azkarToday.morning).toBe(true);
    jest.advanceTimersByTime(60_000);
    expect(engine.streakView?.azkarToday.morning).toBe(false);
  });

  it('earns the prayer badge as soon as a bell is turned on', async () => {
    const engine = await started();
    h.prayerOn.value = true;
    h.ringBellChange();
    await settle(h);
    jest.advanceTimersByTime(EVALUATION_THROTTLE_MS);
    expect(earnedRows(h)).toHaveLength(1);
    expect(engine.celebration?.kind).toBe('badges');
  });

  it('earns a quiz medal as soon as a recorded answer is announced (ADR 0140)', async () => {
    loadQuizFixture(h.contentDb, fixtureQuestions(1, 3, 1));
    await started();
    recordAnswer({ questionKey: 'fixture/1/1', category: 'fixture-category-1', climbId: 'climb-1', chosen: 0, correct: true }, { db: h.db });
    recordAnswer({ questionKey: 'fixture/1/2', category: 'fixture-category-2', climbId: 'climb-1', chosen: 0, correct: true }, { db: h.db });
    recordAnswer({ questionKey: 'fixture/1/3', category: 'fixture-category-1', climbId: 'climb-1', chosen: 0, correct: true }, { db: h.db });
    h.ringQuizChange();
    await settle(h);
    jest.advanceTimersByTime(EVALUATION_THROTTLE_MS);
    expect(earnedRows(h).map((row) => row.badge_id)).toContain('quiz.run.3');
  });

  it('does not wait hours when the device clock is moved back', async () => {
    const engine = await started();
    jest.setSystemTime(NOON - 6 * 3_600_000);
    h.prayerOn.value = true;
    h.ringBellChange();
    await settle(h);
    expect(engine.rewards?.earnedCount).toBe(1);
  });

  it('refreshes the Azkar streak card at midnight', async () => {
    jest.setSystemTime(new Date(2026, 0, 8, 23, 59, 30));
    h.setActivity('2026-01-08', 'azkar_session:morning', 1);
    h.setActivity('2026-01-08', 'azkar_session:evening', 1);
    const engine = await started();
    expect(engine.streakView?.azkarToday).toEqual({ morning: true, evening: true });

    jest.advanceTimersByTime(60_000);
    expect(engine.streakView?.azkarToday).toEqual({ morning: false, evening: false });
  });

  it('refreshes the reading streak at Dhuhr: the make-up of yesterday ends', async () => {
    jest.setSystemTime(new Date(2026, 0, 8, 11, 59, 30));
    h.setActivity('2026-01-05', 'reading_day', 1);
    h.setActivity('2026-01-06', 'reading_day', 1);
    const engine = await started();
    expect(engine.streakView?.reading.current).toBe(2);
    expect(engine.streakView?.reading.atRisk).toBe('makeup');

    jest.advanceTimersByTime(60_000);
    expect(engine.streakView?.reading.current).toBe(0);
  });

  it('credits a page read at 11:59 to that morning, even when it is flushed after Dhuhr', async () => {
    jest.setSystemTime(new Date(2026, 0, 8, 11, 59, 49));
    h.setActivity('2026-01-05', 'reading_day', 1);
    h.setActivity('2026-01-06', 'reading_day', 1);
    await started();

    // Page 1 is left at 11:59:59 (before Dhuhr), after its 10 s; its write is flushed 1.5 s later, after 12:00:00.
    h.readPages([1, 2]);
    expect(new Date().getHours()).toBe(12);

    const day = (metric: string) =>
      h.db.get<{ value: number }>('SELECT value FROM activity_days WHERE date = ? AND metric = ?', ['2026-01-07', metric])?.value;
    expect(day('reading_day')).toBe(1);
    expect(day('reading_makeup')).toBe(1);
    expect(h.db.get<{ value: number }>("SELECT value FROM activity_days WHERE date = '2026-01-08' AND metric = 'reading_day'")).toBeUndefined();
  });

  it('evaluates at most once every 10 s, with one trailing run', async () => {
    // The stay on page 1 ends as the engine starts, so the page is written within the 10 s after the start's evaluation.
    h.tracker.notePersonScroll();
    h.tracker.reportPage(1);
    jest.advanceTimersByTime(MIN_PAGE_MS);
    const engine = await started();
    const bootAt = Date.now();
    const state = () => engine.rewards?.badges.find((badge) => badge.def.id === 'pages.total.1')?.state;
    expect(state()).toBe('locked');

    h.tracker.reportPage(2);
    jest.advanceTimersByTime(FLUSH_DELAY_MS);
    expect(h.db.get('SELECT page FROM read_pages WHERE page = 1')).toBeDefined();
    expect(state()).toBe('locked');

    jest.advanceTimersByTime(bootAt + EVALUATION_THROTTLE_MS - 1 - Date.now());
    expect(state()).toBe('locked');

    jest.advanceTimersByTime(1);
    expect(state()).toBe('earned');
  });

  it('changes nothing when the evaluation throws', async () => {
    let failing = false;
    const db = {
      ...h.db,
      all<T>(sql: string, params?: Parameters<typeof h.db.all>[1]): T[] {
        if (failing && sql.includes('badges_earned')) {
          throw new Error('injected');
        }
        return h.db.all<T>(sql, params);
      },
    };
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const engine = await started(h.makeEngine({ db }));
    const before = engine.rewards?.badges;
    failing = true;
    h.readPages([1, 2, 200]);
    engine.evaluateNow();
    // The streak card still refreshes (it reads no badge table); the badges themselves do not change.
    expect(engine.rewards?.badges).toBe(before);
    expect(earnedRows(h).map((row) => row.badge_id)).not.toContain('pages.total.1');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('keeps an earned badge whose content is gone: it is not shown, and its date stays', async () => {
    h.db.run("INSERT INTO badges_earned (badge_id, earned_at, celebrated) VALUES ('retired.badge', 5, 0)");
    const engine = await started();

    expect(engine.rewards?.badges.some((badge) => badge.def.id === 'retired.badge')).toBe(false);
    expect(engine.rewards?.earnedCount).toBe(engine.rewards?.badges.filter((badge) => badge.state === 'earned').length);
    expect(earnedRows(h).find((row) => row.badge_id === 'retired.badge')).toEqual({ badge_id: 'retired.badge', earned_at: 5, celebrated: 0 });
    expect(badgeIds(engine.celebration)).not.toContain('retired.badge');
  });

  it('shows a backfill fault as a retry, not as a lost summary', async () => {
    const past = new Date(2026, 0, 7, 8, 0).getTime();
    h.completeSession('morning', past, '2026-01-07');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const engine = h.makeEngine({ db: faultyExecutor(h.db, /INSERT OR IGNORE INTO badges_earned/) });
    await started(engine);
    expect(h.flags.isDone()).toBe(false);

    engine.evaluateNow();
    expect(h.flags.isDone()).toBe(true);
    expect(h.flags.getCount()).toBeGreaterThan(0);
    warn.mockRestore();
  });

  it('keeps the catalog it shows as the one for the installed content', async () => {
    const engine = await started();
    expect(engine.rewards?.total).toBe(catalogFor(fixtureContentFacts()).length);
  });
});
