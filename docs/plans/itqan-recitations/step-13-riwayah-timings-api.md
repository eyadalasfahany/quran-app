# Step 13: riwayah timings in the API (table, timing files, importer, recitation packs)

Plan: `docs/plans/itqan-recitations.md` (wave 2, step 13; the "Timing storage (riwayah-scoped ayah key)" table and its "Tests (spec §14)" API paragraph; developer decisions N7 and N8, 19 Dec 2026). ADR 0124 decisions 11, 12, 15; ADR 0060 decisions 2, 5, 6, 8 and its timing-file format; ADR 0077; ADR 0044 (pack build, `ResourceContentChanged`); ADR 0090. Brief written 19 Dec 2026. Read `.claude/agent-rules.md`, `apps/api/CLAUDE.md`, `apps/api/.ai/rules/{index,domains,enums,migrations,models}.md` and the step 5 brief first. Do not commit, push, add dependencies or edit `CLAUDE.md`, ADRs or the spec. No network, no live Itqan, no R2 in tests. Never print religious text in a report. Test fixtures use numbers and marked placeholders only; a test never contains Quran text.

**Depends on** step 12 (it creates the numbers file `apps/api/resources/riwayah/ayah-words-7bdefde.json` and defines timing file **format 2**) and on steps 2 and 5 (`recitations.riwayah_key`, the `itqan` source, `TaybahTimingKind::Itqan`, `TaybahTimingSource::ItqanPublished`, the wave-2 skip in `TaybahTimingImporter`). All are in the working tree (read 19 Dec 2026). API only: no mobile, no OpenAPI, no design change.

## Goal

Timings of a recitation whose `riwayah_key` is not `hafs` (Shu'bah, Warsh, Qalun; al-Duri stays held) are stored by the riwayah's own `(chapter, ayah)` key, imported from committed format 2 files, and delivered in the recitation pack as a new table. Hafs rows, Hafs files and Hafs packs do not change by one byte.

## Names (exact)

| What | Name |
| --- | --- |
| MySQL table | `taybah_riwayah_timings` |
| Model | `App\Domains\Content\Models\TaybahRiwayahTiming` (+ factory `Database\Factories\TaybahRiwayahTimingFactory`) |
| Migration | `database/migrations/2026_12_19_100001_create_taybah_riwayah_timings_table.php` |
| Pack table | `riwayah_timings` (`PackSchema::riwayahTimings()`) |
| File DTOs | `App\Domains\Content\Timings\TaybahRiwayahTimingFile`, `TaybahRiwayahTimingAyah` |
| Counts class | `App\Support\QuranText\RiwayahAyahs` |
| Config | `quran.recitation_timings.riwayah_ayahs` = `'riwayah/ayah-words-7bdefde.json'` (relative to `resource_path()`) |

## Table (exactly as the plan and ADR 0124 decision 12)

`taybah_riwayah_timings`, same charset, collation and engine lines as `2026_11_05_100002_create_taybah_recitation_timings_table.php`. Columns in this order:

| # | Column | Type | Null |
| --- | --- | --- | --- |
| 1 | `recitation_id` | `unsignedBigInteger`, FK `recitations.id`, `cascadeOnDelete` | no |
| 2 | `chapter_id` | `unsignedTinyInteger` | no |
| 3 | `ayah` | `unsignedSmallInteger` (0 allowed: the unnumbered basmala) | no |
| 4 | `start_ms` | `unsignedInteger` | no |
| 5 | `end_ms` | `unsignedInteger` | no |
| 6 | `segments` | `json` | yes |

Primary key (`recitation_id`, `chapter_id`, `ayah`). Check constraint `taybah_riwayah_timings_start_before_end`: `start_ms < end_ms`. `down()` drops the table. `taybah_timing_sets` is unchanged: its row per recitation and surah is the set for both tables (`source`, `digest`, `audio_url`, `size_bytes`, `sha256`, `measured_duration_ms`, `original_first_start_ms` keep their meaning). `recitations.riwayah_key` exists already (step 2, `2026_12_18_100001`; do not touch it).

Pack table, exactly as the plan: `riwayah_timings (audio_file_id, ayah, start_ms, end_ms, segments)`, PK (`audio_file_id`, `ayah`), order by the same two columns; types `integer`, `integer`, `integer`, `integer`, `text` nullable, as `PackSchema::recitationTimings()`. The `recitations` pack table gains `riwayah_key` (text, not null, last column) **for a non-Hafs recitation's pack only**; `recitation_timings` stays in every recitation pack, unchanged (empty for non-Hafs).

## Timing files (format 2, defined in step 12; the API reads it)

Folder and file name are unchanged: `apps/api/resources/recitation-timings/itqan/{recitation_id}/{NNN}.json`. Format 1 stays Hafs. Format 2 object (key order as written):

```
{"format":2,"kind":"itqan","recitation_key":"<id>","riwayah_key":"<shubah|warsh|qalun>","chapter_id":<1..114>,
 "audio":{"url":..,"bytes":..,"sha256":..,"measured_duration_ms":..},
 "source":"aligner","tool_version":..,"models":{..}|null,"original_first_start_ms":null,
 "ayahs":[{"ayah":<0..n>,"start_ms":..,"end_ms":..,"segments":[[position,start_ms,end_ms],..]|null}, ...]}
```
`position` is quran-text's `position_in_ayah` of that riwayah (the same positions as the approved word boxes). `source` may also be `itqan_published` (ayah level, `segments` null) if a later step publishes riwayah timings that way; the importer accepts both enum cases.

## Files to create

1. `database/migrations/2026_12_19_100001_create_taybah_riwayah_timings_table.php` (the table above).
2. `app/Domains/Content/Models/TaybahRiwayahTiming.php`: copy `TaybahRecitationTiming`; `#[Fillable(['recitation_id', 'chapter_id', 'ayah', 'start_ms', 'end_ms', 'segments'])]`, `segments` cast `array`, `$incrementing = false`, `$timestamps = false`, `recitation()` BelongsTo. Factory `TaybahRiwayahTimingFactory` like `TaybahRecitationTimingFactory`.
3. `app/Support/QuranText/RiwayahAyahs.php` (final, static, like `ChapterVerseCounts`): reads the numbers file once per process (`config('quran.recitation_timings.riwayah_ayahs')`; throws `InvalidArgumentException` if the file is missing or its `commit` is not `config('mushaf.quran_text.commit')`). Methods: `supports(string $riwayahKey): bool`; `ayahsFor(string $riwayahKey, int $chapter): list<int>` (`[0, 1, ..., n]` when the chapter's `first` is 0, else `[1, ..., n]`; unknown riwayah or chapter throws `InvalidArgumentException`); `wordCount(string $riwayahKey, int $chapter, int $ayah): int`; `chapterCount(string $riwayahKey, int $chapter): int` (numbered ayahs, ayah 0 not counted); `total(string $riwayahKey): int`. Numbers only.
4. `app/Domains/Content/Timings/TaybahRiwayahTimingFile.php` and `TaybahRiwayahTimingAyah.php`: readonly DTOs. File fields: `kind` (TaybahTimingKind), `recitationKey`, `riwayahKey`, `chapterId`, `audioUrl`, `audioBytes`, `audioSha256`, `measuredDurationMs`, `source` (TaybahTimingSource), `toolVersion`, `models`, `originalFirstStartMs`, `fileSha256`, `ayahs` (`list<TaybahRiwayahTimingAyah>`). Ayah fields: `ayah` (int), `startMs`, `endMs`, `segments` (`array<mixed>|null`).
5. `database/migrations/…` tests and the new test files listed under Tests.

## Files to change

6. `config/quran.php`: `recitation_timings` gains `'riwayah_ayahs' => 'riwayah/ayah-words-7bdefde.json'`; `itqan_riwayat` gains `'شعبة عن عاصم' => ['key' => 'shubah', 'qirat' => "Shu'bah"]`, `'ورش عن نافع' => ['key' => 'warsh', 'qirat' => 'Warsh']`, `'قالون عن نافع' => ['key' => 'qalun', 'qirat' => 'Qalun']` (the strings are Itqan's `riwayah.name`, byte for byte as step 12's `ITQAN_RIWAYAT` and `SHIPPED_RIWAYAT`; a test keeps the three config keys equal to the keys of `tools/mp3quran-ingest/mp3quran_ingest/itqan.py` `SHIPPED_RIWAYAT` read as text). Fix the wave-1 comment above it. `itqan_released_recitations` is **not** touched.
7. `app/Domains/Content/Timings/TaybahTimingFileReader.php`: `read()` keeps format 1 exactly as today and returns `TaybahTimingFile`. Format 2 returns `TaybahRiwayahTimingFile` (return type `TaybahTimingFile|TaybahRiwayahTimingFile`). Format 2 checks: `kind` equals the folder's kind and is `itqan`; `recitation_key` equals the folder; `riwayah_key` is a string; `chapter_id` as today; every ayah row has int `ayah`, `start_ms`, `end_ms` and `segments` null or array (a non-list array is malformed segments, treated as today by the importer). A format other than 1 or 2: `unsupported format`. A format 2 row with `verse_key` or `verse_id` is not rejected (ignored).
8. `app/Domains/Content/Repositories/Contracts/TaybahTimingRepository.php` and `Eloquent/EloquentTaybahTimingRepository.php`: add `deleteRiwayahRows(int $recitationId, int $chapterId): void` and `insertRiwayahRows(list<array{recitation_id: int, chapter_id: int, ayah: int, start_ms: int, end_ms: int, segments: list<array{int, int, int}>|null}> $rows): void` (same chunking and JSON encoding as `insertRows`, same `SyncException` text pattern). `anyServedSegments` also counts a served set whose chapter has a `taybah_riwayah_timings` row with `segments` not null (an `OR` of two `whereExists`, the first condition unchanged). `hasServedSet` and `staleSets` need no change.
9. `app/Domains/Content/Services/TaybahTimingImporter.php`:
   - Replace the step 5 skip («riwayah timings need the riwayah table (wave 2)») with routing by file. In `import()` the `reader->read()` result decides: a `TaybahTimingFile` for a recitation whose `riwayah_key` is not null and not `hafs` is skipped with `format 1 is for hafs recitations`; a `TaybahRiwayahTimingFile` for a Hafs (or null) recitation is skipped with `format 2 is for non-hafs recitations`; a format 2 file whose `riwayahKey` differs from `$recitation->riwayah_key` is skipped with `riwayah differs from the recitation`; a `riwayahKey` that `RiwayahAyahs::supports()` does not know (al-Duri, anything else) is skipped with `riwayah not supported`.
   - New private `prepareRiwayah(TaybahRiwayahTimingFile $file, Recitation $recitation, string $relative): array` returning the same `Prepared` shape with `rows` of the riwayah row type (extend the phpstan types; `nulled` is a list of ayah numbers). Checks, in this order, first failure throws `TaybahTimingFileException(reason)`:
     1. audio file exists (`no audio file`); `audio_url` equals (`audio url differs`); `size_bytes` equals (`size differs`); the audio file's `first_ayah` and `last_ayah` are both null, else `partial surah files are not supported for riwayah timings`.
     2. The ayah rows are exactly `RiwayahAyahs::ayahsFor($riwayahKey, $chapter)` in order, by `ayah` value: so **the ayah count equals the riwayah file's count for the surah** and `ayah 0` is accepted only where the riwayah has an unnumbered basmala (Warsh and Qalun, chapter 1); otherwise `ayah rows do not match the surah`.
     3. `assertContiguous` (reuse the existing method on a list of `{startMs, endMs}`; refactor it to take the two numbers, keeping its messages and behaviour for Hafs): first start 0, each start equals the previous end, `start < end`; else `bad ayah range`. This covers ayah 0 starting at 0 and ayah 1 starting where ayah 0 ends.
     4. The same fit check as Hafs (`MAX_OVERRUN_MS`, `MIN_TAIL_MS`, `TAIL_SHARE`; reuse the constants, do not copy them): `timings do not fit the audio`.
     5. Segments per row: valid when every entry is `[int position, int start, int end]` with `position >= 1`, `start >= 0`, `start < end`, and the distinct positions are exactly `1..RiwayahAyahs::wordCount(...)`; otherwise the row keeps its ayah timing with `segments` null and its ayah number goes to `nulled` (same logging as Hafs, with `chapter:ayah` keys). Refactor `validSegments` so Hafs and riwayah share one implementation; Hafs results unchanged.
     6. `digest = hash('sha256', $file->fileSha256.':'.implode(',', $nulled))` as Hafs; `unchanged` when the existing set has the same digest and `audio_url`. The set array is built exactly as for Hafs (it has no riwayah column).
   - `write()`: for a riwayah change use `deleteRiwayahRows` and `insertRiwayahRows` (not the Hafs methods) inside the same transaction, then `flags->refresh` and `versions->bumpWithFloor` once per recitation as today. A recitation's files are all one format (the group is checked per file, mixed groups just skip the wrong ones).
   - Idempotent: a second import of identical files writes nothing and bumps no version. A file whose audio sha256 or size changed is skipped (`size differs` / `audio url differs`) and the stored set is untouched; it stops matching the current audio file and is not served (the same rule and wording as step 5's test; assert the skip, not a deletion, because the importer never deletes stored timings).
   - A file for a recitation whose resource is hidden or not released imports as today (visibility is a separate control, `itqan_released_recitations`).
10. `app/Domains/Content/Console/ImportRecitationTimingsCommand.php`: no signature change. Its `--kind` error text stays; the report table gains no row. (Nothing else.)
11. `app/Domains/Content/Packs/PackSchema.php`: add `riwayahTimings()`; change `recitations()` to `recitations(bool $withRiwayah = false)` (extra last column `self::text('riwayah_key')` when true); add `PackSchema::tablesForResource(ResourceGroup $group, ?string $riwayahKey): array` that returns `tablesFor($group)` for every group except `ChapterRecitations` with a non-null, non-`hafs` key, where it returns `[recitations(true), chapterAudioFiles(), recitationTimings(), riwayahTimings()]`. `tablesFor()` and `VERSION` stay as they are (open question 2).
12. `app/Domains/Content/Packs/PackBuilder.php`: inject `RecitationRepository`; in `write()` replace `PackSchema::tablesFor($resource->group)` by `tablesForResource($resource->group, $riwayahKey)` where `$riwayahKey` is read once from `findForResource($resource->id)` only when the group is `ChapterRecitations` (null otherwise, so no extra query for other groups).
13. `app/Domains/Content/Repositories/Eloquent/EloquentPackSnapshotRepository.php`: new case `'riwayah_timings' => $this->riwayahTimingsSource($resourceId)`, built like the Taybah half of `recitationTimingsSource`: `TaybahRiwayahTiming` joined to `taybah_timing_sets` (recitation, chapter) and to `chapter_audio_files` on recitation, chapter **and `audio_url`** (a set that no longer matches the current audio yields no rows), joined to `recitations` where `resource_id = $resourceId`; select `chapter_audio_files.id as audio_file_id`, `taybah_riwayah_timings.ayah`, `start_ms`, `end_ms`, `segments`; order is applied by the existing chunking over the table's `orderBy`. `'recitations'` already selects all columns, so `riwayah_key` reaches the normaliser for the extended table. The `recitation_timings` source stays untouched: a non-Hafs recitation has no QF or MP3Quran rows and no Hafs Taybah rows, so it is empty without a code change.
14. `database/factories/TaybahTimingSetFactory.php` and the new factory: no change needed beyond the new factory (check that `TaybahTimingSetFactory` can build a set for a non-Hafs recitation).

## Behaviour rules

- **No Quran text anywhere.** `RiwayahAyahs` and the numbers file hold counts only; the importer never reads a quran-text file; the app and API never store riwayah text.
- **Hafs is byte-identical.** Hafs format 1 files import as before (same rows, same digest, same version bumps). A Hafs resource's pack has the same tables, columns and rows as before (digest test below). `Recitation` rows with `riwayah_key` null count as Hafs.
- **ADR 0060 decision 5 (override rule).** The pack carries a set's riwayah rows only when the set's `audio_url` equals the current `chapter_audio_files.audio_url`. There are no QF rows for these recitations and no fallback.
- **Ayah 0 (plan N7)** is its own row. The pack row for `1:0` has `ayah = 0`.
- **Shu'bah (plan N8)** uses this table with its own word positions.
- **Pack version.** `PackSchema::VERSION` stays 1 and no new constant (open question 2). The device reads `riwayah_timings` only if the table exists; the app release precedes the first non-Hafs release (plan N11).
- **Stop on drift.** If the code, the spec and an ADR disagree on any name above, stop and report; do not pick silently. (`docs/technical-spec.md` §5 and §9 are updated by the developer after acceptance; do not edit them.)

## Tests (Pest, new files unless stated; `RefreshDatabase`; MySQL; placeholders and numbers only)

Read `tests/Feature/Content/ItqanTimingImportTest.php`, `ItqanWordTimingImportTest.php`, `TaybahTimingImportTest.php`, `TaybahTimingTablesTest.php` and the pack helpers at the end of `PackBuilderTest.php` (`packTimingResource`, `packTimingFile`, `packTaybahSet`, `packBuildGzip`, `packTimingRows`) and build the new tests the same way (one temp timing folder per test, `--path`). Use real chapters whose counts come from `RiwayahAyahs` and the committed numbers file (chapter 112 has 4 ayahs in the three riwayat; chapter 1 has 7 numbered ayahs plus ayah 0 in Warsh and Qalun; chapter 2 has the riwayah's own count; read the counts with `RiwayahAyahs`, do not hard-code a Quran fact other than «chapter 1, Warsh: ayah 0 present»).

1. `tests/Feature/Content/TaybahRiwayahTimingTableTest.php`: the table exists with the columns in the order above and the types; PK and the check constraint work (start not before end refused); deleting a recitation cascades; `ayah 0` can be stored; model casts `segments`; factory works.
2. `tests/Unit/Content/RiwayahAyahsTest.php`: reads the committed file; `supports` true for `shubah`, `warsh`, `qalun`, false for `hafs`, `duri`, `x`; totals 6,236, 6,214, 6,214; `ayahsFor('warsh', 1)` starts with 0 and `ayahsFor('shubah', 1)` with 1; every chapter 1 to 114 is present per riwayah; `wordCount` is at least 1 for every listed ayah; a wrong commit in the file refuses (use a temp copy and the config override); the file contains no Arabic letters (`/[\x{0600}-\x{06FF}]/u`).
3. `tests/Feature/Content/RiwayahTimingImportTest.php` (the importer): for Warsh, Qalun and Shu'bah recitations (`riwayah_key` set on the model, itqan source, chapter audio files):
   - imports a valid format 2 file: rows keyed by the riwayah ayah, `segments` stored, the set row has `source` `aligner`, `tool_version`, `original_first_start_ms` null, the recitation's `has_word_segments` becomes true, the resource version bumps exactly once, `ResourceContentChanged` is dispatched once;
   - chapter 1 for Warsh and Qalun: eight rows, `ayah 0` first starting at 0; the same file without the ayah 0 row, or Shu'bah chapter 1 with an ayah 0 row, or `ayah 0` in chapter 2: `ayah rows do not match the surah`;
   - ayah count one fewer or one more than the riwayah's count for the chapter: `ayah rows do not match the surah`;
   - a gap, an overlap, a first start not 0, a start not before its end: `bad ayah range`;
   - last end more than 2 s past the measured duration, or a tail longer than max(15 s, 5 %): `timings do not fit the audio`;
   - segments: valid triples stored; positions not covering `1..wordCount`, a position 0, a non-int, start not before end: the ayah keeps its timing with `segments` null and the report counts it as nulled;
   - `audio.url` differs: `audio url differs`; `audio.bytes` differs from the file's `size_bytes`: `size differs`; stored rows untouched in both cases; an audio file with `first_ayah`/`last_ayah` set: `partial surah files are not supported for riwayah timings`;
   - second import writes nothing (`unchanged`, no version bump); a changed file replaces that surah's rows and bumps once; **sha256 change drops the set from service**: after the audio file's url changes, the set is stale (`staleSets()` lists it) and the pack (test 6) has no rows for it;
   - routing: a format 1 file for a Warsh recitation skips with `format 1 is for hafs recitations`; a format 2 file for a Hafs recitation skips with `format 2 is for non-hafs recitations`; a format 2 file whose `riwayah_key` differs from the recitation's skips with `riwayah differs from the recitation`; `riwayah_key: "duri"` skips with `riwayah not supported`; an unknown format number: `unsupported format`;
   - `--kind=itqan --key=ID` imports only that folder; the command exits 0 on a clean import and 1 when anything is skipped;
   - Hafs regression: the existing `TaybahTimingImportTest`, `ItqanTimingImportTest`, `ItqanWordTimingImportTest`, `Way2QuranImportTest`, `Mp3QuranImportTest` pass **unchanged** (this is the proof that format 1 behaviour did not move). The step 5 test that expected the wave-2 skip for a Warsh recitation (`ItqanTimingImportTest`, «a file in `itqan/<id>/` for a recitation that is `riwayah_key = 'warsh'` is skipped with the wave-2 reason») is **updated** to the new reason `format 1 is for hafs recitations`; it is the only existing assertion that changes.
4. `tests/Unit/Content/TaybahTimingFileReaderFormatTest.php`: format 2 parses to `TaybahRiwayahTimingFile` with the fields; wrong kind, wrong `recitation_key`, missing `riwayah_key`, a row without `ayah`, `chapter_id` mismatch each refused with the reader's existing wording; format 1 still returns `TaybahTimingFile`.
5. `tests/Feature/Content/RecitationRiwayahConfigTest.php` (or extend `ItqanImportTest.php`): the importer writes `riwayah_key` and `qirat` for Warsh, Qalun and Shu'bah manifests from `quran.itqan_riwayat`; Hafs stays `hafs`/`Hafs`; the three config keys equal `SHIPPED_RIWAYAT` of the Python lister (regex read of `itqan.py`); an unknown riwayah is still refused (existing behaviour, assert it).
6. Packs, in `tests/Feature/Content/RiwayahPackTest.php` (helpers copied from `PackBuilderTest`):
   - a non-Hafs recitation's pack has tables `recitations` (with `riwayah_key` as the last column), `chapter_audio_files`, `recitation_timings` (empty) and `riwayah_timings` with exactly the plan's columns and PK; rows equal the MySQL rows joined to the audio file id; ayah 0 is present for Warsh chapter 1; `segments` is the stored JSON text or NULL;
   - a set whose `audio_url` does not match the current audio file adds no rows; a second pack build for the same version is reused (existing behaviour) and a version bump rebuilds with the new rows;
   - **Hafs packs byte-identical (digest test).** First, **before changing any production code**, build the pack of a fixed Hafs fixture (QF-style rows and a Taybah Hafs set, `Carbon::setTestNow` fixed, fixed ids) and record the digest: sha256 over the concatenation, in `sqlite_master` order, of each table's `sql` text and every row of every table except `meta` (rows ordered by primary key, each cell cast to string), and commit that digest as a constant in the test. After the change the test must still produce the same digest. A Hafs resource's pack has no `riwayah_timings` table and no `riwayah_key` column. Also assert `PackSchema::tablesFor(ResourceGroup::ChapterRecitations)` is unchanged (names, columns, order);
   - `PackSchema` unit test: `tablesForResource(ChapterRecitations, null|'hafs')` equals `tablesFor`; `('warsh')` has the four tables in the order above; other groups ignore the key; `PackSchema::VERSION` is 1.
7. Extend `tests/Feature/Content/MirrorSchemaTest.php` only if it enumerates every table (add the new table to its list); no other change.
8. `tests/Unit/Content/TaybahTimingKindTest.php` (extend): `TaybahTimingSource::from('aligner')` and `from('itqan_published')` still exist; `kind` cases unchanged.

## Gates (exact commands, from `apps/api`; paste the real output)

```
php -d memory_limit=2G vendor/bin/pest tests/Feature/Content/TaybahRiwayahTimingTableTest.php tests/Unit/Content/RiwayahAyahsTest.php tests/Feature/Content/RiwayahTimingImportTest.php tests/Unit/Content/TaybahTimingFileReaderFormatTest.php tests/Feature/Content/RecitationRiwayahConfigTest.php tests/Feature/Content/RiwayahPackTest.php tests/Feature/Content/TaybahTimingImportTest.php tests/Feature/Content/ItqanTimingImportTest.php tests/Feature/Content/ItqanWordTimingImportTest.php tests/Feature/Content/PackBuilderTest.php tests/Feature/Content/MirrorSchemaTest.php tests/Unit/Content/TaybahTimingKindTest.php
vendor/bin/pint --test
vendor/bin/phpstan analyse
```
Run `vendor/bin/pint --dirty --format agent` once before the `--test` run. LF line endings in every file (CRLF trips Pint on Windows). `composer qa` as a whole and the full `pest --parallel` suite are the developer's final gate; say in the report that you ran only the files above. Use the Laragon PHP 8.5 path from `docs/plans/phase-6/README.md`. No `npm run generate` (no endpoint changed).

## Out of scope

- Mobile: the `content.db` migration, `timings.ts`, `active-ayah.ts`, the mushaf offer (plan step 14, after D2).
- The Python tool, the numbers file's generation, the aligner, the workflow (step 12).
- Copying audio, importing real timing files, adding ids to `quran.itqan_released_recitations`, any release.
- Spec, ADR, content-plan and `CLAUDE.md` edits (the developer's, on acceptance); OpenAPI; any design or UI change.
- al-Duri (plan N2): `RiwayahAyahs::supports('duri')` is false, so its files are skipped.
- Cross-riwayah reciter switching and the ayah map (plan, "Switching reciter across riwayat").

## Open questions (do not decide; the developer answers)

1. **Ayah counts source.** Built on step 12's committed numbers file read from `resource_path()`, because the importer runs at web start inside the Docker image with no network and no Quran text. The plan says «from the pinned quran-text file». Confirm the numbers file, or ask for a download with the A1 check at import time.
2. **Pack version.** Built additive with no new constant: `PackSchema::VERSION` stays 1 and the new table and column appear only in a non-Hafs recitation's pack (precedent: ADR 0093's azkar change). The plan says «decide whether it needs its own pack version constant like `SVG_MUSHAF_VERSION`». If you want one (for example `RIWAYAH_RECITATION_VERSION`), the manifest field and the device check change too.
3. **Format number.** Riwayah timing files are format 2 (format 1 has `verse_key` and `verse_id`, which a riwayah ayah cannot carry). Confirm, or choose a separate field in format 1.
4. **Segments with a gap.** An ayah whose word positions do not cover `1..N` (the one Warsh word with nothing alignable, step 12 open question 4) is imported with segments null. Accept (ayah-level highlight for that ayah), or require the exporter to fill the gap.
5. **Partial surah files for riwayat.** Refused here (`first_ayah` / `last_ayah` must be null). No wave 2 recitation needs them (partial recitations list missing surahs, not partial surahs); confirm.
