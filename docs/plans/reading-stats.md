# Quran reading statistics — plan

Branch `feat/reading-stats` · ADR 0118 (proposed) · frames `ReadingStats`, `ReadingStatsEmpty` in `screens/frames/khatma-account/` and `HomeReadingStats` in `screens/frames/home/` (بانتظار الموافقة).

## Where things stand (15 Dec 2026)

- [x] Branch, plan, ADR draft, frames drawn (15 Dec 2026).
- [x] Home summary card added at the developer's request: a small pick on Home, details on the stats page (frame `HomeReadingStats`, 15 Dec 2026).
- [x] Frames and plan approved by the developer, with the proposed answers to the open questions (15 Dec 2026).
- [x] Implementation, steps 1, 2 and 4–8 (15 Dec 2026): `reading_days` + migration 0010, 5 s dwell tracker wired into the reader's hand-reading paths and the opening page, `pagesTarget` in daily goals (data only), pure stats, components, `/reading-stats`, Home «قراءتك» card, Menu card. Gates: lint, tsc, jest 1206 suites / 11624 tests green; expo-doctor fails only on the 16 out-of-date packages that were already out of date. Checked on the Android emulator: empty state, a page recorded after 5 s, the stats page and the Home card with real data.
- [x] Step 3 UI: the «صفحات القراءة يوميًا» stepper (frame `DailyGoalsSheetPages`, approved 15 Dec 2026). The data field and `stepPagesTarget` exist. (built 15 Dec 2026)
- [ ] Not checked yet: English (LTR), dark theme, expanded window, iPhone simulator.

## What exists today (read before building)

| Piece | Where | What it does |
| --- | --- | --- |
| Reading place | `features/reader/anchor/reading-anchor.ts` (`writeReadingAnchor`, `writePlayedPlace`) | MMKV `reader.lastVerseKey` / `reader.lastPage`; written at most once a second from a hand scroll (ADR 0073), or by playback |
| Khatma logs | `user.db.khatma_logs` (`pages_read` per plan and date), `features/khatma/data/repository.ts` | moves only when the reader marks the khatma position by hand, only with an active plan; writes the outbox |
| Daily goals | MMKV `dailyGoals` (`features/daily-goals/data/goals.ts`), ADR 0034 §5 | wird (khatma pages today), Azkar sessions, misbaha target. No page goal of its own |
| Today's ring | `features/home/data/daily-progress.ts` | mean of today's chosen goals; no history |
| Sync | spec §11, ADR 0027 | v1 is local only; tables added since have no sync columns and no outbox |

Nothing records which pages were read on which day, so stats need a new table.

## Steps (after approval; each step is one Haiku brief, reviewed before the next)

1. **Schema.** `reading_days` (`date` text, `page` int, `first_read_at` int; PK `date`,`page`) in `core/db/user/schema.ts`; `npm run db:generate:user`; add to `PERSONAL_TABLES`; tests in `user-db.test.ts` and `clear.test.ts`. Spec §6 row.
2. **Recording.** `features/reading-stats/data/repository.ts`: `recordPageRead(date, page, at)` (`INSERT OR IGNORE`). Called from the hand-scroll save path next to `writeReadingAnchor` (not `writePlayedPlace`); the page comes from the anchor's page or `verses.page` of its ayah (Hafs numbering in every riwayah). Tests: same page twice a day = 1 row; listening writes nothing; midnight rollover uses the local date (`toLocalDateString`).
3. **Daily page goal.** `pagesTarget` (int 1–604, default 1) in `DailyGoals`; `parseDailyGoals` keeps old saved values valid; a stepper row on the Daily goals screen (reuses `MisbahaTargetStepper` pattern). Tests in `goals.test.ts`.
4. **Pure stats** `features/reading-stats/data/stats.ts`, all from `(dayRows, today, pagesTarget, weekStart)`:
   - `currentStreak`, `longestStreak` (a run ending yesterday still counts until today ends)
   - `weekDays` (7 cells: met, partial today, missed, future)
   - `goalDaysInLast(30)`
   - `periodSummary(period)` for week, month, year, all: pages, days read, pages per bucket (day / day / month / month), change from the previous period (null when the previous period is empty)
   - Tests: empty history, a gap, today unmet, DST change, a week crossing a month, leap day, `weekStart` Saturday and Sunday.
5. **Components** (each its own file + colocated test, `features/reading-stats/components/`): `TodayRing`, `StreakBadge`, `WeekGoalRow`, `PeriodSegmented` (or the shared segmented control if one fits), `PagesBarChart` (react-native-svg, already installed; dashed goal line; accessible summary label), `StatTotalsRow`, `ReadingStatsEmpty`.
6. **Home card.** `features/reading-stats/components/HomeReadingStatsCard.tsx` (+ test): section title «قراءتك» with a «كل الإحصائيات» link, three figures (streak, today's pages of the goal, this week's pages) and a compact `WeekGoalRow` (size `small`), one accessibility label for the whole card. Placed in `HomeScreen` after `DailyProgressCard` / `HomeWirdCard`; rendered only when `reading_days` has a row. Reuses the stats functions of step 4, no new query logic.
7. **Screen and entry.** `app/reading-stats.tsx` → `ReadingStatsScreen` composing the components; Menu row «إحصائيات القراءة»; i18n keys in `ar.json` and `en.json` (plurals for days and pages); live query so the screen updates after reading.
8. **Gates and review.** `npm run lint && npx tsc --noEmit && npm test && npx expo-doctor`; emulator screenshot against the frames (Android `Medium_Phone_API_37.0`).

## Decisions (approved 15 Dec 2026; were open questions)

1. **Streaks vs «لا عدّاد انقطاع».** The Khatma decision of 30 Oct 2026 said no streak counter. ADR 0118 supersedes it for this screen only, with gentle wording (no "streak lost", no streak notifications). OK?
2. **What counts as a page read?** Proposed: the page of the saved reading place, once per page per day, from hand scrolling in any mode. Listening does not count. Alternative: also count pages followed during playback.
3. **Daily goal.** Proposed: a new «صفحات يوميًا» goal (default 1 page, so a streak means "days you read"). Alternative: use the khatma's wird target when a plan is active.
4. **Entry points.** Decided: the Home card opens the stats page (developer, 15 Dec 2026). Proposed in addition: a Menu row in the Quran group. Also: should the Home card stay hidden until the first page is read (proposed), or show a gentle prompt?
5. **First day of the week.** Proposed: follow the device locale (Saturday or Sunday). The frame shows Saturday first.
6. **Reading time** (the reference app's minutes) is left out: Taybah's numbers are pages and streaks.

## Manual entry (developer, 15 Dec 2026; ADR 0118 amendment)

- [x] Frames drawn: `ReadingLogSheet` (new), `HomeReadingStats` (button, always shown), stats wording; approved 15 Dec 2026.
- [x] After approval (built 15 Dec 2026): rewrite migration 0010 to `reading_log`; repository `setTodayPages(date, pages)` + live query of day totals; remove `PageDwellTracker`, `usePageReadTracker` and their calls in `ReaderScreen` (and the test added for them); `ReadingLogSheet` components with tests; Home card always shown with the button; i18n; gates; emulator check.

## Redesign v2 (15 Dec 2026; ADR 0116 look, this feature renumbered ADR 0118)

- [x] `main` (Redesign v2) merged into `feat/reading-stats` (15 Dec 2026): `reading_log` is now migration 0011 (main's
  0010 is `reciter_favorites`); the Home card sits in the HomeV2 body after the wird card; the Menu entry is a
  `V2ListRow` after khatma in MenuV3. The ADR is 0118 (main's 0116 is the redesign).
- [x] v2 frames drawn in `screens/frames/redesign-v2/`, approved by the developer 15 Dec 2026: `ReadingStatsV2`,
  `ReadingStatsEmptyV2`, `HomeV2ReadingStats`, `ReadingLogSheetV2`, `MenuV3ReadingStats`, `DailyGoalsSheetPagesV2`.
  Same content as the approved frames; only the v2 cards, rows, buttons, header and sheet change.
- [x] Restyled to v2 (15 Dec 2026). Emulator review fixes the same day: the chart's axis numbers removed (the frame has
  none; the legend names the goal); bar labels get a 32 pt box centred on the bar and one line, so «٣٠» no longer
  wraps; the year and all-time charts label months by number (١–١٢), not short names (developer, 15 Dec 2026;
  screen readers still hear the full month name); today's week letter stays bold after the goal is met; quick-add
  chips read «+٥» on Android too (LTR isolate marks).
- [ ] Device check of these fixes, Menu row and Daily goals row (the shared emulator was running another checkout).
- [x] After approval: restyle the reading-stats components to the v2 components (`V2Card`, `V2ListRow`, v2 sheet,
  gold week ticks and bars), then gates and an emulator check.

