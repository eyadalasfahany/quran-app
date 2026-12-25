# 0153 — «محاسبة اليوم»: Sheikh Amgad Samir's accountability sheet in the daily goals

Date: 2026-12-25 · Status: **proposed** (the frames wait for the developer, ADR 0087) · Extends ADR 0034 · Touches ADR 0027, 0031, 0135

## Context

The developer asked (25 Dec 2026) to bring «المحاسبة اليومية» by Amgad Samir (https://www.amgadsamir.com/accountability) into «أهدافي اليومية»,
credited to him, and to respect what changes on Friday. His page has 41 deeds in 10 groups, each with a weight, for a week from Saturday to Friday.

## Decision (proposed)

1. **A screen of its own, one line in the goals.** «محاسبة اليوم» is a goal in «أهدافي اليومية», off by default (ADR 0034). When on, Home's
   «تقدّم اليوم» shows one row that opens it.
2. **His deeds, groups and weights, unchanged.** Only three spellings are corrected (سنن الفطرة، المشي، النبي). The weight sets the percentage only:
   done weight ÷ due weight. No points, levels, badges or comparisons (ADR 0135 item 6).
3. **What each day asks.** A deed that is not for a day is absent, and is never counted as missed.
   - Friday: the four rak'ahs before Dhuhr are absent; the seven Friday deeds come first.
   - Monday and Thursday: fasting. Other days: none.
   - His women's version: «صلاة الفجر» in place of «الجماعة الأولى», without the three mosque deeds, and with «العذر الشرعي», which leaves only his nine adhkar.
4. **The app ticks what it already knows**: finished morning, evening, sleep and waking Azkar, and «قراءة ستة أرباع» from the pages read that day (six quarters are about 15 pages). The person can change any tick.
5. **Every day of the week can be corrected**, by tapping it.
6. **Private.** Kept in `user.db`, never sent, cleared with the personal data (ADR 0027).
7. **None of his dhikr texts are copied.** A row opens our own sourced Azkar or surah instead (ADR 0031).
8. **Credit** on the screen, in its settings and on the Sources screen, with a link. His page states no licence.

## Questions for the developer

- **When the day ends.** Qiyam and Witr are prayed after midnight. Proposed: a day ends at Fajr (the app's own time; 4:00 without a location), as the
  night belongs to the day before it.
- **Fasting days.** His sheet asks for every Monday and Thursday. Proposed: no fasting row on the two Eids and the three days of Tashreeq, by the
  app's Hijri calendar, and in Ramadan.
- **Permission.** Ask him before publishing, or publish with the credit.
