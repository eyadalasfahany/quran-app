import type { SqlExecutor } from '@/core/db/sql-executor';
import type { KhatmaLog, KhatmaPlan } from '@/features/khatma/data/model';
import { planProgress } from '@/features/khatma/data/plan';
import { khatmaViews } from '@/features/khatma/khatma-views';
import { resolvePlanBounds } from '@/features/khatma/plan-bounds';

import { homeWirdFor } from './home-wird';

jest.mock('@/features/khatma/plan-bounds', () => ({
  resolvePlanBounds: jest.fn(() => ({ pagesTotal: 604 })),
}));

const TODAY = '2026-11-01';
const EXECUTOR = {} as SqlExecutor;

function plan(id: string, startDate: string, name: string | null = null): KhatmaPlan {
  return {
    clientUpdatedAt: 0,
    completedAt: null,
    durationDays: 30,
    endVerseId: 6236,
    id,
    name,
    startDate,
    startVerseId: 1,
    status: 'active',
    type: 'tilawah',
  } as unknown as KhatmaPlan;
}

function log(planId: string, pagesRead: number, date = TODAY): KhatmaLog {
  return { clientUpdatedAt: 0, date, id: `${planId}-${date}`, lastVerseId: 1, pagesRead, planId } as KhatmaLog;
}

/** Pages that finish today's target of a plan with no earlier logs. */
function targetOf(p: KhatmaPlan): number {
  return planProgress(p, [], TODAY, 604).todayTarget;
}

function wirdFor(plans: KhatmaPlan[], logs: KhatmaLog[]) {
  return homeWirdFor(khatmaViews({ executor: EXECUTOR, logs, plans, today: TODAY }));
}

describe('homeWirdFor', () => {
  beforeEach(() => {
    jest.mocked(resolvePlanBounds).mockReturnValue({ pagesTotal: 604 } as unknown as ReturnType<typeof resolvePlanBounds>);
  });

  it('is null when no khatma is started', () => {
    expect(wirdFor([], [])).toBeNull();
    expect(wirdFor([plan('c', '2026-12-01')], [])).toBeNull();
  });

  it('reads the wird of the one started khatma', () => {
    const a = plan('a', '2026-10-25', 'ختمة');

    expect(wirdFor([a], [log('a', 4)])).toMatchObject({
      doneCount: 0,
      name: 'ختمة',
      pagesToday: 4,
      planId: 'a',
      startedCount: 1,
      todayTarget: targetOf(a),
    });
  });

  it('moves the lead to the next khatma once the first is done today', () => {
    const a = plan('a', '2026-10-25');
    const b = plan('b', '2026-10-26');

    expect(wirdFor([a, b], [log('a', targetOf(a))])).toMatchObject({
      doneCount: 1,
      planId: 'b',
      pagesToday: 0,
      startedCount: 2,
      todayTarget: targetOf(b),
    });
  });

  it('leads with the first khatma, counted all done, when every khatma is done today', () => {
    const a = plan('a', '2026-10-25');
    const b = plan('b', '2026-10-26');

    expect(wirdFor([a, b], [log('a', targetOf(a)), log('b', targetOf(b))])).toMatchObject({
      doneCount: 2,
      planId: 'a',
      startedCount: 2,
    });
  });

  it('counts an upcoming khatma nowhere', () => {
    const a = plan('a', '2026-10-25');
    const upcoming = plan('c', '2026-12-01');

    expect(wirdFor([a, upcoming], [])).toMatchObject({ planId: 'a', startedCount: 1 });
  });
});
