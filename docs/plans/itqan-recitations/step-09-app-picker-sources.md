# Step 9: app, the reciter list grouped by riwayah, and the Itqan credit on Sources

Plan: `docs/plans/itqan-recitations.md` (wave 1, step 9; "Developer decisions, 18 Dec 2026" answer 4; "19 Dec 2026"). ADR 0124 decisions 7, 8, 16; ADR 0062 (unavailable surahs, player reciters); ADR 0087 (design flow); ADR 0090 decision 12. Brief written 19 Dec 2026. Read `.claude/agent-rules.md`, `CLAUDE.md`, `apps/mobile/CLAUDE.md`, the `apple-design` skill (`.agents/skills/apple-design/SKILL.md`) and `docs/plans/phase-6/README.md` (Windows environment) first. Do not commit, push, switch branches or add dependencies. Never write religious text: tests use marked placeholders (`FIXTURE reciter 1 — not a name`, numbers only). Reciter names in tests are placeholders, never real names.

**Release rule.** This ships as an OTA update (`eas update --channel production`). **No new package and no native change.** If one seems needed, stop and ask.

## Decisions (developer, 19 Dec 2026) and the one open item

Answered; built as written, not to be reopened:

- **Depends on step 13b** (`step-13b-manifest-riwayah.md`): the manifest entry carries `riwayah_key` (`'hafs'` for every Hafs recitation, null for other groups). This brief assumes `ContentManifestResource` in `@quran/api-contract` has `riwayah_key?: string | null`. If it does not, stop.
- **Keep today's Listen controls.** The filter chips, the «⋯» button and play-without-download stay. This step only adds the riwayah groups, the count-line suffix and the row lines. Frame `RecitersByRiwayah` differs from Listen here (no chips, no «⋯», a download button on a not-downloaded row); the difference is approved. Record it in the report.
- **No player see-all row.** `PlayerReciterSheet` already has search. Its list gets the same riwayah groups (change 14 below). Frame `PlayerRecitersSeeAll` is not built.
- **«غير متوفر حاليًا»** shows for an installed reciter with zero audio files (`isReciterUnavailable`).
- **Wajh line:** `ReciterRow` takes `wajhLabel: string | null`; the data passes `null` (plan N17 is unanswered). Never split a name to fake it.
- **Itqan credit:** one more `SOURCES` row, no new frame. A partial recording shows the partial tag instead of the style tag.
- The older frames `RecitersRiwayahHeader` and `RecitersRiwayahRow` are not used.

**Open (the developer, TODO):** the eight publishers' names and the final ar/en credit copy. The copy below is a proposal and names no publisher. Do not invent names.

## Goal

1. The Listen list shows reciters in sections by riwayah (frame `screens/frames/salah/RecitersByRiwayah.html`): Hafs first, then Shu'bah, Warsh, Qalun, al-Duri; a section header with the riwayah name and its reciter count; the line «N قارئ · مجمّعون حسب الرواية».
2. The player's reciters sheet (`PlayerReciterList`) shows the same groups.
3. Settings › Sources credits Itqan as one more row.

The built UI must match the frames. Compare with `design/salah/RecitersByRiwayah/index.html?theme=light&dir=rtl&sizes=compact` and render the frame with `python3 packages/design-tokens/scripts/frame-shot.py RecitersByRiwayah <scratchpad>/frame.png` (390 × 844). Never edit anything under `design/` or `screens/`.

## Existing code (checked 19 Dec 2026)

- `apps/mobile/src/features/audio/screens/ListenScreen.tsx` (FlatList; `reciters.filter(matchesQuery, matchesFilter)`; `ReciterListHeader` with search, chips, `countLabel`).
- `.../audio/components/{ReciterRow,ReciterListHeader,ReciterStyleTag,ReciterTile,ReciterPlayButton,ReciterRowSkeleton}.tsx`
- `.../audio/reciter-list.ts` (`ReciterEntry`, `matchesQuery`, `matchesFilter`, `joinStatusLine`, `reciterDisplayName`), `.../audio/data/reciters.ts` (`listReciters`, `CatalogReciter`), `.../audio/hooks/useReciterCatalogue.ts`.
- `apps/mobile/src/core/sync/content-sync.ts` `writeCatalog` (INSERT into `catalog_resources`), `apps/mobile/src/core/db/content/schema.ts` (`catalogResources`), migrations in `apps/mobile/src/core/db/content/migrations/` (last: `0024_word_meanings.sql`, journal idx 24, `migrations.js`).
- `apps/mobile/src/features/reader/screens/SourcesScreen.tsx` (array `SOURCES`; row text at `reader.sources.<key>.title|subtitle`; `way2quran` at `ar.json` line 299, `en.json` line 295), its test `SourcesScreen.test.tsx`.
- i18n: `reader.mushafs.{hafs,warsh,qalun,shubah,duri}.name` already hold the riwayah names («حفص عن عاصم», «ورش عن نافع», «قالون عن نافع», «شعبة عن عاصم», «الدوري عن أبي عمرو»). Reuse them. `listen.count_*` already gives «١١٠ قارئ». `ui.download.*`, `player.nowPlaying`, `listen.noFollow`, `listen.downloadedSurahs_*` exist.

## Files to create

1. `apps/mobile/src/core/db/content/migrations/0025_catalog_riwayah_key.sql`: `ALTER TABLE \`catalog_resources\` ADD \`riwayah_key\` text;--> statement-breakpoint` then `DELETE FROM \`meta\` WHERE \`key\` = 'manifest_etag';` (the pattern of `0007_reciter_style.sql`: an older cached manifest has no riwayah, so the next sync must re-read it). Generate through drizzle-kit so the journal (idx 25), `meta/0025_snapshot.json` and `migrations.js` agree: edit `schema.ts` first, then `npm run db:generate -- --name=catalog_riwayah_key` from `apps/mobile`, then append the DELETE line to the generated SQL. Do not hand-edit the snapshot. (If step 14's migration is built first, take the next free number; nothing else changes.)
2. `apps/mobile/src/features/audio/reciter-groups.ts` (pure, no React):
   - `export const RIWAYAH_GROUP_ORDER = ['hafs', 'shubah', 'warsh', 'qalun', 'duri'] as const;` `export type RiwayahGroupKey = (typeof RIWAYAH_GROUP_ORDER)[number];`
   - `export function riwayahGroupOf(riwayahKey: string | null): RiwayahGroupKey` (null, empty or unknown returns `'hafs'`).
   - `export type ReciterGroup = { key: RiwayahGroupKey; reciters: ReciterEntry[] };`
   - `export function groupRecitersByRiwayah(reciters: readonly ReciterEntry[]): ReciterGroup[]`: groups in `RIWAYAH_GROUP_ORDER`, reciters inside a group keep catalogue order (resource id), empty groups omitted.
   - `export type ReciterListItem = { kind: 'header'; key: RiwayahGroupKey; count: number } | { kind: 'reciter'; reciter: ReciterEntry };` and `export function flattenReciterGroups(groups: readonly ReciterGroup[]): ReciterListItem[]`.
   - `export function isReciterUnavailable(reciter: Pick<ReciterEntry, 'installed' | 'audioFileCount'>): boolean` (`installed && audioFileCount === 0`).
   - `export function isPartialRecording(reciter: Pick<ReciterEntry, 'installed' | 'audioFileCount'>): boolean` (`installed && audioFileCount > 0 && audioFileCount < 114`).
3. `apps/mobile/src/features/audio/components/ReciterGroupHeader.tsx`: props `{ title: string; countLabel: string; color?: string; testID?: string }` (`color` is the muted text colour; the player sheet passes `usePlayerPalette().muted`, default `useContrastColors().inkMuted`). Renders the frame's `h2`: title at the start, count at the end, 13 pt, 600, muted colour, `marginHorizontal` 6, `paddingTop` 10; `accessibilityRole="header"`, `accessibilityLabel` = `` `${title}، ${countLabel}` ``. Colours from `useContrastColors()` / `useTheme()`, no raw hex. The count is formatted by the caller with `formatNumber` (Arabic-Indic digits in Arabic).
4. `apps/mobile/src/features/audio/components/ReciterUnavailableRow.tsx`: props `{ name: string; letter: string; label: string; testID?: string }`. The frame's disabled row: 66 pt minimum height, tile and name in the muted colour, one muted line `label`, no button, `accessibilityState={{ disabled: true }}`, hairline bottom border. Reuse `ReciterTile` only if it can take a muted tone; otherwise add an optional `muted?: boolean` prop to `ReciterTile` (and its test).
5. Colocated tests for every file above (see Tests).

## Files to change

6. `apps/mobile/src/core/db/content/schema.ts`: `catalogResources` gains `riwayahKey: text('riwayah_key'),` after `sourceKey`.
7. `apps/mobile/src/core/sync/content-sync.ts` `writeCatalog`: add `riwayah_key` as the last column and value (`resource.riwayah_key ? resource.riwayah_key : null`; an older API omits it). Update `__tests__/content-sync.test.ts` expectations only where the catalogue insert is asserted.
8. `apps/mobile/src/features/audio/data/reciters.ts`: `CatalogReciter` gains `riwayahKey: string | null` and `audioFileCount: number`. The catalogue SELECT adds `riwayah_key AS riwayahKey`. `audioFileCount` = `SELECT COUNT(*) FROM chapter_audio_files JOIN recitations ... WHERE recitations.resource_id = ?` (a map built once per call, like `recitationStatus`; 0 for a reciter that is not installed). Unlisted installed reciters get `riwayahKey: null`. Update `reciters.test.ts`.
9. `apps/mobile/src/features/audio/reciter-list.ts`: `ReciterEntry` gains `riwayahKey: string | null; audioFileCount: number;`. `apps/mobile/src/features/audio/hooks/useReciterCatalogue.ts` `readCatalogue()` copies both. Fix every test fixture that builds a `ReciterEntry` (grep `isDefault:` under `src/features/audio`): add `riwayahKey: null, audioFileCount: 0`.
10. `apps/mobile/src/features/audio/components/ReciterRow.tsx`: new optional props `wajhLabel?: string | null` (default null; a 12 pt muted line under the tags, as the frame's third line is the same size as the status) and nothing else. `partial` is shown by the caller through `styleLabel`.
11. `apps/mobile/src/features/audio/screens/ListenScreen.tsx`: build `items = flattenReciterGroups(groupRecitersByRiwayah(rows))` (after `rows` is filtered by query and chip). `FlatList` data is `items`; `keyExtractor` is `header-<key>` or `String(resourceId)`. `renderItem`: a header item renders `ReciterGroupHeader` (`title = t(`reader.mushafs.${key}.name`)`, `countLabel = formatNumber(count, locale)`); a reciter item renders `ReciterUnavailableRow` when `isReciterUnavailable(item)`, else the existing `ReciterRow` unchanged, with `styleLabel` = `t('listen.partial')` when `isPartialRecording(item)` and the status line's count part = `t('listen.partialSurahs', { count: item.audioFileCount, n: formatNumber(item.audioFileCount, locale) })` (replacing «N سورة محمّلة» for that row), else the style tag as today. `wajhLabel={null}`. The count line becomes `joinStatusLine([t('listen.count', ...), t('listen.groupedSuffix')])`. Chips stay (approved). Nothing else in the screen changes; it still draws no UI of its own.
12. `apps/mobile/src/features/reader/screens/SourcesScreen.tsx`: in `SOURCES`, after `way2quran`, add `{ key: 'itqan', url: 'https://cms.itqan.dev' },`. No other code change. Update `SourcesScreen.test.tsx` (row count and a row for `itqan`).
13. i18n, `apps/mobile/src/core/i18n/locales/ar.json` and `en.json` (same keys, both files, same order):
    - `listen.groupedSuffix`: ar «مجمّعون حسب الرواية», en "grouped by riwayah"
    - `listen.partial`: ar «تسجيل جزئي», en "Partial recording"
    - `listen.partialSurahs_one|two|few|many|other` (the Arabic plural set used by `downloadedSurahs_*`): ar one «سورة واحدة», two «سورتان», few «{{n}} سور», many «{{n}} سورة», other «{{n}} سورة»; en `_one` "1 surah", `_other` "{{n}} surahs" (follow how `en.json` does `downloadedSurahs`)
    - `listen.unavailableNow`: ar «غير متوفر حاليًا», en "Not available right now"
    - `reader.sources.itqan.title`: ar/en "Itqan · Fanar"
    - `reader.sources.itqan.subtitle` (**proposal, the developer approves the copy and adds the publishers: open item above**): ar «تلاوات القرّاء بروايات متعددة. المحتوى مفتوح بترخيص CC BY-NC-ND 4.0 (https://creativecommons.org/licenses/by-nc-nd/4.0/)», en "Reciters' recordings in several riwayat. Open content under CC BY-NC-ND 4.0 (https://creativecommons.org/licenses/by-nc-nd/4.0/)"
    Also add the keys to `apps/mobile/src/core/i18n/i18next.d.ts` only if that file lists keys by hand (check; it may be generated from `ar.json`).

14. `apps/mobile/src/features/audio/components/PlayerReciterList.tsx` (the list inside `PlayerReciterSheet`): group the rows with the same `groupRecitersByRiwayah`, drawing `ReciterGroupHeader` before each group. The query filter stays (`matchesQuery`). `currentReciterFirst` is dropped from this list: the current reciter stays inside its own group and keeps its `current` row state (the row component is unchanged). Empty state, availability states, downloads and `testID`s are unchanged. No frame draws this list grouped; use the same header as Listen on the sheet's surface (pass `color` from `usePlayerPalette()`).
## Behaviour rules

- Grouping uses the catalogue's `riwayah_key` (from step 13b), not the installed pack. A reciter with a null or unknown key is in Hafs.
- Search and chips filter first; a group with no match disappears (no empty header). The count on a header and the count line are of the filtered list.
- Never branch on device or platform. Layout follows `ContentColumn` as today.
- No Quran text, no reciter names in code. All strings through `t()`.
- QF credentials and hosts: no new host is added to the app. The row opens `https://cms.itqan.dev` only as a link in the browser on tap (a grep test below keeps that URL out of everything except `SourcesScreen.tsx`).
- The reciter's play and download behaviour, `selectReciter`, `playReciter` and the player are not touched.

## Tests (colocated, Jest + React Native Testing Library; each covers render, props, RTL and English, accessibility role and label, no raw hex)

- `reciter-groups.test.ts`: order is Hafs, Shu'bah, Warsh, Qalun, al-Duri; null and unknown keys go to Hafs; catalogue order kept inside a group; empty groups omitted; `flattenReciterGroups` gives header then its reciters; `isReciterUnavailable` and `isPartialRecording` at 0, 1, 113, 114 files and for a not installed reciter.
- `ReciterGroupHeader.test.tsx`: title and count render; role header; label joins title and count; Arabic and English.
- `ReciterUnavailableRow.test.tsx`: label shown, no button (`queryByRole('button')` is null), disabled state, muted colours are tokens.
- `ReciterRow.test.tsx` (extend): `wajhLabel` shows when set and is absent when null; existing cases unchanged.
- `PlayerReciterList.test.tsx` (extend): groups and headers show in order; search keeps only matching groups; the current reciter is inside its group and keeps the current state; existing cases pass unchanged (adjust only the ones that assumed the current reciter first).
- `ListenScreen.test.tsx` (extend): sections in order with counts; the count line contains the suffix; search removes a group; a null `riwayahKey` lands in Hafs; the partial row shows the partial tag and the surah count; the unavailable row has no play button; existing cases pass unchanged.
- `reciters.test.ts` (extend): `riwayahKey` read from the catalogue; `audioFileCount` for an installed and a not installed reciter.
- `content-sync.test.ts` (extend): `writeCatalog` stores `riwayah_key`, null when the manifest omits it.
- `SourcesScreen.test.tsx` (extend): the Itqan row renders and opens `https://cms.itqan.dev`.
- A grep-style test `src/features/reader/screens/itqan-host.test.ts`: no file under `apps/mobile/src` or `apps/mobile/app` other than `SourcesScreen.tsx` and the locale files contains `cms.itqan.dev`.
- Locale test: every new key exists in both locale files (follow the existing locale-parity test if one exists; otherwise add one assertion in `ListenScreen.test.tsx`).

## Gates (from `apps/mobile`; paste the real output)

```
export PATH="/c/Users/Asus/AppData/Roaming/nvm/v26.13.0:$PATH"
npm run lint && npx tsc --noEmit
```
Run Jest from **PowerShell**, not Git Bash (Git Bash gives false `useState` null failures): `npx jest src/features/audio src/features/reader/screens/SourcesScreen src/core/sync __tests__/content-sync.test.ts`. The full `npm test && npx expo-doctor` is the developer's final gate; say in the report that you ran only these paths.

## Verification on the Android emulator against the local API (the coordinator runs this; the implementer prepares nothing)

1. API: `cd apps/api && php artisan serve` (Laragon PHP 8.5, `docs/plans/phase-6/README.md`), http://localhost:8000. Step 13b must be in the working tree. For a non-Hafs group to show, a Warsh, Qalun or Shu'bah Itqan recitation must be imported and released **locally only**: `php artisan itqan:import`, then `php artisan content:build-pack <resource_id>`. Releasing means adding its id to `quran.itqan_released_recitations`; do that locally and revert it (`git diff apps/api/config/quran.php` must be clean afterwards).
2. Device: `adb reverse tcp:8000 tcp:8000` (`apps/mobile/.env` already has `EXPO_PUBLIC_API_URL="http://localhost:8000"`; with the reverse the emulator reaches it). Then from `apps/mobile`: `npx expo start --dev-client` (the dev client is already built; there is no native change). Reload the app so the catalogue sync re-reads the manifest (migration 0025 clears the manifest etag).
3. Check, in Arabic and English, compact and expanded windows: sections and counts; the count line; search and chips; a partial row; the Sources row; the Itqan link opens. Screenshot with `adb exec-out screencap -p > <scratchpad>/shot.png` and compare to `frame-shot.py RecitersByRiwayah`. The iPhone 17 check stays the developer's Mac.

## Out of scope

The API manifest field (step 13b), the mushaf offer and device riwayah timings (step 14), the wajh data (N17), `website/sources.html`, the spec, ADRs, `CLAUDE.md` and the content plan (the developer's), any edit under `design/` or `screens/`, releasing any recitation.
