# R4 brief: recording (`docs/plans/rewards.md` §5.1)

Read `_common.md` first. **Your files:** new `apps/mobile/src/features/rewards/recording/*` (with tests), and one small call in
each feature file named below (extend that feature's test). Do not touch `features/rewards/data/*`, `mmkv.ts`, `clear.ts` or the locales.

## recording/buffer.ts
`reportActivity(metric, amount = 1)` adds to an in-memory map and returns at once: **no database work on the path of a tap**.
A flush runs 1.5 s after the first unsaved report, when the app leaves the foreground (AppState), and through `flushActivity()`.
Totals go through `addActivity`. The day is the day of the report: flush before adding when the local date changed.
`reportOncePerDay(metric)` → `markActivity` at the flush. `subscribeActivity(listener)`: called after a flush that wrote something
(the badge evaluator uses it). Clearing personal data must drop the buffer: export `dropPendingActivity()` and say in your report where to call it.

## recording/page-turns.ts
- **Replaced 22 Dec 2026: any page left for any other page counts (see the plan §5.1).** The lines below describe the first version.
  `next === previous + 1` → `[previous]`. In a two-page spread, `next === previous + 2` → both pages of the spread. Anything else (a jump, going back,
  the same page) → `[]`. Find out how the Mushaf lists report pages on wide windows, and set `visiblePages` from that.
- `reportPage(page)`: keeps the previous page for the open reader, and reports the finished pages. `leaveReader()`: if the current page is 604, page
  604 is finished; then forget the previous page.
- A finished page is saved off the tap path (the buffer's timer): `recordPageRead(page)`; when it returns true, add the number of ayahs that start on
  the page (from the content database's verses) to `METRICS.quranAyahs`, then call an injected `onPageCounted(page)` hook. I will wire the
  streak credit to that hook.
- After a counted page: if it is Friday and every page of Surah 18 (the page range read from the content database) has `last_read_date` = today, mark `METRICS.kahfFriday`.

Wire it in `features/reader/screens/ReaderScreen.tsx`: `onTopAyah` (Mushaf), `onVisibleVerseKey` (Reading) and `onVerseChange` (Focus; the page is the
verse's page). Report only while `followKey === null`: **pages turned by the recitation following do not count; pages the person turns do.** The first page shown after opening, a
mode change or a jump only sets the previous page. Reading mode scrolls ayahs, so the page can change back and forth at an edge: only n → n+1 counts.

## The other sources (one call each, at the real action, never in a render)
| Where | Report |
|---|---|
| `features/audio/player.ts` status tick | seconds really played (from the wall clock between playing ticks, each capped at 2 s, so a seek adds nothing) → `quranListenSeconds`; once per reciter per day → `listenReciter`; the natural end of a surah (the existing NATURAL_END_MS check) → `listenSurah`. Skip `rangePlay` (duas) as `saveListen` does |
| `features/sibha/data/store.ts` `recordSibhaTap` / `addSibhaTodayTap` | `sibhaTaps` for every counted tap, including taps merged from the widget and the watch, each once; `reachedTarget` → `sibhaTarget` once per day |
| `features/azkar/screens/AzkarReaderScreen.tsx` and `audio/playback.ts` | an accepted tap on a unit with `requiredCount !== null` → `dhikr:<unitKey>` +1. A session (category kind 'session') that becomes complete, by its last unit or by «إتمام», → `azkarSession:<id>` +1, once per period (check the state before the change; completing, then pressing «إتمام», is one) |
| Hadith reader | a hadith on screen for 3 s → `hadithRead` +1 and `hadithCollection:<slug>` +1, once per hadith per day (an in-memory set) |
| Dua detail screens (Quran, Hadith, Hisn, Sourced, category item) | on screen for 3 s → `duaRead`, once per dua per day |
| `NameDetailScreen` | `name:<id>` once per day |
| Seerah event screen | `seerahEvent:<id>`, `seerahLevel:<level>`, `seerahPlace:<id>` for the event's places, once per day |
| Worship guide, prayer guide | the last step reached → `guide:<tab>` once per day |
| Qibla, zakat result, moon, hijri, tajweed legend, a surah download | `feature:qibla`, `feature:zakat`, `feature:moon`, `feature:hijri`, `feature:tajweed`, `feature:download` once per day |

Share one hook for the 3-second views: `recording/useViewReport.ts` (`useViewReport(key: string | null, report: () => void)`), cancelled when the screen loses focus or the key changes.

## Tests
The buffer (one flush for many taps, background flush, midnight, a database error); page turns in every case above, including a spread, page 604 and going back and forth; al-Kahf on a Friday
and not on a Thursday; listening with a pause and with a seek; an Azkar session counted once; a view shorter than 3 s; and one test per feature that its call happens.
