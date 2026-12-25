# «محاسبة اليوم», bigger Home titles, «تابع القراءة» in لوحتي

ADR: `docs/adr/0153-daily-muhasaba.md` (proposed). Frames: `Muhasaba`, `MuhasabaFriday`, `MuhasabaFridayDark`, `MuhasabaWeek`, `MuhasabaSetup`, `HomeV3`, `MyQuranV3`.

## Where things stand

- 25 Dec 2026: frames and ADR drafted from the PDF and the rules in his page's code. **Waiting for the developer's approval.** No app code yet.

## Steps after approval

1. **Data.** `muhasaba-items.ts` (41 deeds: group, weight, days, women's label) and pure functions `dueItems(date, table, excuse, calendar)` and `dayPercent`.
   `user.db` migration `0015`: `muhasaba_days(date, item_key, done, updated_at)`, plus clear-data. Tests: each weekday, Friday, both tables, the excuse, Hijri exclusions, the day's end.
2. **Screens.** Today, week and settings, from shared components. A route from the goals sheet and from Home's row.
3. **Automatic ticks** from Azkar progress; a manual change always wins.
4. **Home and لوحتي.** Card titles at 26 pt with an icon tile; «تابع الأذكار» becomes its own card; لوحتي opens with the same `ContinueReadingCard`, moved to a shared place.
5. **Sources row**, content plan row, spec §6 and §12. Checks, review against the frames, then an OTA (no native change).
