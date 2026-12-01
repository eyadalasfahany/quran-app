# Duas v2, step 10: app repositories, components and screens (mobile)

Plan: `docs/plans/duas-v2.md` (Step 10, and the Step 11 release-order note). ADR: `docs/adr/0105-duas-v2-reviewed-allow-list.md` («Developer decisions, 1 Dec 2026» are binding). Depends on step 6 (device schema, already in `apps/mobile/src/core/db/content/schema.ts`: `duaSourcedTexts`, `duaSourcedSegments`, `duaKeyAliases`, `duaQuranSpans.wordFrom/wordTo`, `duaGroups.origin/parentId`; migration `0021_duas_v2.sql`). For a Haiku implementer, in three sub-steps: **10a** data layer, **10b** components, **10c** screens and navigation. Do them in order; each ends with its own gate. Do not start a sub-step before the previous one is green.

Read first: `.claude/agent-rules.md`, `CLAUDE.md` (Frontend rule), `apps/mobile/CLAUDE.md`, `.agents/skills/apple-design/SKILL.md`, ADR 0093 (word-range Quran segments).

**Hard rules.**
- No dua, hadith, Quran or grade text anywhere (code, tests, comments, docs, reports, commit text). Fixtures use placeholders: `نص تجريبي ١ — ليس دعاءً`, `FIXTURE meaning 1`, `FIXTURE reference 1`. Reports give counts, keys and paths only.
- Quran text comes only from `content.db` `verses` and `words`, never from a dua table, never from a source's own spelling.
- Dua and hadith text is shown as stored: never trimmed, normalised, re-cased or re-encoded. Only `text_search` is normalised, and it is never shown.
- Every UI string is in `src/core/i18n/locales/ar.json` and `en.json`. Colours, spacing, type from `useTheme()`. Layout by `useWindowClass()` only (never `Platform.isPad`). Arabic first, RTL.
- One component per file, own colocated `*.test.tsx`; screens only compose. Follow the `apple-design` skill (44 pt targets, Dynamic Type, VoiceOver labels).
- Do not commit, push, switch branches or add a dependency. Do not edit anything under `design/` or `screens/`. Do not touch Azkar tables, `azkar_*` code, the audio code, or any file under `apps/api`.
- Never run two Jest processes at once: run `pgrep -fl jest` first and kill orphans. Always `--maxWorkers=2`.

## Goal

The app reads the Duas v2 pack (ADR 0105) and shows it, without disturbing what ships today:

1. old Duas queries ignore v2 groups and items;
2. repository functions for the new kinds (groups, items, detail, excerpt to full hadith, favourites through aliases, search);
3. two new detail screens built from the approved frames (`DuaSourcedDetail*`, `DuaExcerptDetail*`), a persisted «Show Arabic» preference, and the home and category wiring for the new groups.

## What exists (checked, paths real)

- `src/features/duas/data/content-repository.ts`: `QURANIC_SELECT`, `listQuranicDuas`, `getQuranicDua`, `getQuranicDuaVerses`, `getQuranicDuaText`, `listPropheticDuaSections`, `listPropheticDuasInGroup`, `getPropheticDua`, `neighbour*`. `PROPHETIC_SELECT` joins `dua_hadith` with `kind = 'hadith'`.
- `data/categories.ts`: `listDuaCategories`, `listDuaCategoryItems`, `parseDuaCategoryId`; private `listHadeethencGroupCounts` (joins `dua_groups g` to `dua_items i` with `i.kind = 'hadith'`).
- `data/model.ts` (types), `data/category-labels.ts` (`categoryName`, `favoriteCategoryName`), `data/home-tiles.ts` (`duaHomeTiles`, `duaCategoryHeading`), `data/category-pager.ts` (`categoryPager`), `data/favorite-cards.ts` (`resolveDuaFavorite`, `listDuaFavoriteCards`, `listDuaFavoriteList`), `data/favorites-repository.ts` (`toggleDuaFavorite`), `data/live-queries.ts` (`liveIsDuaFavoriteQuery`), `data/search.ts` (`searchDuas`, `hadithHits`, `quranHits`), `data/hooks.ts` (`readOr`, `useContentRevision`-style hooks), `data/active-resource.ts` (`activeDuasResourceId`).
- Quran word ranges: `src/features/azkar/data/content-repository.ts` exports `getQuranSegmentTexts(db, segment)` (ADR 0093: exact slice by `words.position`, returns `[]` on any gap, never falls back to the whole verse). `src/features/azkar/data/quran-segments.ts`: `resolveQuranVerses(db, items)` and `quranSegmentKey`. `src/features/azkar/components/DhikrText.tsx` renders `AzkarSegment[]` (text blocks in the `dhikr` token, Quran blocks in `QuranText` wrapped in ﴿ ﴾, from a `quranVerses` map). The `AzkarSegment` type is in `src/features/azkar/data/model.ts` (fields `resourceId, itemId, position, kind, textAr, quranSurah, quranVerseFrom, quranVerseTo, wordFrom, wordTo, textSearch`).
- Components to reuse: `DuaScrollRegion`, `DuaReaderActions`, `DuaPagerControls`, `DuaQuranSourceLine`, `DuaHadithBody`, `DuaHadithNotes`, `AzkarReaderTopBar`, `AzkarTextSizeControl`, `AzkarEnglishLine`, `AzkarItemCard`, `AzkarScreenHeader`, `DuasCategoryGrid`, shared `ToggleRow` (`src/shared/ui/ToggleRow.tsx`, a platform `Switch` with `accessibilityRole="switch"`).
- Screens: `DuaHadithDetailScreen` (props `duaKey`, `pager?`, `title?`), `DuaQuranDetailScreen`, `DuaHisnDetailScreen`, `DuaCategoryItemScreen` (switches on `item.kind`), `DuasCategoryScreen` (`cardFor`, `cardKey`), `DuasHomeScreen`, `DuasFavoritesScreen`, `DuasSearchScreen`. Routes: `src/features/duas/routes.ts` (`duasHref`) and `app/duas/**`.
- Hadith reader link: `hadithHref.reader(slug, hadithNumber)` in `src/features/hadith/routes.ts`; `getHadith(db, slug, number)` in `src/features/hadith/data`.
- Persisted local preference pattern: MMKV keys in `src/core/storage/mmkv.ts` (`storageKeys`, e.g. `azkar.fontScale`), read and written like `src/features/azkar/data/font-scale.ts`, hook like `useAzkarFontScale` in `src/features/azkar/data/hooks.ts`.
- Test fixtures: `jest/duas-pack-fixtures.ts` (`seedDuasPackFixture`, `seedDuasFixtures`). The working tree already has uncommitted step 6 edits to it; extend it, never replace.

## What the pack contains (what the app can rely on)

- `dua_items.kind`: `quran` (also for whole-Quran items of Masnun and Hisn, and Quran spans that now may carry `word_from`/`word_to`), `hadith` (a whole HadeethEnc hadith), `sourced` (new). `dua_key` forms: `quran:<s>:<v>[-<v2>][:w<a>-<b>]`, `masnun:<n>`, `sunnah-hisn:<n>`, `hadeethenc:<id>` (a whole hadith and an excerpt of the same id never coexist).
- `dua_sourced_texts` (one row per `sourced` item): `origin` (`masnun`, `sunnah_hisn`, `hadeethenc`), `text_ar` (display text; for an item that has segments it is the text **without** the Quran quotes), `instruction_ar` (nullable), `text_en` (nullable), `reference` (nullable, display reference with grades already cut), `text_search`.
- `dua_sourced_segments` (only for items that quote the Quran; an item without rows renders from `text_ar`): `item_id, position, kind ('text'|'quran'), text_ar (null for quran), quran_surah, quran_verse_from, quran_verse_to, word_from, word_to`.
- A HadeethEnc excerpt is a `sourced` item with `origin = 'hadeethenc'` **and** a `dua_hadith` row with the same `item_id` (the full hadith with HadeethEnc's explanation). It sits in an existing HadeethEnc group (`dua_groups.origin IS NULL`) beside the whole-hadith items.
- `dua_groups.origin`: `NULL` HadeethEnc category; `masnun` (`parent_id` NULL = category, set = sub-category); `sunnah_hisn` (a chapter, `parent_id` NULL). `source_key` is server-only (not on the device).
- A `masnun` sourced item sits in a **sub-category** group (`group_id` = the sub-category; its `parent_id` is the category). An item with `group_id` NULL belongs to no category (it is reachable by search and favourites only).
- `dua_key_aliases(old_key, new_key)`: an old favourite key to its new key.
- `dua_collection_refs` ships **only `reviewed` rows** (the server filter in `PackSchema`); the device table has no status column. **All current refs are `candidate`, so the pack carries none, and every «عرض الحديث كاملًا» row is hidden for now.** The app code is written for the day a ref ships; it must not be tested against a real ref.
- Old app windows: all new tables except the three above may be absent in a pack built earlier. Every new query must return an empty result, never throw, when the new tables or columns are empty (`OPTIONAL_PACK_TABLES` already makes them exist but empty).

## Decisions made in this brief (frames are pre-approved by the developer's rule; list of open questions at the end)

1. **Old queries ignore v2 groups and items** (sub-step 10a, file `content-repository.ts` and `categories.ts`):
   - `listPropheticDuaSections`: the groups query becomes `SELECT id, title, position FROM dua_groups WHERE resource_id = ? AND origin IS NULL ORDER BY position`. This is the fix the plan names (Step 11 release order). Its no-groups branch is unchanged.
   - `listHadeethencGroupCounts` (`categories.ts`): add `AND g.origin IS NULL`, and count both whole hadith items and HadeethEnc excerpt items: join `dua_items i` on `i.kind IN ('hadith','sourced')`, then `LEFT JOIN dua_hadith h` as now, plus `LEFT JOIN dua_sourced_texts s ON s.resource_id = i.resource_id AND s.item_id = i.id` and keep a row only when `(i.kind = 'hadith' AND h.item_id IS NOT NULL) OR (i.kind = 'sourced' AND s.origin = 'hadeethenc' AND h.item_id IS NOT NULL)`.
   - `PROPHETIC_SELECT`, `countPropheticDuas`, `getPropheticDua`, `neighbourPropheticDuas`, `searchDuas.hadithHits`: stay on `kind = 'hadith'` (whole HadeethEnc hadith only). Excerpts are never counted as whole hadith. State this in a one-line comment on `PROPHETIC_SELECT`.
   - Quran items: `QURANIC_SELECT` also selects `s.word_from AS wordFrom, s.word_to AS wordTo`; `QuranicDuaSummary` gets `wordFrom: number | null; wordTo: number | null`. `getQuranicDuaText` and every place that shows a Quranic dua's text use the new `getQuranicDuaTexts(db, dua): string[]` (one string per verse) built on `getQuranSegmentTexts` (see «Word ranges» below). `getQuranicDuaVerses` stays (audio and the active-verse wash need verse ids).
2. **Where the new groups appear.** No frame draws a B category list or a Hisn chapter list. The existing frames cover everything else:
   - Masnun categories: **one tile each on the Duas home, in the existing grid** (`DuasHomeCategories`, `DuasHomeCategoriesExpanded`), placed after the HadeethEnc tiles and before the topic tiles. Tile id `masnun:<categoryGroupId>`. The category page is the existing `DuasCategory` frame: the header names the category, the cards are the items of **all its sub-categories, in sub-category position order then item position, with no sub-category headings** (no frame for headings). Name = the group title as received.
   - Hisn chapters (about 130): **no tiles on the home in this step.** A tile per chapter would bury the home. Their category id `sunnahhisn:<chapterGroupId>` is parsed and its items list works (so deep links, search results and favourites open), but no list of chapters exists until a frame does. Needs the developer (open question 1).
   - Quranic, HadeethEnc, Hisn-from-Azkar, hadith books, topics, «أدعيتي»: unchanged. HadeethEnc excerpts appear in their existing HadeethEnc category, mixed with whole hadith in position order, as `sourced` cards.
3. **Detail rendering** (frames `DuaSourcedDetail`, `DuaSourcedDetailDark`, `DuaSourcedDetailEnglish`, `DuaSourcedDetailEnglishArabic`, `DuaExcerptDetail`, `DuaExcerptDetailDark`):
   - Top bar, progress line «n من N», the dua block centred, a hairline, then the source block, then the action row and the pager. The body uses the same tokens as `DuaHadithBody` (the `dhikr` display token, writing direction RTL, centred), which is what the other Duas details do; the frame's serif face is its stand-in for it.
   - Segments: an item with `dua_sourced_segments` rows renders from them through the existing `DhikrText` (text blocks from `text_ar` byte for byte, Quran blocks from `content.db`). An item without rows renders `text_ar` as one text block (use `DuaHadithBody`).
   - **Excerpt** (`origin = 'hadeethenc'`): the dua block, then the attribution line «من حديث في HadeethEnc» (a muted caption, centred), then the full-width row «عرض الحديث كاملًا مع الشرح» (chevron on the end side, mirrored in English). The row opens `DuaHadithDetailScreen` for the excerpt's own `dua_hadith` row (see sub-step 10c).
   - **Masnun and Hisn** (`origin` `masnun` or `sunnah_hisn`): the dua block, then the reference line (a muted caption, centred, the stored `reference` as is) when `reference` is not null, then **the hadith row «عرض الحديث كاملًا» only when the pack carries a reference row for the item** (see `getSourcedHadithRef`). For now no row ships, so nothing shows in its place: the reference line alone. When `reference` is null and there is no ref row, the whole source block and its hairline are left out.
   - **Instruction (`instruction_ar`)**: no frame shows it. Default: a muted `caption` line **above** the dua block, centred, RTL, with no label, only when not null (it is the source's own instruction for the dua, e.g. when to say it). Flagged for the developer (open question 4).
4. **Word ranges (the numbering issue).** The step 5 and step 7 finding: allow-list `word_from`/`word_to` count whitespace-separated words of the Tanzil **simple** text; the app's `words.position` (ADR 0093) is a different numbering (it follows the Uthmani word map, and counts differ, e.g. 50 against 58). Position `n` in one is not word `n` in the other. The app cannot detect a mismatch (the pack carries no Quran text, by rule). Therefore:
   - The app renders a ranged span only through `getQuranSegmentTexts`, whose contract is «`words.position`, never the whole verse, `[]` on any inconsistency». It adds no mapping and no fallback of its own.
   - **Precondition, owned by the API (step 7 / step 11, not by Haiku):** the pack's `word_from`/`word_to` must already be in `words.position` numbering. Until the developer confirms that, the app must not ship (release blocker, open question 2).
   - What the app does when `getQuranSegmentTexts` returns `[]` for a ranged item: the card shows no Quran text and a detail shows the empty reader shell for the dua (the same as `DuaQuranDetailScreen` does today when verses are missing). It never shows the whole verse in its place.
   - Test with a seeded `words` fixture whose positions are deliberately different from a «simple» count, to prove the app uses `words.position` only.
5. **English UI** (frames `DuaSourcedDetailEnglish`, `DuaSourcedDetailEnglishArabic`):
   - Arabic UI: Arabic only; no toggle; `text_en` is never shown.
   - English UI, `text_en` not null: `text_en` is the main text (LTR, centred, `body`-sized as in the frame: 20/30). Under it nothing else. The **«Show Arabic» row** sits in the source block above the source line: a `ToggleRow`-style row (title «Show Arabic», `Switch`, role `switch`, state `checked`). Off: English only (frame `DuaSourcedDetailEnglish`). On: the Arabic dua block **above** the English text (frame `DuaSourcedDetailEnglishArabic`). The toggle is remembered across duas: MMKV key `duas.showArabic` (add `duas: { showArabic: 'duas.showArabic' }` to `storageKeys`), default off, local only, never synced, not cleared by content updates.
   - English UI, `text_en` null (Quran items, excerpts, any item without an English meaning): Arabic shows always; no toggle row.
   - The source line in English reads «Source · {reference}» with the reference isolated (`dir="rtl"` run), as in the frame.
   - An item that has segments (Quran quotes) and a `text_en`: English main text as above; with the toggle on the Arabic block (with its Quran blocks) above it.
6. **Search.** Over `dua_sourced_texts.text_search` with the same normalisation as `hadithHits` (`normalizeForSearch`, `escapeLike`, `mapMatchToOriginal`, `snippetAround` from `@/features/azkar/data` and `@/core/text/normalizeForSearch`). A hit is `{ kind: 'sourced', key, duaKey, categoryId, preview, highlight }`. `categoryId`: for `masnun` the `masnun:<category group id>` (via the sub-category's `parent_id`), for `hadeethenc` the `hadeethenc:<groupId>`, for `sunnah_hisn` `sunnahhisn:<groupId>`, `null` if the item has no group. Order: masnun, hisn, excerpts, after the existing hits. Respect `DUAS_SEARCH_LIMIT`. The preview shows `text_ar` (display text) for items without segments; for an item with segments the preview is the text blocks only (never the Quran quote), so text hits that fall in a quote do not exist (the quote is not in `text_search` by the server's rule; do not search it).
7. **Favourites through aliases.** `dua_favorites.dua_key` in `user.db` keeps the old key.
   - `resolveDuaKey(db, key): string` in the repository: returns `new_key` from `dua_key_aliases` when `old_key = key` (only one hop; an alias chain is not followed), else `key`.
   - `resolveDuaFavorite` resolves the alias first, then looks up the item (quran, hadith, sourced). The card's `duaKey` is the **new** key and the card also carries `savedKey` (the key stored in `user.db`), so the favourites screen removes the right row.
   - `useIsDuaFavorite(duaKey)` and `toggleDuaFavorite(duaKey)` must treat the new key and every alias old key of it as one favourite (`duaFavoriteKeys(db, duaKey): string[]` = the key plus `SELECT old_key FROM dua_key_aliases WHERE new_key = ?`). Toggle: if any of the keys is saved, delete all of them and return false; else insert the new key and return true. This keeps the bookmark filled when a saved old key is opened by its new key. A favourite whose key is in neither the items nor the aliases is skipped, not deleted (unchanged behaviour).
   - Favourite card for a `sourced` item: `kind: 'sourced'`, `preview` as the search preview (the display text, or the text blocks only when it has segments), `category`: `{ kind: 'masnun' | 'hisn' | 'hadeethenc', title }` (the group title as received, or `null`).
8. **Excerpt to full hadith.** `getSourcedHadith(db, duaKey): PropheticDuaDetail | undefined` reads the `dua_hadith` row whose `item_id` is the `sourced` item's (same SELECT as `getPropheticDua`, with `i.kind = 'sourced'`). Refactor `getPropheticDua` into a private `readPropheticDetail(db, duaKey, kind)` and keep `getPropheticDua` as `kind = 'hadith'`, so the SQL exists once. `index` and `total` for the excerpt are 1 and 1 (open question 5).
9. **Hadith ref row (for the day refs ship).** `getSourcedHadithRef(db, duaKey): { slug: string; hadithNumber: string } | undefined` reads the first `dua_collection_refs` row of the item (lowest `id`) and returns it only when `getHadith(db, slug, number)` from `@/features/hadith/data` finds the hadith (hadith pack installed). The row «عرض الحديث كاملًا» then opens `hadithHref.reader(slug, hadithNumber)`. A ref is never derived by matching numbers in the app.

## 10a. Data layer

### Files

Edit:
- `src/features/duas/data/content-repository.ts` (decision 1, 8; add `getQuranicDuaTexts`; refactor as said).
- `src/features/duas/data/model.ts`. Add (exact names):
  - `QuranicDuaSummary` gains `wordFrom: number | null; wordTo: number | null`.
  - `export type SourcedOrigin = 'masnun' | 'sunnah_hisn' | 'hadeethenc';`
  - `export type SourcedSegment = Pick<AzkarSegment, 'position' | 'kind' | 'textAr' | 'quranSurah' | 'quranVerseFrom' | 'quranVerseTo' | 'wordFrom' | 'wordTo'>;` (import the type from `@/features/azkar/data/model`).
  - `export type SourcedDuaSummary = { duaKey: string; position: number; groupId: number | null; origin: SourcedOrigin; preview: string };`
  - `export type SourcedDuaDetail = { itemId: number; resourceId: number; duaKey: string; position: number; groupId: number | null; origin: SourcedOrigin; textAr: string; instructionAr: string | null; textEn: string | null; reference: string | null; segments: SourcedSegment[]; hasFullHadith: boolean };`
  - `DuaCategoryKind` adds `'masnun' | 'sunnahhisn'`.
  - `DuaCategoryItem` adds `SourcedDuaItem = { kind: 'sourced'; duaKey: string; origin: SourcedOrigin; preview: string }`.
  - `DuaFavoriteCategory` adds `{ kind: 'masnun'; title: string | null } | { kind: 'sunnahhisn'; title: string | null }`.
- `src/features/duas/data/categories.ts`: `ParsedDuaCategoryId` adds `{ kind: 'masnun'; groupId: number } | { kind: 'sunnahhisn'; groupId: number }` (ids `masnun:<n>`, `sunnahhisn:<n>`, digits only, else `null`); `listHadeethencGroupCounts` (decision 1); `listDuaCategories` adds, after the HadeethEnc groups and before the hadith books, one category per Masnun top-level group (`kind 'masnun'`, `titleKey null`, `title` = group title, `count` = number of sourced items in its sub-categories, `sourceKind 'duas'`; a category with count 0 is not listed); it does **not** list Hisn chapters (decision 2), but `listDuaCategoryItems` handles `sunnahhisn`; `listDuaCategoryItems` handles `masnun` (items of the sub-groups ordered by sub-group position, then item position), `sunnahhisn` (items of the chapter by position) and `hadeethenc` (whole hadith items **and** excerpt items, one query ordered by `i.position`, mapped to `{kind:'hadith'}` or `{kind:'sourced'}`).
- `src/features/duas/data/category-labels.ts`: `categoryName` returns `category.title ?? ''` for `masnun` and `sunnahhisn` (same as `hadeethenc`); `favoriteCategoryName` handles the two new kinds like `hadeethenc`.
- `src/features/duas/data/home-tiles.ts`: `duaHomeTiles` inserts `byKind('masnun')` after `byKind('hadeethenc')` and before the topics; update its doc comment.
- `src/features/duas/data/favorite-cards.ts`: decision 7. `DuaFavoriteCard` becomes `kind: 'quran' | 'hadith' | 'sourced'` and gains `savedKey: string`.
- `src/features/duas/data/favorites-repository.ts` and `live-queries.ts`: decision 7. `toggleDuaFavorite(duaKey, store?, aliasKeys?: readonly string[])` (keys to delete when any is saved); `liveIsDuaFavoriteQuery(db, duaKeys: readonly string[])` uses `inArray`. Existing callers pass one key and keep working.
- `src/features/duas/data/search.ts`: decision 6 (new `DuaSearchHit` member and a `sourcedHits` function).
- `src/features/duas/data/hooks.ts`: add `useSourcedDua(duaKey): SourcedDuaDetail | undefined`, `useSourcedHadith(duaKey): PropheticDuaDetail | undefined`, `useSourcedHadithRef(duaKey)`, `useSourcedQuranTexts(segments, ...)` is **not** a hook (see below); `useIsDuaFavorite(duaKey)` resolves the key list from `content.db` (`duaFavoriteKeys`) and passes it to the live query; `useShowArabic(): [boolean, (value: boolean) => void]`. All follow the `readOr` + revision pattern in the file.
- `src/core/storage/mmkv.ts`: add `duas: { showArabic: 'duas.showArabic' }` with a one-line comment (personal, local only).
- `jest/duas-pack-fixtures.ts`: add seeders for sourced items (see tests).

Create:
- `src/features/duas/data/sourced-repository.ts`: `getSourcedDua(db, duaKey)`, `listSourcedInGroup(db, groupId)`, `listSourcedInMasnunCategory(db, categoryGroupId)`, `getSourcedHadith`-support helpers if you prefer them here (the function itself stays exported from `content-repository.ts` only if the refactor needs it; otherwise export it from this file and import it where used; **one home, no duplicate**), `getSourcedHadithRef(db, duaKey)`, `resolveDuaKey(db, key)`, `duaFavoriteKeys(db, duaKey)`, `sourcedPreview(db, item)` (text blocks of the segments joined with one space and never any Quran block; `text_ar` when there are no segments), `neighbourSourcedDuas` is **not** needed (the pager is the category's).
  - `getSourcedDua`: resolves the alias first (`resolveDuaKey`), then reads `dua_items i JOIN dua_sourced_texts s` with `i.kind = 'sourced'`, then its segments `ORDER BY position`; `hasFullHadith` is true when a `dua_hadith` row with the same `item_id` exists. `undefined` when absent. Never throws on empty tables.
  - `getQuranicDuaTexts` (in `content-repository.ts`): `getQuranSegmentTexts(db, { kind: 'quran', quranSurah: dua.surah, quranVerseFrom: dua.verseFrom, quranVerseTo: dua.verseTo, wordFrom: dua.wordFrom, wordTo: dua.wordTo })`. `getQuranicDuaText` becomes `getQuranicDuaTexts(...).join(' ')`.
- `src/features/duas/data/show-arabic.ts`: `readShowArabic(): boolean` and `saveShowArabic(value: boolean): boolean` over MMKV (`storageKeys.duas.showArabic`), default `false`, reads in a `try`/`catch` like `font-scale.ts`.

`quranVerses` for a sourced item (used by `DhikrText`): exported helper `resolveSourcedQuranVerses(db, itemId, resourceId, segments): ReadonlyMap<string, readonly string[]>` in `sourced-repository.ts`: map each `SourcedSegment` of kind `quran` to an `AzkarSegment` (`resourceId`, `itemId`, `textSearch: null`), then call `resolveQuranVerses(db, [{ segments }])` from `@/features/azkar/data/quran-segments` (it is keyed by `quranSegmentKey`). Do not copy that logic.

### 10a tests (colocated, `*.test.ts`, real `content.db` fixtures through `jest/*`)

- `content-repository.test.ts`: (1) with a v2 group (`origin 'masnun'`) and a HadeethEnc group both present, `listPropheticDuaSections` returns only the HadeethEnc group; (2) a v2 group with only `sourced` items is not a HadeethEnc category; (3) `getQuranicDuaTexts` for a span with a word range returns exactly the slice of the seeded `words` rows (placeholder words `كلمة١ …`, with positions that differ from any whitespace count) and for a missing word returns `[]`, never the whole verse; (4) a span with null range returns whole verses as before; (5) `countPropheticDuas` and `getPropheticDua` ignore `sourced` items.
- `categories.test.ts`: `masnun` category listing and counts, sub-category order, no tile for `sunnah_hisn` groups, HadeethEnc group count includes excerpts and excludes a v2 group, `parseDuaCategoryId('masnun:7')`, `('sunnahhisn:9')`, and rejection of `masnun:` and `masnun:x`; `listDuaCategoryItems('hadeethenc:<g>')` returns hadith and sourced in position order.
- `sourced-repository.test.ts`: `getSourcedDua` with and without segments, with `text_en` null and set, `instruction_ar` null and set; alias resolution (`masnun:old` → `masnun:new`; one hop only); `getSourcedHadith` for an excerpt returns its `dua_hadith` row, `undefined` for a non-excerpt; `getSourcedHadithRef` returns `undefined` with no `dua_collection_refs` row (the expected state today), and the ref when a row and a hadith exist, and `undefined` when the row exists but the hadith pack lacks the hadith; empty-table safety: with all new tables empty every function returns empty and does not throw.
- `search.test.ts`: a sourced hit by `text_search`; item with segments previews text blocks only; category id for masnun (via parent) and for excerpts; limit respected.
- `favorite-cards.test.ts` and `favorites-repository.test.ts`: a saved old key resolves to the new item (card `duaKey` new, `savedKey` old); an unresolved key is skipped; toggling by the new key removes the saved old key; toggling when none is saved inserts the new key; existing single-key behaviour unchanged.
- `show-arabic.test.ts`: default false, save and read, invalid stored value reads as false.
- `home-tiles.test.ts`: masnun tiles after HadeethEnc and before topics.

### Gate 10a

```bash
cd /Applications/MAMP/htdocs/quran-app/apps/mobile
pgrep -fl jest   # must print nothing
npx tsc --noEmit
npm run lint
npm test -- --maxWorkers=2 src/features/duas/data src/core/sync __tests__/content-sync.test.ts
```

## 10b. Components (each its own file in `src/features/duas/components/`, own test)

Each test covers: render with default props, each variant, props, interaction (callbacks), RTL (render under `ar` and `en`, using the repo's usual i18n/RTL test helpers as `DuaQuranListRow.test.tsx` does), accessibility role and label, and that no raw hex value appears in the file. Use placeholders only.

1. **`DuaSourcedBody.tsx`**. Props: `segments: readonly AzkarSegment[]` (already mapped), `textAr: string`, `quranVerses: ReadonlyMap<string, readonly string[]>`, `fontScale?: number`, `testID?`. Renders `DhikrText` when `segments.length > 0`, else `DuaHadithBody` with `textAr`. Returns `null` when nothing would show.
2. **`DuaSourcedEnglish.tsx`**. Props: `text: string`, `fontScale?: number`, `testID?`. The English meaning: `UiText`, centred, `writingDirection: 'ltr'`, the frame's 20/30 size through `displayText`/`UiText` tokens (check which existing variant is 20/30; do not hard-code a pixel size if a token exists, otherwise use the nearest `body` and report which). Never truncated.
3. **`DuaInstructionLine.tsx`**. Props: `text: string`, `testID?`. Muted `caption`, centred, `writingDirection: 'rtl'`; renders nothing when blank.
4. **`DuaShowArabicRow.tsx`**. Props: `value: boolean`, `onValueChange: (v: boolean) => void`, `testID?`. Wraps `ToggleRow` in the frame's bordered surface row (52 pt high, radius 14, 1 pt line, `surfaceRaised`), title `t('duas.sourced.showArabic')`. Role `switch`, `checked` state, label «Show Arabic» (Arabic string exists too but the row is only mounted in the English UI by the screen; the component itself does not check the locale).
5. **`DuaSourceBlock.tsx`**. Props: `reference: string | null`, `locale: 'ar' | 'en'`, `children?: ReactNode`. The hairline, then the source line (Arabic UI: the reference as is, muted caption centred; English UI: `t('duas.sourced.sourcePrefix')` «Source ·» then the reference in an RTL run), then `children` (rows). Renders nothing (no hairline either) when `reference` is null and there are no children.
6. **`DuaFullHadithRow.tsx`**. Props: `label: string`, `onPress: () => void`, `testID?`. The frame's full-width row (52 pt, border, radius 14, bold 16, chevron on the end side that mirrors in English, `accessibilityRole="link"`, `accessibilityLabel={label}`, 44 pt minimum target).
7. **`DuaExcerptAttribution.tsx`**. Props: `testID?`. Muted caption, centred, text `t('duas.sourced.excerptFrom')`.
8. **`DuasSourcedCard`** is **not** created: category cards reuse `AzkarItemCard` with `preview`, as the hadith cards do.

Strings to add (both locale files, same keys, under `duas.sourced`): `showArabic` (ar «عرض النص العربي»; en «Show Arabic»), `sourcePrefix` (ar «المصدر»; en «Source»), `excerptFrom` (ar «من حديث في HadeethEnc»; en «From a hadith on HadeethEnc»), `fullHadith` (ar «عرض الحديث كاملًا»; en «View full hadith»), `fullHadithExplained` (ar «عرض الحديث كاملًا مع الشرح»; en «View full hadith with explanation»), `listTitleMasnun` is not needed (a category uses its own title). Also `duas.categories.hisnChapters` is **not** added. The Arabic strings in the frames are the source: copy them exactly from `screens/frames/duas/DuaSourcedDetail.html` and `DuaExcerptDetail.html` (the «عرض النص العربي» wording is the one open string: the frame is English-only for it; recommend this, open question 6). Check key placement with the existing `duas.hadith.*` style.

### Gate 10b

```bash
pgrep -fl jest
npx tsc --noEmit && npm run lint
npm test -- --maxWorkers=2 src/features/duas/components
```

## 10c. Screens and navigation

### Routes (`src/features/duas/routes.ts` and `app/duas/**`)

Add to `duasHref`:
- `sourcedDetail: (duaKey: string): Href => \`/duas/sourced/${encodeURIComponent(duaKey)}\``;
- `sourcedHadith: (duaKey: string): Href => \`/duas/sourced/${encodeURIComponent(duaKey)}/hadith\``.

Create thin routes (like `app/duas/hadith/[duaKey].tsx`): `app/duas/sourced/[duaKey]/index.tsx` renders `DuaSourcedDetailScreen`; `app/duas/sourced/[duaKey]/hadith.tsx` renders `DuaHadithDetailScreen` with `source="sourced"`. Update `src/features/duas/routes.test.ts` with the two new links.

### Screens

1. **`screens/DuaSourcedDetailScreen.tsx`** (+ test). Props: `duaKey`, `pager?`, `title?`, `testID`. Built like `DuaHadithDetailScreen`: `useSourcedDua(duaKey)`, `useAzkarFontScale()`, `AzkarReaderTopBar`, `DuaScrollRegion`, `DuaReaderActions` (with the item's `duaKey`), `AzkarTextSizeControl`, `DuaPagerControls`. Body, in this order (decision 3 and 5):
   - `DuaInstructionLine` (when `instructionAr`),
   - English UI with `textEn` and Show Arabic **off**: `DuaSourcedEnglish`; **on**: `DuaSourcedBody` then `DuaSourcedEnglish`; otherwise (Arabic UI, or no `textEn`) `DuaSourcedBody`,
   - then `DuaSourceBlock`: for an excerpt its child is `DuaExcerptAttribution` then `DuaFullHadithRow` (label `fullHadithExplained`, shown only when `hasFullHadith`, opens `duasHref.sourcedHadith(duaKey)`); for other origins its `reference` is the stored reference and its child is `DuaFullHadithRow` (label `fullHadith`) **only** when `useSourcedHadithRef` returns a ref, opening `hadithHref.reader(...)`. The excerpt has no reference line (`reference` null).
   - In English with `textEn`: `DuaShowArabicRow` is the first child of `DuaSourceBlock` (above the source line), bound to `useShowArabic()`.
   - Title: the category title passed by the caller, else `t('duas.hadith.listTitle')`. Progress «n من N» from the pager (a category pager always exists when opened from a category; opened from search or favourites without a category, use a one-item pager `{position:1,total:1,previousHref:null,nextHref:null}`, open question 5).
   - Share text: the Arabic display text (segments joined as `duaHisnShareText` does, Quran blocks wrapped in ﴿ ﴾ from `content.db`), then, when the item is an excerpt, a blank line and the attribution `t('duas.sourced.excerptFrom')`; when `reference` is not null a blank line and the reference. In English with `textEn` and Show Arabic off, the English text replaces the Arabic. Add `duaSourcedShareText(...)` in `data/share-text.ts` with a test; reuse `duaHisnShareText`'s join rule.
   - Quran-only quirk: an item whose Quran blocks resolve to `[]` shows its text blocks only (never the source's own spelling of the quote).
2. **`screens/DuaHadithDetailScreen.tsx`** (edit). Add optional prop `source?: 'hadith' | 'sourced'` (default `'hadith'`). With `'sourced'` it reads `useSourcedHadith(duaKey)`, the close fallback is `duasHref.sourcedDetail(duaKey)`, and the pager is the one-item pager. Everything else unchanged (the frame `DuaHadithDetail`: hadith text, then meaning and benefits). No other change to its layout, and the existing tests stay green.
3. **`screens/DuaCategoryItemScreen.tsx`** (edit): `case 'sourced'` renders `DuaSourcedDetailScreen` with the category pager and title.
4. **`screens/DuasCategoryScreen.tsx`** (edit): `cardKey` and `cardFor` get `sourced` (`preview: item.preview`, `onPress: openInCategory`). The `masnun` and `sunnahhisn` categories use the screen as is (header name and count from `duaCategoryHeading`).
5. **`screens/DuasHomeScreen.tsx`**: no code change expected (tiles come from `duaHomeTiles`); only its test gets a masnun tile case.
6. **`screens/DuaQuranDetailScreen.tsx`** (edit, ranged spans): the verse texts come from `getQuranicDuaTexts` zipped with `getQuranicDuaVerses` ids (use the text only when the two lists have the same length, else show nothing). **Default (open question 3):** a span with `wordFrom` or `wordTo` not null hides the play button (`DuaQuranPlayButton`) because the audio would play the whole verse; «فتح في المصحف» stays. The share text uses the same texts.
7. **`screens/DuasFavoritesScreen.tsx`** (edit): a `sourced` card is a preview card like `hadith`, opening `duasHref.sourcedDetail(card.duaKey)`; removing uses `card.savedKey`.
8. **`screens/DuasSearchScreen.tsx`** (edit): a `sourced` hit opens `duasHref.sourcedDetail(hit.duaKey)` (or the category item when `categoryId` is set and the screen already does this for hadith hits; mirror what it does for `hadith`).
9. Update every existing exhaustive `switch` on `DuaCategoryItem`, `DuaSearchHit`, `DuaFavoriteCard` kinds so `tsc` stays green.

### 10c tests

- `DuaSourcedDetailScreen.test.tsx`: Arabic UI shows the Arabic body and the reference, no toggle, `text_en` never shown; English UI with `text_en`: English main, toggle off by default, toggling on shows the Arabic block above (and the preference persists to a second render); English UI without `text_en`: Arabic, no toggle; excerpt: attribution line and the «with explanation» row, the row opens `sourcedHadith`; masnun item with a seeded `dua_collection_refs` row and a seeded hadith opens `hadithHref.reader`; with **no** ref row the hadith row is absent and the reference line shows (the real state today); an item with a Quran segment shows the Quran text from `content.db` with ﴿ ﴾, never from `dua_sourced_segments`; a ranged segment shows the exact word slice and a broken `words` fixture shows no Quran text (never the verse); instruction line present and absent; favourite toggle by an old alias key; pager and close behaviour; RTL and English layouts.
- `DuaHadithDetailScreen.test.tsx`: `source="sourced"` reads the excerpt's own `dua_hadith` row.
- `DuaCategoryItemScreen.test.tsx`, `DuasCategoryScreen.test.tsx`, `DuasHomeScreen.test.tsx`, `DuasFavoritesScreen.test.tsx`, `DuasSearchScreen.test.tsx`, `DuaQuranDetailScreen.test.tsx`: one case each for the new branch.
- `src/features/duas/duas-audio-boundary.test.ts` must stay green (ADR 0055: Duas sourced screens import no audio code).

### Gate 10c (final for Haiku)

```bash
cd /Applications/MAMP/htdocs/quran-app/apps/mobile
pgrep -fl jest
npm run lint && npx tsc --noEmit
npm test -- --maxWorkers=2 src/features/duas __tests__/content-sync.test.ts
npx expo-doctor
```

Then, once and alone, `npm test -- --maxWorkers=2` for the whole suite if time allows. No dependency changed, so no npm audit.

## Done by the orchestrator, not Haiku

- Visual check on the booted iPhone 17 Pro simulator against the frames at 390 × 844: `python3 packages/design-tokens/scripts/frame-shot.py <FrameId> <out.png>` for `DuaSourcedDetail`, `DuaSourcedDetailDark`, `DuaSourcedDetailEnglish`, `DuaSourcedDetailEnglishArabic`, `DuaExcerptDetail`, `DuaExcerptDetailDark`, `DuaHadithDetail`, `DuasHomeCategories`, `DuasCategory`; and the review links in `design/duas/<Screen>/index.html?theme=both&dir=both&sizes=compact,medium,expanded,landscape`. Derived variants are drafts.
- The simulator needs a real v2 pack installed (a placeholder one is fine); the airplane-mode check.
- A word-numbering check of the real pack (decision 4 precondition).

## Out of scope

Anything under `apps/api`; the pack build and the deploy; the frames (no new frame is drawn in this step); a Hisn chapter list screen; sub-category headings; audio for sourced items (ADR 0055: none); English for Quran items, excerpts or hadith; showing a grade, a narrator, a hadith number or any ref that is not shipped `reviewed`; Azkar.

## Do not

- Do not add a mapping or a fallback for word numbers; do not show a whole verse for a ranged span.
- Do not change the pack contract, the Drizzle schema or migration `0021`.
- Do not show `reference_raw`, `text_search` or any grade word.
- Do not rename or retype an existing exported function; add optional parameters only.
- Do not mount the Show Arabic row in the Arabic UI.

## Open questions for the developer (recommended default in brackets)

1. **Hisn chapters (about 130) have no list.** No frame exists. [Default: no tile on the home; reachable by search and favourites only, until a `DuasChapterList` frame (one parent tile «من حصن المسلم» opening a chapter list) is drawn.]
2. **Word numbering.** Allow-list ranges count Tanzil simple words; the app counts `words.position`. [Default: the API converts to `words.position` in step 7/11 with a per-span check against the app's word map; no app release before that is confirmed.]
3. **Ranged Quran spans and audio.** [Default: no play button for a ranged span; open in mushaf stays.]
4. **`instruction_ar` display.** [Default: a muted line above the dua, no label.]
5. **Excerpt's full hadith screen and sourced items opened outside a category** show «١ من ١». [Default: one-item pager; the pager is hidden only if you say so.]
6. **Arabic label of the toggle** («عرض النص العربي») exists only in English in the frames. [Default as written.]
7. **Masnun category page without sub-category headings; items with no sub-category appear nowhere** (search and favourites only). [Default as written.]
8. **Favourites by alias** are resolved at read time and the old key is removed on toggle (no rewrite of `user.db` on update). [Default as written.]
9. **Release order** (plan step 11): ship this app by OTA first, then the API pack. Needs `npx eas-cli fingerprint:compare` equal (no native change here).

## Addendum (orchestrator, 1 Dec 2026), binding

1. **Open question 3 is decided (developer): Hisn replaces Duas' Hisn part.**
   - The existing Duas «حصن المسلم» entry no longer lists Azkar entries. It opens a chapter list built from v2 groups with `origin = 'sunnah_hisn'`, in chapter order with an item count, and then the chapter's duas in the sourced detail.
   - The Azkar tab is not touched.
   - Remove only the Duas-side Azkar-Hisn view wiring, and keep its components if Azkar uses them.
   - Frame: `screens/frames/duas/DuasHisnChapters.html` (+ `Dark`, `English`), being drawn now. Match it.
2. **Open question 4 is resolved on the API side (step 7b, in progress).** The pack's `word_from`/`word_to` will be app word positions (ADR 0093). The app renders exactly that range through `getQuranSegmentTexts`. On any mismatch it shows nothing for that segment and logs, as the brief says.
3. **Defaults accepted:**
   - instruction_ar: a muted caption above the dua, no label;
   - one-item pager «١ من ١»;
   - Arabic toggle label «عرض النص العربي»;
   - ranged Quran spans hide play;
   - favourite aliases resolved at read time;
   - Masnun items with no sub-category: list their count in the 10a report so the orchestrator can decide.

## Addendum 2 (orchestrator, after 10a), binding for 10b/10c

1. **Favourites.** Every favourite toggle for a v2 item (DuaReaderActions and any other caller) passes `aliasKeys = duaFavoriteKeys(...)` minus its own key. Without that, toggling an alias-saved dua inserts a second row. Test it.
2. **Routes.** `app/duas/sourced/[duaKey].tsx` and `app/duas/sourced/[duaKey]/hadith.tsx` are built in 10c, because search hits and favourites already link there.
3. **Hisn wiring.** 10c removes the Duas-side Azkar-Hisn listing: `listDuaCategories` hisn: categories, and the `topics.ts` home feed. The Duas «حصن المسلم» entry opens `DuasHisnChapters`, driven by `listSunnahHisnChapters`. Azkar keeps its own code.
4. **Render items now have a group (API changed).** `render_as_quran` items (kind `quran`, dua_key `masnun:*` / `sunnah-hisn:*`) now carry their source `group_id`: a Masnun sub-category or a hisn chapter. So:
   - `QURANIC_SELECT` and the Quranic category list only Quran-group items (`dua_key LIKE 'quran:%'`, or `group_id IS NULL AND kind='quran'`);
   - the v2 group lists (`listSourcedInGroup`, `listSourcedInMasnunCategory`, chapter items) include those kind-`quran` items in their sort position;
   - they render as a Quran span (whole verses or a word range) in the sourced-detail pager;
   - add a repository test for both.
5. Category kind `sunnahhisn` is accepted, since `hisn` already means the Azkar topic.
