# Plan: «لوحتي» (the reader's dashboard), «مصحفي» redesigned, and the admin panel

Date: 22 Dec 2026 · Status: **frames and admin decisions approved (developer, 22 Dec 2026)** · Part of the rewards work
(`docs/plans/rewards.md`) · ADRs: 0136 (several bookmarks), 0137 (admin panel totals)

Developer, 22 Dec 2026: a dashboard of each reader's progress like the reference screenshot; on «مصحفي» as the main tab,
next to the tabs it has today; several bookmarks, each removable from this page; the new design (v2); and a dashboard on
the admin panel, using the attestation ids.

## 1. «مصحفي»

Frames: `MyQuranV2`, `MyQuranV2Dark`, `MyQuranV2Bookmarks` (`screens/frames/rewards/`). Built only from v2 parts.

| Tab | Holds |
|---|---|
| **لوحتي** (first, opens by default) | Today and the week with the reading streak; Badges and Khatma cards; a chart for week, month, year or all; the rest of the app |
| **العلامات** | Every bookmark, newest first, Quran or Hadith; each row opens its ayah and has its own remove button, with «تراجع» |
| **التظليلات · الملاحظات · الختمة** | As today |

The «الأوسمة والمواظبة» row that sits above every tab today goes away: the dashboard's cards replace it.

## 2. What the numbers mean

All from `activity_days` and `read_pages` on the phone. No table changes.

| Number | Source |
|---|---|
| Pages, ayahs | `quran_pages`, `quran_ayahs`: a page counts once a day, when the reader moves on from it, in every reading mode |
| Days read, streak, longest | The streak engine, so they always agree with the streak screen |
| Listening | `quran_listen_seconds` |
| Tasbih, Hadith, Duas, Azkar sessions | Their existing metrics |
| **Reading time** | **New metric `quran_read_seconds`** |

**Reading time** is the time the reader screen is open with the app in front. It stops when the screen locks or another
app opens, and after 5 minutes on one page with no touch, so a phone left open does not count. Listening with the
reader closed is listening time, not reading time. It starts at zero for everyone on the day it ships: nothing before
that was recorded, so the dashboard shows no time for earlier periods instead of a false zero.

**Comparison** («أكثر بـ٩ صفحات من الأسبوع الماضي») compares the same number of days: this week so far with the same days
last week. When the earlier period is empty there is no comparison. When this period is lower, the line is neutral
(«٢٤ صفحة في الأسبوع الماضي»), never a reproach.

**Chart:** a bar a day for week and month, a bar a month for year and all. Tapping a bar shows its value. The chart has
a spoken summary, and today's bar differs by its label as well as its shade. The week starts on Saturday, as on the
streak screen.

## 3. Steps

- [x] **D1. Frames approved** (`MyQuranV2`, dark, bookmarks), 22 Dec 2026. Still to draw: the empty state and the English and wide layouts.
- [x] (22 Dec 2026) **D2. Several bookmarks** (ADR 0136): data, reader wash, list.
- [x] (22 Dec 2026) **D3. Reading time**: the recorder, with tests for lock, background, idle, midnight and every reading mode.
- [x] (22 Dec 2026) **D4. Statistics data**: pure functions for periods, buckets and comparisons. Tests: month ends, DST, empty and
  partial periods.
- [x] (22 Dec 2026) **D5. «لوحتي» and the tabs**, bookmark removal with «تراجع».
- [x] (22 Dec 2026) **D6. Admin panel totals** (§4, ADR 0137): API, contract, app reporter, panel, privacy policy.

D2 to D5 ship as an over-the-air update.

## 4. Admin panel (ADR 0137)

Decided by the developer, 22 Dec 2026: **everyone is counted, Android too · totals only · after 1.0.8**, built on `main`,
shipped by OTA, then `main` is merged into the 1.0.8 branch (`cursor/store-1-0-8-5706`).

- The app sends one report per finished day; the server adds it to the day's totals and keeps nothing per reader.
- The panel shows: readers today, this week and this month; pages, reading and listening minutes a day; Azkar, tasbih,
  hadith and duas; how many readers are in each streak band; badges earned by tier. By platform where it helps.
- **Privacy policy** §3.6 (`website/privacy.html`): text approved by the developer, 22 Dec 2026. Merging to `main` publishes it.
- **Release** (developer, 22 Dec 2026): no pause after the merge. OTA from `main`, then merge `main` into
  `cursor/store-1-0-8-5706` and OTA from there. Runtime versions checked that day: `main` = Android `912b6a97`
  (1.0.5 build 22) and iOS `ddc3bfe7`; 1.0.8 = Android `c962a9d7` (build 34) and iOS `1bd9e413` (build 29). Compare again
  before each publish, and stop if one differs.
- **Tabs in dark mode** (developer, 22 Dec 2026): the shared `SegmentedControl` drew the selected segment in its track's
  colour. In dark it now has the darker track and a brand edge on the selected segment, in every screen that uses it.
- **Admin charts** (developer, 22 Dec 2026): ApexCharts through `leandrocfe/filament-apex-charts` (Recharts needs React,
  which the Filament panel does not have).
- **Order:** API and panel deployed first, then the privacy policy live, then the OTA that starts sending.
