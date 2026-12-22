import { buildSnapshot } from '../data/snapshot';
import { evaluateBadges } from '../data/evaluate';
import { listEarnedBadges } from '../data/activity-repository';
import { runBackfill } from './backfill';
import { createHarness, faultyExecutor, type Harness } from './__fixtures__/engine-harness';
import type { FlagStore } from './flags';

const NOW = new Date(2026, 0, 8, 12, 0).getTime();
const PAST = new Date(2026, 0, 7, 8, 0).getTime();

type Fault = { flag?: keyof FlagStore; sql?: RegExp };

/** The state a backfill leaves: the earned rows, the summary count, the done flag, the day's value and the pending list. */
function stateOf(h: Harness) {
  return {
    earned: listEarnedBadges({ db: h.db }).map((row) => ({ id: row.badgeId, celebrated: row.celebrated })),
    count: h.flags.getCount(),
    done: h.flags.isDone(),
    value: h.db.get<{ value: number }>("SELECT value FROM activity_days WHERE metric = 'azkar_session:morning' AND date = '2026-01-07'")?.value ?? null,
    pending: h.flags.getPending() ?? null,
  };
}

/**
 * One backfill on a fresh harness with a past morning session. With a fault it fails once at that step, and the rerun is the
 * restart: the state after it must equal the state of a run that never failed.
 */
function run(fault: Fault): { state: ReturnType<typeof stateOf>; threw: boolean } {
  jest.useFakeTimers({ now: NOW });
  const h = createHarness({ flagsFail: fault.flag });
  h.completeSession('morning', PAST, '2026-01-07');
  const db = fault.sql === undefined ? h.db : faultyExecutor(h.db, fault.sql);
  const evaluate = () => {
    const snapshot = buildSnapshot({
      db: h.db,
      contentDb: h.contentDb,
      streaks: { readingLongest: 0, azkarLongest: 0 },
      discoverDone: new Set(),
      prayerNotificationsOn: false,
      hijriOf: () => null,
      now: NOW,
    });
    return evaluateBadges(snapshot, new Set(listEarnedBadges({ db: h.db }).map((row) => row.badgeId)));
  };
  const attempt = () => runBackfill({ db, contentDb: h.contentDb, now: NOW, flags: h.flags, evaluate });

  let threw = false;
  try {
    attempt();
  } catch {
    threw = true;
    attempt();
  }
  const result = { state: stateOf(h), threw };
  h.database.close();
  return result;
}

describe('runBackfill', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  const reference = run({}).state;

  it('grants the past session once: the day, the badge as celebrated, and the summary count', () => {
    expect(reference.value).toBe(1);
    expect(reference.earned).toEqual(expect.arrayContaining([{ id: 'azkar.morning.1', celebrated: true }]));
    expect(reference.count).toBe(reference.earned.length);
    expect(reference.done).toBe(true);
    expect(reference.pending).toBeNull();
  });

  it('grants nothing and shows no summary when nothing is earned', () => {
    jest.useFakeTimers({ now: NOW });
    const h = createHarness();
    runBackfill({ db: h.db, contentDb: h.contentDb, now: NOW, flags: h.flags, evaluate: () => [] });
    expect(h.flags.getCount()).toBe(0);
    expect(h.flags.isDone()).toBe(true);
    h.database.close();
  });

  it('does nothing when it has already run', () => {
    jest.useFakeTimers({ now: NOW });
    const h = createHarness();
    h.flags.markDone();
    const evaluate = jest.fn(() => ['azkar.morning.1']);
    expect(runBackfill({ db: h.db, contentDb: h.contentDb, now: NOW, flags: h.flags, evaluate })).toBe(0);
    expect(evaluate).not.toHaveBeenCalled();
    h.database.close();
  });

  const faults: [string, Fault][] = [
    ['before the list is written (the session step)', { sql: /ON CONFLICT\(date, metric\)/ }],
    ['while the list is written', { flag: 'setPending' }],
    ['while the badges are stored', { sql: /INSERT OR IGNORE INTO badges_earned/ }],
    ['while the summary count is written', { flag: 'setCount' }],
    ['while the done flag is written', { flag: 'markDone' }],
    ['while the list is cleared', { flag: 'clearPending' }],
  ];

  it.each(faults)('a crash %s leaves the same state after the restart as a run that never failed', (_name, fault) => {
    const result = run(fault);
    expect(result.threw).toBe(true);
    expect(result.state).toEqual(reference);
  });
});
