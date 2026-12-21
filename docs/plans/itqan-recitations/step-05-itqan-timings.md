# Step 5: Itqan published timings into Taybah's format, with a gate

Plan: `docs/plans/itqan-recitations.md` (wave 1, step 5). ADR 0124 decisions 12 (Hafs only here), 13. ADR 0060 decisions 2, 5, 8; ADR 0061 amendment (published timings are checked, not trusted). Brief written 18 Dec 2026. Read `.claude/agent-rules.md`, `apps/api/CLAUDE.md`, and `tools/recitation-align/README.md` first. Do not commit, add dependencies, or call the live Itqan API in tests. **Depends on steps 2 and 3** (the `itqan` content source, the Itqan manifest format and the `itqan-list` data file).

## Goal

For a Hafs Itqan recitation that publishes ayah timings (33 of them), turn Itqan's `ayahs_timings` into the committed Taybah timing files `apps/api/resources/recitation-timings/itqan/{recitation_id}/{NNN}.json` (format 1, ayah level, `segments: null`), refusing any surah that fails the gate. The API imports them into `taybah_timing_sets` and `taybah_recitation_timings` with `itqan:`-kind rules. A refused surah gets no file: it goes to the aligner (plan step 8) or plays without highlight (ADR 0052).

Word-level data (recitations 11, 190, 192, 193, 197) is **not** imported (plan N16: ayah level only in v1). Recitation 12 declares timings but has none: it yields no file (every surah refused with `no published timings`).

All existing tests pass unchanged: `composer qa` in `apps/api`, `uv run pytest` in `tools/mp3quran-ingest` and in `tools/recitation-align`.

## Existing code to reuse (paths checked 18 Dec 2026)

- `tools/recitation-align/recitation_align/published.py`: `normalise(raw, *, surah, verse_count, duration_ms) -> Normalised` (drops `ayah: 0` rows, ayah 1 starts at 0, each ayah ends at the next start, last ends at the measured duration; reports `missing`, `ayah1_published_start_ms`, `published_last_end_ms`; raises `PublishedError`). It takes rows `{"ayah": int, "start_time": int, "end_time": int}`.
- `tools/recitation-align/recitation_align/export.py`: `Refused`, `tanzil_index(path) -> (verse_ids, counts)`, `manifest_audio(manifest, key, surah, aligner_audio)` (checks the manifest sha256 and bytes and returns the R2 url), `encode(obj)`, `_write_atomic`, `FILE_RE`, `FORMAT`, `DEFAULT_TANZIL`; constants `KINDS`, `MANIFEST_KINDS`, `SOURCES`, `DEFAULT_MANIFESTS`, `DEFAULT_OUT_ROOTS` (lines 27-35).
- PHP: `apps/api/app/Domains/Content/Enums/TaybahTimingKind.php`, `Enums/TaybahTimingSource.php`, `Services/TaybahTimingImporter.php` (checks in `prepare()`: audio url and bytes equal the chapter audio file, ayah rows match the surah, contiguity from 0, last end fits the audio with `MAX_OVERRUN_MS = 2000`, `MIN_TAIL_MS = 15000`, `TAIL_SHARE = 0.05`), `Console/ImportRecitationTimingsCommand.php`, `Timings/TaybahTimingFileReader.php` (file layout).
- Tests to copy: `tools/recitation-align/tests/test_published.py` and `tests/test_export.py` (helpers `write_manifest`, `tanzil` fixture with a tiny Tanzil file, `index`); `apps/api/tests/Feature/Content/TaybahTimingImportTest.php` and `Way2QuranImportTest.php` (how a timing test seeds a recitation, files and a timing JSON).
- The raw per-surah Itqan timing document comes from the ingest tool (below); it is the same fetch as the lister.

## Decisions taken in this brief (flagged to the developer in the report)

1. Only the **structural gate** (items 1 to 6 below) is built here. ADR 0124 decision 13 also names the A6(c) pause audit (needs the audio and the aligner environment); it is **not** built in this step and is a developer decision (see Open questions). Until it is decided, the files this step writes are not released: the recitation stays hidden (`quran.itqan_released_recitations` empty), so nothing reaches users.
2. `tool_version` of an Itqan published file is the constant `itqan-published/1` (fits the `varchar(32)` column); `models` is `null`.
3. The raw timing document is fetched by a new `mp3quran-ingest itqan-timings` command (it already has the Itqan client and key handling); the converter lives in `tools/recitation-align` and never touches the network or the key.

## The gate (all in `recitation_align/itqan_published.py`)

For each surah, in this order; the first failure refuses the surah (message `NNN: reason` printed to stderr, no file written):

1. **Sha and bytes match the copy.** The raw document's `sha256` and `bytes` equal the manifest entry of that surah (`export.manifest_audio` does this; its messages `audio sha256 differs from the manifest`, `audio bytes differ from the manifest` stay). A timing for bytes we did not copy is never used.
2. **Timings exist.** Empty or missing `ayahs_timings` -> `no published timings`.
3. **Ayah keys are well formed.** Each `ayah_key` is `"{surah}:{ayah}"` with the file's surah and an integer ayah of 0 or more; otherwise `bad ayah_key`. `start_ms` and `end_ms` are ints (not bool). Map each row to `{"ayah": a, "start_time": start_ms, "end_time": end_ms}` and call `published.normalise` with `verse_count` = Tanzil's count for the surah (`tanzil_index`) and `duration_ms` = the manifest entry's measured `duration_ms`. `PublishedError` is refused with its message (covers: unknown or repeated ayah, non-increasing starts, a start at or after the duration). A non-empty `missing` list -> `missing ayahs [..]`. So the **ayah count equals the chapter's**.
4. **Last end fits the measured duration**, the same limits the importer applies: refuse if `published_last_end_ms > measured + 2000`, or if `measured - published_last_end_ms > max(15000, 0.05 * measured)` (`timings do not fit the audio`). Constants named `MAX_OVERRUN_MS`, `MIN_TAIL_MS`, `TAIL_SHARE` with a comment pointing at `TaybahTimingImporter`.
5. **Itqan's own duration agrees** with the measured one: `abs(raw.duration_ms - measured) <= DURATION_TOLERANCE_MS` where `DURATION_TOLERANCE_MS = 2000`; otherwise `duration differs from the measured duration`. (The value is a first guess; the pilot, plan step 4, may show a better one: record the real spread in the PR and let the developer set it. Do not tune it to pass.)
6. **Ayah 1 is rewritten to start at 0** (the normaliser does it) and the published start is recorded as `original_first_start_ms` (an int; `0` when the published start was 0). Every ayah ends where the next starts and the last ends at the measured duration, so the file is contiguous (the importer requires it).

Output object (the committed file; minified, key order as in `export.build_surah`, written with `export.encode` and `_write_atomic`):

```
{"format":1,"kind":"itqan","recitation_key":"<id>","chapter_id":<surah>,
 "audio":{"url":<manifest url>,"bytes":<n>,"sha256":<hex>,"measured_duration_ms":<n>},
 "source":"itqan_published","tool_version":"itqan-published/1","models":null,
 "original_first_start_ms":<int>,
 "ayahs":[{"verse_key":"S:A","verse_id":<tanzil index>,"start_ms":..,"end_ms":..,"segments":null}, ...]}
```
`verse_id` comes from `tanzil_index` exactly as `export.build_surah` does. A rerun with the same inputs writes identical bytes.

## Files to create

### Python

1. `tools/recitation-align/recitation_align/itqan_published.py` (stdlib only, like `published.py`). Public names:
   - `TOOL_VERSION = "itqan-published/1"`, `SOURCE = "itqan_published"`, `MAX_OVERRUN_MS`, `MIN_TAIL_MS`, `TAIL_SHARE`, `DURATION_TOLERANCE_MS`.
   - `build_surah(doc, *, surah, recitation_key, manifest_entry, audio_url, verse_ids, counts) -> dict`: the gate and the output object above. Raises `export.Refused`.
   - `main(argv=None) -> int` with `python -m recitation_align.itqan_published` options: `--recitation-id` (required int), `--in` (folder of `NNN.json` raw documents, required), `--manifest` (default `export.DEFAULT_MANIFESTS["itqan"]`), `--out` (default `export.DEFAULT_OUT_ROOTS["itqan"] / id`), `--tanzil` (default `export.DEFAULT_TANZIL`), `--surah` (repeatable). Prints `NNN: wrote N ayahs` or, to stderr, `NNN: reason`; last line `written X, refused Y`; exit 1 if any surah was refused (as `export.main`). A surah with no raw document is refused `no raw timing document`. Never deletes an existing output file (a refused surah keeps whatever file was there; the developer decides).
2. `tools/recitation-align/tests/test_itqan_published.py` (below).

### Changes in Python

3. `tools/recitation-align/recitation_align/export.py` (constants only): `KINDS` and `MANIFEST_KINDS` gain `"itqan"`; `SOURCES` gains `"itqan_published"`; `DEFAULT_MANIFESTS["itqan"] = REPO_ROOT / "apps/api/resources/itqan/manifest.json"`; `DEFAULT_OUT_ROOTS["itqan"] = REPO_ROOT / "apps/api/resources/recitation-timings/itqan"`. No other change: the aligner export of an untimed Hafs Itqan recitation (plan step 8) then works with `--kind itqan --source aligner`, and both sources are allowed for `itqan` (the `way2quran` aligner-only rule stays). Existing export tests must not change.
4. `tools/mp3quran-ingest/mp3quran_ingest/itqan.py` (from step 3): add `fetch_raw_timings(recitation: ItqanRecitation, api: ItqanApi) -> dict[int, dict]` (one `tracks()` call for the stored `quality` and `source_version`; per surah: `{"surah", "bytes", "sha256", "duration_ms", "ayahs_timings"}` where `bytes` is `size_bytes`; refuse if a surah's api `sha256` or `size_bytes` differs from the stored listing: `the Itqan listing is out of date; run itqan-list again`), and `write_raw_timings(out_dir: Path, docs: dict[int, dict])` (atomic, `NNN.json`, `sort_keys=True`, via `manifest.write_json_atomic`).
5. `tools/mp3quran-ingest/mp3quran_ingest/cli.py`: subcommand `itqan-timings` with `--recitation` (required), `--out` (required folder), `--surah` (repeatable, default all listed), `--itqan-data`, `--api-base`, `--env-file`. Prints `NNN: N ayah(s)` (count of `ayahs_timings`, 0 allowed) and `wrote DIR`. Needs the key? No: timings are public with or without it; the key is sent when present (same rules as step 3: never printed, stored or logged). The raw documents carry no key and no URL.
6. Test additions in `tools/mp3quran-ingest/tests/test_itqan_timings.py` (uses `fake_itqan` from step 3): writes one file per surah with the expected keys; a recitation with no timings writes `ayahs_timings: []`; a stale listing is refused; the key never appears in the folder; idempotent bytes on rerun.

### PHP (apps/api)

7. `app/Domains/Content/Enums/TaybahTimingKind.php`: add `case Itqan = 'itqan';` (value equals the content source code and the folder name). Update the docblock if it lists the cases.
8. `app/Domains/Content/Enums/TaybahTimingSource.php`: add `case ItqanPublished = 'itqan_published';` with a one-line docblock «Itqan's own published ayah timings, normalised.» (the DB column is `varchar(32)`; no migration).
9. `app/Domains/Content/Console/ImportRecitationTimingsCommand.php`: the `--kind` description and the error text list `qf, mp3quran, way2quran or itqan`.
10. `app/Domains/Content/Services/TaybahTimingImporter.php`: in `import()`, right after `[$resource, $recitation] = $resolved;`, if `$first['kind'] === TaybahTimingKind::Itqan && $recitation->riwayah_key !== null && $recitation->riwayah_key !== 'hafs'`, skip every file of the group with reason `riwayah timings need the riwayah table (wave 2)` and `continue`. (A non-Hafs recitation must never write Hafs-keyed rows; null counts as `hafs`.) Nothing else changes: `resolveRecitation()` already looks the resource up with `$kind->value` as the content source code.
11. Tests (Pest, new files only):
    - `apps/api/tests/Unit/Content/TaybahTimingKindTest.php`: `TaybahTimingKind::from('itqan')` exists; `TaybahTimingSource::from('itqan_published')` exists; the cases of the three older kinds keep their values (`qf`, `mp3quran`, `way2quran`).
    - `apps/api/tests/Feature/Content/ItqanTimingImportTest.php`, built like `TaybahTimingImportTest`, with a seeded `itqan` source, an Itqan recitation, chapter audio files and a temp timing folder (`--path`):
      - imports a valid ayah-level file: `taybah_timing_sets.source` is `itqan_published`, `tool_version` `itqan-published/1`, `original_first_start_ms` kept, rows have `segments` null, and the recitation's version bumps once;
      - second import writes nothing (`unchanged`, no version bump);
      - a file whose `audio.url` differs from the chapter audio file's url is skipped with `audio url differs` and the stored set is untouched (the code never deletes stored timings; plan wording «sha change drops the set» means the old set no longer matches the current url and is not served; assert the skip, not a deletion);
      - a file whose `audio.bytes` differs from the audio file's `size_bytes` is skipped with `size differs`;
      - ayah rows not equal to the chapter's ayah count -> `ayah rows do not match the surah`; a gap or an overlap -> `bad ayah range`; a first start not 0 -> `bad ayah range`;
      - last end more than 2 s past the measured duration, or more than max(15 s, 5 %) before it -> `timings do not fit the audio`;
      - a file in `itqan/<id>/` for a recitation that is `riwayah_key = 'warsh'` is skipped with the wave-2 reason (set `riwayah_key` directly on the model in the test);
      - `--kind=itqan` imports only the Itqan folder; `--kind=bogus` fails; the error text names `itqan`;
      - there is no folder `resources/recitation-timings/itqan` in the repo for recitation 12 (assert that importing an empty Itqan folder reports `No timing files found.` and succeeds).

## Tests to write (Python), `tools/recitation-align/tests/test_itqan_published.py`

Use a placeholder Tanzil file (the `tanzil` fixture shape of `test_export.py`: `TANZIL_LINES` with `t` as the text) and numbers only; no Quran text. Cases (one `def test_...` each):
- converts a valid surah: contiguous ayahs, ayah 1 start rewritten to 0 with `original_first_start_ms` equal to the published start, last end equals the measured duration, `segments` all `null`, `source` `itqan_published`, `kind` `itqan`, `verse_id` equals the Tanzil line index;
- `original_first_start_ms` is `0` (an int, not null) when the published start was 0;
- an `ayah_key` for another surah, a non-integer ayah, a boolean `start_ms`: refused (`bad ayah_key` or the field error);
- an `ayah 0` row is dropped, not counted as an ayah;
- missing ayah (fewer rows than the chapter) refused with `missing ayahs [..]`; an extra ayah beyond the count refused (the `normalise` message);
- repeated ayah, non-monotonic starts, a start at or after the duration: refused;
- last end more than 2,000 ms after the duration refused; exactly 2,000 accepted; a tail longer than max(15,000, 5 %) refused, exactly at the limit accepted (use a long fake duration so 5 % is above 15 s for one case);
- Itqan's `duration_ms` 2,001 ms away from the measured one refused; exactly 2,000 accepted;
- sha256 or bytes different from the manifest refused (`audio sha256 differs from the manifest`);
- empty `ayahs_timings` (recitation 12's shape) refused `no published timings`; a missing raw document refused;
- two runs write identical bytes; a refused surah leaves an existing file untouched; exit code 1 when any surah is refused and the others are still written (same as `test_export.py`); output file is minified UTF-8 and the committed key order matches `export.build_surah` (compare the key list of both builders for the same inputs, so the PHP reader's layout cannot drift);
- existing `export` behaviour: `--kind itqan` is accepted by `export.py`'s parser, `--kind itqan --source itqan_published` and `--source aligner` both pass argument parsing, and `way2quran` with `itqan_published` is still refused.

## Behaviour notes for the implementer

- Verse ids and counts come from the Tanzil file as read by `export.tanzil_index`; the recitation is Hafs so this is correct for wave 1. The converter must refuse a manifest recitation whose manifest record is not Hafs: `riwayah` must equal `"حفص عن عاصم"` (constant `HAFS_RIWAYAH_AR`), else exit with `riwayah is not Hafs; wave 2 needs the riwayah table`.
- The audio url written into the file is the manifest's `url` (the R2 url), never Itqan's `audio_url`.
- No file is written for a refused surah. A recitation with some refused surahs is complete only after those surahs are aligned or accepted without highlight; that decision is the developer's, from the printed `written X, refused Y` and the stderr lines (this is the «quality table» of ADR 0124 amendment (b)). Do not create a report file.
- The timing folder naming: `apps/api/resources/recitation-timings/itqan/{recitation_id}/{NNN}.json` (`NNN` = three digits). The PHP discoverer already accepts exactly that.

## Gates

```
cd tools/recitation-align && uv run pytest -q
cd tools/mp3quran-ingest && uv run pytest
cd apps/api && vendor/bin/pint --dirty --format agent && composer qa
```
`composer qa` = `pint --test`, `phpstan analyse` (level 8), `pest --parallel`; environment notes in `docs/plans/phase-6/README.md`. Existing tests in all three suites pass unchanged.

## Out of scope

- The A6(c) pause audit and any aligner run (plan step 8); the quality-mode guard and `add-reciter.yml` (step 6); `ci.py`, `ci_plan.py`, merge scripts.
- `taybah_riwayah_timings` and every non-Hafs recitation (wave 2). Word segments (N16).
- Running the live API, copying audio, committing real timing files (the pilot, step 4 and step 7, produce them).
- Any app, pack, OpenAPI or design change. Editing ADRs, the spec or `CLAUDE.md`.

## Open questions (do not decide; the developer answers)

- **Pause audit (ADR 0124 decision 13, A6(c)).** Required before release for Itqan's published timings, or is the structural gate enough for ayah-level highlighting? If required, it is a follow-up step that needs audio plus the aligner environment (`recitation_align/pauses.py`).
- **Duration tolerance** (`DURATION_TOLERANCE_MS = 2000`, item 5): confirm after the pilot's real spread.
- **Itqan timings checked or imported as-is (plan N15):** this brief builds the checked path as proposed.
