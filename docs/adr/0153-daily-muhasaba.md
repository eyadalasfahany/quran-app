# 0153 — «محاسبة اليوم»: Sheikh Amgad Samir's accountability sheet, on Home and in the menu

Date: 2026-12-25 · Status: **accepted** (frames approved by the developer, 25 Dec 2026) · Extends ADR 0034 · Touches ADR 0027, 0031, 0135

## Context

The developer asked (25 Dec 2026) to bring «المحاسبة اليومية» by Amgad Samir (https://www.amgadsamir.com/accountability) into «أهدافي اليومية»,
credited to him, and to respect what changes on Friday. His page has 41 deeds in 10 groups, each with a weight, for a week from Saturday to Friday.

## Decision

1. **A screen of its own, on Home and in the menu.** One row in Home's «تقدّم اليوم» shows the day's count and opens it (`/muhasaba`); it is not
   part of the goals' ring, and a switch takes it off Home. A row in the menu's «العبادة» opens it too. It is not a goal of «أهدافي اليومية»; the
   reminders of that sheet are also in its settings, as the same schedules and not second ones.
2. **His deeds, groups and weights, unchanged.** Only three spellings are corrected (سنن الفطرة، المشي، النبي). The weight sets the percentage only:
   done weight ÷ due weight. No points, levels, badges or comparisons (ADR 0135 item 6).
3. **What each day asks.** A deed that is not for a day is absent, and is never counted as missed.
   - Friday: the four rak'ahs before Dhuhr are absent; the seven Friday deeds come first.
   - Monday and Thursday: fasting. Other days: none.
   - His women's version: «صلاة الفجر» in place of «الجماعة الأولى», without the three mosque deeds, and with «العذر الشرعي», which leaves only his nine adhkar.
4. **The app ticks every deed it can truly know** (developer: «everyone of them if we can auto mark it»): the Azkar of waking, morning, evening, sleep and
   after each prayer when finished in Azkar (the prayer is the last one whose time came in; with no place saved it is not guessed); the everyday
   adhkar when their dua is read in Duas or said in Azkar (a deed of two occasions, such as entering and leaving, needs both); Surat al-Kahf on
   Friday; six quarters (15 pages, from the mushaf or the khatma's log); 100 salawat on a misbaha named for them. Prayers, sunnahs, qiyam, witr,
   fasting, memorising, ghusl, siwak and the like are never guessed. The person's own tick always wins over the app's.
5. **Every day of the week can be corrected**, by tapping it.
6. **Private.** Kept in `user.db`, never sent, cleared with the personal data (ADR 0027).
7. **None of his dhikr texts are copied.** A row opens our own sourced Azkar or surah instead (ADR 0031).
8. **Credit** on the screen, in its settings and on the Sources screen, with a link. His page states no licence.

9. **The day ends at Fajr** (the app's own time; 4:00 with no place saved): qiyam and Witr after midnight belong to the day before.
10. **No fasting row** in Ramadan, on the two Eids and on the three days of Tashreeq, by the app's Hijri calendar.
11. **Permission:** the developer attends his classes and confirmed that he does not mind (25 Dec 2026).

12. **What each deed means** (developer, 25 Dec 2026): an «i» at the end of each deed's row opens a sheet with its name, its section and a sentence. The
    wording is the app's own, not the sheikh's, and the developer approved it.

13. **Choosing deeds:** each group is a card with one switch; opening it shows its deeds in bordered panels, one per prayer for the prayers, each deed
    with a tick (developer, 25 Dec 2026; frame `MuhasabaSetupOpen`).

## Home and لوحتي (same change)

Home's card titles are 26 pt with an icon tile, «تابع الأذكار» is its own card, and «آية اليوم» has its title above it. «تابع القراءة» keeps its card
unchanged, and is also the first card of «لوحتي».

## Consequences

- `user.db` migration `0015_muhasaba_days` holds the person's own ticks; the app's come from `activity_days` and `khatma_logs`, and are not copied.
- The everyday adhkar are matched by the duas' stable keys (`sunnah-hisn:N`). A dua that leaves the pack loses its automatic tick, not the deed.
- No native change and no new package: it ships as an OTA update.
