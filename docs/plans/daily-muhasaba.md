# «محاسبة اليوم», bigger Home titles, «تابع القراءة» in لوحتي

ADR: `docs/adr/0153-daily-muhasaba.md` (accepted). Frames: `Muhasaba`, `MuhasabaFriday`, `MuhasabaFridayDark`, `MuhasabaWeek`, `MuhasabaSetup`, `HomeV3`, `MyQuranV3`, `MenuV3`.

## Where things stand

- 25 Dec 2026: frames approved; built in `apps/mobile/src/features/muhasaba/` with its tests, Home, لوحتي, the menu and Sources. No native change.
- **Next:** the developer's look on a phone.

## What was built

- [x] 25 Dec 2026 **Data**: `data/items.ts` (41 deeds with his weights), `day-key.ts` (the day ends at Fajr), `day.ts` (what each day asks, the percent), migration `0015`, clear-data.
- [x] 25 Dec 2026 **Automatic ticks**: `data/known.ts` and `data/recording.ts`, called from Azkar, Duas and the misbaha.
- [x] 25 Dec 2026 **Screens**: `/muhasaba`, `/muhasaba/week`, `/muhasaba/setup`.
- [x] 25 Dec 2026 **Home, لوحتي, menu, Sources**.
- [x] 25 Dec 2026 **The meaning of each deed**: an «i» on every row and `MuhasabaAboutSheet` (frame `MuhasabaAbout`), strings under `muhasaba.about`.
