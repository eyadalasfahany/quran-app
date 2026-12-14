# Redesign v2 · Step 2c brief: Player and its «•••» sheet

ADR 0116 decision 5. Frames (approved 14 Dec 2026): `screens/frames/redesign-v2/PlayerV2.html` (dark),
`PlayerV2Light.html`, `PlayerV2More.html` (the sheet). Art: `design-assets/player-v2/`. Depends on step 1.
Render to compare: `py -3 packages/design-tokens/scripts/frame-shot.py PlayerV2 out.png`.

**Rules:** no new package; no data or schema change; Quran text rendering (`NowPlayingAyah`) is untouched apart from
its container. **Not in this step:** the reciter heart («إضافة القارئ إلى المفضلة»): reciter favourites would be new
user data and need the developer's approval. Leave it out.

## 1. Layout (`src/features/audio/screens/PlayerScreen.tsx` composes; restyle components in place)

Top to bottom, as the frame:
1. `PlayerHeader`: close (existing) · centre «يُتلى الآن» 13 muted over the surah name 15 semibold · new «•••» 44 pt
   icon button at the end (`testID="player-more"`, label «خيارات التشغيل: السرعة ونطاق الآيات»).
2. Ayah panel: `NowPlayingAyah` inside a radius-28 card with the `pattern.svg` art behind it (SvgXml from a TS string
   module `src/features/audio/art/player-v2-art.ts`, bytes copied unchanged by a throwaway script; decorative, hidden
   from a11y) and a chip «الآية n من m» at its bottom (existing data).
3. Title row: reciter name 20 semibold + «سورة … » 13 muted + style tag (existing `PlayerReciterStyleTag`).
4. `PlayerProgress` restyled: 4 pt track, gold gradient fill (`goldBright → gold`), 16 pt thumb; times 13 tabular.
5. `PlayerTransport`: five buttons in one row: repeat (start) · previous · play/pause 72 pt `playGoldStart →
   playGoldEnd` circle · next · sleep (end). Repeat opens the existing `PlayerRepeatMenu`; sleep opens the existing
   `PlayerSleepMenu`; both keep their active/armed tint and spoken labels (move the label helpers out of
   `PlayerOptionsBar.tsx` into `player-option-labels.ts` with their tests, unchanged).
6. Current reciter card (radius 22): avatar letter, «القارئ» 13 muted, name 15 semibold, «محمّل» when downloaded (only if
   the existing download state is already available in the screen), and «تغيير» which scrolls to the existing
   `PlayerReciterList` (kept below, unchanged).

`PlayerOptionsBar` is removed from the screen; delete the file and its test once nothing imports it.

## 2. The «•••» sheet: `PlayerMoreSheet.tsx` (+ test) in `src/features/audio/components/`

Use the same sheet primitive the existing player menus use (read `PlayerRepeatMenu.tsx`/`PlayerChoiceMenu.tsx`).
Header «خيارات التشغيل» (Amiri 20) + «تم» (closes). Three groups in one `V2ListGroup`-style card:
- **السرعة** with the current value at the end, then four chips ×٠٫٧٥ · ×١ · ×١٫٢٥ · ×١٫٥ (`accessibilityRole="radio"`,
  checked state; locale digits via the existing number formatter).
- **نطاق الآيات** row: value «الآيات a–b» (or the whole surah), chevron; opens the existing `PlayerRangeMenu`
  (disabled exactly when today's range button is disabled).
- **تكرار النطاق**: chips مرة · ×٣ · ×٥ · ∞ calling the same store action the repeat menu calls (`setRepeat`), with the
  current range; checked = current count.

## 3. Speed (new, small)

- `playerStore`: `rate: 0.75 | 1 | 1.25 | 1.5` (default 1) and `setRate(rate)`. Session only (not persisted).
- `player.ts`: when `rate` changes and when a playlist is created, set `playlist.playbackRate = rate` (expo-audio
  `AudioPlaylist.playbackRate`; see `features/azkar/audio/playback.ts` for how Azkar sets its speed). Update the test
  «creates the playlist at the default rate» comment and add: setting the rate updates the playlist; a new playlist
  takes the current rate.

## 4. Light player

`PlayerV2Light`: the player follows the app theme now (light frame exists). Where today's player forces dark
(`colorScheme="dark"`, `playerGlass*` tokens), use the theme's colours instead in light/sepia; dark stays as the
dark frame. Check every player child for hard-coded dark assumptions (grep `player` tokens in these files).

## 5. i18n (ar + en)

`player.more.open` «خيارات التشغيل: السرعة ونطاق الآيات» / "Playback options: speed and ayah range";
`player.more.title` «خيارات التشغيل» / "Playback options"; `player.more.done` «تم» / "Done";
`player.more.speed` «السرعة» / "Speed"; `player.more.range` «نطاق الآيات» / "Ayah range";
`player.more.repeat` «تكرار النطاق» / "Repeat range"; `player.more.once` «مرة» / "Once";
`player.nowReciting` «يُتلى الآن» / "Now reciting"; `player.ayahOf` «الآية {{n}} من {{m}}» / "Ayah {{n}} of {{m}}";
`player.reciter` «القارئ» / "Reciter"; `player.change` «تغيير» / "Change". Reuse existing keys where they exist.

## 6. Tests and gates

Sheet: open/close, speed chip sets the rate, repeat chip calls `setRepeat`, range row opens the range menu and is
disabled with no active ayah, RTL/LTR, roles. Transport: five buttons, repeat/sleep open their menus. Store and
player rate tests. `PlayerScreen` test updated (no options bar).
From `apps/mobile` in **PowerShell**: `npm run lint; npx tsc --noEmit; npx jest src/features/audio`.
Report files, real gate output, deviations.
