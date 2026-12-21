# Step 6: `add-reciter.yml` gets `source: itqan` (word-by-word timings for the Hafs recitations)

Plan: `docs/plans/itqan-recitations.md` (wave 1, step 6). ADR 0124 decisions 3, 11, 13, 14, 15 and its ADR 0060 / ADR 0077 amendments (a) to (d); ADR 0060, 0061 (amended 5 Nov 2026), 0074, 0077. Brief written 19 Dec 2026. Read `.claude/agent-rules.md` first. Do not commit, push, add dependencies or edit `CLAUDE.md`, ADRs or the spec. Never call the live Itqan API or R2 in tests. Never print religious text in a report (counts, keys, paths only).

**Depends on** steps 2, 3, 5: `ItqanSource`, `mp3quran-ingest ingest --source itqan --recitation N`, `itqan_recitations.json`, `apps/api/resources/itqan/manifest.json`, `recitation_align.itqan_published`, `export.py` kind `itqan`. All exist in the working tree (read 19 Dec 2026).

## Goal

The developer dispatches `add-reciter.yml` with `source=itqan`, `quality=true`, `moshaf_ids=<Itqan recitation ids>`. The workflow, on GitHub CPU runners, chunked like Way2Quran: downloads each surah (bytes checked against the pinned Itqan listing), checks completeness, aligns every complete surah with the whole-surah aligner in quality mode against Tanzil, runs the ADR 0077 gate, copies to R2 only what is not already there, and opens **one PR per recitation** with the word-level timing files (and the manifest if it changed). The PR carries the quality table. Wave 1 = the 39 Hafs recitations in `tools/mp3quran-ingest/mp3quran_ingest/itqan_recitations.json`. Never a push to the default branch.

## Decisions from the code (flagged in the report)

1. **Word-level files replace the ayah-level files, per surah, at the same path.** `recitation_align.itqan_published` (step 5) writes `apps/api/resources/recitation-timings/itqan/{id}/{NNN}.json` (`source: itqan_published`, `segments: null`). `gated_export` writes the same path (`export.DEFAULT_OUT_ROOTS["itqan"] / id / NNN.json`). So the aligner file overwrites the published one in git. `TaybahTimingImporter` needs no change: a different file gives a different `digest`, so `prepare()` returns `unchanged = false` and `write()` does `upsertSet`, `deleteRows`, `insertRows` in one transaction and bumps the resource version once per recitation. A surah the gate does not ship (`no_highlight`, `unavailable`) gets **no** new file, so an existing published ayah-level file stays and still highlights by ayah. The workflow never deletes a timing file. Prove the replacement with the PHP test below.
2. **The aligner path is aligner-only quality mode** (developer, 19 Dec 2026; ADR 0077 amendment a): ayah starts come from the aligner and the gate, not from Itqan's published spans. Itqan's published timings are not an input of this workflow. (The MP3Quran "align words inside published spans" path stays MP3Quran's.)
3. **Quality mode is required for `itqan`.** Plan refuses `source=itqan` without `quality=true` (`quality mode is required for itqan`): there is no ungated Itqan path. `calibrate` stays Way2Quran-only (refused for `itqan`).
4. **`complete` for Itqan means every listed surah already has a word-level file** (a file in `recitation-timings/itqan/{id}/` whose `"source"` is `"aligner"`). The committed manifest holding the surahs does NOT make it complete, because the local batch fills that manifest first. A run always plans **all** listed surahs of a recitation (no subset), so the manifest merge keeps its "all surahs or refuse" rule. A rerun re-aligns surahs the gate refused last time; that is accepted.
5. **Audio already in R2 needs no special branch.** The align job always dry-ingests from Itqan's public storage (verifies size and sha256 against the listing; needs no key), aligns, then the upload step runs the same `ingest --upload --via s3`, whose `upload_if_missing` HEADs R2 and skips an object that is already there (`state exists`, no bytes sent). Add one check that makes this safe: the dry manifest's sha256 and bytes for each surah must equal the committed `apps/api/resources/itqan/manifest.json` entry when that entry exists (`ci_itqan_check_manifest`, below); a difference is a refusal (`the Itqan audio changed after it was copied`).
6. **No R2 gating by the gate for Itqan.** Way2Quran uploads only `available-surahs.json` (P1). For Itqan the audio is Itqan's own bytes and ADR 0124 decision 1 copies every file once, so the upload step uploads **every planned surah**, and `w2q_verify_upload.py` is run with every planned surah. `unavailable` and `no_highlight` surahs are report lines (ADR 0077 amendment b). Open question 2.
7. **Separate itqan steps, not shared ones.** `scripts/workflow_dump.py` (T4/B5) requires every unguarded and mp3quran-guarded step to stay identical to the committed workflow and every Way2Quran marker (`--quality`, `w2q_`, `way2quran-exclude`, `hf-asr-`) to sit only in a step guarded by `inputs.source == 'way2quran'`. So every new step has `if:` containing `inputs.source == 'itqan'`, and `workflow_dump.py` is extended (below). No existing MP3Quran or Way2Quran step changes except the two artifact-name expressions named below.
8. **No report merge, no exclusion, no release guard for Itqan in this step.** `report.py` (`SOURCE = "way2quran"`, reads `way2quran_reciters.json`), `way2quran-exclude` and `release_guard.py` are Way2Quran-specific. ADR 0077 amendment (b) says the developer reads the PR's quality table and adds the id to `quran.itqan_released_recitations`. Open question 3.

## Existing code to reuse (paths checked 19 Dec 2026)

- `tools/recitation-align/recitation_align/ci.py`: `plan_way2quran`, `chunk_surahs`, `surah_weights`, `merge_manifest(committed, parts, moshaf_id, source, *, surah_list)`, `check_source`, `artifact_name`, `parse_done_artifacts`, `drop_done_chunks`, `quality_summary`, `write_text_atomic`, `load_json_or_none`, `parse_chunks`, constants `SOURCES`, `MANIFEST_PATHS`, `SOURCE_LABELS`, `DEFAULT_CHUNKS`, `DONE_PATTERNS`.
- Scripts: `scripts/ci_plan.py`, `ci_merge_manifest.py`, `ci_quality.py` (all `--source` choices come from `ci.SOURCES`), `w2q_completeness.py` (generic: `--reciter` is the manifest `moshaf_id`), `w2q_stage.py` (generic), `w2q_verify_upload.py` (generic), `w2q_explain.py` (generic, only its heading says Way2Quran), `w2q_gate.py`, `scripts/pilot_published.py`.
- `recitation_align/gated_export.py` (`KINDS = ("way2quran",)`), `export.py` (already has `itqan`), `quality.py` (`PARAMS`, `CODE_FILES`).
- `.github/workflows/add-reciter.yml`: the Way2Quran quality steps are the template (step names ending `(Way2Quran quality)`).
- Tests to copy: `tests/test_ci_way2quran.py` (`RaisingApi`, `data_fixture`, `tanzil` fixture, `load_script`, plan and merge cases), `tests/test_workflow_dump.py`, `tests/test_ci_plan_golden.py`, `tests/test_gated_export.py`, `tests/test_pilot_published.py`.
- Ingest: `tools/mp3quran-ingest/mp3quran_ingest/cli.py` (`ingest --source itqan --recitation N --upload --via s3 --manifest PATH`; work folder `out/audio/itqan-{id}`), `itqan.py` (`HELD_RECITATIONS`, `SHIPPED_RIWAYAT`), `tests/test_itqan_cli.py`, `tests/fake_itqan.py`.

## Files to change (Python, standard library only in `scripts/ci_*.py` and `ci.py`)

### `tools/recitation-align/recitation_align/ci.py`

- Constants: `ITQAN_SOURCE = "itqan"`; `SOURCES = (MANIFEST_SOURCE, WAY2QURAN_SOURCE, ITQAN_SOURCE)`; `MANIFEST_PATHS[ITQAN_SOURCE] = "apps/api/resources/itqan/manifest.json"`; `SOURCE_LABELS[ITQAN_SOURCE] = "an Itqan"`; `DEFAULT_CHUNKS[ITQAN_SOURCE] = 20`; `DONE_PATTERNS[ITQAN_SOURCE] = re.compile(r"align-itq-[0-9]+-[0-9]+")`; `ITQAN_SCHEMA = 1`; `ITQAN_HELD = frozenset({18, 20, 26, 29, 34})` (comment: ADR 0124 decision 9; a test keeps it equal to `HELD_RECITATIONS` in `itqan.py`); `ITQAN_HAFS_RIWAYAH_AR = "حفص عن عاصم"`; `ITQAN_TIMINGS_PATH = "apps/api/resources/recitation-timings/itqan"`.
- `artifact_name`: prefix `align-itq-` for itqan (`align-w2q-` and `align-` unchanged).
- `itqan_recitations(data) -> dict[int, dict]`: same shape rules as `way2quran_reciters` (`schema == ITQAN_SCHEMA`, `recitations` list, unique `recitation_id`; each item must carry `tracks` object).
- `itqan_surah_list(item) -> list[int]` (sorted keys of `tracks`, each in 1..114).
- `itqan_word_level_surahs(timings_dir: Path | None, recitation_id: int) -> set[int]`: surahs whose `NNN.json` in `timings_dir/{id}` parses and has `"source": "aligner"`; unreadable or other source: not done. A missing folder gives an empty set.
- `plan_itqan(moshaf_ids, chunks, *, manifest, data, tanzil_path, done_surahs: dict[int, set[int]]) -> dict`: the way2quran shape (collect every refusal, one `refused: ...` error). Refusals, each phrased with the id: `recitation N is not in the Itqan recitation data file`; `recitation N is held (ADR 0124 decision 9)` (id in `ITQAN_HELD`); `recitation N is not Hafs; wave 2 adds other riwayat` (`riwayah_ar != ITQAN_HAFS_RIWAYAH_AR`); `recitation N has no surahs`; `recitation N already has word-level timings for all its surahs` (`set(surahs) <= done_surahs.get(N, set())`). `manifest` is accepted for symmetry and not used to decide completeness (decision 4). Plans every listed surah, chunked with `chunk_surahs`. Makes no network call.
- `plan(...)`: new keyword `itqan_data=None`, `itqan_done=None`; `source == ITQAN_SOURCE` calls `plan_itqan` (needs `itqan_data`, else `CiError("plan: itqan_data is needed for itqan")`).
- `itqan_check_manifest(committed, dry, recitation_id)`: for every surah in the dry manifest record that also exists in the committed record, `sha256` and `bytes` must be equal; else `CiError("the Itqan audio changed after it was copied: surah(s) [..]")`. A surah absent from the committed record is fine.
- `itqan_quality_summary(aligned_dir, gate_dir, surahs) -> str`: markdown for the PR body, counts and confidences only. Header row `| Surah | Verdict | Reasons | Ayahs | Words | Lowest ayah confidence | Ayahs below 0.4 |`. Per surah: `verdict` and `reasons` (count, then the reason codes joined by `, `) from `gate_dir/NNN.json` (missing record: `no record`); ayah, word and confidence columns from `aligned_dir/NNN.json` when it exists, else `n/a`. Footer lines: `Surahs: N. pass: a, repaired: b, no_highlight: c, unavailable: d.` and `no_highlight share: x.x% (ADR 0077 R2 cap 1%, a report line for Itqan).` Reuse the confidence maths of `quality_summary`.

### `tools/recitation-align/scripts/ci_plan.py`

- `--source` already takes `ci.SOURCES`. Add `--itqan-data` (default `tools/mp3quran-ingest/mp3quran_ingest/itqan_recitations.json`) and `--timings-root` (default `REPO / ci.ITQAN_TIMINGS_PATH`).
- Quality rule: replace the single guard with: `quality and source == mp3quran` -> `quality mode is for the way2quran and itqan sources only`; `source == itqan and not quality` -> `quality mode is required for itqan`; calibrate stays `way2quran + quality` only (message unchanged for way2quran; for itqan: `calibration mode is for the way2quran source with quality mode only`). The existing message for mp3quran + quality changes text, so update the one existing test that matches it (named in tests below) and nothing else.
- `itqan` branch: build `done` by calling `ci.itqan_word_level_surahs` per requested id; call `ci.plan(None, ..., source="itqan", itqan_data=..., itqan_done=...)`. No MP3Quran call, no key.
- Print `quality mode: ...` line as today for itqan.

### `tools/recitation-align/scripts/ci_merge_manifest.py`

- `--source itqan` accepted (it already uses `ci.SOURCES`). For itqan: `committed = ci.load_json_or_none(manifest)`; `merge_manifest(committed, parts, id, "itqan")` with no `--data`; then instead of `check_aligned`, require a gate record `NNN.json` in `--gate` (new option, itqan only) for **every** surah in the merged record's `surah_list` (message `gate record missing for surah(s) [..]; refusing a partial reciter`), and refuse an aligned file for a surah not in the list. `--data` and `--refused` keep refusing for non-way2quran sources. Write only when the encoded manifest differs from the file's current text (so an unchanged manifest leaves no diff).

### `tools/recitation-align/scripts/ci_quality.py`

- `--source itqan` with new `--gate DIR` (required for itqan, refused otherwise): writes `ci.itqan_quality_summary`. The surah list is the manifest record's `surah_list`.

### New `tools/recitation-align/scripts/ci_itqan_check_manifest.py`

`--recitation ID --dry PATH --committed PATH` calls `ci.itqan_check_manifest`; exit 1 with `::error::...`, else prints `Itqan audio matches the committed manifest`. A missing committed file passes.

### `tools/recitation-align/scripts/pilot_published.py` (non-torch tests only locally)

- `SOURCE_KINDS = ("mp3quran", "way2quran", "itqan")`.
- `main()`: `--quality` needs `--source-kind way2quran` or `itqan` and `--aligner-only` (message `--quality needs --source-kind way2quran or itqan, with --aligner-only`); `--source-kind way2quran` and `itqan` both need `--aligner-only` (Itqan message names ADR 0124: the workflow aligns every surah itself); `--moshaf` is required for both (`--moshaf (the recitation id) is required with --source-kind itqan`).
- `default_dirs`: itqan base `TOOL_DIR / "out" / "itqan" / str(ident)`, audio `INGEST_OUT / "audio" / f"itqan-{ident}"`, out `base / "aligned"`, same `pauses/refused/asr` children. Way2Quran and MP3Quran values unchanged.
- `default_manifest`: itqan -> `INGEST_OUT / "dry-itqan-manifest.json"`.
- `emissions_file`: prefix `str(ident)` for mp3quran, else `f"{source_kind}-{ident}"` (equals today's `way2quran-{ident}`).
- Nothing else changes: `run_surah`, `run_anchored`, completeness and refusal handling are source-neutral.

### `tools/recitation-align/scripts/w2q_gate.py`

- New option `--source-kind` (choices `way2quran`, `itqan`, default `way2quran`); `repair_tools` reads `args.emissions_dir / f"{args.source_kind}-{args.reciter}-{surah:03d}.npz"` (identical file name for Way2Quran). Docstring: one sentence that Itqan uses it too.

### `tools/recitation-align/recitation_align/gated_export.py`

- `KINDS = ("way2quran", "itqan")`; the `source != "aligner"` refusal message names the kind (`{kind} has no published timings in quality mode; ...`); nothing else. `export.build_surah` already takes the kind. Note: `PARAMS["WORD_START_SHIFT_MS"]` (-80 ms, Q7h) is applied to Itqan files too (same aligner, Afasy-calibrated; Hafs).

### `tools/recitation-align/scripts/workflow_dump.py`

- `--guards` and `--check`: a step guarded by `inputs.source == 'itqan'` is treated exactly like a way2quran-guarded one (`guarded_for_way2quran` accepts either guard; message text names both).
- New allowed differences (listed as `allowed:` lines): dispatch input `source` gains the option `itqan` and a changed `description`; inputs `moshaf_ids`, `quality` descriptions; the plan step's `QUALITY` env value; the `with.name` of step `Upload hand-off` and the `with.pattern` of the two `Download hand-offs` steps (they gain the `itqan` artifact prefix). Anything else still fails.

## Files to change (workflow): `.github/workflows/add-reciter.yml`

Title `Add reciter (MP3Quran, Way2Quran or Itqan)`; header comment gains the Itqan sentence. Action SHAs and versions stay as they are.

Inputs: `source` options `mp3quran`, `way2quran`, `itqan` (description names ADR 0124); `moshaf_ids` description gains "or Itqan recitation ids (Hafs only, wave 1)"; `quality` description "Way2Quran or Itqan (required for Itqan)"; `calibrate`, `chunks` (itqan default 20), `resume_run_id` unchanged.

Plan job: step `Validate inputs and plan`: `QUALITY: ${{ inputs.source != 'mp3quran' && inputs.quality }}`; `CALIBRATE` unchanged (way2quran only). The command line is unchanged.

Align job (environment `taybah-app / production`, the only job with `R2_*`, `ITQAN_API_KEY`, `HF_TOKEN`): new steps, each `if: ${{ inputs.source == 'itqan' }}` (quality is always on), in this order, copied from the Way2Quran quality steps with `--source itqan --recitation "$RECITER"`, `--source-kind itqan`, folder names `itqan-${RECITER}` / `out/itqan/${RECITER}`:

1. `Whisper model revision (Itqan)` and `Cache the Whisper model (Itqan)` (same `ASR_REVISION` and cache key prefix).
2. `Dry-ingest Itqan chunk (download and hash, no upload)`: env `ITQAN_API_KEY: ${{ secrets.ITQAN_API_KEY }}` (optional; an unset secret is fine, the CLI then prints `itqan: no API key set`), `R2_PUBLIC_BASE`; `uv run mp3quran-ingest ingest --source itqan --recitation "$RECITER" "${SURAH_ARGS[@]}" --manifest "out/dry-manifest-${RECITER}-${CHUNK}.json"`. No `set -x`, no `env`/`printenv`, never echo the key.
3. `Check the audio against the committed Itqan manifest`: `python3 ../recitation-align/scripts/ci_itqan_check_manifest.py --recitation "$RECITER" --dry out/dry-manifest-... --committed "$GITHUB_WORKSPACE/apps/api/resources/itqan/manifest.json"`.
4. `Completeness (Itqan)`: `w2q_completeness.py --reciter "$RECITER" --manifest <dry> --audio-dir "$INGEST/audio/itqan-${RECITER}" --out-dir "out/itqan/${RECITER}/completeness" --asr-dir "out/itqan/${RECITER}/asr" --surah ...`.
5. `Align the complete Itqan surahs (quality)`: `pilot_published.py --source-kind itqan --moshaf "$RECITER" --aligner-only --quality --completeness-dir ... --manifest <dry>`; the "no complete surah" early exit as Way2Quran.
6. `Gate (Itqan quality)`: `w2q_gate.py --source-kind itqan --reciter ... --audio-dir ... --aligned-dir out/itqan/ID/aligned ...` (writes a record for every chunk surah).
7. `Upload the Itqan surahs to R2 (last)`: env `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET: quran`, `R2_PUBLIC_BASE: https://audio.taybah-app.com`, `ITQAN_API_KEY`; `ingest --source itqan --recitation ... "${SURAH_ARGS[@]}"` (the chunk's `SURAHS_JSON`, decision 6) `--upload --via s3 --source-dir "out/audio/itqan-${RECITER}" --manifest "out/manifest-${RECITER}-${CHUNK}.json"`, then `w2q_verify_upload.py` with every surah of the chunk. Runs after the gate and never reads a key that is not an environment secret.
8. `Stage hand-off files (Itqan)`: `w2q_stage.py --reciter ... --chunk ... --surahs-json ... --ingest-out tools/mp3quran-ingest/out --align-out tools/recitation-align/out/itqan/${RECITER} --handoff "$RUNNER_TEMP/handoff"`.
9. `Upload hand-off`: the existing step's `with.name` becomes `${{ inputs.source == 'way2quran' && format('align-w2q-{0}-{1}', ...) || inputs.source == 'itqan' && format('align-itq-{0}-{1}', ...) || format('align-{0}-{1}', ...) }}` (keep the mp3quran branch byte-identical in its result).

Job `name` expression gains `Itqan ` for itqan. Steps guarded by `inputs.source == 'mp3quran'` and the no-quality Way2Quran steps are not touched. The existing `Install ffmpeg`, `Cache Hugging Face models`, `Install dependencies (frozen)` steps are unguarded and already serve itqan.

Finalize job (no `R2_*`, no `ITQAN_API_KEY`; `contents: write`, `pull-requests: write` as now): the two download steps' `pattern` gains the itqan prefix (`align-itq-{0}-*`). New steps, all `if: ${{ inputs.source == 'itqan' }}`:
1. `Merge manifest (Itqan, refuses a partial recitation)`: copy `handoff/aligned/*.json`, `handoff/gate`, then `ci_merge_manifest.py --source itqan --moshaf "$ID" --parts "$RUNNER_TEMP/handoff" --aligned out/itqan/ID/aligned --gate "$RUNNER_TEMP/handoff/gate"`.
2. `Export committed timing files (Itqan, gated)`: `uv run python -m recitation_align.gated_export --kind itqan --recitation-key "$ID" --in out/itqan/ID/aligned --gate-dir "$RUNNER_TEMP/handoff/gate" --out "../../apps/api/resources/recitation-timings/itqan/$ID" --source aligner` (nothing to export is a clean exit as in Way2Quran).
3. `Gate details (Itqan)`: `w2q_explain.py --handoff "$RUNNER_TEMP/handoff" --out "$RUNNER_TEMP/gate-details.md"`; a report, never fails the job.
4. `Quality summary (Itqan)`: `ci_quality.py --source itqan --moshaf ID --aligned ... --gate ... --out "$RUNNER_TEMP/quality.md"`.
5. The existing unguarded `Test recitation-align` step runs the full suite (torch included) in CI; unchanged.
6. `Commit, push branch and open PR (Itqan)`: branch `reciter/itqan-${ID}-${GITHUB_RUN_ID}`; refuse if equal to the default branch (copy the Way2Quran check); `git add` the timings folder and the manifest path (`if [ -d ... ]` guards as in the Way2Quran quality step); `nothing changed` error when nothing staged; commit `Reciter: Itqan recitation ${ID} (quality, run ${GITHUB_RUN_ID})`; PR title `Reciter: Itqan recitation ${ID} (quality)`; body = a sentence (automated quality run, ADR 0124, ADR 0077 amendment b, word-level files replace the ayah-level file of every surah that passed the gate, a surah that did not keeps its existing file or plays without highlight, the recitation stays hidden until its id is in `quran.itqan_released_recitations`) + the quality table + the gate details. Only `GH_TOKEN: ${{ github.token }}`; never a push to `main`.

Secrets and environment: `R2_*`, `HF_TOKEN` and `ITQAN_API_KEY` appear only under the align job's steps (job environment `taybah-app / production`). A grep-style test below enforces it. The developer must create the environment secret `ITQAN_API_KEY` first (optional but wanted: `c=` usage attribution).

## Tests

All Python tests are non-torch (do not import `torch`), no network, placeholder Tanzil text and ids only.

`tools/recitation-align/tests/test_ci_itqan.py` (new, copy the helpers of `test_ci_way2quran.py`; `itqan_fixture()` with recitations that carry `tracks`, `riwayah_ar`):
- `plan_itqan` chunks every listed surah, makes no API call (`RaisingApi`), ignores the PHP source.
- Refusals with the exact texts above: unknown id; held (`18`, `20`, `26`, `29`, `34`, each); non-Hafs; no tracks; complete (every surah has a word-level file `{"source": "aligner"}`); NOT complete when the files are `itqan_published`; NOT complete when the committed manifest holds all surahs but no timing file exists; partial done set is planned in full.
- Every refusal is collected in one error (like `test_plan_way2quran_collects_every_refusal`).
- `ITQAN_HELD` equals `HELD_RECITATIONS` parsed from `tools/mp3quran-ingest/mp3quran_ingest/itqan.py` with a regex (no import of the other tool); the real `itqan_recitations.json` plans every id in it without network (as `test_real_data_file_plans_both_reciters_without_network`).
- Artifact names: `align-itq-11-1`; the three prefixes never collide; `parse_done_artifacts` accepts only its own source; `drop_done_chunks` for itqan.
- `ci_plan.py` script: itqan + quality writes `chunks` and `moshafs` to `$GITHUB_OUTPUT`; **itqan without quality exits 1 (`quality mode is required for itqan`); `QUALITY=true` in the environment alone is enough; mp3quran + quality exits 1 (`quality mode is for the way2quran and itqan sources only`); way2quran + quality still works; itqan + calibrate exits 1; a held id exits 1 and prints `::error::`; a complete recitation exits 1.**
- `itqan_check_manifest`: equal passes, a changed sha256 or bytes fails and names the surah, an absent committed record passes.
- `ci_merge_manifest.py --source itqan`: creates the manifest when absent; replaces only its recitation; refuses a missing surah, a surah in two parts, a missing gate record, an aligned file for a surah not listed; an unchanged result writes no new bytes (mtime or content equal); `--data`/`--refused` with itqan exit 2.
- `itqan_quality_summary` and `ci_quality.py --source itqan`: a table of pass, repaired, no_highlight, unavailable rows from fixture gate records, footer counts and the no_highlight share, `n/a` columns for a surah with no aligned file, no text in the output.
- Existing test updated: the one in `tests/test_ci.py` or `tests/test_ci_way2quran.py` that asserts the old mp3quran quality message (find with `grep -n "quality mode is for" tests`). No other existing assertion changes.

`tools/recitation-align/tests/test_gated_export.py` (extend): `--kind itqan` writes the file under the itqan out root, `kind` is `itqan`, `source` `aligner`, `segments` non-null for a passing surah, an itqan file overwrites an existing `itqan_published` file at the same path, a `no_highlight` surah leaves an existing file byte-identical, `way2quran` output stays byte-identical for the same input.

`tools/recitation-align/tests/test_pilot_published.py` (extend only with parse-level cases that need no torch; if the module cannot be imported without torch locally, write the cases anyway and run them in CI): `--source-kind itqan` needs `--aligner-only` and `--moshaf`; `--quality` accepted for itqan, refused for mp3quran; `default_dirs("itqan", 11, aligner_only=True)` paths; `emissions_file(..., "way2quran", 1, 2)` equals the old name and itqan gets `itqan-11-002.npz`.

`tools/recitation-align/tests/test_workflow_dump.py` (extend): the real `add-reciter.yml` passes `--guards`; every new itqan step has `inputs.source == 'itqan'` in its `if`; a copy of the workflow with `--quality` inside an unguarded step fails; `--check HEAD` against the pre-change workflow reports only the allowed differences listed above and exits 0 (use a fixture YAML pair if git is unavailable); a changed MP3Quran step still fails. **Secret placement:** parse the workflow and assert that `secrets.R2_*`, `secrets.HF_TOKEN` and `secrets.ITQAN_API_KEY` occur only in steps of the `align` job, never in `plan` or `finalize`, and that no step has `run:` text containing `ITQAN_API_KEY` outside an `env:` mapping or `echo`/`set -x`; the `align` job's `environment` is `taybah-app / production`; no step runs `git push` to a ref that is not `$BRANCH` and every push step contains the default-branch refusal.

`tools/mp3quran-ingest/tests/test_itqan_cli.py` (extend only if no equivalent exists; `grep -n "exists" tests/test_itqan_cli.py` first): a dry run with a populated committed manifest and no R2 settings makes no store call and does not touch the committed manifest; `--upload --via s3` when the objects already exist in the (moto) store reports `exists` for every surah, uploads 0 and leaves the manifest bytes equal; the key sentinel never appears in output.

PHP (new file only): `apps/api/tests/Feature/Content/ItqanWordTimingImportTest.php`, built like `ItqanTimingImportTest` (read it first): import an ayah-level file (`source itqan_published`, `segments` null), then a word-level file for the same surah and audio (`source aligner`, valid `[position, start, end]` segments for the placeholder word layout): the set's `source` becomes `aligner`, `taybah_recitation_timings.segments` are non-null, rows are replaced (count equals the surah's ayahs), the resource version bumps exactly once more, and a third import writes nothing (`unchanged`).

## Gates (run all; paste the real output)

```
cd tools/mp3quran-ingest && .venv/Scripts/python.exe -m pytest -q
cd tools/recitation-align && py -3 -m pytest -q tests/test_ci_itqan.py tests/test_ci.py tests/test_ci_way2quran.py tests/test_ci_plan_golden.py tests/test_gated_export.py tests/test_export.py tests/test_itqan_published.py tests/test_workflow_dump.py
cd tools/recitation-align && py -3 scripts/workflow_dump.py --guards
cd tools/recitation-align && py -3 scripts/workflow_dump.py --check HEAD
cd apps/api && vendor/bin/pint --dirty --format agent && vendor/bin/pest tests/Feature/Content/ItqanWordTimingImportTest.php tests/Feature/Content/ItqanTimingImportTest.php
```

Never `uv run` on Windows here. 22 recitation-align test modules import torch and cannot be collected locally (pre-existing); do not "fix" that, and say in the report which torch-dependent tests you wrote but could not run. `workflow_dump.py` needs PyYAML; if `py -3` lacks it, report that and run the YAML assertions through the test file only. `composer qa` is the developer's final gate (the PHP change is one new test file). A real dispatch is not part of this step (the pilot is step 4); do not run the workflow.

## Out of scope

Non-Hafs recitations (wave 2: the riwayah text input, `taybah_riwayah_timings`), the `calibrate` mode for Itqan, the persistent per-recitation report `checks/itqan-{id}.json`, `way2quran-exclude` and `release_guard.py` for Itqan, adding ids to `quran.itqan_released_recitations`, the A6(c) pause audit of Itqan's published timings (step 5 open question), any app, pack, OpenAPI or design change, editing ADRs or `CLAUDE.md`, committing real timing files, secrets creation.

## Open questions (the developer answers; do not decide)

1. **A surah the word-level gate refuses but that already has an Itqan ayah-level file** (`no_highlight` or `unavailable`): keep the published ayah-level file (this brief's default, because the workflow never deletes and the file passed step 5's gate), or delete it so the surah plays without highlight as the ADR 0060 amendment says for a surah that fails the gate? Deleting needs a new explicit step and a PR diff line.
2. **Incomplete Itqan files** (completeness verdict not `complete`, so `unavailable`): this brief still copies them to R2 (Itqan's bytes, ADR 0124 decision 1) and lists them in the PR table. Or exclude them like Way2Quran, which needs an `excluded` field in `itqan_recitations.json` and `ItqanSource` changes?
3. **Persistent report and release guard for Itqan.** ADR 0077 amendment (b) says the developer reads the PR's quality table and lists the id. Do you also want `checks/itqan-{id}.json` (the Way2Quran report format) and a guard script that refuses a release without it? That means generalising `report.py` (`SOURCE`), `w2q_report.py` and `release_guard.py`.
4. **`code_digest` moves.** `quality.CODE_FILES` includes `export.py` (already edited by step 5), `gated_export.py`, `pilot_published.py` and `w2q_gate.py`, all edited here. Any committed A6(a) record or Way2Quran report keyed to the old `code_digest` stops matching (ADR 0077 R5, P17). `checks/` has no `a6a-afasy.json` today, so nothing committed breaks, but a calibration run is needed before any Hafs release under the new digest. Accept, or restrict the edits to copies?
5. **Quality mode required for Itqan** (decision 3) and **always planning all surahs** (decision 4): confirm. The alternative is a `--surahs` filter, which makes the manifest merge more complex.
6. **Where CI gets the audio:** Itqan's public storage (this brief; needs no key, verified against the pinned sha256) or R2's `audio.taybah-app.com` (already holds the bytes after the local batch, no Itqan egress, but the ingest tool has no R2-download mode and would need one).
7. **The -80 ms word-start shift** (`WORD_START_SHIFT_MS`, calibrated on QF Afasy) applies to Itqan files. Confirm for other Hafs reciters, or measure first (plan N3 is the non-Hafs equivalent).
