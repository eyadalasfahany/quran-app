# R5 brief: streak engine (ADR 0133 §5.2 of `docs/plans/rewards.md`)

Read `_common.md` first. **Your files only** (all new, in `apps/mobile/src/features/rewards/data/`): `streak.ts`,
`reading-credit.ts`, `pauses.ts`, each with its `.test.ts`; plus `src/core/storage/mmkv.ts` (add `rewards: { pauses:
'rewards.pauses', introSeen: 'rewards.introSeen', backfillDone: 'rewards.backfillDone', eveningReminder:
'rewards.eveningReminder' }` to `storageKeys`) and `src/core/db/user/clear.ts` + `clear.test.ts` (add those four keys to
PERSONAL_STORAGE_KEYS).

## streak.ts: pure, no Date.now, no storage. Dates are 'YYYY-MM-DD' strings
- `addDays(date, n)`: calendar arithmetic with `Date.UTC`, so DST and time zones never matter.
- `type PauseRange = { from: string; to: string }` (inclusive).
- `type StreakSummary = { current: number; longest: number; total: number; todayDone: boolean; atRisk: 'none' | 'today' | 'makeup' }`
- `computeStreak({ credited: readonly string[]; pauses: readonly PauseRange[]; today: string; beforeDhuhr: boolean; allowMakeup: boolean }): StreakSummary`
  - A run is a sequence of credited days. A paused day that is not credited neither counts nor breaks the run; a paused day
    that is credited counts as usual. Any other missing day breaks it.
  - `current`: the run that ends today, or yesterday when today is not done yet (today still open), skipping back over
    paused days. With `allowMakeup && beforeDhuhr`, one missing yesterday keeps the run alive (it can still be made up),
    if the run was alive on the day before yesterday: `current` is that run's length and `atRisk` is 'makeup'.
  - `atRisk`: 'today' when `current > 0`, today is not done and not paused; 'makeup' as above; otherwise 'none'.
  - `longest` over all history; `total` = number of distinct credited days. Ignore dates after `today`. Input may be
    unsorted and may contain duplicates.
- `type DayState = 'read' | 'makeup' | 'paused' | 'missed' | 'today' | 'none'`
- `monthDayStates({ year, month, credited, makeups, pauses, today })`: `Map<string, DayState>` for every day of the month.
  credited → 'makeup' if in makeups, else 'read' (today included); paused → 'paused'; today not credited → 'today'; after
  today, or before the first credited day ever → 'none'; the rest → 'missed'.
- `bothDone(a, b)`: the dates present in both lists (the Azkar streak: morning and evening).

## reading-credit.ts
- `isBeforeDhuhr(now: Date, coords)`: with coords, compare to `timesFor(now, coords).dhuhr` (`features/salah/data/prayer-times.ts`);
  without coords or with an invalid time, before 12:00 local.
- `chooseCreditDay({ today, beforeDhuhr, credited: ReadonlySet<string>, pauses })`: `{ date, makeup }`.
  If today is already credited → today. If yesterday is not credited and not paused, `beforeDhuhr`, and the streak was alive
  through the day before yesterday (credited, or paused days leading back to a credited day) → `{ date: yesterday, makeup: true }`.
  Otherwise → today. (The first page made up counts for yesterday only; the next page read counts for today.)
- `creditReading(store?: RewardsStore & { coords?: ... }): { date: string; makeup: boolean }`: reads the credited dates of the last 40 days, the
  pauses and `savedPrayerCoordinates()`, chooses, then writes `METRICS.readingDay` = 1 on that date, and `METRICS.readingMakeup` = 1
  when makeup, in one transaction (an upsert that never lowers a value; write the SQL here).

## pauses.ts: the private «عذر» pause (al-Bukhari 2996). Never store or ask a reason
- MMKV JSON array of `{ from, to }`; a corrupt value reads as `[]`. `MAX_PAUSE_DAYS = 14`.
- `readPauses()`, `startPause(today, days, credited)`: from `today` (or tomorrow when today is credited), 1..14 days. Refuse
  (return a typed result `{ ok: false, reason: 'active' | 'needs_reading' | 'length' }`) when a pause is active or upcoming, or when no day was credited
  since the last pause ended. `endPause(today)`: the pause ends yesterday; if it only started today or later, it is removed.
- `activePause(today)`, `subscribePauses(listener)`.

## Tests (at least)
Empty history; one day; 14 days in a row; a gap; today open versus done; made up before Dhuhr and missed after it; two missed
days cannot be made up; a pause in the middle, across a month end, and at the start; no location (11:59 and 12:00); a DST
change week; a time zone change that repeats or skips a local date; the longest run in the past; 29 February; pause limits and
refusals; the clear test.
