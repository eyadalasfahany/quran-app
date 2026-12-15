# ADR 0116 — Quran reading statistics: pages read and streaks

| | |
|---|---|
| **Date** | 2026-12-15 |
| **Status** | **Accepted** (developer, 15 Dec 2026) · frames `ReadingStats`, `ReadingStatsEmpty`, `HomeReadingStats` approved |
| **Amends** | Phase 4 step 3 decision «No streak counter» (developer, 30 Oct 2026; `docs/plans/phase-4/step-03-khatma-planner.md`), spec §6 (`user.db`) |
| **Plan** | `docs/plans/reading-stats.md` |

## Context

The developer asked (15 Dec 2026) for Quran reading statistics: how many pages the reader has read, the current streak of consecutive days, the longest streak, and which days this week the daily goal was met. A book-reading app's «الإحصائيات» screen was shared as inspiration, not as a design to copy.

Two things stand in the way today:

1. **Nothing records reading.** The reader saves only its place (MMKV `reader.lastVerseKey` / `reader.lastPage`, `reading-anchor.ts`). `khatma_logs.pages_read` exists, but it moves only when the reader marks the khatma position by hand, and only while a plan is active.
2. **An earlier decision said no streaks.** The Khatma planner (30 Oct 2026) chose «لا عدّاد انقطاع»: missed days redistribute, nothing is counted, and weekly or monthly stats were cut. The content plan's khatma reminder "never mentions streaks".

## Decision

1. **A page counts when the reading place stays on it for 5 seconds** (implementation, 15 Dec 2026: a fling through pages counts nothing; the page the reader opens on counts too). Each time the reader saves its place from a hand scroll (`writeReadingAnchor`, already debounced to once a second), the place's Hafs Madinah page (1–604, `verses.page` of the place's ayah, in every mode and riwayah) is recorded for today's local date. A page counts once per day; reading it again on another day counts again. Listening does not count: `writePlayedPlace` (the recited ayah) records nothing.
2. **New local table `reading_days`** in `user.db`: `date` text (`YYYY-MM-DD`, local), `page` int, `first_read_at` int (ms). PK (`date`, `page`). Local only, with no sync columns and no outbox, like every personal table added since ADR 0027 (v1 has no sync). It joins `PERSONAL_TABLES`, so «مسح البيانات» clears it. Additive migration.
3. **Daily page goal.** A day "meets the goal" when its pages ≥ the reader's daily page goal: a new `pagesTarget` field on the existing daily goals (MMKV `dailyGoals`, ADR 0034 §5), default **1 page**, set by a stepper on the Daily goals screen. With the default, the streak is simply "days you read".
4. **Streaks.** The current streak is the run of consecutive goal days ending today, or ending yesterday when today's goal isn't met yet (so the morning never shows 0). The longest streak is the longest such run ever. Both, the week row and the period totals are pure functions over the day rows (`features/reading-stats/data/stats.ts`), tested with fixed dates and time zones.
5. **The streak is marked with a flame** (developer, 15 Dec 2026): filled, in the palette's gold (`goldOnBrandSurface` / `coverOrnament`, `#c9a961`; no new colour token), drawn natively as SF Symbol `flame.fill` on iOS and Material `local_fire_department` on Android, beside the day count on the stats page and on the Home card.
6. **Gentle wording, never guilt.** No "you broke your streak" message, no notification about streaks, no red. A missed day simply starts a new run. The khatma's own rule (missed days redistribute) is unchanged.
7. **Screen** `/reading-stats` (frame `ReadingStats`): a today and streak card (ring of today's pages against the goal, current streak, the week row, longest streak and goal days in the last 30), then a period card (أسبوع / شهر / سنة / الكل; pages in the period, change from the previous period, pages per day as bars with the goal as a dashed line, and totals). Empty state: frame `ReadingStatsEmpty`.
8. **Home summary card** (developer, 15 Dec 2026; frame `HomeReadingStats`): a small «قراءتك» card on Home, right after today's progress and the wird: current streak, today's pages against the goal, this week's pages, and the week row. The whole card and the section's «كل الإحصائيات» link open `/reading-stats`, which holds the details. Hidden until the first page is recorded, so a new reader's Home stays as it is. The week starts on the device locale's first day.
9. **Second entry point:** a row «إحصائيات القراءة» in the Menu's Quran group.

## Consequences

- The 30 Oct decision «No streak counter» is superseded for this screen only. The Khatma screen keeps its footnote and its own logic.
- Reading history starts on the day this ships; earlier days are empty (khatma logs are not back-filled, because they record a marker, not reading).
- When sync returns (after v1), `reading_days` can gain sync columns; merging two devices is a set union on (`date`, `page`).
- Spec §6 gains the `reading_days` row; §12 gains a line on recording pages.
- Built 15 Dec 2026 (branch `feat/reading-stats`): Arabic counts use the app's existing forms without tanween («٢١ صفحة»). On Android the system fire symbol draws as an outline, where the frames show a filled flame. The «صفحات القراءة يوميًا» stepper has its own frame, `DailyGoalsSheetPages` (approved by the developer, 15 Dec 2026), at the top of the Daily goals sheet. Changing the pages goal keeps past days as they were (developer, 15 Dec 2026): each change is saved with its date in `dailyGoals.pagesHistory`, and each day is judged against the goal in force that day.

## Amendment: pages are entered by hand (developer, approved 15 Dec 2026)

Counting the pages the reader lands on also counted flipping through the Mushaf without reading. The developer chose manual entry only:

1. **Only what the reader enters counts.** The automatic page count (the 5-second dwell in the reader) is removed. Nothing in the reader writes reading stats.
2. **Entry:** the Home «قراءتك» card gets a «سجّل قراءتك» button. It opens a small sheet (frame `ReadingLogSheet`): «كم صفحة قرأت اليوم؟», a −/+ stepper with today's total, quick adds +٥, +١٠ and +جزء (20 pages), and «حفظ». The sheet sets today's total (not an addition), and it can be changed all day. Past days are not edited in v1.
3. **The Home card is always shown**, so the entry is there before the first page; before any entry it shows zeros.
4. **Data:** `reading_days` (one row per page) is replaced by `reading_log` (`date` text primary key, `pages` int 0–604, `updated_at` int), local only (ADR 0027) and cleared by «مسح البيانات». 0 deletes the row. Migration `0010` never shipped, so it is rewritten to create `reading_log` instead of adding a new migration; dev installs clear the app's data once.
5. **Wording:** the stats page note becomes «تُحسب الصفحات التي تسجّلها بنفسك من «قراءتك» في الرئيسية.»; the empty state's text points to the Home card.

The streak, week ticks, goal history and the stats page are unchanged: they already read one page count per day.

