# 0130 — Several khatmas at once, with types and reminders

Date: 2026-12-22 · Status: accepted (developer, 22 Dec 2026) · Amends spec §5, §6, §11 and §13, and ADR 0129 items 1 and 5. Plan: `docs/plans/khatma-multiple.md`.

## Context

The app allows one active khatma: a unique index enforces it, and starting a new khatma abandons the current one. Readers often keep more than one, such as a daily recitation, a review of a few juz and a Ramadan khatma. A khatma also always runs to the end of the mushaf and has no reminder of its own.

## Decision

1. **Several khatmas can be active.** Starting one never ends another.
2. **Each khatma has a type:** تلاوة, مراجعة, تدبر or استماع. The type is a label and an icon. All types track pages the same way.
3. **Each khatma has a range:** the whole mushaf, some juz or some surahs. It completes when the last ayah of its range is marked. This replaces ADR 0129's fixed An-Nas 114:6.
4. **The pace can be set as days, an end date or pages a day.** All three are stored as `duration_days`.
5. **A khatma can start on a future date.** It then appears under «القادمة» and asks for nothing until that day. «استخدم مواعيد رمضان» fills in the dates, which stay editable because the month depends on the sighting.
6. **Editing keeps progress.** Name, type, pace and reminders can change at any time. The range and start date can change only before the first page is logged.
7. **Marking an ayah asks which khatma it is for** only when more than one active khatma contains that ayah. A reader opened from a khatma marks that one directly.
8. **One khatma leads on Home, the widget, Menu and Settings:** the oldest one whose portion is unfinished today. The daily goal is met when every active khatma's portion is done.
9. **Each khatma has its own reminders,** at a clock time or after a prayer. The text names the khatma and gives no page count, because a scheduled notification can't be updated while the app is closed.
10. **Khatma reminders share the Azkar notification slots.** iOS keeps at most 64 pending notifications and 20 are reserved for Azkar. Khatma reminders may use up to 8 of those 20, and only when they are switched on.

## Data

Migration 0012 on `user.db`:

- `khatma_plans`: drop `khatma_plans_one_active_idx`; add `name` (nullable), `type` (default `tilawah`) and `end_verse_id` (default 6236).
- New table `khatma_reminders`, with the same trigger columns as `azkar_reminders` plus `plan_id`.

Existing khatmas and logs are kept. They become whole-mushaf recitation khatmas.

## Consequences

- No new package or native change is planned, so this should ship as an EAS Update. The fingerprint is checked before publishing.
- An app rolled back to an older update would show only one of the active khatmas. No data would be lost.
- With khatma reminders on, Azkar has fewer slots, so its after-prayer reminders are scheduled fewer days ahead and the app must be opened more often.
- A reminder for a future khatma starts repeating only once the app is opened on or after the start date. Until then, only the first day's reminder is scheduled.
- When accounts and sync return, the server's one-active-khatma rule must be dropped as well.

## Accepted differences from the frames (developer, 22 Dec 2026)

- An after-prayer reminder uses the Azkar prayer chips and offset stepper, not the frame's list rows.
- The edit form shows a note that the range and start date are locked once reading has started.
- Home shows the khatmas card even when the daily portion is a tracked goal.
- The old option to start from where the reader left off is gone; the range sheet replaces it.
- The khatma screens and sheets show no scroll bar.

## Not included

Memorisation (حفظ), group khatmas, pausing, streaks, and splitting a portion across the day.
