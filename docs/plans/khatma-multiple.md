# Several khatmas, with types and reminders

Decisions: `docs/adr/0130-multiple-khatmas.md` (accepted 22 Dec 2026).

## Frames

All in `screens/frames/khatma-account/`.

| Frame | Shows |
| --- | --- |
| `KhatmaList` | `/khatma`: today's khatmas, upcoming, completed |
| `KhatmaForm` | New khatma, and editing one |
| `KhatmaRangeSheet` | Whole mushaf, juz or surahs |
| `KhatmaDetails` | Today's portion, progress, reminders, ending the khatma |
| `KhatmaReminderSheet` | Clock time or after a prayer |
| `KhatmaMarkSheet` | Choosing the khatma when marking an ayah |
| `KhatmaHomeCard` | The Home card when several are active |

With no khatma at all, `/khatma` opens the form. With no name, a khatma is called by its length («ختمة ٣٠ يومًا»). «إنهاء الختمة» asks for confirmation through `ConfirmDialog`.

## Steps

- [x] 1. Frames, ADR and this plan approved (22 Dec 2026)
- [x] 2. (22 Dec 2026) Data: migration 0012, repository functions for a list of khatmas, and the end of the range in every page calculation. Spec §5, §6, §11 and §13 updated in the same change
- [x] 3. (22 Dec 2026) Screens: list, details, form, range sheet
- [x] 4. (22 Dec 2026) Reader: the mark sheet, and marking directly when opened from a khatma
- [x] 5. (22 Dec 2026) Reminders: the sheet, scheduling, shared slots, opening the khatma from a notification
- [x] 6. (22 Dec 2026) Home, widget, Menu, Settings and the daily goal
- [x] 7. (22 Dec 2026) Checks: Arabic and English, compact and expanded, screenshots against the frames, full mobile checks. Checked on an Android emulator only; the iPhone 17 simulator, VoiceOver and TalkBack are still to do. No package, plugin or app config change, so the fingerprint comparison itself is left for the release

Each step is reviewed on its own. The app must keep working after each one, so step 2 keeps `getActivePlan` returning the leading khatma until step 6 moves the remaining screens over, and starting a new khatma still replaces the current one until step 3 ships the list.

## Tests

- Migration: an existing active khatma and its logs survive, and a second active khatma can be added.
- Range: page totals, daily target and today's ayahs stop at the end of the range; marking its last ayah completes the khatma; marking outside it is refused.
- Pace: days, end date and pages a day give the same stored duration for the same plan.
- Future start: no portion, no missed days and no effect on the daily goal before the start date.
- Leading khatma: moves to the next unfinished one, and the goal is met only when all are done.
- Mark sheet: shown for two or more matching khatmas, skipped for one.
- Reminders: one slot per clock reminder, at most 8 slots in total, cancelled when a khatma ends, rebuilt after a time zone change.
