# Redesign v2 · Step 2c brief: Player and its «•••» sheet

ADR 0116 decision 5. Frames (approved 14 Dec 2026): `screens/frames/redesign-v2/PlayerV2.html` (dark),
`PlayerV2Light.html`, `PlayerV2More.html` (the sheet). Art: `design-assets/player-v2/`. Depends on step 1.
Render to compare: `py -3 packages/design-tokens/scripts/frame-shot.py PlayerV2 out.png`.

**Rules:** no new package; Quran text rendering (`NowPlayingAyah`) is untouched apart from its container. The only data
change is the reciter favourites table below (ADR 0116 decision 9, developer-approved 14 Dec 2026).

## 1. Layout (`src/features/audio/screens/PlayerScreen.tsx` composes; restyle components in place)

Top to bottom, as the frame:
1. `PlayerHeader`: close (existing) · centre «يُتلى الآن» 13 muted over the surah name 15 semibold · new «•••» 44 pt
   icon button at the end (`testID="player-more"`, label «خيارات التشغيل: السرعة ونطاق الآيات»).
2. Ayah panel: `NowPlayingAyah` inside a radius-28 card with the `pattern.svg` art behind it (SvgXml from a TS string
   module `src/features/audio/art/player-v2-art.ts`, bytes copied unchanged by a throwaway script; decorative, hidden
   from a11y) and a chip «الآية n من m» at its bottom (existing data).
3. Title row: reciter name 20 semibold + «سورة … » 13 muted + style tag (existing `PlayerReciterStyleTag`), and at the
   end a 44 pt heart button (`testID="player-favorite"`): outline when not a favourite, filled `rose` tone when it is;
   label «إضافة القارئ إلى المفضلة» / «إزالة القارئ من المفضلة», `accessibilityState.selected`.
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

## 3b. Reciter favourites (local only, ADR 0027)

- `src/core/db/user/schema.ts`: `reciterFavorites = sqliteTable('reciter_favorites', { reciterId: integer('reciter_id')
  .primaryKey(), createdAt: integer('created_at').notNull() })` with a comment «Reciter favourites (ADR 0116 decision 9).
  Local only (ADR 0027): no sync columns, no outbox.» Then `npm run db:generate:user` in `apps/mobile` (do not hand-write
  the SQL or the snapshot); rename the generated file to `0010_reciter_favorites.sql` only if the other migrations were
  renamed the same way (look at `0006_names_favorites.sql` and the journal), keeping journal and file in step.
- Add the table to `src/core/db/user/clear.ts` if that file lists every table (read it), and its test.
- `src/features/audio/data/reciter-favorites.ts` + test: `isReciterFavourite(id, executor?)`,
  `toggleReciterFavourite(id, executor?)`, exactly like `src/features/names/data/favorites-repository.ts`.
- A small hook `useReciterFavourite(reciterId)` returning `[isFavourite, toggle]` with local state refreshed after toggle.
- The Listen screen and reciter list are not changed in this step (a favourites filter is a later step).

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
`player.reciter` «القارئ» / "Reciter"; `player.change` «تغيير» / "Change"; `player.favoriteAdd` «إضافة القارئ إلى
المفضلة» / "Add reciter to favourites"; `player.favoriteRemove` «إزالة القارئ من المفضلة» / "Remove reciter from
favourites". Reuse existing keys where they exist.

## 6. Tests and gates

Sheet: open/close, speed chip sets the rate, repeat chip calls `setRepeat`, range row opens the range menu and is
disabled with no active ayah, RTL/LTR, roles. Transport: five buttons, repeat/sleep open their menus. Store and
player rate tests. Favourites repository (toggle on/off, unknown id false) and the heart button (state, label, press).
`src/core/db/user/user-db.test.ts` still passes with the new migration. `PlayerScreen` test updated (no options bar).
From `apps/mobile` in **PowerShell**: `npm run lint; npx tsc --noEmit; npx jest src/features/audio`.
Report files, real gate output, deviations.
