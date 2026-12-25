# 0156 — Azkar reset each day, the current session is marked, and azkar, the misbaha goal and the khatma wird can be marked done by hand

Date: 2026-12-25 · Status: accepted (developer, 25 Dec 2026; the frames `AzkarHomeV2`, `AzkarHomeV2Dark`, `AzkarHomeV2Start`, `AzkarHomeV2Done` and `AzkarCategoryV2` approved the same day) · Extends ADR 0034 and ADR 0149

## Context

The developer asked for the morning and evening Azkar and the daily goals to reset each day, and for the Azkar of the current time to be highlighted while every other list stays open to choose. Two faults kept yesterday's progress:

1. The catalogue gives every category `progress_period = session` (`apps/api/config/azkar.php`), and `session` progress is never reset. A finished session stayed finished, and so did a daily goal that tracks it.
2. The React Compiler caches `new Date()` called during render, so a mounted screen kept the date it opened with. This affected the Azkar arch and category page, the menu's Azkar card, today's misbaha total and the khatma wird.

The developer also asked that a user who read the Azkar outside the app can mark them done, with the progress following.

## Decision

1. **The app sets the period of the day's sessions** when the catalogue says `session`. Installed catalogues need no new import.

   | Session | Starts again |
   |---|---|
   | الصباح, الاستيقاظ | at local midnight |
   | المساء, النوم | at 04:00, so finishing after midnight still counts for that evening |
   | بعد الصلاة | at each of the five prayers; without a location, at local midnight |

   Topics and single entries keep their progress until the user resets them, as before.
2. **Daily goals:** the progress starts again each day. The goals the user chose stay chosen.
3. **One clock.** `useClockValue` reads the time each minute and when the app returns to the front, and re-renders only when the value changes. Code that needs today's date in render uses it, never `new Date()`.
4. **«الآن» mark.** The Azkar home marks the session of the current time: الصباح from Fajr until Asr, المساء from Asr until the next Fajr (04:00 and 15:00 without a location). It is a mark only: every session opens at any time.
5. **Marking by hand.** On a list's page each dhikr has a check that turns on and off, and «تحديد الكل كمكتمل» marks the whole list. When everything is done the button becomes «إلغاء إتمام الكل», which asks first. A mark completes the dhikr's units for the current period, so the list, the reader, Home and the daily goals all follow. It counts as a finished session for the streak and «محاسبة اليوم», as «إتمام» does, but adds no counted repetitions.
6. **The misbaha goal** can be marked done for today with «أتممته اليوم» in the daily goals sheet (frame `DailyGoalsSheet`, approved 25 Dec 2026). It lasts until local midnight and adds no taps to today's total, the streak or «محاسبة اليوم».
7. **The khatma wird** can be recorded from the khatma's page with «قرأتُ ورد اليوم» (frame `KhatmaDetails`, change approved 25 Dec 2026). It moves the khatma's position to the end of today's wird through the same path as marking an ayah in the reader, so it is real progress, not a flag. It asks first, because a khatma's position never moves back, and it says so when the last wird would complete the khatma.
8. **Every daily goal from Home** (frame `HomeV3`, change approved 25 Dec 2026). In «تقدّم اليوم» a tap on an open goal's row marks that goal done through the same path as its own page, and «أتممتُ أهداف اليوم كلها» marks every open goal at once. Both ask first when a khatma's position would move, because that cannot be undone; the button always asks. The button is hidden when every goal is done. Azkar and misbaha marks are taken back on their own pages. «محاسبة اليوم» is not part of the button: its deeds are ticked one by one, and its row still opens its page.

## Consequences

- Progress saved under the old `session` period no longer shows for the five sessions, so they start empty once after the update. Nothing is deleted.
- A daily goal on «بعد الصلاة» follows the current prayer: it is done after a prayer's Azkar and starts again at the next adhan. Sunrise does not reset it.
- Fajr can fall after 04:00. Between the two, المساء is still marked but its count has already started again.
- JavaScript only, so it is expected to ship as an EAS Update (compare fingerprints first).
