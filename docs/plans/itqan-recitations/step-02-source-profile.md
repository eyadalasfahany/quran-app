# Step 2: generalise the source profile (API) — Itqan as the third reciter source

Plan: `docs/plans/itqan-recitations.md` (wave 1, step 2). ADR: `docs/adr/0124-itqan-recitations-hosted-on-r2.md` (decisions 11, 14, 15). Brief written 18 Dec 2026. Read `.claude/agent-rules.md`, `apps/api/CLAUDE.md`, `.ai/rules/{index,domains,enums,migrations,models}.md` first. Do not commit. Do not add dependencies. Backend only: no endpoint, no pack change, no app change, no OpenAPI regeneration.

## Goal

`itqan:import` imports a committed `apps/api/resources/itqan/manifest.json` (written by step 3) into the same tables as MP3Quran and Way2Quran, through the same `Mp3QuranImporter`, with:
- content source `itqan`; file id `1_500_000_000 + recitation_id*1000 + surah`; key prefix `audio/itqan/`;
- `recitations.qirat` and the new `recitations.riwayah_key` taken from the manifest's riwayah (no longer the constant «Hafs»);
- hidden (resource inactive) unless the recitation id is in `quran.itqan_released_recitations`, and hidden as a duplicate when listed in `quran.itqan_duplicates`.

Every existing MP3Quran and Way2Quran test must pass **unchanged** (no edit to any existing test file). If one fails, stop and report; do not edit it.

## Existing code to reuse (paths checked 18 Dec 2026)

- `apps/api/app/Domains/Content/Mp3Quran/ReciterSource.php` (profile; `mp3quran()`, `way2quran()`; constructor has `releasedConfig` last and optional).
- `.../Mp3Quran/Mp3QuranFileId.php` (`for(int $moshafId, int $surah, ?ReciterSource $source)`).
- `.../Mp3Quran/Mp3QuranManifest.php` (line 109 checks the riwayah with `in_array($riwayah, config($this->source->riwayahConfig))`).
- `.../Services/Mp3QuranImporter.php` (`QIRAT` const lines 33, 158, 324; `hiddenReason` lines 226-237; `fingerprint` lines 304-327; `writeMoshaf` upsert lines 154-160).
- `.../Console/ImportWay2QuranCommand.php` (copy it), `.../Console/SetupRecitationsCommand.php`, `.../ContentServiceProvider.php` (line 101 lists the commands), `apps/api/docker/start-web.sh` (lines 70-80 Way2Quran block), `apps/api/config/quran.php` (lines 100-135).
- `database/migrations/2026_11_07_100001_insert_way2quran_content_source.php` (copy for the `itqan` source row).
- Models/repos: `Models/Recitation.php` (`#[Fillable]` list), `Repositories/Contracts/RecitationRepository.php` (array shape of `upsertForResource`).
- Test helpers to copy: `apps/api/tests/Support/Way2QuranTestManifest.php`, `tests/Feature/Content/Way2QuranImportTest.php`, `tests/Feature/Content/Way2QuranSourceMigrationTest.php`, `tests/Unit/Content/ReciterSourceTest.php`.

## Decisions taken in this brief (flagged to the developer in the report; change only if he says so)

1. `recitations.riwayah_key` is `varchar(16) null default 'hafs'`. The default means rows created by QF sync (`ChapterRecitationsHandler`, which does not know the column) are `hafs` without touching the handler. A later reader treats null as `hafs`.
2. `recitations.qirat` for Itqan is the **English display name from a config map** (`Hafs`, later `Warsh`, `Qalun`, `Shu'bah`, `al-Duri`), the same style as the existing «Hafs», not Itqan's Arabic text.
3. The riwayah allow-list becomes a map in `quran.itqan_riwayat` (Arabic manifest text => key and qirat). Wave 1 holds only Hafs. A recitation of any other riwayah is listed by the manifest parser as invalid («riwayah is not a shipped riwayah») and not imported. Wave 2 adds entries.
4. The hide rule order for every source: duplicate first, then released/held. A recitation that is both a duplicate and unreleased shows reason `duplicate_of_qf:N`.

## Files to create

1. `apps/api/database/migrations/2026_12_18_100001_add_riwayah_key_to_recitations_table.php`
   - `up()`: `Schema::table('recitations', fn (Blueprint $table) => $table->string('riwayah_key', 16)->nullable()->default('hafs')->after('qirat'));` then `DB::table('recitations')->whereNull('riwayah_key')->update(['riwayah_key' => 'hafs']);` (belt and braces).
   - `down()`: `dropColumn('riwayah_key')`. Anonymous class, `declare(strict_types=1)`, like the sibling migrations.
2. `apps/api/database/migrations/2026_12_18_100002_insert_itqan_content_source.php`: copy the way2quran migration. `CODE = 'itqan'`. Values: `name` `Itqan (Fanar) recitations`; `licence_url` `https://creativecommons.org/licenses/by-nc-nd/4.0/`; `attribution_ar` and `attribution_en` both `Itqan (Fanar), cms.itqan.dev (CC BY-NC-ND 4.0)` (placeholder wording; the developer owns the final credit, ADR 0124 decision 17); `permission_status` `granted`; `notes` `ADR 0124: open-access CC BY-NC-ND recitations of the Itqan (Fanar) CMS, copied once to R2 with their bytes unchanged. No separate permission is needed or recorded.` `down()` empty with the same comment.
3. `apps/api/app/Domains/Content/Console/ImportItqanCommand.php`: copy of `ImportWay2QuranCommand`.
   - signature `itqan:import` with the same three options (`--defer-pack`, `--dry-run`, `--manifest=`); description `Import the committed Itqan manifest into the chapter recitation tables (ADR 0124).`
   - `ReciterSource::itqan()`; error text `The Itqan manifest is missing: `; table label `hidden (not released)`; the skipped line prefix `recitation ` instead of `reciter `.
4. Tests (Pest, `declare(strict_types=1)`, placeholder names only, no Quran text):
   - `apps/api/tests/Support/ItqanTestManifest.php`: functions `itqanTestManifest(array $recitations, string $source = 'itqan'): string` (writes under `storage/framework/testing/itqan-{token}` and sets `config(['quran.itqan_manifest_path' => $path])`) and `itqanTestRecitation(int $id, array $surahs, array $overrides = []): array` (copy of `way2QuranTestReciter`; key prefix `audio/itqan/`; `riwayah` `حفص عن عاصم`; `moshaf_name` `حفص عن عاصم`; extra manifest fields `source_version` `1.0`, `quality` `default`). Prefix helper names with `itqan` (Pest helpers are global).
   - `apps/api/tests/Unit/Content/ItqanReciterSourceTest.php`
   - `apps/api/tests/Feature/Content/ItqanImportTest.php`
   - `apps/api/tests/Feature/Content/ItqanSourceMigrationTest.php` (copy of the way2quran one; `notes` contains `ADR 0124`)
   - `apps/api/tests/Feature/Content/RecitationRiwayahKeyMigrationTest.php`

## Files to change

### `config/quran.php` (after the `way2quran_released_reciters` entry)

```php
// ADR 0124: the committed Itqan manifest the itqan:import command reads.
'itqan_manifest_path' => base_path('resources/itqan/manifest.json'),
// ADR 0124 decision 15: Itqan recitation id (source_key) => QF chapter reciter source_key, for a reciter QF already has
// (QF's copy wins, ADR 0061 decision 11). Empty until the developer fills it.
'itqan_duplicates' => [],
// ADR 0124 decision 15: Itqan recitation ids that are shown. Every other imported recitation is hidden (reason held).
// The developer adds an id after reading its quality table. Empty at first.
'itqan_released_recitations' => [],
// ADR 0124 decisions 2 and 11: the riwayat shipped from Itqan. Manifest `riwayah` text => riwayah_key (the keys of
// svg_mushafs.key) and the English qirat name. Wave 1 is Hafs only; wave 2 adds Shu'bah, Warsh and Qalun.
'itqan_riwayat' => [
    'حفص عن عاصم' => ['key' => 'hafs', 'qirat' => 'Hafs'],
],
```
Do not touch `mp3quran_riwayat` (stays a list).

### `ReciterSource.php`

- Add `public const int ITQAN_FILE_ID_BASE = 1_500_000_000;`.
- Add `public static function itqan(): self` with: `contentSource: 'itqan'`, `manifestSource: 'itqan'`, `keyPrefix: 'audio/itqan/'`, `fileIdBase: self::ITQAN_FILE_ID_BASE`, `manifestPathConfig: 'quran.itqan_manifest_path'`, `duplicatesConfig: 'quran.itqan_duplicates'`, `heldMoshafsConfig: null`, `riwayahConfig: 'quran.itqan_riwayat'`, `releasedConfig: 'quran.itqan_released_recitations'`.
- Add method `riwayahMap(): array` with docblock `@return array<string, array{key: string, qirat: string}>`: reads `config($this->riwayahConfig)`. A list entry (int key, string value; the legacy MP3Quran/Way2Quran form, Hafs only per ADR 0061 decision 10) becomes `[$text => ['key' => 'hafs', 'qirat' => 'Hafs']]`. A string key with an array value holding string `key` and `qirat` is kept. Anything else is skipped.
- Update the class docblock: the hide rule is now duplicates (when `duplicatesConfig` is set) first, then `releasedConfig` (when set) or the held list.
- The constructor signature does not change (existing tests build it with named arguments).

### `Mp3QuranFileId.php`

- Add `public const int MAX_ID = 499_999;` and refuse a larger `$moshafId` with `InvalidArgumentException('The moshaf id must be 499999 or less so the file-id ranges never overlap.')` (check after the existing `< 1` check, so existing messages are unchanged). Reason: 1e9 + 499_999*1000 + 114 stays below 1.5e9, and 1.5e9 + 499_999*1000 + 114 stays below 2e9.

### `Mp3QuranManifest.php`

- Line 109: replace the `in_array` check with `! array_key_exists($riwayah, $this->source->riwayahMap())`. Keep the reason string `riwayah is not a shipped riwayah`.

### `Mp3QuranImporter.php`

- Delete `private const string QIRAT`. In `writeMoshaf`, `$riwayah = $this->source->riwayahMap()[$moshaf->riwayah] ?? null;` and if null throw `Mp3QuranManifestException('riwayah of recitation '.$moshaf->moshafId.' is not shipped')` (the manifest parser already filters, so this is a guard).
- The `upsertForResource` array gets `'qirat' => $riwayah['qirat']` and `'riwayah_key' => $riwayah['key']`.
- `fingerprint()`: `qirat` comes from the same map. Add `'riwayah_key'` to the hashed array **only when it is not `hafs`**, so every existing fingerprint stays byte-identical (a test proves it: import the MP3Quran fixture twice across the change, no version bump; the existing "second import writes nothing" tests cover this).
- `hiddenReason()` new body, in this order: (1) if `duplicatesConfig !== null` and the id is a key of the duplicates config, return `'duplicate_of_qf:'.$value`; (2) if `releasedConfig !== null`, return null when the id is in that list, else `'held'`; (3) else `'held'` when in the held list, else null. For MP3Quran (no released list) and Way2Quran (no duplicates list) this gives exactly today's results. Update the docblock.
- `style()` unchanged: Itqan's `moshaf_name` has no ` - ` so style is null.
- Update the class docblock to say it serves all three sources.

### `Models/Recitation.php`, `Repositories/Contracts/RecitationRepository.php`

- Add `'riwayah_key'` to `#[Fillable]`.
- The `upsertForResource` array shape gets an optional key: `riwayah_key?: string|null`. Existing callers (QF handler) stay valid.

### `Console/SetupRecitationsCommand.php`, `ContentServiceProvider.php`, `docker/start-web.sh`

- `SetupRecitationsCommand`: after the Way2Quran block, add the same guard for `config('quran.itqan_manifest_path')`: run `itqan:import --defer-pack` through `runStep`, else `$this->info('recitations:setup: no Itqan manifest yet; skipped.')`. Update the docblock list (step 3 becomes Itqan, timings step 4, ensure-packs step 5) and the `$description`.
- `ContentServiceProvider`: import and register `ImportItqanCommand::class` next to `ImportWay2QuranCommand::class` (line 101).
- `start-web.sh`: after the Way2Quran block (line 80) and before `recitation-timings:import`, add the same block for `resources/itqan/manifest.json` with `php artisan itqan:import --defer-pack`, the messages `start: Itqan recitations up to date`, `WARNING: the Itqan import did not finish (manifest or a recitation was refused; the lines above name it); the current Itqan versions keep serving.` and `start: no Itqan manifest yet; the Itqan import is skipped`, and a comment citing ADR 0124. `StartupConfigTest` lines 157-172 must keep passing unchanged.

## Behaviour rules and edge cases

- A manifest whose `source` is not `itqan` is refused by `itqan:import` (exit code failure, message from the existing parser: «wrong schema or source»). A manifest with `source: itqan` given to `way2quran:import` or `mp3quran:import` is refused the same way (unchanged code path).
- File id for recitation 198 surah 114 is `1_500_198_114`. Recitation 11 surah 1 is `1_500_011_001`.
- A recitation absent from a later manifest is deactivated with `unavailable_reason = removed_from_manifest` (existing `deactivateRemoved`, scoped by content source).
- A partial recitation (manifest `surah_list` longer than `files`) counts its missing surahs in `surahsWithoutFile` (existing behaviour; test it for Itqan).
- Import writes `chapter_audio_files` rows with `size_bytes` equal to the manifest's `bytes` (Itqan's `size_bytes`; bytes are copied unchanged).
- No pack change: `PackSchema` is not touched, so Hafs packs stay byte-identical. `riwayah_key` reaches packs in wave 2 (plan step 13), not here.

## Tests to write (names are the `it()` titles)

`ItqanReciterSourceTest.php` (unit):
- holds the itqan values of ADR 0124 decision 11 (every field of `ReciterSource::itqan()`).
- gives itqan file ids in the 1.5e9 range: `Mp3QuranFileId::for(198, 114, itqan)` is `1_500_198_114`; `for(11, 1, itqan)` is `1_500_011_001`.
- the three id ranges never overlap: for the maximum id (499_999) and the minimum id (1) with surahs 1 and 114, the mp3quran range `[1_000_001_001, 1_499_999_114]`, itqan `[1_500_001_001, 1_999_999_114]`, way2quran `[2_000_001_001, 2_499_999_114]` are disjoint and ascending.
- refuses a recitation id above 499999.
- `riwayahMap()` reads the legacy list form as Hafs, and the map form as given.

`ItqanImportTest.php` (feature, goes through `Artisan::call('itqan:import')` like the Way2Quran test; copy its `beforeEach` with `Http::preventStrayRequests()` and `Event::fake`; also set `quran.itqan_released_recitations`, `quran.itqan_duplicates` to `[]`):
- imports a recitation hidden with reason `held`, its files kept, not served by `/api/v1/content/manifest`.
- an id in `quran.itqan_released_recitations` is active and served.
- a recitation listed in `quran.itqan_duplicates` is hidden with reason `duplicate_of_qf:N`, also when it is in the released list (duplicate wins).
- a manifest with `source: mp3quran` is refused (non-zero exit, output names the schema or source).
- second import writes nothing (counts: `unchanged`, no version bump, `ResourceContentChanged` not dispatched).
- partial recitation lists its missing surahs (`surahs listed without a file`).
- file ids are `1_500_000_000 + id*1000 + surah` in `chapter_audio_files`.
- `qirat` is `Hafs` and `riwayah_key` is `hafs` for a Hafs recitation; with `config(['quran.itqan_riwayat' => [...hafs entry..., 'ورش عن نافع' => ['key' => 'warsh', 'qirat' => 'Warsh']]])` a manifest recitation of that riwayah gets `qirat` `Warsh` and `riwayah_key` `warsh`; without that config entry the recitation is reported as skipped («riwayah is not a shipped riwayah») and nothing is written for it.
- the itqan source and the mp3quran source do not touch each other's resources (an Itqan import leaves an MP3Quran resource with the same `source_key` active and unchanged; `deactivateRemoved` is per source).
- an MP3Quran import still gives `qirat` `Hafs` and `riwayah_key` `hafs` (new assertion in the new file; do not edit the old one).
- `recitations:setup` runs `itqan:import --defer-pack` only when the Itqan manifest exists (add the cases in a new file `tests/Feature/Content/SetupRecitationsItqanStepTest.php`, copying the fake-step helper from `SetupRecitationsCommandTest.php`; do not edit that file).
- start script: a new test in `tests/Feature/Deploy/StartupItqanTest.php` (copy the `deployFile` helper usage of `StartupConfigTest`): the guard `if [ -f resources/itqan/manifest.json ]; then` comes after the Way2Quran import and before `recitation-timings:import`; it contains `php artisan itqan:import --defer-pack`, never `--build-packs`.

`ItqanSourceMigrationTest.php`: copy of the way2quran migration test: row exists with `granted`; `up()` twice leaves one row; a drifted local row converges and keeps `created_at`.

`RecitationRiwayahKeyMigrationTest.php`: the column exists, is nullable, default `hafs`; a recitation created without the column in its attributes reads `hafs`; the migration's backfill sets `hafs` on a row forced to null.

## Gates

```
cd apps/api
vendor/bin/pint --dirty --format agent
composer qa
```
`composer qa` runs `pint --test`, `phpstan analyse` (Larastan level 8) and `pest --parallel`. The environment notes (PHP 8.5 path, MySQL, CRLF trips Pint) are in `docs/plans/phase-6/README.md`. Run the narrow suites first: `php artisan test --compact tests/Feature/Content tests/Unit/Content tests/Feature/Deploy`.

## Out of scope

- Any Python or workflow work (steps 3, 6). Any timing work (`TaybahTimingKind`, step 5). Any pack, mobile, OpenAPI or design change.
- `taybah_riwayah_timings`, `riwayah_timings` pack table, per-riwayah mushaf (wave 2).
- Committing `resources/itqan/manifest.json` (step 3 produces it; the folder stays absent until then so deploy skips the import).
- Editing `CLAUDE.md`, the spec, the content plan or any ADR (the developer does that on acceptance of ADR 0124).
- Refactoring the three import commands into one class (possible later; the plan asks for a copy).

## Open questions (do not decide; the developer answers)

- Is `Itqan (Fanar), cms.itqan.dev (CC BY-NC-ND 4.0)` acceptable as the placeholder credit until his wording (ADR 0124 decision 17)?
- ADR 0124 is still «proposed»: the migrations in this step run on every environment once merged. Confirm they may merge before the ADR text is pasted into ADR 0060 and 0077.
- Names of several recitations of one reciter (plan N17) are not solved here: `name_ar` and `name_en` come from the manifest unchanged.
