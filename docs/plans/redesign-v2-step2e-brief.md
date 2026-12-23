# Redesign v2 · Step 2e brief: «آية اليوم» on Home

ADR 0116 decisions 6 and 8. Frame: the last card of `screens/frames/redesign-v2/HomeV2.html` (approved 14 Dec 2026).
Runs after step 2b (Home). Non-negotiable 1 applies: the ayah text is rendered byte for byte from the content database
through `QuranText`; never trimmed, normalised, truncated or retyped.

## 1. Choice of ayah (pure, tested)

`src/features/home/data/ayah-of-the-day.ts` + test:
- `AYAH_OF_THE_DAY_EPOCH = '2026-01-01'` (local calendar date) and `ayahOfTheDayId(date: Date): number` returning
  `((dayNumber(date) mod 6236) + 6236) mod 6236 + 1`, where `dayNumber` is the whole number of local calendar days
  from the epoch (use the date's local year/month/day, not milliseconds, so DST does not shift it).
- Tests: the epoch → 1; the next day → 2; epoch + 6236 days → 1 again; a date before the epoch stays in 1…6236;
  a DST change day gives consecutive ids.
- The id is the verse id in mushaf order (`verses.id`, 1…6236); read it with `getVersesByIds(db, [id])` and
  `getChapter` (both exist in `src/features/reader/data/`).

## 2. Card `src/features/home/components/AyahOfTheDayCard.tsx` + test

As the frame: `V2Card variant="gold"` with the `ayah-ornament` art (from `home-v2-art.ts`, decorative), the ayah in
`QuranText` (centre aligned, the Quran type token closest to 24 pt, `tone` brand) wrapped in «﴿ … ﴾» only if the app
already draws those marks elsewhere the same way (follow `AyahEndMark` / the reader; do not add them as typed text if
the reader does not), a small diamond divider, then a row: chip «آية اليوم» · «surah name · ayah number» (muted, locale
digits) · two 44 pt buttons: «افتح في المصحف» (opens `/read/<verseKey>?place=1`, the same href ContinueReadingCard uses)
and «حفظ الآية» (bookmark: use the existing bookmark action from `features/my-quran` or the reader; if none can be called
outside the reader, leave this button out and report it). The frame's «الآية التالية» arrow is not built: the ayah is the
day's ayah.
Props: `{ verseKey; text; surahName; ayahNumber; onOpen; onSave? }`. Accessibility: the card is a group labelled
«آية اليوم، {surah} {n}»; the Quran text keeps its own reading.

## 3. Home

Render the card last in Home's body, only when the content database is ready and the verse is found (same `ready`
guard as ContinueReadingCard). Recompute the id when the local date changes (reuse an existing day-change hook if one
exists, e.g. in `daily-goals`; otherwise compute on render with `useMemo` keyed on the date string).

## 4. i18n (ar + en)

`home.ayahOfTheDay.title` «آية اليوم» / "Ayah of the day"; `home.ayahOfTheDay.open` «افتح في المصحف» / "Open in the
mushaf"; `home.ayahOfTheDay.save` «حفظ الآية» / "Save ayah".

## 5. Gates

From `apps/mobile` in **PowerShell**: `npm run lint; npx tsc --noEmit; npx jest src/features/home`. The Quran text
checksum test must still pass (`npx jest quran-text` or the suite that runs `@quran/quran-text-check`). Report files,
real gate output, deviations.
