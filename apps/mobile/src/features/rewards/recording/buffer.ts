import { AppState } from 'react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';

import { addActivity, localDateKey, markActivity, type RewardsStore } from '../data/activity-repository';

/** The buffer writes 1.5 s after the first unsaved report. */
export const FLUSH_DELAY_MS = 1_500;

/** A failed write is tried this many times in all, then it is logged and dropped. */
export const MAX_ATTEMPTS = 3;

/**
 * A write that runs with the buffer's other writes (a finished mushaf page, a counted hadith). `store.now` is the time the
 * task was queued, so it lands on the day it was read. It returns true when it wrote something, so the listeners are told.
 * A task that throws is retried on a later flush, unless it has already run its last attempt. Tasks must be atomic
 * (one transaction, or one upsert) so that a retry never writes twice.
 */
export type ActivityTask = (store: RewardsStore) => boolean;

type TaskJob = { at: number; run: ActivityTask; failures: number };

/** The yes/no marks and totals of one day, kept together so they are written together or not at all. */
type BatchJob = { at: number; amounts: [string, number][]; marks: string[]; failures: number };

export type ActivityBufferOptions = {
  /** Injected for tests: the database (defaults to the device's user.db) and the clock. */
  store?: RewardsStore;
  clock?: () => number;
  schedule?: (run: () => void, ms: number) => unknown;
  cancel?: (handle: unknown) => void;
};

/**
 * Holds the activity reported by taps in memory, so a tap never waits for the database. The buffer writes the totals
 * 1.5 s after the first unsaved report, when the app leaves the foreground, and on `flush()`. The totals of one flush are
 * one transaction: if it fails, nothing was written, and the batch is kept for the next flush on the day it was reported.
 * A report on a new local day first writes the old day, so each total lands on the day it was reported.
 */
export class ActivityBuffer {
  private amounts = new Map<string, number>();
  private marks = new Set<string>();
  private tasks: TaskJob[] = [];
  private retryBatches: BatchJob[] = [];
  private retryTasks: TaskJob[] = [];
  private day: string | null = null;
  private firstAt = 0;
  private timer: unknown = null;
  private readonly listeners = new Set<() => void>();
  private readonly options: ActivityBufferOptions;

  constructor(options: ActivityBufferOptions = {}) {
    this.options = options;
  }

  /** Adds to a metric's total for the day. A non-positive or non-whole amount is ignored. */
  report(metric: string, amount = 1): void {
    if (!Number.isInteger(amount) || amount <= 0) {
      return;
    }
    this.enter(this.clock());
    this.amounts.set(metric, (this.amounts.get(metric) ?? 0) + amount);
  }

  /** Sets a yes/no metric for the day. */
  reportOncePerDay(metric: string): void {
    this.enter(this.clock());
    this.marks.add(metric);
  }

  /** Queues a write for the next flush. */
  defer(task: ActivityTask): void {
    const at = this.clock();
    this.enter(at);
    this.tasks.push({ at, run: task, failures: 0 });
  }

  /** Writes everything pending now, and retries what failed before. */
  flush(): void {
    this.cancelTimer();
    const batches = this.retryBatches;
    this.retryBatches = [];
    if (this.amounts.size > 0 || this.marks.size > 0) {
      batches.push({ at: this.firstAt, amounts: [...this.amounts], marks: [...this.marks], failures: 0 });
    }
    const tasks = [...this.retryTasks, ...this.tasks];
    this.retryTasks = [];
    this.amounts = new Map();
    this.marks = new Set();
    this.tasks = [];
    this.day = null;
    if (batches.length === 0 && tasks.length === 0) {
      return;
    }

    let wrote = false;
    for (const batch of batches) {
      wrote = this.writeBatch(batch) || wrote;
    }
    for (const task of tasks) {
      wrote = this.runTask(task) || wrote;
    }
    if (this.retryBatches.length > 0 || this.retryTasks.length > 0) {
      this.arm();
    }
    if (wrote) {
      this.notify();
    }
  }

  /** Drops everything pending, and every retry, without writing it. Called when the person's data is cleared. */
  drop(): void {
    this.cancelTimer();
    this.amounts = new Map();
    this.marks = new Set();
    this.tasks = [];
    this.retryBatches = [];
    this.retryTasks = [];
    this.day = null;
  }

  /** Calls `listener` after a flush that wrote something. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private clock(): number {
    return this.options.clock?.() ?? Date.now();
  }

  private database(): SqlExecutor {
    return this.options.store?.db ?? openUserDb().executor;
  }

  /** Makes room for a report at `at`: writes the old day first, and arms the timer on the first unsaved report. */
  private enter(at: number): void {
    if (this.hasPending() && localDateKey(at) !== this.day) {
      this.flush();
    }
    if (!this.hasPending()) {
      this.day = localDateKey(at);
      this.firstAt = at;
    }
    this.arm();
  }

  private hasPending(): boolean {
    return this.amounts.size > 0 || this.marks.size > 0 || this.tasks.length > 0;
  }

  /** One transaction for the batch's totals and marks. On failure nothing was written: the batch waits for a retry. */
  private writeBatch(batch: BatchJob): boolean {
    try {
      const db = this.database();
      const at = batch.at;
      db.transaction(() => {
        for (const [metric, amount] of batch.amounts) {
          addActivity(metric, amount, { db, now: () => at });
        }
        for (const metric of batch.marks) {
          markActivity(metric, { db, now: () => at });
        }
      });
      return batch.amounts.length > 0 || batch.marks.length > 0;
    } catch (error) {
      this.failed(batch, error, (job) => this.retryBatches.push(job));
      return false;
    }
  }

  /** One task. Its own transaction makes a failed run write nothing, so the retry is safe. */
  private runTask(job: TaskJob): boolean {
    try {
      const db = this.database();
      return job.run({ db, now: () => job.at });
    } catch (error) {
      this.failed(job, error, (retry) => this.retryTasks.push(retry));
      return false;
    }
  }

  private failed<T extends { failures: number }>(job: T, error: unknown, keep: (job: T) => void): void {
    job.failures += 1;
    if (job.failures < MAX_ATTEMPTS) {
      keep(job);
      return;
    }
    console.warn('Activity was not recorded.', error);
  }

  private arm(): void {
    if (this.timer === null) {
      const schedule = this.options.schedule ?? ((run: () => void, ms: number) => setTimeout(run, ms));
      this.timer = schedule(() => this.flush(), FLUSH_DELAY_MS);
    }
  }

  private cancelTimer(): void {
    if (this.timer !== null) {
      const cancel = this.options.cancel ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));
      cancel(this.timer);
      this.timer = null;
    }
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (error) {
        console.warn('Activity listener failed.', error);
      }
    }
  }
}

/** The app's buffer: every screen reports to it. */
export const activityBuffer = new ActivityBuffer();

export function reportActivity(metric: string, amount = 1): void {
  listenToAppState();
  activityBuffer.report(metric, amount);
}

export function reportOncePerDay(metric: string): void {
  listenToAppState();
  activityBuffer.reportOncePerDay(metric);
}

export function deferActivity(task: ActivityTask): void {
  listenToAppState();
  activityBuffer.defer(task);
}

export function flushActivity(): void {
  activityBuffer.flush();
}

export function subscribeActivity(listener: () => void): () => void {
  return activityBuffer.subscribe(listener);
}

/** Clearing personal data calls this, so nothing reported before the clear is written after it. */
export function dropPendingActivity(): void {
  activityBuffer.drop();
}

let appStateListening = false;

/**
 * Leaving the foreground writes what is pending, so a report is not lost when the app is closed from the background. It is
 * registered on the first report, not at import, so a test that mocks react-native without AppState still loads.
 */
function listenToAppState(): void {
  if (appStateListening) {
    return;
  }
  appStateListening = true;
  try {
    AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        flushActivity();
      }
    });
  } catch (error) {
    console.warn('Activity buffer cannot follow the app state.', error);
  }
}
