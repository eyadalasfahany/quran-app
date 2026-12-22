# 0135 — Rewards: badges and a reading streak

Date: 2026-12-22 · Status: **accepted** (22 Dec 2026, every decision and the frames approved by the developer; proposed the same day: a reward system with hundreds of badges and a
shareable reading streak, with no new native library). Plan: `docs/plans/rewards.md`. Touches ADR 0027, 0031, 0034
and the Khatma decision «لا عدّاد انقطاع» (Phase 4 step 3).

## Context

Taybah has many features that people don't find or don't come back to. The developer wants badges and a daily reading
streak to encourage regular use. The app keeps no history of reading today (only the last page), and sharing is
text only. Image sharing ships separately on the 1.0.8 branch.

## Decision (proposed)

1. A local **activity log** in `user.db` (`activity_days`, `read_pages`, `badges_earned`) records daily totals per
   metric. Streaks and badges are computed from it. Offline-first, off the tap path, cleared with the personal data.
2. A **reading streak**: one page a day. It includes a grace period until Dhuhr the next day (Muslim 747) and a
   private excuse pause of up to 14 days (al-Bukhari 2996), both approved by the developer on 22 Dec 2026. The longest streak is kept. The Khatma itself is unchanged, and its
   «لا عدّاد انقطاع» footnote stays (developer, 22 Dec 2026: «Streak outside Khatma OK»).
3. An **Azkar streak** (developer, 22 Dec 2026): a day counts when both the morning and evening sessions are finished.
   It uses the excuse pause, but not the Dhuhr grace period.
4. **401 badges**, none for opening a screen and none hidden (developer, 22 Dec 2026), defined as data, in tiered families. Each family has its own **realistic sculpture**
   (marble and metal, transparent WebP), with **no living beings** and no script, in bronze, silver, gold and
   platinum, made with AI image generation and approved by the developer, served from R2 and cached on the device
   (developer, 22 Dec 2026). A **prayer-notifications badge** is backfilled for devices that already have them on.
   Earning a badge opens a **celebration** (ray burst, sparkles, confetti once, light haptic; Reduce Motion keeps only
   the glow), with Reanimated and Skia.
5. **No generated religious content:** badge copy describes what the user did. Any virtue text is a hadith quoted
   verbatim from the app's own collections, with its reference, approved by the developer. Misbaha badges count
   taps only (ADR 0034 §4). Named-dhikr badges count only sourced repetitions (ADR 0031 §6).
6. **Private by default.** No accounts, friends, leaderboards, points or levels (ADR 0027). Sharing is a text
   invitation through the system share sheet until the 1.0.8 image share lands.
7. **Always on** for every user, with no off switch (developer, 22 Dec 2026); a one-time intro card explains it.
8. **No native change:** shipped as EAS Updates.

## Consequences

- Spec §6 gains the new tables; §12 and §13 gain page-dwell recording and one optional evening reminder (iOS budget).
- New frames are needed before code (ADR 0087).
- The Home Screen widget and watch streak need a store build and are deferred.
