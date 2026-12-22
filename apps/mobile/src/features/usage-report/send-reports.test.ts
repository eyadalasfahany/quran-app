import { NetworkError } from '@/core/api';
import { clearLocalUserData } from '@/core/db/user/clear';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { addActivity, insertEarnedBadges, localDateKey, markActivity } from '@/features/rewards/data/activity-repository';
import { openRewardsUserDb } from '@/features/rewards/data/__fixtures__/rewards-fixtures';
import { METRICS } from '@/features/rewards/data/metrics';

import { canonicalReport, type ReportBody } from './canonical';
import { sendPendingReports, type SendReportsDeps } from './send-reports';
import { readLastReported, readReportPass, writeLastReported, writeReportPass } from './report-state';

const NOW = new Date(2026, 11, 22, 12, 0).getTime();

function noon(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1, 12, 0).getTime();
}

/** A fake answer: a status, and an optional JSON body. */
function answer(status: number, body?: unknown): Response {
  return { status, json: async () => body } as unknown as Response;
}

type Sent = ReportBody & { proof: string; pass?: string | null };

describe('sendPendingReports', () => {
  let opened: ReturnType<typeof openRewardsUserDb>;
  let db: SqlExecutor;
  let sent: Sent[];
  let post: jest.Mock<Promise<Response>, [Sent]>;
  let proof: jest.Mock;
  let online: boolean;

  beforeEach(() => {
    storage.clearAll();
    // Reports have been running since long before the days under test.
    storage.set(storageKeys.usage.since, '2026-01-01');
    opened = openRewardsUserDb();
    db = opened.executor;
    sent = [];
    online = true;
    post = jest.fn(async (body: Sent) => {
      sent.push(body);
      return answer(200, { pass: null });
    });
    proof = jest.fn(async () => ({ platform: 'ios' as const, proof: 'stub:v1:FIXTURE' }));
  });

  afterEach(() => {
    opened.database.close();
  });

  function seed(...dates: string[]): void {
    for (const date of dates) {
      addActivity(METRICS.quranPages, 1, { db, now: () => noon(date) });
    }
  }

  function deps(overrides: Partial<SendReportsDeps> = {}): Partial<SendReportsDeps> {
    return { db, now: () => NOW, post, proof, isOnline: () => online, catalog: () => [], ...overrides };
  }

  it('sends each finished day with activity, oldest first, one request at a time', async () => {
    seed('2026-12-19', '2026-12-17', '2026-12-18');
    let inFlight = 0;
    let maxInFlight = 0;
    post.mockImplementation(async (body: Sent) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await Promise.resolve();
      sent.push(body);
      inFlight -= 1;
      return answer(200, { pass: null });
    });

    expect(await sendPendingReports(deps())).toBe('done');
    expect(sent.map((body) => body.date)).toEqual(['2026-12-17', '2026-12-18', '2026-12-19']);
    expect(maxInFlight).toBe(1);
    expect(readLastReported()).toBe('2026-12-19');
  });

  it('never sends a day from before reports first ran, such as Azkar sessions filled in on the first launch', async () => {
    storage.remove(storageKeys.usage.since);
    const day = (offset: number): string => localDateKey(NOW + offset * 86_400_000);
    seed(day(-3), day(-1), day(0));

    expect(await sendPendingReports(deps())).toBe('done');
    expect(sent).toHaveLength(0);
    expect(readLastReported()).toBeNull();

    // The first finished day after that is sent, as the first of its week and month.
    expect(await sendPendingReports(deps({ now: () => NOW + 86_400_000 }))).toBe('done');
    expect(sent.map((body) => body.date)).toEqual([day(0)]);
    expect(sent[0]).toMatchObject({ first_of_week: true, first_of_month: true });
  });

  it('never sends today, and skips days with no activity', async () => {
    seed('2026-12-22', '2026-12-20');
    markActivity(METRICS.readingDay, { db, now: () => noon('2026-12-21') });
    await sendPendingReports(deps());
    expect(sent.map((body) => body.date)).toEqual(['2026-12-20', '2026-12-21']);
  });

  it('does not look further back than 14 finished days', async () => {
    seed('2026-12-07', '2026-12-08');
    await sendPendingReports(deps());
    expect(sent.map((body) => body.date)).toEqual(['2026-12-08']);
  });

  it('sends nothing when offline, then sends each missed day once, in order, once online', async () => {
    seed('2026-12-18', '2026-12-19');
    online = false;
    expect(await sendPendingReports(deps())).toBe('offline');
    expect(post).not.toHaveBeenCalled();
    expect(readLastReported()).toBeNull();

    online = true;
    expect(await sendPendingReports(deps())).toBe('done');
    expect(sent.map((body) => body.date)).toEqual(['2026-12-18', '2026-12-19']);
    expect(await sendPendingReports(deps())).toBe('done');
    expect(sent).toHaveLength(2);
  });

  it('keeps the day after a 500 and does not skip or double it on retry', async () => {
    seed('2026-12-18', '2026-12-19', '2026-12-20');
    post.mockImplementationOnce(async (body: Sent) => {
      sent.push(body);
      return answer(200, { pass: null });
    });
    post.mockImplementationOnce(async (body: Sent) => {
      sent.push(body);
      return answer(500);
    });

    expect(await sendPendingReports(deps())).toBe('failed');
    expect(readLastReported()).toBe('2026-12-18');

    post.mockImplementation(async (body: Sent) => {
      sent.push(body);
      return answer(200, { pass: null });
    });
    expect(await sendPendingReports(deps())).toBe('done');
    expect(sent.map((body) => body.date)).toEqual(['2026-12-18', '2026-12-19', '2026-12-19', '2026-12-20']);
    expect(readLastReported()).toBe('2026-12-20');
  });

  it('settles a 422 day and moves on to the next', async () => {
    seed('2026-12-18', '2026-12-19');
    post.mockImplementationOnce(async (body: Sent) => {
      sent.push(body);
      return answer(422, { message: 'bad', errors: {} });
    });

    expect(await sendPendingReports(deps())).toBe('done');
    expect(sent.map((body) => body.date)).toEqual(['2026-12-18', '2026-12-19']);
    expect(readLastReported()).toBe('2026-12-19');
  });

  it('keeps the stored pass when the answer has none, and stores a new one', async () => {
    seed('2026-12-18', '2026-12-19');
    writeReportPass('PASS-OLD');
    post.mockImplementationOnce(async (body: Sent) => {
      sent.push(body);
      return answer(200, { pass: null });
    });
    post.mockImplementationOnce(async (body: Sent) => {
      sent.push(body);
      return answer(200, { pass: 'PASS-NEW' });
    });

    await sendPendingReports(deps());
    expect(readReportPass()).toBe('PASS-NEW');
    expect(sent[1]?.pass).toBe('PASS-OLD');
  });

  it('sends the stored pass with each request and never a fresh one without it', async () => {
    seed('2026-12-18');
    writeReportPass('PASS-HELD');
    await sendPendingReports(deps());
    expect(sent[0]?.pass).toBe('PASS-HELD');
  });

  it('sends nothing when the clock moved back to or before the last reported day', async () => {
    seed('2026-12-18');
    writeLastReported('2026-12-22');
    expect(await sendPendingReports(deps())).toBe('done');
    expect(post).not.toHaveBeenCalled();
  });

  it('builds the body from user.db, with the proof over its canonical string', async () => {
    seed('2026-12-18');
    markActivity(METRICS.readingDay, { db, now: () => noon('2026-12-18') });
    insertEarnedBadges(['pages.total.1'], false, { db, now: () => noon('2026-12-18') });
    await sendPendingReports(deps({ catalog: () => [{ id: 'pages.total.1', tier: 'bronze' } as never] }));

    const body = sent[0];
    expect(body).toMatchObject({
      date: '2026-12-18',
      platform: 'ios',
      pages: 1,
      ayahs: 0,
      badges: { bronze: 1, silver: 0, gold: 0, platinum: 0 },
      badge_ids: ['pages.total.1'],
      streak_band: '1_6',
      first_of_week: true,
      first_of_month: true,
      proof: 'stub:v1:FIXTURE',
    });
    const canonical = proof.mock.calls[0]?.[0] as string;
    expect(canonical).toBe(canonicalReport(stripSent(body as Sent)));
    expect(canonical.startsWith('usage:v1:2026-12-18:ios:')).toBe(true);
  });

  it('sets first_of_week from the previous day sent in this run', async () => {
    // Thursday 17 and Friday 18 December are in the same week (it starts on Saturday 12 December).
    seed('2026-12-17', '2026-12-18');
    await sendPendingReports(deps());
    expect(sent[0]).toMatchObject({ date: '2026-12-17', first_of_week: true });
    expect(sent[1]).toMatchObject({ date: '2026-12-18', first_of_week: false });
  });

  it('drops the unsent days when all data is cleared', async () => {
    seed('2026-12-18', '2026-12-19');
    online = false;
    await sendPendingReports(deps());
    clearLocalUserData(db);
    online = true;
    expect(await sendPendingReports(deps())).toBe('done');
    expect(post).not.toHaveBeenCalled();
    expect(readLastReported()).toBeNull();
  });

  it('sends nothing and writes nothing when the data is cleared while a request is in flight', async () => {
    seed('2026-12-18', '2026-12-19');
    post.mockImplementationOnce(async (body: Sent) => {
      sent.push(body);
      clearLocalUserData(db);
      return answer(200, { pass: 'PASS-LATE' });
    });

    expect(await sendPendingReports(deps())).toBe('done');
    expect(sent).toHaveLength(1);
    expect(readLastReported()).toBeNull();
    expect(readReportPass()).toBeNull();
    expect(storage.getString(storageKeys.usage.lastReported)).toBeUndefined();
  });

  it('shares one run between two calls made while it is going', async () => {
    seed('2026-12-18', '2026-12-19');
    const first = sendPendingReports(deps());
    const second = sendPendingReports(deps());
    expect(second).toBe(first);
    await first;
    expect(sent.map((body) => body.date)).toEqual(['2026-12-18', '2026-12-19']);
  });

  it('treats a dropped connection as offline and keeps the day', async () => {
    seed('2026-12-18');
    post.mockRejectedValueOnce(new NetworkError('unreachable'));
    expect(await sendPendingReports(deps())).toBe('offline');
    expect(readLastReported()).toBeNull();
  });

  it('never throws: an unexpected error is a failed run and writes nothing', async () => {
    seed('2026-12-18');
    post.mockRejectedValueOnce(new Error('unexpected'));
    await expect(sendPendingReports(deps())).resolves.toBe('failed');
    expect(readLastReported()).toBeNull();
  });

  it('never throws when the catalog cannot be read', async () => {
    seed('2026-12-18');
    await expect(
      sendPendingReports(
        deps({
          catalog: () => {
            throw new Error('content missing');
          },
        }),
      ),
    ).resolves.toBe('failed');
  });
});

/** The body without the fields that are not part of the canonical string. */
function stripSent(body: Sent): ReportBody {
  const { proof: _proof, pass: _pass, ...rest } = body;
  return rest;
}
