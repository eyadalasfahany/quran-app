# Duas v2, step 5: allow-list loader and validator

Plan: `docs/plans/duas-v2.md`. ADR: `docs/adr/0105-duas-v2-reviewed-allow-list.md`, «Developer decisions, 1 Dec 2026» (binding). For a Haiku implementer. Read `.claude/agent-rules.md`, `CLAUDE.md` and `apps/api/CLAUDE.md` first.

**Hard rules.** Write no dua, hadith, Quran or grade text, not in code, tests, docs, comments or reports (counts, ids and codes only). Test fixtures use the placeholders below. Do not commit, push or add a dependency. Do not edit `allow-list.json`, `sunnah-hisn.json` or anything under `design/`. Do not touch Azkar.

## Goal

A command `duas:v2-validate` that reads `apps/api/database/data/duas-v2/allow-list.json` and says, per item, whether it can be shipped, using only ids, spans, offsets and hashes. It writes nothing to the database. Step 7 (importer) reuses the loader, the excerpt cutter and the validator from this step.

## What exists (checked)

- Allow-list file: `apps/api/database/data/duas-v2/allow-list.json` (uncommitted). Top keys: `schema` (`"duas-v2-review/1"`), `reviewed`, `rule`, `sources`, `items` (886), `second_review`, `edge_trim_closed_list`, `hadeethenc_review`. Every item has `id` (unique), `group` (`quran`|`b`|`hisn`|`hadeethenc`), `decision` (`keep`|`drop`|`duplicate`; `trim` never appears and must stay an error), `decided_by`. Counts today: quran 192 keep + 3 duplicate; b 325 keep; hisn 247 keep + 19 drop; hadeethenc 67 keep + 33 drop.
- Per group (all other keys are optional extras: `note`, `second_review`, `narration_flag`, `note_by_developer`, `snapshot`; ignore unknown keys but see the forbidden-key rule below):
  - `quran`: `quran{surah,verse_from,verse_to,word_from?,word_to?}`, `masnun_ids?`, `duplicate_of?` (only on `duplicate`).
  - `b`: `masnun_ids` (list of ints, first one is the primary), `source_file` (`translation/ar/dua_<n>.json`, n equals the number in the id `b-<n>`), `source_text_sha256`, `refs[{collection,number,status}]` (status `candidate` or `candidate_renumber_pending`), `reference_has_grade` (bool), `render_as_quran?` (a span, same shape as `quran`), `narration_approved_whole?`.
  - `hisn`: `sunnah_hisn_number` (string), `source_text_sha256`, `render_as_quran?`, `excerpt?` = `{word_from, word_to, char_from, char_to, excerpt_sha256, edge_trim}` (hisn shape), `narration_approved_whole?`.
  - `hadeethenc`: `hadeethenc_id` (int), `snapshot` (`"2026-12-01"`), `source_text_sha256`, `excerpt?` = `{segments:[{char_from,char_to}], joiner, excerpt_sha256, edge_trim}` (hadeethenc shape; `joiner` is null or the two characters comma-space of the review, taken from the file), `whole_hadith?` (true on one item only).
- Source readers that exist now (written by steps 2 and 3, uncommitted). **Check the names in the tree first; if a name differs, use the actual one.**
  - `App\Domains\Duas\Sources\MasnunSnapshotReader`: `exists(int $id): bool`, `arabicText(int $id): string`, `sourceTextSha256(int $id): string` (sha256 of the Arabic field as UTF-8 bytes), `directory(): string`.
  - Sunnah hisn extract: `config('duas.sunnah_hisn.output')` (the JSON file `apps/api/database/data/duas-v2/sunnah-hisn.json`; keys `source`, `dump_completed`, `rows[]`; a row has `hadith_number` (string), `book_number`, `bab_id`, `arabic_bab_name`, `arabic_text`, `arabic_urn`). Step 3 has no reader class; this step adds one (below). If `SunnahHisnExtractor` is still being edited by another agent, do not touch it.
  - HadeethEnc snapshot files: `SourceCache::path('duas/hadeethenc/<date>')` (`App\Support\Storage\SourceCache`) holds `hadith-<id>.json`; the allow-list hash is the sha256 of the record's `hadeeth` field. Config today: `duas.hadeethenc.snapshot_date` = `2026-11-03` (production pin). A local review copy exists for `2026-12-01` only.
  - Quran bounds: `App\Support\QuranText\ChapterVerseCounts::forChapter(int): int` (throws `InvalidArgumentException` outside 1..114). Word bounds: see «Word numbering» below.
  - `App\Domains\Duas\Exceptions\DuasSourceException` exists. This step adds `DuasAllowListException` beside it.
- Architecture tests (`apps/api/tests/Unit/ArchitectureTest.php`): classes in a namespace `App\Domains\*\Data` must extend `Spatie\LaravelData\Data`, so **do not** put these classes in a `Data` folder. Use `App\Domains\Duas\AllowList\`. Every file `declare(strict_types=1)`.

## Facts the implementer must get right

1. **Offsets are Unicode code points, end exclusive.** Cut with `mb_substr($text, $from, $to - $from, 'UTF-8')` and measure with `mb_strlen($text, 'UTF-8')`. Never `substr`/`strlen`. A range is valid when `0 <= from < to <= mb_strlen`.
2. **Two different joins.** The excerpt hash is `hash('sha256', implode("\0", $runs))` (the NUL byte, `"\0"`), where `$runs` are the byte-exact cuts in order. The text that is stored and shown is `implode($joiner ?? '', $runs)`. `edge_trim` only records how the offsets were chosen; never trim or apply it again; cut exactly.
3. **Normalise the two excerpt shapes in code, not in the file.** The loader turns the hisn shape `{char_from, char_to, excerpt_sha256, edge_trim, word_from, word_to}` into the same `Excerpt` value object as the hadeethenc shape: `segments = [[char_from, char_to]]`, `joiner = null`, same `excerpt_sha256` (a single run joined by NUL is the run). `word_from`/`word_to` of the hisn shape are ignored (information only). Do not rewrite `allow-list.json`: the developer pins its bytes.
4. **`source_text_sha256` has two meanings in the repo.** In the allow-list it is the sha256 of the source field (`arabic` of a Masnun file, `arabic_text` of a hisn row, `hadeeth` of a HadeethEnc record). The existing column `dua_hadith.source_text_sha256` is the sha256 of the whole JSON record. Never compare the two.
5. **Stale is a warning, not an error.** A keep item whose source hash (or excerpt hash) does not match the current source is `stale`: warn, count, and list the id. Today 3 hisn items (`h-4`, `h-177`, `h-203`; the source text contains CR characters) do not match their pinned hash; the validator must report exactly these as stale on the committed files, and must not try to «fix» the hash (see open question 1).
6. **Word numbering.** The allow-list's `word_from`/`word_to` count whitespace-separated words of the Tanzil simple text (`packages/quran-text-check/data/tanzil-quran-simple-1.1.txt`, lines `surah|ayah|text`), checked on 170 ranged spans with zero violations. They do **not** match `App\Support\QuranText\QuranWordMap` (78 of them exceed its counts). For the word-bounds check use a small new class `App\Domains\Duas\AllowList\TanzilWordCounts` with `count(int $surah, int $ayah): ?int` that reads the Tanzil simple file once (path from `App\Support\QuranText\TanzilReader::simplePath()`), splits each verse text on whitespace (`preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY)`) and counts. It never returns or stores text. Do not use `QuranWordMap`. See open question 2.

## Files to create

All under `apps/api/`.

| Path | Content |
| --- | --- |
| `app/Domains/Duas/Exceptions/DuasAllowListException.php` | `final class DuasAllowListException extends RuntimeException {}` (same style as `DuasSourceException`). |
| `app/Domains/Duas/AllowList/AllowListGroup.php` | string-backed enum: `Quran = 'quran'`, `Masnun = 'b'`, `Hisn = 'hisn'`, `HadeethEnc = 'hadeethenc'`. |
| `app/Domains/Duas/AllowList/AllowListDecision.php` | string-backed enum: `Keep = 'keep'`, `Drop = 'drop'`, `Duplicate = 'duplicate'`, `Trim = 'trim'`. |
| `app/Domains/Duas/AllowList/QuranSpan.php` | `final readonly class QuranSpan { public function __construct(public int $surah, public int $verseFrom, public int $verseTo, public ?int $wordFrom = null, public ?int $wordTo = null) {} public function hasWords(): bool; public function sameAs(QuranSpan $other): bool; }`. `fromArray(array $raw): self` is a static factory that throws `DuasAllowListException` on a missing or non-int field; `verse_to` missing means `verse_from`. |
| `app/Domains/Duas/AllowList/AllowListRef.php` | `final readonly class AllowListRef { public function __construct(public string $collection, public string $number, public string $status) {} }`. |
| `app/Domains/Duas/AllowList/Excerpt.php` | `final readonly class Excerpt { /** @param list<array{0:int,1:int}> $segments */ public function __construct(public array $segments, public ?string $joiner, public string $sha256, public string $edgeTrim) {} public static function fromArray(array $raw): self; }`. `fromArray` accepts both shapes (fact 3) and throws `DuasAllowListException` on any other shape. |
| `app/Domains/Duas/AllowList/ExcerptCutter.php` | Pure, static. `runs(string $sourceText, Excerpt $excerpt): list<string>` (fact 1; throws `DuasAllowListException` on an out-of-bounds, empty, unordered or overlapping segment: each segment must start at or after the previous one's end). `hash(array $runs): string` (fact 2). `text(array $runs, ?string $joiner): string`. `cut(string $sourceText, Excerpt $excerpt): string` = `text(runs(...), joiner)`. `matches(string $sourceText, Excerpt $excerpt): bool` = `hash_equals($excerpt->sha256, hash(runs(...)))`. |
| `app/Domains/Duas/AllowList/AllowListItem.php` | `final readonly class AllowListItem` with: `string $id`, `AllowListGroup $group`, `AllowListDecision $decision`, `string $decidedBy`, `list<int> $masnunIds`, `?string $sourceFile`, `?string $sourceTextSha256`, `list<AllowListRef> $refs`, `bool $referenceHasGrade`, `?string $sunnahHisnNumber`, `?int $hadeethencId`, `?string $snapshot`, `bool $wholeHadith`, `bool $narrationApprovedWhole`, `?QuranSpan $quran`, `?QuranSpan $renderAsQuran`, `?Excerpt $excerpt`, `?string $duplicateOf`. Method `masnunPrimaryId(): ?int` (the number in `source_file`). Method `isKeep(): bool`. |
| `app/Domains/Duas/AllowList/AllowList.php` | `final readonly class AllowList { /** @param list<AllowListItem> $items */ public function __construct(public string $schema, public string $reviewed, public array $items, public string $sha256) {} public function keep(): array; public function byId(string $id): ?AllowListItem; }`. `sha256` is the hash of the file bytes. |
| `app/Domains/Duas/AllowList/AllowListLoader.php` | `public function load(?string $path = null): AllowList`. Default path `config('duas.allow_list.path')`. Throws `DuasAllowListException` for: file missing, invalid JSON, a forbidden key (see validator), wrong top-level shape. It does **not** check the pin (the validator and the importer do). |
| `app/Domains/Duas/AllowList/AllowListIssue.php` | `final readonly class AllowListIssue { public function __construct(public string $severity, public string $code, public ?string $id) {} }` with constants `ERROR = 'error'`, `WARNING = 'warning'`. |
| `app/Domains/Duas/AllowList/AllowListReport.php` | `final readonly class AllowListReport { /** @param list<AllowListIssue> $issues @param array<string,int> $counts */ public function __construct(public array $issues, public array $counts, public string $sha256) {} errors(): array; warnings(): array; staleIds(): list<string>; passed(): bool /* no errors */ }`. `counts` keys: `items`, `keep`, `drop`, `duplicate`, then `<group>.keep` for each group, `stale`, `quran_spans_with_words`, `render_as_quran`, `excerpts`. |
| `app/Domains/Duas/AllowList/AllowListValidator.php` | See «Validator rules». `public function validate(AllowList $list, ?string $hadeethencDate = null): AllowListReport`. |
| `app/Domains/Duas/AllowList/TanzilWordCounts.php` | Fact 6. |
| `app/Domains/Duas/Sources/SunnahHisnReader.php` | `final class SunnahHisnReader { public function __construct(?string $path = null) /* default config('duas.sunnah_hisn.output') */; public function has(string $number): bool; public function arabicText(string $number): string /* '' when null in source */; public function sourceTextSha256(string $number): string; public function fileSha256(): string; }`. Reads the file once, indexes rows by `hadith_number`. Throws `DuasSourceException` when the file is missing or not valid JSON. |
| `app/Domains/Duas/AllowList/HadeethEncTexts.php` | `final class HadeethEncTexts { public function __construct(private readonly string $directory) {} public function exists(): bool; public function has(int $id): bool; public function hadeeth(int $id): string; public function sha256(int $id): string; }`. Reads `<directory>/hadith-<id>.json` (strip a leading UTF-8 BOM before `json_decode`, as `HadeethEncSnapshot` does), returns the `hadeeth` field as stored. No manifest or pin check here (the importer's `HadeethEncSnapshot::load` does that). |
| `app/Domains/Duas/Console/ValidateAllowListCommand.php` | Signature `duas:v2-validate {--path= : allow-list file (default config duas.allow_list.path)} {--hadeethenc-date= : HadeethEnc snapshot date to check against (default config duas.hadeethenc.snapshot_date)} {--json : print the report as JSON}`. Prints the counts table, then one line per issue as `<severity> <code> <id>`; exit `SUCCESS` when `passed()`, else `FAILURE`. Never prints source text. |
| `tests/Support/DuasV2Fixture.php` | Helper functions that build a tiny world in a temp dir (`sys_get_temp_dir().'/duas-v2-'.bin2hex(random_bytes(4))`): see «Fixtures». Step 7 extends it. |
| `tests/Unit/Duas/ExcerptCutterTest.php` | See «Tests». |
| `tests/Feature/Duas/AllowListValidatorTest.php` | See «Tests». |

Edit:

- `config/duas.php`: add

```php
    'allow_list' => [
        'path' => base_path('database/data/duas-v2/allow-list.json'),
        // SHA-256 of the committed file. Null until the developer pins it (open question 3). Production fails on null.
        'sha256' => null,
        // Step 7 turns this on when the developer pins the file. While false the importer keeps its old behaviour.
        'enabled' => false,
    ],
```

- `app/Domains/Duas/DuasServiceProvider.php`: add `ValidateAllowListCommand::class` to `$this->commands([...])`.

## Validator rules

`validate()` first checks the pin: `config('duas.allow_list.sha256')`.
- Pin null: warning `pin_not_set`; in production (`app()->isProduction()`) it is an **error** `pin_not_set`.
- Pin set and `!hash_equals($pin, $list->sha256)`: error `pin_mismatch`.

Then structural checks over **all** items (errors):

| Code | When |
| --- | --- |
| `schema_mismatch` | `schema !== 'duas-v2-review/1'` (reported with id null). |
| `duplicate_id` | two items share an `id`. |
| `decision_trim` | any item with decision `trim` (the plan says none may be left). |
| `duplicate_target_invalid` | a `duplicate` item whose `duplicate_of` is missing, is not a `keep` item, or has a different span (`QuranSpan::sameAs`). |
| `span_duplicate` | two `keep` items of group quran with the same span. |

The loader rejects a file that contains any of these keys at any depth (a text field is never allowed): `arabic`, `arabic_text`, `text`, `text_ar`, `text_en`, `english`, `english_text`, `translation`, `hadeeth`, `content`. It throws `DuasAllowListException` with message `forbidden key [<key>] at item <id>` (id and key name only). (`note` and `note_by_developer` are allowed: the fields exist today and hold the developer's free text; never print them.)

Per `keep` item (skip `drop` and `duplicate` for content checks):

- **Quran** (`quran` of a quran item, and `renderAsQuran` of any item): surah 1..114; `1 <= verseFrom <= verseTo <= ChapterVerseCounts::forChapter(surah)`; `wordFrom` and `wordTo` both set or both null; when set, `1 <= wordFrom <= TanzilWordCounts::count(surah, verseFrom)`, `1 <= wordTo <= TanzilWordCounts::count(surah, verseTo)`, and `wordFrom <= wordTo` when `verseFrom === verseTo`. Codes: `span_out_of_range`, `words_incomplete`, `words_out_of_range`. A quran-group keep item without `quran` is `missing_field:quran`.
- **B**: `source_file` matches `#^translation/ar/dua_(\d+)\.json$#` and its number equals the number in the id (`b-<n>`) (`source_file_invalid`); `masnunIds` non-empty and `masnunIds[0]` equals that number (`masnun_ids_invalid`); every id of `masnunIds` passes `MasnunSnapshotReader::exists()` (`source_missing`); `arabicText(primary) !== ''` (`source_empty`); `sourceTextSha256` is 64 lowercase hex (`bad_hash_format`); if it differs from `MasnunSnapshotReader::sourceTextSha256(primary)` then **warning** `stale` (id listed). Each ref: collection matches `/^[a-z0-9]+$/`, number matches `/^[0-9A-Za-z.\-]+$/`, status is one of `candidate`, `candidate_renumber_pending`, `reviewed` (`ref_invalid`). `excerpt` is not allowed on B (`excerpt_not_allowed`).
- **Hisn**: `SunnahHisnReader::has(number)` (`source_missing`); hash format; hash vs `SunnahHisnReader::sourceTextSha256` mismatch is **warning** `stale`. With an excerpt: every segment inside `mb_strlen(arabicText)` (`excerpt_out_of_range`, via `ExcerptCutter::runs`, which throws `DuasAllowListException`: catch it), `edgeTrim === 'closed-list-v1'` (`edge_trim_unknown`), and if the source hash matched, `ExcerptCutter::matches()` must be true else **error** `excerpt_hash_mismatch`; if the source hash was already stale, a failing excerpt hash is only a warning `stale_excerpt`. A hisn item with both `excerpt` and `renderAsQuran` is an error `excerpt_and_quran`.
- **HadeethEnc**: directory `SourceCache::path('duas/hadeethenc/'.$date)` where `$date` is the `--hadeethenc-date` option or `config('duas.hadeethenc.snapshot_date')`.
  - directory missing: one warning `hadeethenc_snapshot_unavailable` (id null) and all HadeethEnc items are counted `stale` (list each id as a `stale` warning); no further HadeethEnc checks.
  - `hadeethencId` set and id matches `he-<id>` (`id_mismatch`); `HadeethEncTexts::has(id)` else error `source_missing`.
  - a keep item must have exactly one of `excerpt` or `wholeHadith` (`excerpt_or_whole_required`).
  - the item's `snapshot` is informational. If the source hash mismatches the text found in the directory, warning `stale` (this is the normal case when validating against a snapshot of another date: warn, never fail).
  - excerpt: segments ordered and inside `mb_strlen(hadeeth)`; `edgeTrim === 'closed-list-v1'`; `ExcerptCutter::matches()`; when the source hash matched, a mismatch is error `excerpt_hash_mismatch`, otherwise warning `stale_excerpt`.
- A keep item with no source reference at all for its group is `missing_field:<name>` (for example `sunnah_hisn_number`, `hadeethenc_id`, `source_file`).

`counts.stale` is the number of distinct ids with a `stale` or `stale_excerpt` warning.

## Fixtures (`tests/Support/DuasV2Fixture.php`, placeholders only)

Use `require_once __DIR__.'/../../Support/DuasV2Fixture.php';` as the existing tests do with `Mp3QuranTestManifest.php`. Functions (all names start with `duasV2`):

- `duasV2Workspace(): string` creates the temp dir and points config at it: `duas.masnun.storage_root` = `<dir>/masnun`, `duas.sunnah_hisn.output` = `<dir>/sunnah-hisn.json`, `content_sources.cache_root` = `<dir>/sources`, `duas.hadeethenc.snapshot_date` = `2026-11-03`, `duas.allow_list.path` = `<dir>/allow-list.json`, `duas.allow_list.sha256` = null. The test's `afterEach` deletes the dir.
- `duasV2WriteMasnun(string $dir, int $id, string $arabic, string $reference = '', ?string $english = null): void` writes `<dir>/masnun/<commit>/translation/ar/dua_<id>.json` (`id`, `arabic`, `reference`) using `config('duas.masnun.commit')`, and `translation/en/dua_<id>.json` (`id`, `translation`) when `$english` is not null.
- `duasV2WriteHisn(string $dir, array $rows): void` writes the extract shape (`source`, `dump_completed`, `rows[]` with the six row keys).
- `duasV2WriteHadeethEnc(string $dir, string $date, array $records): void` writes `hadith-<id>.json` files under `<dir>/sources/duas/hadeethenc/<date>/`.
- `duasV2Item(array $overrides): array` returns a valid keep item per group.
- Placeholder texts (use these, never real text): Arabic `نص تجريبي ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ — ليس دعاءً`, English `FIXTURE meaning 1`, reference `FIXTURE reference 1`.

## Tests (Pest; each failure mode has its own test)

`tests/Unit/Duas/ExcerptCutterTest.php` (no database; do not add `uses(RefreshDatabase::class)`):
1. Cuts by code point: with `$text = 'ab'.<3 Arabic placeholder letters>.'cd'` and segment `[2,5]`, `ExcerptCutter::cut` returns exactly the 3 Arabic letters, and a comment-free assertion that `substr($text, 2, 3)` differs from it (this proves `mb_substr` is used).
2. End is exclusive: segment `[0,2]` of `'abcd'` gives `'ab'`.
3. Two segments with joiner: runs joined by the joiner in `text()`, and by NUL in `hash()` (assert `hash()` equals `hash('sha256', "r1\0r2")` and `text()` equals `r1.<joiner>.r2`).
4. Single segment with `joiner = null`: `hash` equals `hash('sha256', $run)`.
5. Out of bounds (`to > mb_strlen`), empty (`from == to`), overlapping and unordered segments each throw `DuasAllowListException`.
6. `Excerpt::fromArray` accepts the hisn shape and the hadeethenc shape and gives equal objects for the same run; rejects an unknown shape.

`tests/Feature/Duas/AllowListValidatorTest.php` (no network: `Http::preventStrayRequests()`): build the fixture world, write a small allow-list file, load it with `AllowListLoader`, validate. One test for each of: a fully valid file passes with zero errors; `pin_mismatch`; `pin_not_set` is a warning outside production and an error when `app()->detectEnvironment(fn () => 'production')`; `schema_mismatch`; `duplicate_id`; `decision_trim`; `duplicate_target_invalid`; `span_duplicate`; each `span_out_of_range` / `words_incomplete` / `words_out_of_range` (fixture the Tanzil path through `config`? No: `TanzilWordCounts` takes an optional constructor argument `?string $path`; tests pass a temp file of placeholder lines `1|1|a b c`); B `source_missing`, `source_file_invalid`, `ref_invalid`, `stale` (warning, `passed()` still true, id in `staleIds()`); hisn `stale` and `excerpt_hash_mismatch` and `stale_excerpt`; HadeethEnc date directory missing gives `hadeethenc_snapshot_unavailable` warning and `passed()` true; HadeethEnc hash mismatch is a warning; `excerpt_or_whole_required`; loader rejects a forbidden key and an unreadable file; the command exits 0 on a valid file and 1 on an invalid one and its output contains no fixture text (assert the output does not contain the placeholder Arabic string).

Also a test that runs the loader and validator on the **committed** `allow-list.json` with `--hadeethenc-date=2026-12-01` only if the local review copy exists (`it()->skip(! is_dir(...))`): expect `passed()` true, `counts.keep` = 831, `counts['b.keep']` = 325, `counts['hisn.keep']` = 247, `counts['quran.keep']` = 192, `counts['hadeethenc.keep']` = 67, `staleIds()` equal to `['h-4','h-177','h-203']`, and `ExcerptCutter` verified 72 excerpts (6 hisn, 66 hadeethenc). This test needs the local sources: if the Masnun snapshot or the hisn file is missing it must skip, not fail.

## Gates

```bash
cd apps/api
vendor/bin/pest tests/Unit/Duas tests/Feature/Duas/AllowListValidatorTest.php
composer qa          # pint --test, phpstan analyse (level 8), pest --parallel
php artisan duas:v2-validate --hadeethenc-date=2026-12-01   # report the printed counts and stale ids back, no text
```

MySQL must be running (`brew services start mysql`). Run Pest once at a time.

## Do not

- Do not rewrite, reformat or «fix» `allow-list.json` or `sunnah-hisn.json`. Report problems; do not edit data.
- Do not use `substr`, `strlen` or `str_*` byte functions on source text; do not trim, normalise or re-encode source text.
- Do not store, log or print source text (not even in exception messages). Ids and codes only.
- Do not call the network, the QF API or the Sunnah.com API.
- Do not change the pins `duas.masnun.manifest_sha256` or `duas.sunnah_hisn.sha256` or set `duas.allow_list.sha256`: the developer pins.
- Do not write to any database table in this step.

## Out of scope

Schema (step 6), importer and key rules (step 7), source rows and credits (step 8), any app change.

## Open questions for the developer (do not decide; list them in your report)

1. **Three hisn items are stale already** (`h-4`, `h-177`, `h-203`): their source text contains CR characters and no normalisation (strip, CRLF to LF, CR to LF, CR removed, whitespace collapse) reproduces the pinned hash. It may be a step 3 extract difference (how the dump's line endings were read). Until it is resolved they are reported stale and step 7 will not import them (ADR 0105 §1.4 says a stale item keeps shipping its approved snapshot text, but no snapshot text is stored anywhere).
2. **Word numbering.** The allow-list counts whitespace words of the Tanzil simple text. `QuranWordMap` (resources/quran/word-map.json) and ADR 0093 (`words.position` in `content.db`) count differently (for example 50 against 58 words in one verse). Before the app renders a word range (step 10) someone must define the mapping between the two numberings.
3. **Pins.** `duas.allow_list.sha256`, `duas.masnun.manifest_sha256` and `duas.sunnah_hisn.sha256` are null today. Production must fail on a null pin; the developer sets them after reviewing the final files.
4. **HadeethEnc date.** Allow-list hashes were made on the 2026-12-01 review copy, the production pin is 2026-11-03. Validating against the pinned date reports a hash mismatch as `stale` only when the text differs.
