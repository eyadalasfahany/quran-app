# Duas v2, step 7: importer (allow-list to database and pack)

Plan: `docs/plans/duas-v2.md`. ADR: `docs/adr/0105-duas-v2-reviewed-allow-list.md` («Developer decisions, 1 Dec 2026» are binding). For a Haiku implementer. Read `.claude/agent-rules.md`, `CLAUDE.md`, `apps/api/CLAUDE.md` first, then `docs/plans/duas-v2/step-5.md` and `step-6.md`.

**Depends on:** step 5 (loader, validator, `ExcerptCutter`, `QuranSpan`, `Excerpt`, `SunnahHisnReader`, `HadeethEncTexts`, `tests/Support/DuasV2Fixture.php`) and step 6 (tables, models, factories, pack contract). Both must be in the tree. Check with `ls apps/api/app/Domains/Duas/AllowList` and `ls apps/api/database/migrations | grep 2026_12_01`. If a class name differs from the brief, use the actual one; if one is missing, stop and report.

**Hard rules.** No dua, hadith, Quran or grade text anywhere (code, tests, docs, comments, reports, exception messages, console output): ids, counts and codes only. Fixtures use placeholders (`نص تجريبي ١ — ليس دعاءً`, `FIXTURE meaning 1`, `FIXTURE reference 1`). Dua text is stored byte for byte; only `text_search` is normalised. Do not commit, push, switch branches or add a dependency. Do not edit `allow-list.json`, anything under `design/`, or Azkar code. Never call the network, the QF API or the Sunnah.com API.

## Goal

`php artisan duas:import` reads **only** the allow-list when `config('duas.allow_list.enabled')` is true: it validates, builds the rows, writes them in one transaction, and (as today) builds, queues or defers the pack. Anything not on the allow-list is absent from the new pack. When the flag is false the importer behaves exactly as today (old tests stay green, the old planner is not deleted in this step).

## What exists (checked)

- `app/Domains/Duas/Services/DuasImporter.php`: `run(bool $dryRun, bool $buildPacks, bool $deferPack, bool $useLock)`; private `execute()`, `write()`, `snapshotDirectory()`; constructor takes `DuasImportPlanner`, `DuasImportFingerprint`, `ResourceRepository`, `DuasImportRepository`, `PackBuilder`, `HadeethEncSnapshot`, `HadeethEncDuasGroupBuilder`. Resource key `ar-duas`. Fingerprint skip (`unchanged`) and the lock are already there.
- `app/Domains/Duas/Services/DuasImportPlanner.php` (old): builds items from `config('duas_quran_map')` and every HadeethEnc record. Its `dua_hadith` row mapping (the block that builds `$hadithRows[]`) and its topic-link and collection-book blocks are the model for v2. It **drops `candidate` refs and links in production**; v2 must not (see «References»).
- `app/Domains/Duas/Data/DuasImportPlan.php` (extends `Spatie\LaravelData\Data`; constructor: `items, quranSpans, groups, hadith, links, collectionRefs, collectionBooks, topicLinks, stats`), `DuasImportStats.php`, `Services/DuasImportFingerprint.php` (`of(DuasImportPlan, string $snapshotManifestSha)`), `Repositories/Contracts/DuasImportRepository.php` (`replaceForResource(int, DuasImportPlan)`), `Repositories/Eloquent/EloquentDuasImportRepository.php` (deletes then chunk-inserts per model), `Console/ImportDuasCommand.php`.
- `App\Domains\Azkar\Data\ImportIssue(severity, code, path, entryIndex, entryKey)`, `ImportReport` (constructor: `generatedAt, dryRun, status, source, content, sourced, gated, changedUpstreamTexts, resource, issues`).
- `App\Domains\Azkar\Sources\HadeethEncSnapshot::load(string $directory, 'duas.hadeethenc'): array<int, array>` checks the manifest and the config pin and throws `App\Domains\Azkar\Exceptions\SnapshotException`. `HadeethEncDuasGroupBuilder::build(string $directory)` returns `['groups' => list<{id,source_category_id,title,position}>, 'hadithPrimaryGroup' => array<int,int>]`.
- Step 2/3 classes (uncommitted when this brief was written; check names): `Sources\MasnunSnapshotReader` (`exists`, `arabicText`, `reference`, `englishMeaning` (first paragraph only, null when none; throws `DuasSourceException` when the English file is missing), `sourceTextSha256`, `categories()`, `subCategories()`, `directory()`), `Sources\SunnahHisnExtractor`, `Console\SunnahHisnExtractCommand`, `config('duas.sunnah_hisn.output')` (the extract JSON).
- Real shapes of the Masnun category files (the step 2 test fakes a different shape; do not copy it): `categories/ar.json` is a list of `{name, url, icon, meta}`; `sub-categories/ar.json` is a list of `{id, title, category, dua-ids}` where `category` is a category `url` and `dua-ids` is a list of ints (accept also a JSON-encoded string of a list). 44 categories, 118 sub-categories; every allow-listed B item is in at least one sub-category.
- `ResourceRepository::sourceId(string $code): ?int`. Content source codes: `hadeethenc` (exists), `sunnahcom` (exists, pending), `masnun-dua` (**does not exist until step 8**).
- Old keys: `config/duas_quran_map.php` (80 rows, 54 `reviewed`, the rest `rejected`), `config/duas_topics.php` (quran topic targets use old keys `quran:<surah>:<verse>`), `config/duas.php`.
- `SearchTextNormalizer` (`App\Support\QuranText`), `->normalize(string): string`.

## Key rules (decided here; open questions at the end)

All keys are unique across the whole table (`dua_items.dua_key` is globally unique).

| Item | `dua_key` | kind |
| --- | --- | --- |
| Quran span (group quran) | `DuaKeys::quran($span)` | `quran` |
| B with `render_as_quran` | `masnun:<primary id>` | `quran` (no `dua_sourced_texts` row) |
| hisn with `render_as_quran` | `sunnah-hisn:<number>` | `quran` |
| B whole text | `masnun:<primary id>` | `sourced` |
| hisn whole text or excerpt | `sunnah-hisn:<number>` | `sourced` |
| HadeethEnc whole hadith | `hadeethenc:<id>` | `hadith` |
| HadeethEnc excerpt | `hadeethenc:<id>` | `sourced` (plus a `dua_hadith` row with the same `item_id`) |

`DuaKeys::quran(QuranSpan $span): string` = `quran:{surah}:{verseFrom}` + (`-{verseTo}` when `verseTo > verseFrom`) + (`:w{wordFrom}-{wordTo}` when the span has words). A single whole verse keeps exactly the old key format. This is collision-free over the 192 kept spans (12 of them share a start verse with another span).

`primary id` is `AllowListItem::masnunPrimaryId()`.

## Files to create or edit (all under `apps/api/`)

### 1. Pure functions and config

- Create `app/Domains/Duas/AllowList/DuaKeys.php`: `final class DuaKeys` with static `quran(QuranSpan): string`, `masnun(int): string`, `hisn(string): string`, `hadeethenc(int): string`.
- Create `app/Domains/Duas/Services/DuaReferenceDisplay.php`: `final class DuaReferenceDisplay { /** @param list<string> $gradeTerms */ public static function display(string $reference, bool $hasGrade, array $gradeTerms): ?string }`.
  - `$reference === ''` returns `null`.
  - `$hasGrade === false` returns `$reference` unchanged.
  - Otherwise: split with `preg_split('/(\.\s+|\R+)/u', $reference, -1, PREG_SPLIT_DELIM_CAPTURE)` into alternating texts and separators. A text is **dropped** when any of its tokens equals a grade term exactly (tokens: `preg_split('/[\s:()\[\]\/،,؛.\-]+/u', $text, -1, PREG_SPLIT_NO_EMPTY)`; compare with `===`, no case-folding, no normalisation). The result is the kept texts, each followed by the separator that followed it in the source, except the last kept text, which gets none.
  - Returns `null` («withhold the whole reference») when `$gradeTerms` is empty, when no text was dropped (the grade is not found, so it cannot be cut safely), or when nothing is left. It never returns a string that still contains a grade term.
- Edit `config/duas.php`, add:

```php
    'reference' => [
        // Closed list of grade terms cut from a Masnun reference for display (decision 3, ADR 0105). The developer fills it
        // (open question 1). Empty means every graded reference is withheld and the import fails (error grade_terms_missing).
        'grade_terms' => [],
    ],

    // Stable group ids per origin, so ids never collide with HadeethEnc group ids (the builder numbers them from 1).
    'group_id_base' => [
        'masnun_category' => 1000,
        'masnun_sub_category' => 2000,
        'sunnah_hisn' => 3000,
    ],
```

### 2. Sunnah extract: carry the English translation (edit step 3 code only after its agent has finished)

Before editing run `git status --short apps/api/app/Domains/Duas` and `git log -3 --format=%h -- apps/api/app/Domains/Duas/Sources/SunnahHisnExtractor.php`. If another agent is still editing `SunnahHisnExtractor.php` (file changed in the last few minutes or the step 3 test is red), stop this part and report.

- Edit `app/Domains/Duas/Sources/SunnahHisnExtractor.php`: each output row gains `english_translation` (`?string`), appended **after** `arabic_urn` so the diff is additive. Its value is the inner content of the first `<span class="translation">` element of the row's `englishText` column, found with a **balanced** scan (not a non-greedy regex, which breaks on nested spans): find the opening tag with `preg_match('/<span\s+class="translation"\s*>/', ..., PREG_OFFSET_CAPTURE)`, then walk forward counting `<span` openings and `</span>` closings from depth 1 until depth 0; the inner content is the substring between. Stored exactly as received (no trimming, no tag stripping, no entity decoding). `null` when there is no such element or `englishText` is null. Update the PHPDoc return type.
- Add a fixture `tests/Fixtures/duas/sunnah-hisn-english.sql` in the same format as `sunnah-hisn-mini.sql` (placeholders only) with four hisn rows: a plain translation span; a translation span containing a nested `<span>`; one containing a `<sup>`; one with no translation span. Extend `tests/Feature/Duas/SunnahHisnExtractTest.php` with tests for the four cases (inner content exact, nested span kept whole, missing gives null) and for deterministic output.
- Extend `SunnahHisnReader` (step 5): `englishTranslation(string $number): ?string` (null when the key is absent or null), `chapter(string $number): array{bab_id: string, title: string}` (title `''` when null).
- Regenerate the committed extract only if the dump exists: `ls ~/Downloads/HadithTable.sql.gz`. If it does, copy the current `database/data/duas-v2/sunnah-hisn.json` to the scratchpad first, run `php artisan duas:sunnah-extract ~/Downloads/HadithTable.sql.gz`, then verify with a short PHP script that for all 268 rows every old key has the identical value and the only new key is `english_translation`; print only counts. Report the new file's `sha256` (the command prints it). **Do not** set `duas.sunnah_hisn.sha256`. If the dump is missing, do not regenerate; the importer treats an absent `english_translation` key as null English, and you say so in the report.

### 3. Plan and repository

- Edit `app/Domains/Duas/Data/DuasImportPlan.php`: append two constructor parameters **with defaults**, after `stats`: `public readonly array $sourcedTexts = [], public readonly array $keyAliases = []` (docblock `list<Row>`). The old planner keeps working.
- Edit `app/Domains/Duas/Data/DuasImportStats.php`: append `public int $sourcedAccepted = 0, public int $aliasesAccepted = 0, public int $skippedStale = 0, public int $skippedOther = 0`.
- Edit `app/Domains/Duas/Services/DuasImportFingerprint.php`: add to the payload `sourced_texts` (each row without `imported_at`), `key_aliases`, `allow_list_sha256` (a new optional second constructor-free argument: change the signature to `of(DuasImportPlan $plan, string $snapshotManifestSha = '', string $allowListSha = '')`), and `grade_terms` = `config('duas.reference.grade_terms')`. With the old path the new keys are empty or `''`; existing fingerprint tests must still pass (add the keys only when `$allowListSha !== ''` so old fingerprints stay byte-identical).
- Edit `app/Domains/Duas/Repositories/Eloquent/EloquentDuasImportRepository.php`: in `replaceForResource`, delete `DuaKeyAlias` and `DuaSourcedText` rows first (before `DuaTopicLink`); insert `DuaSourcedText` after `DuaHadith` and `DuaKeyAlias` last (after `DuaTopicLink`). Keep every existing line otherwise. The new plan arrays are `$plan->sourcedTexts` and `$plan->keyAliases`.
- Create `app/Domains/Duas/Services/DuaHadithRowBuilder.php`: `final class DuaHadithRowBuilder { /** @param array<string,mixed> $record @return array<string, int|string|null> */ public function build(int $itemId, int $hadeethId, array $record, int $sourceId, string $sourceVersion, CarbonImmutable $importedAt): array }`. Move the exact mapping from the `$hadithRows[] = [...]` block of `DuasImportPlanner` (same keys, same `text_search` normalisation through `SearchTextNormalizer`, same `source_url` from `config('duas.hadeethenc.site_url')`, same `source_text_sha256` = sha256 of the JSON-encoded record). Make `DuasImportPlanner` call it (behaviour unchanged: `tests/Feature/Duas/DuasImportTest.php` must stay green). The excerpt items use this builder too.
  - **Never compare** `dua_hadith.source_text_sha256` (hash of the whole JSON record) with the allow-list's `source_text_sha256` (hash of the `hadeeth` field). They are different values with the same name.
- Create `app/Domains/Duas/Services/DuasAllowListPlanner.php` (see «Planner»).

### 4. Importer and command

- Edit `app/Domains/Duas/Services/DuasImporter.php`: inject `AllowListLoader`, `AllowListValidator`, `DuasAllowListPlanner`, `DuasSourcePins` (below), `MasnunSnapshotReader`, `SunnahHisnReader` is created by the planner from config. At the top of `execute()`: `if (config('duas.allow_list.enabled') === true) { return $this->executeAllowList($dryRun, $buildPacks, $deferPack); }`. Add private `executeAllowList()` (see «Importer flow»). Do not change the old path's behaviour.
- Create `app/Domains/Duas/Services/DuasSourcePins.php`: `check(): list<ImportIssue>`; see «Pins».
- Edit `app/Domains/Duas/Console/ImportDuasCommand.php`: in `printSummary()` add rows `sourced accepted`, `key aliases`, `stale skipped`, `skipped (other)` read from `$report->content` (`sourced_accepted`, `aliases_accepted`, `stale_skipped`, `skipped_other`, default 0). No new options.
- `app/Domains/Duas/DuasServiceProvider.php`: nothing to register (services are auto-resolved).

## Pins

`DuasSourcePins::check()` returns issues, using these rules (error = blocks the import; "production" = `app()->isProduction()`):

| Pin | Config | Rule |
| --- | --- | --- |
| allow-list | `duas.allow_list.sha256` | the validator already covers it (`pin_not_set` error in production, `pin_mismatch` always). |
| Masnun snapshot | `duas.masnun.manifest_sha256` vs `hash_file('sha256', <MasnunSnapshotReader::directory()>/manifest.json)` | null pin: error `masnun_pin_not_set` in production, warning otherwise. Mismatch or a missing manifest: error `masnun_pin_mismatch`. |
| Hisn extract | `duas.sunnah_hisn.sha256` vs `hash_file('sha256', config('duas.sunnah_hisn.output'))` | null pin: error `hisn_pin_not_set` in production, warning otherwise. Mismatch: error `hisn_pin_mismatch`. |
| HadeethEnc | `duas.hadeethenc.snapshot_sha256` | unchanged, enforced by `HadeethEncSnapshot::load`. |

Issues carry no text: path = the config key, entry = null.

## Importer flow (`executeAllowList`)

1. `$list = $loader->load()`; a `DuasAllowListException` becomes one error issue `allow_list_unreadable` (path `duas.allow_list.path`) and status `invalid`.
2. Pins: `$pins->check()` issues are added. `$validation = $validator->validate($list)` (default HadeethEnc date = `config('duas.hadeethenc.snapshot_date')`). Each validator **error** becomes an `ImportIssue` error with the same code, entry = item id; each **warning** a warning (including every `stale`). If any error exists, return an `invalid` report; write nothing.
3. Source ids via `ResourceRepository::sourceId()`: `masnun-dua`, `sunnahcom`, `hadeethenc`. Missing id is an error `source_missing` (path = the source code) only if at least one keep item of that origin would be imported. (Until step 8 inserts `masnun-dua`, a real import fails here by design.)
4. HadeethEnc records: `snapshotDirectory()` is `null` (no date/pin/directory): warning `hadeethenc_snapshot_unavailable`, every HadeethEnc keep item is skipped (counted in `skipped_other`), the rest imports. A `SnapshotException` (pin or manifest mismatch) is an error `snapshot_invalid` (path `hadeethenc`), as in the old path. Otherwise `HadeethEncSnapshot::load($dir, 'duas.hadeethenc')` and `HadeethEncDuasGroupBuilder::build($dir)`.
5. `$plan = $planner->plan(...)` (below). Issues from the planner are merged.
6. If grade terms are needed (a keep B item with `referenceHasGrade` and an empty `duas.reference.grade_terms`), the planner adds the error `grade_terms_missing`; the import is `invalid`.
7. Fingerprint, `unchanged` shortcut, `write()` (transaction, `replaceForResource`, pack build/queue/defer) exactly as the old path. The report's `content` gets: `quran_accepted`, `hadith_accepted`, `sourced_accepted`, `aliases_accepted`, `stale_skipped`, `skipped_other`, `refs_accepted`, `books_accepted`, `items_total`; `source` gets `allow_list_sha256`, `hadeethenc_snapshot` (directory or null), `hadeethenc_skip_reason`; `sourced` gets per-origin counts (`masnun`, `sunnah_hisn`, `hadeethenc`, `render_as_quran`). Ids of stale or skipped items appear only as issue entries. No text anywhere in the report.

## Planner (`DuasAllowListPlanner::plan(...)`)

Signature (all value inputs; no database access, no HTTP):

```php
/**
 * @param  array<int, array<string, mixed>>  $hadeethRecords  keyed by HadeethEnc id; [] when unavailable
 * @param  list<array{id:int,source_category_id:int,title:string,position:int}>  $hadeethGroups
 * @param  array<int,int>  $hadeethPrimaryGroup
 * @param  list<string>  $staleIds  from the validator
 * @return array{plan: DuasImportPlan, issues: list<ImportIssue>}
 */
public function plan(
    AllowList $list, AllowListReport $validation, MasnunSnapshotReader $masnun, SunnahHisnReader $hisn,
    array $hadeethRecords, array $hadeethGroups, array $hadeethPrimaryGroup,
    int $masnunSourceId, int $hisnSourceId, int $hadeethSourceId,
    string $hadeethSourceVersion, array $quranMap, array $topicConfig, array $knownTopicIds,
    array $collectionBooks, CarbonImmutable $importedAt,
): array
```

Rules, in this order:

**Selection.** Only `keep` items. An item in `$validation->staleIds()` is skipped with a warning `stale_skipped` (entry = id), counted in `skippedStale`, and never imported (there is no stored «approved snapshot text»). A HadeethEnc item with no record is skipped with warning `source_missing`. Any `DuasAllowListException`/`DuasSourceException` while reading one item becomes an error issue for that id and skips the item (the import is then invalid, so nothing is written).

**Quran items.**
- Group `quran` keep: key `DuaKeys::quran`, kind `quran`, `group_id` null, `source_id` null, `source_key` null.
- B or hisn keep with `renderAsQuran`: kind `quran`, key per the table, `source_id` = the source's id, `source_key` = the allow-list id. **No** `dua_sourced_texts` row, **no** text of any kind (Quran text is rendered from our own verses).
- Span row: `item_id`, `surah`, `verse_from`, `verse_to` (**null when `verseTo === verseFrom`**, as today), `word_from`, `word_to` (null when none), `review_status` `'reviewed'`, `rule` `'allow_list'`.
- Report (warning, one per case, entry = id) `render_as_quran_overlap` when a `render_as_quran` span equals a group-quran span (both are imported: open question 5).

**HadeethEnc items** (from the pinned records; texts read as the `hadeeth` field):
- `whole_hadith`: kind `hadith`, key `hadeethenc:<id>`, `group_id` from `$hadeethPrimaryGroup[$id] ?? null`, `source_id` hadeeth, `source_key` = `(string) $id`, one `dua_hadith` row from `DuaHadithRowBuilder`. No sourced row.
- Excerpt: kind `sourced`, key `hadeethenc:<id>`, same `group_id`/`source_*` as above, one `dua_hadith` row **with the same `item_id`** (the full hadith: the tap-through), and one `dua_sourced_texts` row: `origin` `hadeethenc`, `arabic` = `ExcerptCutter::cut($hadeeth, $excerpt)`, `text_en` null, `reference` null, `reference_raw` null, `text_search` = `SearchTextNormalizer->normalize(arabic)`, `source_id` hadeeth, `source_key` = the allow-list id (`he-<id>`), `source_text_sha256` = the allow-list value, `excerpt_sha256` = the allow-list value, `excerpt_segments` = `json_encode` of `[[from,to],...]` as a string, `source_version` = `$hadeethSourceVersion`, `imported_at`.
- Groups: emit only the HadeethEnc groups (`origin` null, `source_key` null, `parent_id` null) that hold at least one imported HadeethEnc item, with the ids the builder gave them (ids may have gaps). The builder's group ids must all be below `config('duas.group_id_base.masnun_category')`; otherwise error `group_id_collision`.

**Masnun (B) items** (kind `sourced`, not `render_as_quran`):
- `arabic` = `MasnunSnapshotReader::arabicText(primary)`; empty is an error `source_empty` for that id. `source_text_sha256` = the allow-list value.
- `text_en` = `englishMeaning(primary)` (first paragraph only; the rest is hadith and is never stored). A `DuasSourceException` for a missing English file gives `text_en` null and warning `english_missing`.
- `reference_raw` = `reference(primary)` (`null` when `''`); `reference` = `DuaReferenceDisplay::display(raw, $item->referenceHasGrade, config('duas.reference.grade_terms'))`; raw non-empty but display null gives warning `reference_withheld` (entry = id). A keep item with `referenceHasGrade` and empty grade terms adds the error `grade_terms_missing` once (path `duas.reference.grade_terms`).
- `origin` `masnun`, `source_key` = allow-list id, `source_version` = `config('duas.masnun.commit')`.
- Refs: each `AllowListRef` becomes a `dua_collection_refs` row `{id, item_id, collection_slug, hadith_number = number, review_status = status, evidence = 'allow_list:<id>'}`. Status `candidate` and `candidate_renumber_pending` are stored **in every environment** (deliberate deviation from the old planner, which drops `candidate` in production). The pack builder ships only `reviewed` rows, so they never reach a device.

**Hisn items** (kind `sourced`, not `render_as_quran`):
- `arabic` = whole `arabicText(number)` or, with an excerpt, `ExcerptCutter::cut(arabicText, excerpt)`.
- `text_en` = `SunnahHisnReader::englishTranslation(number)` **only for a whole item** (an excerpt item has none: an English cut would not match the Arabic excerpt). If the value contains `<` (markup: 4 of 268 rows today) it is **not** stored: `text_en` null and warning `english_markup` (entry = id) (open question 2). Empty string is null.
- `reference` and `reference_raw` null. `origin` `sunnah_hisn`, `source_key` = allow-list id, `source_version` = the extract's `dump_completed` (`SunnahHisnReader::dumpCompleted(): string`; add it), `excerpt_*` as for HadeethEnc when an excerpt exists.

**Groups for B and hisn.**
- B: for each B item, the group is the **first sub-category in `subCategories()` file order whose `dua-ids` contain any id of the item's `masnunIds`**. No sub-category: `group_id` null and warning `no_sub_category`. Sub-category group: id = `group_id_base.masnun_sub_category + (int) sub['id']`, `source_category_id` = `(int) sub['id']`, `source_key` = `(string) sub['id']`, `title` = `sub['title']` byte for byte, `origin` `masnun`, `parent_id` = its category group id. Category group (the row whose `url` equals `sub['category']`): id = `group_id_base.masnun_category + <1-based index of the category in categories() file order>`, `source_category_id` = that index, `source_key` = the `url`, `title` = `name` byte for byte, `origin` `masnun`, `parent_id` null. Emit only groups that are used (a category only if one of its sub-categories is used). `position` = file order among emitted groups of the same level.
- Hisn: group per chapter: id = `group_id_base.sunnah_hisn + (int) bab_id` (PHP `(int) '1.00'` is `1`), `source_category_id` = `(int) bab_id`, `source_key` = the `bab_id` string, `title` = the chapter title byte for byte, `origin` `sunnah_hisn`, `parent_id` null, `position` by ascending `(int) bab_id`. Emit only used chapters. An item whose chapter title is empty gets `group_id` null and warning `no_chapter`.

**Positions.** `dua_items.position` is a single running counter from 1, assigned in this order: (1) all `quran` kind items sorted by `(surah, verse_from, verse_to, word_from ?? 0, dua_key)`; (2) the `hadith` item; (3) HadeethEnc excerpts by id; (4) B items sorted by (index of their sub-category in file order, index of the first matching id inside that sub-category's `dua-ids`, then primary id); (5) hisn items by `(int) number`.

**Item ids** (`dua_items.id`) are assigned 1.. in the same order as positions, and every child row uses the same `item_id`.

**Aliases (`dua_key_aliases`).** For each row of `$quranMap` (the old `config('duas_quran_map')`) whose `status` is `reviewed` or `added`: old key = the map key; candidates = imported group-quran items whose span starts at the same `(surah, verse_from)`. If a candidate has the same key as the old key, no alias. Else pick: the candidate whose `verse_to` equals the old row's `to ?? from`; if none, the candidate with the lowest `(verse_to, word_from ?? 0)`. No candidate: no alias and a warning `alias_target_none` (entry = old key). Rows: `{old_key, new_key}`. Never an alias from or to a non-Quran key (the other old keys, `hadeethenc:<id>`, are unchanged).

**Topic links.** Resolve with `DuasTopicPolicy` as the old planner does. A `quran` target keeps its link when the target key is an imported key; otherwise it is mapped through the alias table (`old_key` to `new_key`) and kept when the mapped key is imported; otherwise it is dropped with warning `topic_target_missing` (entry = the key). Two links that end on the same `(target_kind, target_key)` keep the first and warn `topic_duplicate`. `hadith_chapter` targets pass through as in the old planner.

**Books.** Copy the old planner's `collection_books` block unchanged.

**Links** (`dua_links`): none (`[]`).

**Row shapes** are the columns of step 6 in the table order, with `imported_at` as `$importedAt->format('Y-m-d H:i:s.u')`.

## Tests (Pest)

Extend `tests/Support/DuasV2Fixture.php` (step 5) with: `duasV2PinHadeethEnc(string $dir, string $date, array $recordsByCategory): string` (writes `categories.json`, `list-<cat>-1.json`, `hadith-<id>.json`, `manifest.json` in the format of `duasImportPinnedSnapshot()` in `tests/Feature/Duas/DuasImportTest.php`, sets `duas.hadeethenc.snapshot_date` and `snapshot_sha256`, returns the directory); `duasV2WriteMasnunCategories(string $dir, array $categories, array $subCategories)` using the **real shapes** (`name,url,icon,meta` / `id,title,category,dua-ids`); `duasV2Sources(): void` inserting `content_sources` rows `masnun-dua` and `sunnahcom` as `granted` with `FIXTURE` text (the migration for the real rows is step 8; `RefreshDatabase` does not have them). All Arabic is the placeholder.

`tests/Unit/Duas/DuaKeysTest.php`: the key forms (whole verse keeps the old format, a range adds `-to`, words add `:w…`), uniqueness over the 12 start-sharing patterns (build 12 fixture span pairs).

`tests/Unit/Duas/DuaReferenceDisplayTest.php` (placeholder terms such as `GRADETERM`, never real grade words):
- no grade: returned unchanged; empty reference: null;
- grade present: the sentence containing a term is dropped, the first sentence is kept, no trailing separator;
- two terms, one in each of two sentences, and a reference of one sentence only that is a grade: null;
- empty term list with `hasGrade` true: null; a term that appears nowhere: null (cannot cut safely);
- a term inside a longer token is **not** matched (exact token only);
- the result never contains a term (loop over many generated references).

`tests/Feature/Duas/DuasAllowListImportTest.php` (`RefreshDatabase`, `Bus::fake()`, `Http::preventStrayRequests()`, flag on, pins set to the fixture hashes, a temp workspace from step 5; one `it()` per line):
1. a listed id ships and an unlisted id does not (a B file and a hisn row present in the sources but absent from the list produce no item).
2. `drop` and `duplicate` items are not imported; a `trim` item makes the report invalid.
3. Quran group item: one `dua_items` row (`kind quran`), one `dua_quran_spans` row with `verse_to` null for a single verse, words stored, `dua_sourced_texts` empty.
4. `render_as_quran` (B and hisn): kind `quran`, key `masnun:<n>` / `sunnah-hisn:<n>`, span row present, **no** `dua_sourced_texts` row and **no** `dua_hadith` row (extends the Quran-text guard: no text is stored for a Quran dua).
5. B whole text: `arabic` byte-equal to the source (the fixture contains U+200F and a double space), `text_en` equals the first paragraph only (fixture `FIXTURE meaning 1\n\nFIXTURE narration tail` stores only the first part), `reference` is the display string and `reference_raw` the raw one; refs stored with `candidate` and `candidate_renumber_pending` **even when the environment is production**.
6. B reference with grade and empty `grade_terms`: error `grade_terms_missing`, status invalid, nothing written; with terms set: display string has the grade sentence cut; a graded reference where no term is found: `reference` null and warning `reference_withheld`.
7. hisn whole: `arabic`, `text_en` from `english_translation`; markup in `english_translation`: `text_en` null and warning `english_markup`; an absent key: `text_en` null without a warning.
8. hisn excerpt and HadeethEnc excerpt: `arabic` = `ExcerptCutter::cut` (use a fixture with multi-byte placeholder text placed so that a byte-based cut would differ), `excerpt_sha256` stored, `text_en` null, HadeethEnc excerpt has a `dua_hadith` row with the same `item_id` and the item's key is `hadeethenc:<id>`.
9. stale items: a hisn item with a wrong `source_text_sha256` is not imported, `stale_skipped` = 1 and the id is in the report's issues; the rest imports.
10. HadeethEnc snapshot of another date than the pin (directory missing): all HadeethEnc items skipped, warning `hadeethenc_snapshot_unavailable`, others import; a snapshot whose pin does not match: error `snapshot_invalid`, nothing written.
11. whole-hadith item: kind `hadith`, one `dua_hadith` row, no sourced row.
12. groups: B groups use the **first** sub-category (file order) that contains any of the item's `masnun_ids`; an item in two sub-categories appears once; unused categories and sub-categories are not emitted; parents set; ids use the bases; hisn chapter groups by `(int) bab_id`; HadeethEnc groups emitted only when used.
13. positions and ids follow the documented order (assert the sequence of keys by position).
14. aliases: a map row `reviewed` whose span now has words gets an alias to the new key; one with an identical span has none; a `rejected` row has none; no candidate gives `alias_target_none`; the topic config target is remapped, an unmapped one is dropped with `topic_target_missing`.
15. idempotent: a second run returns `unchanged`, counts and ids equal; changing one allow-list entry changes the fingerprint.
16. production gates: with `app()->detectEnvironment(fn () => 'production')`: null allow-list pin gives error `pin_not_set`; a wrong pin gives `pin_mismatch`; null Masnun or hisn pin gives `masnun_pin_not_set` / `hisn_pin_not_set`; a mismatching Masnun manifest hash gives `masnun_pin_mismatch`; in every case no row is written and the report is `invalid`.
17. `masnun-dua` source row missing: error `source_missing`.
18. old path untouched: with `duas.allow_list.enabled` false the existing `DuasImportTest.php` suite passes unchanged.
19. report contains counts and ids only: `json_encode($report->toReport())` does not contain the placeholder Arabic string or `FIXTURE meaning`.
20. dry-run (`dryRun: true`) writes nothing and returns `valid` with the same counts.

Existing tests that must stay green: `tests/Feature/Duas/*`, `tests/Feature/Content/PackBuilderDuasTest.php`, `tests/Unit/Content/PackSchemaDuasTest.php`.

## Gates

```bash
cd apps/api
vendor/bin/pest tests/Unit/Duas tests/Feature/Duas
composer qa                       # pint --test, phpstan analyse (level 8), pest --parallel
php artisan duas:import --dry-run --local   # only with duas.allow_list.enabled=true set via a temporary local config override; print the report counts and issue codes, never text
```

MySQL running; one Pest process at a time. No contract regeneration (no endpoint changes).

## Do not

- Do not store Quran text in any dua table; `render_as_quran` and group-quran items carry spans only.
- Do not trim, normalise, re-encode or hand-edit source text; the only normalised column is `text_search`.
- Do not store the English hadith, the Masnun `hadith`, `benefits`, `when_to_recite`, `how_to_perform`, `faq`, `audio`, `title` or `introduction` fields, or a HadeethEnc `grade`/`explanation` outside the existing `dua_hadith` row.
- Do not give English to Quran items, `render_as_quran` items, excerpt items, or HadeethEnc items.
- Do not use number matching to create hadith links; refs are stored exactly as listed, status as listed.
- Do not set any pin in config, do not enable `duas.allow_list.enabled` by default, do not insert `content_sources` rows (step 8), do not build or publish a production pack.
- Do not delete the old planner or its tests.
- Do not use byte functions on source text; code-point offsets use `mb_*`.

## Out of scope

Source rows and credits (step 8), frames (step 9), app screens, alias resolution on the device, favourites, search, English display toggle (step 10), release (step 11).

## Open questions for the developer (do not decide; list them in your report)

1. **Grade terms.** The closed list of grade words (config `duas.reference.grade_terms`) is not written by an agent. The 215 graded references have the shape `<source> (<number>). <grader>: <grade>`; the display function cuts every sentence that contains a listed term, so the list must contain the grade words, exact tokens as they appear. Until it is filled, the import fails (`grade_terms_missing`). The developer or the orchestrator must supply and approve the list.
2. **English with markup (4 hisn rows).** Rows whose translation contains markup (3 `<sup>`, 1 nested span) get no English by default. Alternative: strip the tags and keep the text (the footnote marker digits would join the text).
3. **HadeethEnc date.** Allow-list hashes come from the 2026-12-01 copy; the production pin is 2026-11-03 and only the 12-01 copy exists locally. Locally, 0 of 67 HadeethEnc items import until the developer re-pins `duas.hadeethenc.snapshot_date`/`snapshot_sha256` to the 12-01 snapshot (or supplies the 11-03 files). On the server the pinned snapshot decides: an item whose text changed between dates is reported stale and skipped.
4. **Three stale hisn items** (`h-4`, `h-177`, `h-203`) are skipped because their pinned hash does not match the extract (CR characters). Possible step 3 extract issue. Until resolved, 3 of 247 hisn duas do not ship.
5. **Same verse twice.** 10 of the 22 `render_as_quran` items equal a span already in the Quran group; both are imported (two items, different keys). Alternative: import only one.
6. **Quran key rule and aliases.** `quran:<s>:<v>` plus `-<to>` and `:w<from>-<to>` suffixes (collision-free, verified on the file), and an alias from each old key to the best new span (identical range, else lowest `(verse_to, word_from)`). The ADR says «same start keeps the old key»; 12 spans share a start, so only one of them can. Confirm the tie-break.
7. **Topic and favourite remaps** cover Quran keys only. A saved favourite whose item is dropped is skipped silently on the device (existing behaviour); a one-time notice is the developer's call.
8. **`render_as_quran` items appear under the Quran category** (their `group_id` is null), not under their Masnun sub-category.
9. **Flag.** `duas.allow_list.enabled` stays false until the developer pins the allow-list and approves the first dry-run report; flipping it is a config commit.

## Addendum (orchestrator, 1 Dec 2026), binding

1. **Hisn hashes fixed.** h-4, h-177 and h-203 had CRs in the source. Their allow-list hashes are now recomputed on the full extract, so they are no longer stale.
2. **Quran-only Hisn items.** h-4 (3:190–200), h-71 (2:255; its instruction span is not imported) and h-101 (2:285–286) now carry `render_as_quran` without a word range: whole verses. The basis is in `render_as_quran_basis`.
3. **Quran quotes inside a dua (non-negotiable 1).** Kept Hisn items h-50, h-74 (only if its excerpt range contains one), h-75, h-206 and h-207 contain `﴿…﴾` Quran quotes.
   - Import these the way Azkar does: as segments, `text` segments byte-exact from the source and `quran` segments resolved to a verse span (+ word range). The `quran` segments are rendered from `content.db`, never from Hisn's spelling.
   - Reuse the Azkar matcher. Grep `app/Domains/Azkar` for its Quran segment matcher and the `azkar_segments` shape `kind, text_ar, quran_surah, quran_verse_from, quran_verse_to, word_from, word_to`.
   - If a quote doesn't resolve to exactly one span, the item is not imported and is listed.
   - Apply the same check to every B item: if any `﴿` appears, handle it the same way.
   - Add a nullable `dua_sourced_segments` table, or reuse the Azkar segment shape for Duas (say which in the PR), in step 6's terms.
4. **Hisn markup (closed list, `hisn-markup-v1`).** Kept Hisn texts contain:
   - `<span class="hisn_arabic_instructions">…</span>` (12 items): moved to a separate nullable `instruction_ar` field, not shown as dua text;
   - `<br>` / `<br/>` (10): each becomes "\n";
   - `<p>` / `</p>` (6): a paragraph break "\n", with leading and trailing breaks trimmed.

   Nothing else is transformed. Any other tag fails the import of that item and lists it. Store the raw source (hash-checked) plus the derived display text, and test each rule with placeholders.
5. **Grade removal in references (decision 3). It is a closed rule, not a word list.** Many references cite book titles that contain «صحيح» (صحيح مسلم، صحيح الجامع، السلسلة الصحيحة، صحيح الترغيب، صحيح المسند، صحيح الموارد), and those must stay.
   - Remove only a sentence matching `^(\[\d+\]\s*)?(صحيح|حسن|ضعيف|صحيح لغيره|حسن لغيره|صحيح موقوف|سنده حسن|سنده صحيح|إسناده صحيح|إسناده حسن)\s*(\((الألباني|ابن حجر|السيوطي|ابن باز|شعيب الأرناؤوط)\)|الألباني)?\s*\.?$` (after splitting on «.» and line breaks).
   - Inline tails stay as received, for example «… وإسناده صحيح.» inside a longer sentence. List them in the import report.
   - Config `duas.reference.grade_pattern`. Approved by the developer, 1 Dec 2026.
6. **HadeethEnc date.** Allow-list hashes come from the 2026-12-01 copy. Re-pinned by the developer, 1 Dec 2026: `snapshot_date` 2026-12-01, sha256 `5002b827438f47b2bc2397fd33c5cdec7a4dfef7fe605506098dc7c25421d0fd` (done in config).
7. **Hisn English.** The developer's dump is now at `~/Downloads/HadithTable.sql.gz`. The scratch copy has the same SHA-256 as the extract source.

8. **Grade rule widened (orchestrator, 1 Dec 2026), within the developer's decision to remove grades and keep book titles.**
   - Any grade form: «صحيح/حسن/ضعيف/موقوف» plus «صحيح/حسن/لغيره/موقوف/مقطوع/الإسناد», or «سنده/إسناده …».
   - The grader can be any bracketed name, or a bare name. A bare name is matched only in a phrase without digits or colons, so numbered book references never match.
   - References are split on «.», line breaks and «،».
   - Result: 191 of 308 references are cut, and no book title is lost (checked). b-32 and b-677 keep a grade written inside a longer sentence.
9. **Quote spans (orchestrator, 1 Dec 2026).** h-50, h-206 and h-207 carry reviewed `quote_spans`, partial verses with Tanzil word numbers. The builder uses them instead of the Azkar matcher, which can't do partial verses. All 831 items now import.
