# Plan: «لوحتي» (the reader's dashboard), «مصحفي» redesigned, and the admin panel

Date: 22 Dec 2026 · Status: **frames awaiting approval; admin part (§4) awaiting decisions** · Part of the rewards work
(`docs/plans/rewards.md`) · ADRs: 0136 (several bookmarks), 0137 (proposed, admin panel)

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

- [ ] **D1. Frames approved** (`MyQuranV2`, dark, bookmarks); then the empty state and the English and wide layouts.
- [ ] **D2. Several bookmarks** (ADR 0136): data, reader wash, list.
- [ ] **D3. Reading time**: the recorder, with tests for lock, background, idle, midnight and every reading mode.
- [ ] **D4. Statistics data**: pure functions for periods, buckets and comparisons. Tests: month ends, DST, empty and
  partial periods.
- [ ] **D5. «لوحتي» and the tabs**, bookmark removal with «تراجع».
- [ ] **D6. Admin panel** (§4), only after its decisions.

D2 to D5 ship as an over-the-air update.

## 4. Admin panel

### What the attestation ids can and cannot do

- **iPhone:** a key id for each install, stored in `fiqh_attest_keys` when the reader first asks the fiqh assistant.
- **Android:** Play Integrity gives no id. The app has only its own install id, which changes on reinstall.
- **Both:** real attestation exists only in builds from 1.0.8.

So the id means "one install", not one person: a new phone or a reinstall starts a new row.

### Why it needs decisions first

Reading, dhikr and prayer habits reveal religious practice. Under the GDPR, data that reveals religious beliefs is a
special category (Article 9), which generally needs explicit consent. It also reverses what the app promises now: ADR
0027 keeps this data on the phone, ADR 0103 and 0134 allow numbers only in the panel, and the privacy policy tells
readers that nothing about their reading is stored on our server.

### Proposal (ADR 0137, proposed)

1. **Ask first.** A sheet once and a Settings switch, off until the reader agrees, separate from «أخبار طيبة».
2. **Send little.** Once a day: the date, and that day's totals (pages, minutes, listening, tasbih, Azkar sessions),
   streak length and badge count. Never which surah, page, dhikr, hadith or note, and no location or push token.
3. **A separate id.** The server stores a keyed hash of the install id that is used for nothing else, so progress cannot
   be joined to a fiqh question or a push token. Attestation proves the request comes from the app; its key id is not
   stored with the progress.
4. **The panel** shows readers who agreed, active today / week / month, pages and minutes a day, how many hold a 7, 30
   or 100-day streak, and which badges are earned most. A group under 10 readers is shown as «أقل من ١٠».
5. **Leaving:** switching it off, or «مسح كل البيانات», deletes the rows. Rows older than 13 months, and installs not
   seen for 180 days, are deleted automatically.
6. **Offline first:** totals wait in the outbox and are never on the path of a tap.
7. **Before release:** the privacy policy in Arabic and English, App Store privacy and Play Data safety.

### Decisions needed

| # | Question | Recommendation |
|---|---|---|
| A1 | Ask readers first, or collect from everyone? | Ask first |
| A2 | A list with one row per install, or totals only? | Totals only: they answer how the app is used without following a person |
| A3 | With 1.0.8, or after? | After: 1.0.8's privacy answers are already being prepared |
