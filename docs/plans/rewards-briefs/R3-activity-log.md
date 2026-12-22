# R3 brief — activity log (rewards, ADR 0133)

Branch `feature/rewards`. Work only in `apps/mobile` and `docs/technical-spec.md`. Do not commit.
Plan: `docs/plans/rewards.md` §5.1. Local only (ADR 0027): **no sync columns, no outbox**, same as `azkar_progress`.

## 1. Schema — `apps/mobile/src/core/db/user/schema.ts`

Append three tables (use the existing imports; add none):

```ts
// Rewards (ADR 0133): one row per local day per metric. Metric names are listed in features/rewards/data/metrics.ts.
export const activityDays = sqliteTable(
  'activity_days',
  {
    date: text('date').notNull(), // device-local 'YYYY-MM-DD'
    metric: text('metric').notNull(),
    value: integer('value').notNull().default(0),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.date, table.metric] }), index('activity_days_metric_idx').on(table.metric)],
);

// Every mushaf page ever read (at most 604 rows): surah, juz and khatma coverage badges, and one count per page per day.
export const readPages = sqliteTable('read_pages', {
  page: integer('page').primaryKey(),
  firstReadAt: integer('first_read_at').notNull(),
  timesRead: integer('times_read').notNull(),
  lastReadDate: text('last_read_date').notNull(),
});

// Badges earned; `celebrated` = 1 once its celebration sheet was shown (or it was granted silently by the backfill).
export const badgesEarned = sqliteTable('badges_earned', {
  badgeId: text('badge_id').primaryKey(),
  earnedAt: integer('earned_at').notNull(),
  celebrated: integer('celebrated').notNull().default(0),
});
```

## 2. Migration

From `apps/mobile`: `npx drizzle-kit generate --config drizzle.user.config.ts --name rewards_activity`.
This must create `src/core/db/user/migrations/0013_rewards_activity.sql`, a `meta/0013_snapshot.json`, a journal entry and
the `m0013` import in `migrations/migrations.js`. Check the SQL only CREATEs the three tables and the index (no other
change). If drizzle-kit wants to change anything else, stop and report.

## 3. Repository — new file `apps/mobile/src/features/rewards/data/activity-repository.ts`

Follow `features/azkar/data/progress-repository.ts`: raw SQL through `SqlExecutor`, an injectable store.

```ts
export type RewardsStore = { db?: SqlExecutor; now?: () => number };
export function localDateKey(ms: number): string // device-local YYYY-MM-DD from new Date(ms) (getFullYear/Month/Date, zero-padded)
export function addActivity(metric: string, amount: number, store?: RewardsStore): void
  // amount must be a positive integer, else no-op. UPSERT into activity_days for today's date:
  // INSERT ... ON CONFLICT(date, metric) DO UPDATE SET value = value + excluded.value, updated_at = excluded.updated_at
export function markActivity(metric: string, store?: RewardsStore): void
  // a flag for today: value becomes at least 1 (ON CONFLICT ... SET value = max(value, 1))
export function recordPageRead(page: number, store?: RewardsStore): boolean
  // page must be an integer 1..604, else return false. In one transaction:
  // - if read_pages has the page with last_read_date = today: return false (one count per page per day)
  // - else upsert read_pages (first_read_at kept if present, times_read + 1, last_read_date = today)
  //   and addActivity('quran_pages', 1) for today; return true
export function sumMetric(metric: string, store?: RewardsStore): number          // SUM(value) over all days, 0 if none
export function maxDailyMetric(metric: string, store?: RewardsStore): number     // MAX(value) over days, 0 if none
export function countMetricsWithPrefix(prefix: string, store?: RewardsStore): number
  // number of DISTINCT metric names starting with prefix (e.g. 'listen_reciter:'), escape % and _ in the LIKE
export function dailyValues(metric: string, fromDate: string, toDate: string, store?: RewardsStore): Map<string, number>
  // inclusive date range, date -> value
export function datesWithMetric(metric: string, store?: RewardsStore): string[] // dates with value > 0, ascending
export function readPagesList(store?: RewardsStore): number[]                    // ascending
export function listEarnedBadges(store?: RewardsStore): { badgeId: string; earnedAt: number; celebrated: boolean }[]
export function insertEarnedBadges(ids: readonly string[], celebrated: boolean, store?: RewardsStore): string[]
  // INSERT OR IGNORE each with earned_at = now; returns only the ids that were newly inserted; one transaction
export function markBadgesCelebrated(ids: readonly string[], store?: RewardsStore): void
```

## 4. Clearing data

`src/core/db/user/clear.ts`: add `'activity_days'`, `'read_pages'`, `'badges_earned'` to `PERSONAL_TABLES` (after
`'zakat_date'`). Update `clear.test.ts` if it lists the tables.

## 5. Tests

- `src/core/db/user/user-db.test.ts`: add the three tables to the expected table list (keep it sorted as it is); add a
  test that the `activity_days` primary key is (date, metric) and `activity_days_metric_idx` exists.
- New `src/features/rewards/data/activity-repository.test.ts`, using `openAzkarUserDb()` from `jest/azkar-test-db`
  (in-memory user.db with all migrations) and a fixed `now`. Cover:
  - `localDateKey` zero-pads and uses local time (build the ms with `new Date(2026, 0, 5, 23, 59).getTime()` →
    `'2026-01-05'`, and `new Date(2026, 0, 6, 0, 0)` → `'2026-01-06'`).
  - `addActivity` accumulates on the same day and starts a new row on the next day; ignores 0, negative, non-integer.
  - `markActivity` stays 1 after several calls.
  - `recordPageRead`: first read counts (true, quran_pages = 1); same page same day returns false and changes nothing;
    same page next day counts again (times_read = 2, first_read_at unchanged); two pages same day → quran_pages 2;
    page 0, 605, 1.5 → false.
  - Day boundary: a read at 23:59 and one at 00:01 the next day land on two dates.
  - `sumMetric`, `maxDailyMetric`, `countMetricsWithPrefix` (with a metric containing `_` not matched wrongly),
    `dailyValues` range, `datesWithMetric` order.
  - `insertEarnedBadges` returns only new ids and is idempotent; `markBadgesCelebrated`; `listEarnedBadges`.
  - Clearing: after `clearLocalUserData(executor)` the three tables are empty (mock storage as `clear.test.ts` does, or
    extend `clear.test.ts` instead).

## 6. Spec

`docs/technical-spec.md` §6, `user.db` table: add one row after `khatma_reminders`:

`| activity_days, read_pages, badges_earned | per (date, metric) a value, date device-local YYYY-MM-DD; every mushaf page ever read with first_read_at, times_read, last_read_date; earned badge_id, earned_at, celebrated | Rewards (ADR 0133). Local only, no sync columns. Index activity_days(metric). Cleared by «مسح البيانات» |` (wrap the table names in backticks like the other rows).

## 7. Gates (from apps/mobile)

`npx tsc --noEmit`, `npx eslint src/features/rewards src/core/db/user`, `npx jest src/core/db/user src/features/rewards`.
Report: files changed, the generated SQL, and the real output of each gate.
