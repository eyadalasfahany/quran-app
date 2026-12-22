# R8a. The runtime: store, evaluation, backfill, celebration queue

Read `_common.md`, `docs/plans/rewards.md` §5, and `features/rewards/{data,recording,state}` first.
**Your files:** `src/features/rewards/state/*` (replace the stub `rewards-store.ts`; keep every exported signature and
`contract.ts` as they are), new `src/features/rewards/components/RewardsRuntime.tsx` (renders nothing),
`src/core/db/user/clear.ts` and `src/features/settings/data/clear-personal-data.ts` only if needed for the clear rule.
Do not edit `app/_layout.tsx`: the R9 agent mounts `<RewardsRuntime enabled={ready} />`.

1. **`startRewards()`** (idempotent, returns a stop function; `RewardsRuntime` calls it when `enabled`):
   - `setPageCountedHook(() => creditReading())` from `recording/page-turns` and `data/reading-credit`. The credit runs in
     the buffer's flush, for the time the page was read: check that a page read at 11:59 and flushed after Dhuhr is
     credited by its own time; pass the task's store/time through the hook if it is not (page-turns.ts is the R4
     agent's: if it needs a change, make the smallest one after R4 has finished, and report it).
   - Subscribe to `subscribeActivity`, `subscribePauses`, `subscribeDiscover`, and AppState `active`.
2. **Evaluation** `evaluateNow()`: build the snapshot, `evaluateBadges`, `insertEarnedBadges(ids, false)`.
   - Runs after launch (`InteractionManager.runAfterInteractions`), on foreground, and after activity, but at most once
     every 10 s (trailing run guaranteed), so page turns are never slowed. The content facts are read once per
     installed content version and reused: add an optional `content` input to `buildSnapshot` if needed (the only
     change allowed in `data/`). A thrown error is warned and changes nothing.
   - An earned badge is never removed, replaced or re-dated, whatever a later evaluation says.
   - `useRewards` also builds its view from this snapshot. A badge that is earned but not in today's catalog (its
     content was removed) keeps its row, is not shown, and shows again with its first date when the content returns.
   - `earnedCount` counts the shown earned badges, so «٢٣ من ٤٣١» is never above the total.
3. **Streaks**: reading = dates of `reading_day`, `allowMakeup: true`; Azkar = `bothDone(morning days, evening days)`
   from `azkar_session:morning` and `azkar_session:evening`, `allowMakeup: false`. Both honour the pauses. `longest`
   goes into the snapshot. `beforeDhuhr` from `isBeforeDhuhr` with the saved coordinates. The view refreshes at
   midnight and at Dhuhr while the app is open (one timer to the next boundary).
4. **Prayer notifications**: on when any `getBellEnabled` is true and the OS permission is granted (read async on launch
   and foreground, kept in memory). A device that already has them on earns the badge in the first evaluation.
5. **Backfill**, once (`storageKeys.rewards.backfillDone`), before the first evaluation:
   - From `azkar_progress`: a session (`category:morning` … the five session categories) completed on a day →
     `markActivity('azkar_session:<id>')` on the day of `completed_at` (local). Completed = the session marker row, or
     every unit of the category in one period. `markActivity` sets 1 and never adds, so running it twice changes
     nothing. Do this in one transaction.
   - Then evaluate, insert the earned ids **as celebrated**, keep the count for the one `backfill` celebration, and set
     the flag. A crash in between must not lose or double anything: test it by failing at each step.
   - A new install with nothing earned shows no summary.
6. **Celebration queue** = rows with `celebrated = 0`, best tier first, then catalog order; all of them, never a cut.
   `finishCelebration(shown)` marks exactly the shown ids (`markBadgesCelebrated`); badges earned meanwhile stay for the
   next one. Survives an app restart. The backfill count is stored until it is finished (add a storage key next to the
   other rewards keys in `src/core/storage/mmkv.ts`, and to the personal keys in `clear.ts`).
7. **Clearing personal data** calls `dropPendingActivity()` first and resets the store's memory: after it, no badge, no
   streak, no celebration, and `backfillDone` stays consistent (nothing to backfill, no summary).
8. Hooks use `useSyncExternalStore` with stable snapshots. `useStreaks` never builds the badge snapshot.

**Tests** (real SQLite through `jest/azkar-test-db.ts`, fake clock): 100 pages in mixed order → exactly 100 and the seven
badges 1…100 all stored and all in the celebration; two evaluations earn once; restart between earning and celebrating;
badge earned during a celebration; the backfill cases; the clear case; midnight and Dhuhr refresh; the 10 s limit with its
trailing run; error in the snapshot; `useStreaks` reads no badge tables. **Contract test:** for every metric prefix and
id the recording side writes (grep `recording/` and its callers: guides, features, hadith slugs, seerah eras and
places, azkar categories, listening), the catalog has a rule that reads it, and every catalog rule reads a metric that
something writes. A badge that can never be earned is a failure.
