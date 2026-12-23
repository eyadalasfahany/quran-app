import type { SqlExecutor } from '@/core/db/sql-executor';
import type { HijriDate } from '@/features/hijri/data/hijri-date';

import { listEarnedBadges, markBadgesCelebrated, insertEarnedBadges, type RewardsStore } from '../data/activity-repository';
import { badgeProgress, evaluateBadges, nearestBadges } from '../data/evaluate';
import { catalogFor } from '../data/catalog';
import type { BadgeDef, ContentFacts } from '../data/catalog-types';
import { buildSnapshot, type RewardsSnapshot } from '../data/snapshot';
import { creditReading } from '../data/reading-credit';
import { notifyViews } from './hub';
import type { FlagStore } from './flags';
import { celebrationFor } from './celebration';
import { contentVersionKey } from './content-version';
import type { Celebration, RewardsView, StreakId, StreakMonth, StreaksView, BadgeView } from './contract';
import { runBackfill } from './backfill';
import { buildStreaks, nextBoundary, streakMonth } from './streak-view';

type Coordinates = { lat: number; lng: number } | null;
type Timer = unknown;

/** At most one evaluation every this many ms; a request inside the window waits for one trailing run. */
export const EVALUATION_THROTTLE_MS = 10_000;

/** The badges shown as «أقرب الأوسمة». */
export const NEAREST_COUNT = 3;

/** Everything the engine reads from outside. The app passes the real ones; tests pass fakes. */
export type EngineSources = {
  subscribeActivity(listener: () => void): () => void;
  subscribePauses(listener: () => void): () => void;
  /** Called when the app comes to the foreground. */
  subscribeForeground(listener: () => void): () => void;
  /** Called when a prayer bell is turned on or off, so its badge does not wait for the next foreground. */
  subscribePrayerBells(listener: () => void): () => void;
  /** Called after each quiz answer (ADR 0140), so a medal for it is granted without waiting for the next foreground. */
  subscribeQuiz(listener: () => void): () => void;
  /** The mushaf page hook (`recording/page-turns`); null clears it. */
  setPageHook(hook: ((page: number, store: RewardsStore) => void) | null): void;
};

export type EngineDeps = {
  db: SqlExecutor;
  contentDb: SqlExecutor;
  now: () => number;
  sources: EngineSources;
  flags: FlagStore;
  /** True when a prayer bell is on and the OS allows notifications. */
  readPrayerNotifications(): Promise<boolean>;
  coords(): Coordinates;
  hijriOf(date: Date): HijriDate | null;
  /** Runs after the first frame, never on the launch path. */
  afterInteractions(run: () => void): void;
  schedule(run: () => void, ms: number): Timer;
  cancel(handle: Timer): void;
};

/**
 * The rewards runtime: it keeps the activity views and the celebration queue up to date. Evaluation is throttled, the
 * streaks refresh on their own, a failed evaluation changes nothing, and an earned badge is only ever added.
 */
export class RewardsEngine {
  /** Bumped on every change; the month calendar reads it. */
  version = 0;
  rewards: RewardsView | null = null;
  streakView: StreaksView | null = null;
  celebration: Celebration | null = null;

  private running = false;
  private unsubscribes: (() => void)[] = [];
  private evaluationTimer: Timer = null;
  private boundaryTimer: Timer = null;
  private lastRunAt = Number.NEGATIVE_INFINITY;
  private prayerOn = false;
  /** Set after a clear: what the device still holds (a bell that is on) is granted again, with no summary to celebrate. */
  private quietBackfill = false;
  private contentKey = '';
  private content: ContentFacts | undefined;
  private catalog: readonly BadgeDef[] = [];

  constructor(private readonly deps: EngineDeps) {}

  isRunning(): boolean {
    return this.running;
  }

  /** Subscribes to the sources, starts the boundary timer, and runs the first evaluation once the app is idle. */
  start(): () => void {
    if (this.running) {
      return () => this.stop();
    }
    this.running = true;
    const { sources } = this.deps;
    this.unsubscribes = [
      sources.subscribeActivity(() => {
        this.refreshStreaks();
        this.requestEvaluation();
      }),
      sources.subscribePauses(() => {
        this.refreshStreaks();
        this.requestEvaluation();
      }),
      sources.subscribePrayerBells(() => this.recheckPrayer()),
      sources.subscribeQuiz(() => {
        this.requestEvaluation();
      }),
      sources.subscribeForeground(() => {
        this.recheckPrayer();
        this.refreshStreaks();
        this.requestEvaluation();
      }),
    ];
    sources.setPageHook((_page, store) => {
      creditReading(store);
    });
    this.scheduleBoundary();
    this.deps.afterInteractions(() => {
      void this.boot();
    });
    return () => this.stop();
  }

  stop(): void {
    if (!this.running) {
      return;
    }
    this.running = false;
    for (const unsubscribe of this.unsubscribes) {
      unsubscribe();
    }
    this.unsubscribes = [];
    this.deps.sources.setPageHook(null);
    this.cancelTimers();
  }

  /** Asks for an evaluation: runs now, or once the 10 s window closes (one trailing run is always made). */
  requestEvaluation(): void {
    if (!this.running || this.evaluationTimer !== null) {
      return;
    }
    const wait = this.lastRunAt + EVALUATION_THROTTLE_MS - this.deps.now();
    // Longer than the window means the device clock was moved back: do not wait for the old time to come again.
    if (wait <= 0 || wait > EVALUATION_THROTTLE_MS) {
      this.evaluateNow();
      return;
    }
    this.evaluationTimer = this.deps.schedule(() => {
      this.evaluationTimer = null;
      this.evaluateNow();
    }, wait);
  }

  /**
   * Runs the backfill once if it is due, then evaluates every badge and publishes the views. A thrown error is logged and
   * changes nothing, so the next request tries again.
   */
  evaluateNow(): void {
    if (!this.running) {
      return;
    }
    this.lastRunAt = this.deps.now();
    try {
      const now = this.deps.now();
      const coords = this.deps.coords();
      const store = this.store();
      if (!this.deps.flags.isDone()) {
        runBackfill({
          db: this.deps.db,
          contentDb: this.deps.contentDb,
          now,
          flags: this.deps.flags,
          evaluate: () => evaluateBadges(this.snapshotAt(now, coords).snapshot, this.earnedIds()),
        });
        if (this.quietBackfill) {
          this.deps.flags.setCount(0);
          this.quietBackfill = false;
        }
      }
      const { streaks, snapshot } = this.snapshotAt(now, coords);
      insertEarnedBadges(evaluateBadges(snapshot, this.earnedIds()), false, { ...store, now: () => now });
      this.publish(snapshot, streaks);
    } catch (error) {
      console.warn('Rewards were not evaluated.', error);
    }
  }

  /** Refreshes the two streaks only (no badge snapshot). */
  refreshStreaks(): void {
    if (!this.running) {
      return;
    }
    try {
      const { view } = buildStreaks({ db: this.deps.db, now: this.deps.now(), coords: this.deps.coords() });
      this.streakView = view;
      if (this.rewards !== null) {
        this.rewards = { ...this.rewards, streaks: view };
      }
      this.notify();
    } catch (error) {
      console.warn('Streaks were not refreshed.', error);
    }
  }

  /** The person closed the celebration: exactly the shown badges are marked, or the backfill summary is cleared. */
  finishCelebration(shown: Celebration): void {
    try {
      if (shown.kind === 'badges') {
        markBadgesCelebrated(
          shown.badges.map((badge) => badge.def.id),
          this.store(),
        );
      } else {
        this.deps.flags.setCount(0);
      }
    } catch (error) {
      console.warn('Celebration was not finished.', error);
      return;
    }
    this.celebration = this.celebrationNow();
    this.notify();
  }

  /** One month of a streak's calendar. */
  streakMonth(streak: StreakId, year: number, month: number): StreakMonth {
    return streakMonth({ db: this.deps.db, now: this.deps.now(), streak, year, month });
  }

  /**
   * Forgets everything in memory, after the personal data was cleared: no badge, no streak and no celebration is shown, and
   * a running engine re-reads the (now empty) data and the prayer state.
   */
  reset(): void {
    this.cancelTimers();
    this.lastRunAt = Number.NEGATIVE_INFINITY;
    this.prayerOn = false;
    this.quietBackfill = true;
    this.rewards = null;
    this.streakView = null;
    this.celebration = null;
    this.notify();
    if (this.running) {
      this.scheduleBoundary();
      void this.boot();
    }
  }

  private recheckPrayer(): void {
    void this.refreshPrayerFlag().then((changed) => {
      if (changed) {
        this.requestEvaluation();
      }
    });
  }

  private async boot(): Promise<void> {
    await this.refreshPrayerFlag();
    if (this.running) {
      this.requestEvaluation();
    }
  }

  /** Reads the prayer-notification state. True when it changed. */
  private async refreshPrayerFlag(): Promise<boolean> {
    try {
      const on = await this.deps.readPrayerNotifications();
      const changed = on !== this.prayerOn;
      this.prayerOn = on;
      return changed;
    } catch (error) {
      console.warn('Prayer notification state was not read.', error);
      return false;
    }
  }

  private store(): RewardsStore {
    return { db: this.deps.db, now: this.deps.now };
  }

  private earnedIds(): Set<string> {
    return new Set(listEarnedBadges(this.store()).map((row) => row.badgeId));
  }

  private snapshotAt(now: number, coords: Coordinates): { streaks: ReturnType<typeof buildStreaks>; snapshot: RewardsSnapshot } {
    const streaks = buildStreaks({ db: this.deps.db, now, coords });
    const key = contentVersionKey(this.deps.contentDb);
    const snapshot = buildSnapshot({
      db: this.deps.db,
      contentDb: this.deps.contentDb,
      streaks: streaks.longest,
      prayerNotificationsOn: this.prayerOn,
      hijriOf: this.deps.hijriOf,
      now,
      content: key === this.contentKey ? this.content : undefined,
    });
    this.contentKey = key;
    this.content = snapshot.content;
    return { streaks, snapshot };
  }

  private publish(snapshot: RewardsSnapshot, streaks: ReturnType<typeof buildStreaks>): void {
    const rows = listEarnedBadges(this.store());
    const earnedAt = new Map(rows.map((row) => [row.badgeId, row.earnedAt]));
    const earnedIds = new Set(rows.map((row) => row.badgeId));
    const catalog = catalogFor(snapshot.content);
    this.catalog = catalog;
    const badges = catalog.map((def) => badgeViewOf(def, snapshot, earnedAt.get(def.id)));
    const nearest: BadgeView[] = nearestBadges(snapshot, earnedIds, NEAREST_COUNT).map(({ badge, progress }) => ({
      def: badge,
      state: 'locked',
      progress,
      earnedAt: null,
    }));
    this.streakView = streaks.view;
    this.rewards = {
      streaks: streaks.view,
      badges,
      nearest,
      earnedCount: badges.filter((badge) => badge.state === 'earned').length,
      total: catalog.length,
    };
    this.celebration = this.celebrationNow();
    this.notify();
  }

  /** The celebration queue, from the stored rows and the badges as the current view shows them. */
  private celebrationNow(): Celebration | null {
    if (this.rewards === null) {
      return null;
    }
    return celebrationFor({
      catalog: this.catalog,
      earned: listEarnedBadges(this.store()),
      badges: new Map(this.rewards.badges.map((badge) => [badge.def.id, badge])),
      backfillCount: this.deps.flags.getCount(),
    });
  }

  private scheduleBoundary(): void {
    if (!this.running) {
      return;
    }
    this.cancelBoundary();
    const now = new Date(this.deps.now());
    const wait = Math.max(nextBoundary(now, this.deps.coords()).getTime() - now.getTime(), 1_000);
    this.boundaryTimer = this.deps.schedule(() => {
      this.boundaryTimer = null;
      this.refreshStreaks();
      this.requestEvaluation();
      this.scheduleBoundary();
    }, wait);
  }

  private cancelBoundary(): void {
    if (this.boundaryTimer !== null) {
      this.deps.cancel(this.boundaryTimer);
      this.boundaryTimer = null;
    }
  }

  private cancelTimers(): void {
    if (this.evaluationTimer !== null) {
      this.deps.cancel(this.evaluationTimer);
      this.evaluationTimer = null;
    }
    this.cancelBoundary();
  }

  private notify(): void {
    this.version += 1;
    notifyViews();
  }
}

function badgeViewOf(def: BadgeDef, snapshot: RewardsSnapshot, earnedAt: number | undefined): BadgeView {
  const progress = badgeProgress(def, snapshot);
  if (earnedAt !== undefined) {
    return { def, state: 'earned', progress: { value: progress.target, target: progress.target, earned: true }, earnedAt };
  }
  return { def, state: 'locked', progress, earnedAt: null };
}
