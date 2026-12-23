import type { SqlExecutor } from '@/core/db/sql-executor';

import type { KhatmaLog, KhatmaPlan } from './data/model';
import { khatmaViews, leadingKhatma } from './khatma-views';
import { resolvePlanBounds } from './plan-bounds';

jest.mock('./plan-bounds', () => ({ resolvePlanBounds: jest.fn() }));

const executor = {} as SqlExecutor;
const today = '2026-12-22';

function plan(id: string, startDate: string): KhatmaPlan {
  return {
    id,
    name: null,
    type: 'tilawah',
    durationDays: 30,
    startVerseId: 1,
    endVerseId: 6236,
    startDate,
    status: 'active',
    completedAt: null,
    clientUpdatedAt: 1,
  };
}

function log(planId: string, date: string, pagesRead: number): KhatmaLog {
  return { id: `${planId}-${date}`, planId, date, pagesRead, lastVerseId: 10, clientUpdatedAt: 1 };
}

function views(plans: KhatmaPlan[], logs: KhatmaLog[] = []) {
  return khatmaViews({ executor, plans, logs, today });
}

describe('khatma views', () => {
  beforeEach(() => {
    jest.mocked(resolvePlanBounds).mockReturnValue({ startPage: 1, endPage: 604, pagesTotal: 604 });
  });

  it('gives each khatma only its own logs', () => {
    const [a, b] = views([plan('a', today), plan('b', today)], [log('a', today, 21), log('b', today, 5)]);
    expect([a?.progress.pagesToday, a?.doneToday]).toEqual([21, true]);
    expect([b?.progress.pagesToday, b?.doneToday]).toEqual([5, false]);
  });

  it('leads with the oldest khatma unfinished today, then the oldest started one', () => {
    const plans = [plan('a', today), plan('b', today)];
    expect(leadingKhatma(views(plans))?.plan.id).toBe('a');
    expect(leadingKhatma(views(plans, [log('a', today, 21)]))?.plan.id).toBe('b');
    expect(leadingKhatma(views(plans, [log('a', today, 21), log('b', today, 21)]))?.plan.id).toBe('a');
  });

  it('never leads with an upcoming khatma, and an upcoming one is not done', () => {
    const upcoming = views([plan('later', '2027-02-08')]);
    expect(upcoming[0]).toMatchObject({ doneToday: false, upcoming: true });
    expect(upcoming[0]?.progress.todayTarget).toBe(0);
    expect(leadingKhatma(upcoming)).toBeNull();
  });

  it('leaves out a khatma whose range does not resolve', () => {
    jest.mocked(resolvePlanBounds).mockReturnValueOnce(null);
    expect(views([plan('a', today), plan('b', today)]).map((view) => view.plan.id)).toEqual(['b']);
  });
});
