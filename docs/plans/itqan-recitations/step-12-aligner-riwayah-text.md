# Step 12: the aligner and the gate work on a riwayah's own text and keys (Shu'bah, Warsh, Qalun)

Plan: `docs/plans/itqan-recitations.md` (wave 2, steps 11 and 12; "Developer decisions, 19 Dec 2026": N1, N7, N8; "Step 0 result"). ADR 0124 decisions 2, 11, 12, 13 and 15; ADR 0060 decisions 2, 5, 8; ADR 0077 (R5, amendments a to d); ADR 0090 (A1 blob-SHA check, `config/mushaf.php` `quran_text`). Brief written 19 Dec 2026. Read `.claude/agent-rules.md`, `tools/recitation-align/README.md` and the step 5 and step 6 briefs first. Do not commit, push, add dependencies or edit `CLAUDE.md`, ADRs or the spec. No network in tests, no live Itqan, no R2. Never print religious text in a report (counts, keys, paths only). Never write Quran text into a test or fixture: use marked placeholders (`W1 W2`, invented letter groups).

**Depends on** steps 2, 3, 5, 6 (all in the working tree, read 19 Dec 2026). Step 13 (API) reads the numbers file this step creates.

## Goal

1. The tool reads the pinned quran-text per-word files (`shubah`, `warsh`, `qalun`) at runtime, with the blob-SHA check, and turns them into the aligner's text input and the per-riwayah ayah and word counts. It never commits the text and never stores it in the app or the API. Only a numbers file is committed (below).
2. The aligner, completeness check, gate and exporter work on that text and on the riwayah's own `(surah, ayah)` keys, including `ayah 0` for an unnumbered basmala (Warsh and Qalun, Fatiha only).
3. The Itqan workflow (`add-reciter.yml`, source `itqan`) accepts Shu'bah, Warsh and Qalun recitations. al-Duri stays refused.
4. Everything Hafs does stays byte-identical.

## Facts measured on the pinned files (19 Dec 2026; commit `7bdefdead812bc2020644b3be91f22c875a70827`, blob SHAs equal the manifest)

Counted by the planner from `data/mushaf/{key}.csv.gz` (columns `position, surah, ayah, position_in_ayah, page, line, juz, number, number_last, text, rasm_imlai, marks, resegmented`):

| File | Words | Numbered ayahs | `ayah 0` rows | `position_in_ayah` |
| --- | --- | --- | --- | --- |
| hafs | 77,432 | 6,236 | none | contiguous 1..n in every ayah |
| shubah | 77,432 | 6,236 | none | contiguous |
| warsh | 77,431 | 6,214 | surah 1 only (4 words) | contiguous |
| qalun | 77,431 | 6,214 | surah 1 only (4 words) | contiguous |
| duri | 77,431 | 6,217 | surah 1 only | held (plan N2) |

- In all these files the basmala is **not** written in front of ayah 1 of any surah. In Hafs and Shu'bah `1:1` is the basmala (4 words). In Warsh and Qalun the basmala is `1:0` and `1:1` is the first real ayah. So the file text is not in the Tanzil convention (Tanzil writes the basmala in front of ayah 1 of every surah except 1 and 9; `align.basmala_word_count` depends on that).
- Words that normalise to nothing (`text.norm` empty): none in Hafs, Shu'bah, Qalun; one in Warsh (surah 10, ayah 53, position 5). The aligner skips such a word, so that position has no segment. See open question 4.
- Warsh and Qalun merge or split ayahs, so the Hafs opening-letters table does not fit them: Warsh and Qalun `2:1` and `3:1` hold 8 words (not 1), `42:1` holds 12 words and `42:2` holds 10 (the two letter groups of surah 42 are tokens 1 and 2 of `42:1` there, so one ayah carries two letter tokens), `7:1` 14, `19:1` 6, `38:1` 10, `14:1` 10. Shu'bah has the same ayah and word counts as Hafs for every entry of the table, with different spellings.
- Step 0 aligned Warsh recitation 17, surahs 1 and 112, with the unchanged aligner against a Tanzil-format file built from this file (lines `surah|ayah|words joined by space`, including `1|0|basmala`). That worked without the changes below only because it never reached a surah that needs the letters table or the basmala decision.

## Existing code to reuse (paths checked 19 Dec 2026)

- `tools/recitation-align/recitation_align/text.py`: `norm`, `load_tanzil(path) -> {(surah, ayah): text}`.
- `align.py`: `BASMALA_AYAH = (1, 1)`, `BASMALA_FREE_SURAHS = (1, 9)`, `basmala_word_count(surah, ayahs)` (line 162), `MUQATTAAT` (a `(surah, ayah) -> spelled letter names` table, lines 172 to 183), `MuqattaatMismatch`, `_expand_muqattaat(surah, ayahs, out, table)` (line 190; applies an entry to the ayah's first non-basmala token and checks the token's letters against the initials of the names), `_words`, `surah_tokens`, `align_full`.
- Other users of those names: `checkpoints.py` (lines 43 and 486), `gate.py` (lines 18, 283 to 294: a word's letter count and its letters-ayah test, both keyed `(surah, ayah)`), `repair.py` (line 148, and line 157 `ayah == 1`), `repeats.py` (line 314), `completeness.py` (`_basmala`, line 78, reads `ayahs[(1, 1)]`; line 90 `a == 1 and surah not in (1, 9)`), `scripts/pilot_published.py` (lines 53 to 54, 116 to 117, 549 `ayahs = load_tanzil(args.tanzil)`), `scripts/w2q_completeness.py` (line 54), `scripts/w2q_gate.py` (line 232).
- `export.py`: `Refused`, `build_surah`, `map_segments` (QF positions, vocative merge: **Hafs only, unchanged**), `check_aligner`, `manifest_audio`, `encode`, `_write_atomic`, `FILE_RE`, `FORMAT = 1`, `DEFAULT_MANIFESTS`, `DEFAULT_OUT_ROOTS`.
- `gated_export.py`: `null_segments` (reads `verse_key`), `shift_word_starts`, `main`, `KINDS`, `SHIPPED`.
- `quality.py`: `CODE_FILES`, `code_digest`, `QUALITY_VERSION = "q9"`, `PARAMS["WORD_START_SHIFT_MS"] = -80`.
- `ci.py`: `plan_itqan`, `itqan_recitations`, `itqan_surah_list`, `itqan_word_level_surahs`, `ITQAN_HAFS_RIWAYAH_AR`, `ITQAN_HELD`, `chunk_surahs`; `scripts/ci_plan.py`, `ci_merge_manifest.py`, `ci_quality.py`, `ci_itqan_check_manifest.py`, `w2q_*`, `workflow_dump.py`.
- `tools/mp3quran-ingest/mp3quran_ingest/itqan.py`: `SHIPPED_RIWAYAT` (line 39), `HELD_RECITATIONS` (line 38), the checks at lines 344 and 447.
- PHP, the pin and the A1 check to copy in Python: `apps/api/config/mushaf.php` `quran_text`, `apps/api/resources/svg-mushaf/quran-text-7bdefde.json` (`files` maps `data/mushaf/{key}.csv.gz` to `[blob_sha, bytes]`), `app/Domains/Mushaf/Sources/QuranTextSource.php` (`bytes()`, `passes()`, download URL `raw_base/commit/data/mushaf/{key}.csv.gz`).
- Test helpers to copy: `tests/test_front.py` (the `_expand_muqattaat` cases with an invented table), `tests/test_export.py` (`tanzil` fixture, `write_manifest`), `tests/test_gated_export.py`, `tests/test_ci_itqan.py`, `tests/golden/golden_cases.py` and `tests/test_golden_way2quran.py`.

## Decisions taken in this brief (flagged in the report)

1. **Text input = a Tanzil-shaped dict built from the riwayah file, plus the Tanzil basmala convention.** `riwayah_text.load(key).ayahs` is `{(surah, ayah): text}` where each ayah's text is its words in `position_in_ayah` order joined by one space (nothing trimmed, nothing normalised). Then, as Tanzil does, the riwayah's basmala words are written in front of ayah 1 of surahs 2 to 114 except 9. This is a matching key for the aligner's existing "basmala recited or omitted" decision; the exporter never writes those words (they carry `basmala: true`, or are dropped when omitted, exactly as for Hafs). The basmala words come from the file's own basmala: `(1, 0)` when the file has an `ayah 0`, else `(1, 1)`. Surah 1 and surah 9 are left as the file has them. For Warsh and Qalun `1:0` stays a real ayah 0 of surah 1 with 4 words and no `basmala` flag.
2. **Positions in the output are the file's `position_in_ayah`, not QF's.** The aligned `position` is the index in the prefixed line, so for ayah 1 of a surah that got the prefix, `position_in_ayah = position - prefix_words`. No vocative merge, no rank mapping (a word with nothing alignable leaves a gap, which the importer's existing "positions must be 1..N else segments null" rule handles; open question 4).
3. **Timing files for a non-Hafs riwayah are format 2** (new `riwayah_export.py`; Hafs stays format 1 from `export.py`). Layout in "Output file" below. The API reads it in step 13.
4. **A committed numbers-only file** `apps/api/resources/riwayah/ayah-words-7bdefde.json` holds, per riwayah, the per-surah first ayah (0 or 1) and the word count of every ayah, plus the commit and the blob SHA and size of each source file. The API's importer needs the ayah counts at web start inside the Docker image, which has no network and no Quran text (see `ChapterVerseCounts`: «the Tanzil file is not in the Docker image»). Open question 1 (this departs from the plan's wording «from the pinned quran-text file»).
5. **The opening-letters table is derived per riwayah, never copied from Hafs.** See "Opening letters" below.
6. **`code_digest` moves.** `align.py`, `completeness.py`, `gate.py`, `checkpoints.py`, `repair.py`, `gated_export.py`, `pilot_published.py`, `w2q_gate.py`, `w2q_completeness.py` change, and `muqattaat.py`, `riwayah_text.py`, `riwayah_export.py` join `quality.CODE_FILES`. ADR 0077 R5: no non-Hafs file may be released without a calibration record per riwayah and the N3 ear check (plan "Release blockers"). This step builds nothing that releases a file.

## Files to create

### `tools/recitation-align/recitation_align/riwayah_text.py` (standard library only: `csv`, `gzip`, `hashlib`, `io`, `json`, `urllib.request`)

- Constants: `RIWAYAT = ("shubah", "warsh", "qalun")`; `HELD = {"duri": "al-Duri's numbering is not decided (plan N2)"}`; `MANIFEST_PATH = REPO_ROOT / "apps/api/resources/svg-mushaf/quran-text-7bdefde.json"`; `RAW_BASE = "https://raw.githubusercontent.com/quran-ws/quran-text"`; `CACHE_DIR = TOOL_DIR / "out" / "quran-text"` (git-ignored `out/`); `NUMBERS_PATH = REPO_ROOT / "apps/api/resources/riwayah/ayah-words-7bdefde.json"`; `TIMEOUT_SECONDS = 60`.
- `class RiwayahTextError(Exception)`.
- `blob_sha(data: bytes) -> str`: `sha1(b"blob %d\0" % len(data) + data)`, hex. (Same as `SvgMushafDownloader::blobSha`; the pinned files check out with `git hash-object`.)
- `fetch(key: str, *, offline: bool = False, cache_dir: Path = CACHE_DIR, manifest_path: Path = MANIFEST_PATH, opener=urllib.request.urlopen) -> bytes`: refuses `hafs` (`hafs uses the Tanzil file`), a key in `HELD` (the reason), any other key not in `RIWAYAT`. Reads the pin `files["data/mushaf/{key}.csv.gz"]` from the manifest (refuse if the manifest's `commit` is not the module's commit constant, or the file is not listed). A cached copy that passes (size and blob SHA) is returned. A cached copy that fails is deleted. Offline with no valid copy: `RiwayahTextError("no verified cached copy of ...")`. Otherwise download `RAW_BASE/commit/data/mushaf/{key}.csv.gz` with `User-Agent: Taybah/1.0` (no personal data), check size and blob SHA, write atomically (`export._write_atomic` style: temp file then replace), return. A download that fails the check is never cached (`the downloaded ... does not match its pinned size and blob SHA`).
- `@dataclass(frozen=True) class RiwayahText`: `key: str`; `ayahs: dict[tuple[int, int], str]` (Tanzil-shaped, with the basmala prefix, decision 1); `first_ayah: dict[int, int]` (surah -> 0 or 1); `words: dict[tuple[int, int], int]` (file word count per `(surah, ayah)`, no prefix); `basmala_key: tuple[int, int]`; `basmala_words: int`; methods `counts() -> dict[int, int]` (numbered ayahs per surah, ayah 0 not counted), `expected_ayahs(surah) -> list[int]` (`[0, 1..n]` or `[1..n]`), `prefix_words(surah) -> int` (`basmala_words` for surahs 2..114 except 9, else 0), `total() -> int`.
- `parse(data: bytes, key: str) -> RiwayahText`: `gzip` then `csv.DictReader`, required columns `surah, ayah, position_in_ayah, text`; every `surah`, `ayah`, `position_in_ayah` a plain non-negative integer; surah 1 to 114; refuse a row whose `position_in_ayah` is not 1..n contiguous inside its `(surah, ayah)` (`positions of S:A are not contiguous`), a surah with no ayah 1, a numbered ayah gap (ayahs must run first..last with no hole), an `ayah 0` anywhere but surah 1 (`ayah 0 outside surah 1`), an empty `text`. The word text is used byte for byte. Refuse a file with no basmala (neither `(1, 0)` nor `(1, 1)`).
- `load(key, **fetch_kwargs) -> RiwayahText` = `parse(fetch(key, ...), key)`.
- `numbers(text: RiwayahText) -> dict`: `{"first": {surah: 0|1}, "words": {surah: [count per ayah, from first_ayah]}}` (numbers only).
- `write_numbers(path: Path = NUMBERS_PATH, *, texts: list[RiwayahText]) -> None`: writes `{"format": 1, "commit": ..., "files": {key: [blob_sha, bytes]}, "riwayat": {key: {"1": {"first": 0, "words": [...]}, ...}}}` with `sort_keys`, minified, LF, UTF-8, atomic. Only the three `RIWAYAT` keys, in that order. Contains no Quran text.
- `main(argv=None) -> int`: sub-commands `fetch KEY [--offline]` (prints `KEY: N ayahs, M words, blob SHA ok`), `numbers [--out PATH]` (fetches the three files, writes the numbers file; prints one line per riwayah with ayah and word totals). Exit 1 and a one-line `error:` on `RiwayahTextError`.

### `tools/recitation-align/recitation_align/muqattaat.py`

The opening-letters tables (see "Opening letters"). Public: `HAFS` (the current `align.MUQATTAAT`, moved here unchanged, with a one-line note that Tanzil and Hafs text use it), `GROUPS` (surah -> the letter-name groups of that surah in recited order, derived from `HAFS` in the same module so the two cannot drift: e.g. surah 42 lists the groups of `(42, 1)` then `(42, 2)`), `derive(ayahs, *, groups=GROUPS) -> dict[tuple[int, int, int], str]` and `for_ayahs(ayahs) -> dict[tuple[int, int, int], str]` (picks the right table, below).

### `tools/recitation-align/recitation_align/riwayah_export.py` (stdlib plus `export` and `riwayah_text`, no torch)

- `FORMAT = 2`.
- `build_surah(doc, *, file_surah, kind, key, source, audio_url, text: RiwayahText) -> dict` raising `export.Refused`. Same `check_aligner`, same audio and model blocks as `export.build_surah`. Then:
  - `expected = text.expected_ayahs(file_surah)`; empty (surah not in the file) -> `surah is not in the {riwayah} text`.
  - Spoken words = words without `basmala: true`. Group by ayah. An ayah that is not in `expected` -> `ayah N is not in the {riwayah} text`; an expected ayah with no spoken word -> `missing ayah N`. So the ayah count equals the riwayah file's count for the surah.
  - Starts: the first expected ayah starts at 0 (ayah 0 for surah 1 of Warsh and Qalun, else ayah 1). Every later ayah starts at the `start_ms` of its first spoken word. `end = next start`; the last ends at `audio.duration_ms`. Same checks as `export.build_surah` (`starts[n] >= ends[n]`, strictly increasing).
  - Segments per ayah, in the aligner's order: `[position - text.prefix_words(surah) if ayah == 1 else position, start_ms, end_ms]`, one per aligned word, no merge. A computed position below 1 or above `text.words[(surah, ayah)]` -> `ayah N has a word at position P outside 1..W`. A start not before its end -> the same refusal text as `export.build_surah`.
  - Output (minified by `export.encode`, key order as written here):

```
{"format":2,"kind":"itqan","recitation_key":"<id>","riwayah_key":"<warsh|qalun|shubah>","chapter_id":<surah>,
 "audio":{"url":..,"bytes":..,"sha256":..,"measured_duration_ms":..},
 "source":"aligner","tool_version":..,"models":{"align":{..},"asr":{..}|null},
 "original_first_start_ms":null,
 "ayahs":[{"ayah":<0|1..n>,"start_ms":..,"end_ms":..,"segments":[[pos,start,end],..]|null}, ...]}
```
  `kind` is `itqan` only (the folder and content source code); the other kinds are refused (`riwayah timings exist for itqan only`). No `verse_key`, no `verse_id`.
- `null_segments` and `shift_word_starts` of `gated_export` must work on these rows: make `null_segments` identify a row by `row["ayah"]` when the row has that key, else by `verse_key` as today (Hafs output unchanged).

### Numbers file and tests

- `apps/api/resources/riwayah/ayah-words-7bdefde.json`: produced once with `riwayah_text numbers` (needs network once; report the three totals: shubah 6,236 and warsh 6,214 and qalun 6,214 numbered ayahs, and the word totals 77,432, 77,431, 77,431). Commit-ready, LF, no text. Report its size in bytes.
- `tools/recitation-align/tests/test_riwayah_text.py`, `test_muqattaat.py`, `test_riwayah_export.py` (below).

## Files to change

### `tools/recitation-align/recitation_align/text.py`

Add `basmala_key(ayahs) -> (1, 0) if (1, 0) in ayahs else (1, 1)` and `first_ayah(ayahs, surah) -> 0 if (surah, 0) in ayahs else 1`. Tanzil has no `(1, 0)`, so every Hafs result is unchanged.

### `tools/recitation-align/recitation_align/align.py`

- `basmala_word_count`: use `basmala_key(ayahs)` instead of the constant `BASMALA_AYAH` (keep the constant as the Hafs default and note it). Surahs 1 and 9 still return 0.
- `_expand_muqattaat(surah, ayahs, out, table)`: accept the new table shape `(surah, ayah, position) -> names`, where `position` is the file's `position_in_ayah` (the first non-basmala token of an ayah is position `prefix + 1` in the prefixed line, so subtract `n_basmala` for ayah 1). Keep accepting the old `(surah, ayah)` shape so `tests/test_front.py` passes unchanged (a two-element key means position 1). The initials check and the `MuqattaatMismatch` messages stay.
- Every use of `MUQATTAAT` in `align.py` (lines 453, 491), `checkpoints.py` (43, 486), `repair.py` (148), `pilot_published.py` (53, 116), `repeats.py` (314, through `surah_tokens`) takes the table from `muqattaat.for_ayahs(ayahs)`. `gate.py` lines 283 to 294 look a word up as `(word["surah"], word["ayah"], position_in_ayah)`; for Hafs this is the same entry as today.

### Opening letters (`muqattaat.for_ayahs`)

- For text that has no riwayah marker (the Tanzil file) it returns `HAFS` re-keyed to `(surah, ayah, 1)`. This must equal today's behaviour exactly: assert it in a test against the real Tanzil file in `packages/quran-text-check/data/`.
- For a riwayah text: `derive(ayahs)`. For every surah in `GROUPS`, take the surah's tokens in file order (skipping the basmala prefix of ayah 1), and match the surah's letter groups, in order, to its first tokens. A group `G` matches a token when the token's `norm` equals the initials of `G`'s names (the same test `_expand_muqattaat` applies). The entry is `(surah, ayah, position) -> G`. A surah whose groups do not match its first tokens raises `MuqattaatMismatch` naming the surah (never silently skipped). Expected result, measured: Shu'bah gives the same `(surah, ayah)` keys as Hafs; Warsh and Qalun give `(2, 1, 1)`, `(3, 1, 1)`, ... and, for surah 42, two entries on ayah 1 (positions 1 and 2) and none on `42:2`. The implementer lists the derived entries per riwayah in the report by key only. The `derive` signature takes `groups` so tests use invented groups.
- Which table `for_ayahs` uses is decided by a marker on the dict: `riwayah_text.load` returns `ayahs` as a `dict` subclass `RiwayahAyahs` with the attribute `riwayah_key`; a plain dict (Tanzil) is Hafs. (This keeps every caller's signature unchanged.)

### `tools/recitation-align/recitation_align/completeness.py` and the `ayah == 1` sites

- `_basmala(ayahs)`: `norm(ayahs[text.basmala_key(ayahs)])`.
- Wherever the code means "the first ayah of the surah" and writes `ayah == 1`, `ay == 1`, `range(1, ...)` or `n = 1` (found by `grep -n "ayah == 1\|ay == 1\|a == 1\|(surah, 1)\|range(1," recitation_align/*.py scripts/*.py`: at least `completeness.py:90`, `checkpoints.py:259` and `:462`, `repair.py:157`, `align.py:167` and `:202`, `export.py` is Hafs and stays), use `text.first_ayah(ayahs, surah)` when the text can have an ayah 0, and leave the line as is when it means "ayah 1 carries the basmala prefix". Decide per site, and list each site and its decision in the report (key and line only). A site you cannot classify is listed under open question 5, not guessed. **Hafs behaviour must not change at any site.**

### `tools/recitation-align/recitation_align/gated_export.py`

- New option `--riwayah-key` (choices `riwayah_text.RIWAYAT`, default none). With it: `--kind` must be `itqan` (else error), the text is `riwayah_text.load(key)`, `--tanzil` is not read, and rows are built by `riwayah_export.build_surah`. `export.encode` and `export._write_atomic` write them. Without it: the code path is untouched.
- The `source != "aligner"` refusal and all other messages are unchanged for Hafs.

### Scripts: `pilot_published.py`, `w2q_completeness.py`, `w2q_gate.py`

- New option `--riwayah-key` (same choices). With it `ayahs = riwayah_text.load(key).ayahs` replaces `load_tanzil(args.tanzil)`. Passing both `--riwayah-key` and an explicit `--tanzil` is an error (`--riwayah-key replaces --tanzil`). `pilot_published.py` rule: `--riwayah-key` needs `--source-kind itqan` (message `--riwayah-key is for --source-kind itqan`). The emissions file name (`emissions_file`) and everything else is unchanged.
- The aligned `NNN.json` documents keep their shape (words with `surah, ayah, position, word, start_ms, end_ms, confidence, basmala`). `ayah 0` words appear with `"ayah": 0`.

### `tools/recitation-align/recitation_align/quality.py`

`CODE_FILES` gains `recitation_align/muqattaat.py`, `recitation_align/riwayah_text.py`, `recitation_align/riwayah_export.py`. `QUALITY_VERSION` stays `q9` (no threshold changes). Update the one assertion in `tests/test_quality_version.py` that pins the file list, if it exists, and nothing else.

### The Itqan workflow for non-Hafs riwayat

- `tools/mp3quran-ingest/mp3quran_ingest/itqan.py`: `SHIPPED_RIWAYAT` gains the Itqan riwayah names of Shu'bah, Warsh and Qalun, copied from Itqan's `riwayah.name` as returned by the API for recitations 33, 17 and 19 (Arabic `شعبة عن عاصم`, `ورش عن نافع`, `قالون عن نافع`; Itqan riwayah ids 9, 2, 1; checked in `recs.json` of the planner's read). The two error messages at lines 345 and 448 stop saying «wave 1: Hafs only» and say `riwayah is not shipped (ADR 0124 decision 2)`. `HELD_RECITATIONS` is unchanged. al-Duri `27, 28, 167, 198` is not in the shipped set, so listing it is refused as today.
- `tools/recitation-align/recitation_align/ci.py`: new `ITQAN_RIWAYAT = {"حفص عن عاصم": "hafs", "شعبة عن عاصم": "shubah", "ورش عن نافع": "warsh", "قالون عن نافع": "qalun"}` (replaces the single `ITQAN_HAFS_RIWAYAH_AR` check; keep the old constant name as an alias if a test imports it). A test keeps its keys equal to `SHIPPED_RIWAYAT` in `itqan.py` (regex read, no import of the other tool, like the `ITQAN_HELD` test). `plan_itqan`: the refusal `recitation N is not Hafs; wave 2 adds other riwayat` becomes `recitation N has a riwayah that is not shipped (…)` for a name outside the map, and each chunk entry of a non-Hafs recitation gets `"riwayah": "<key>"` (Hafs entries have no such key, so the Hafs plan output is byte-identical: `tests/test_ci_plan_golden.py` must pass unchanged). The plan makes no network call; the align job and the finalize job fetch the riwayah text themselves.
- `.github/workflows/add-reciter.yml` (steps guarded by `inputs.source == 'itqan'` only): each Itqan align step passes `--riwayah-key "${{ matrix.riwayah }}"` when `matrix.riwayah` is not empty (`w2q_completeness.py`, `pilot_published.py`, `w2q_gate.py`), via a shell array like `SURAH_ARGS`; the finalize step `Export committed timing files (Itqan, gated)` gets the same option from the plan output (add `riwayah` per moshaf to the plan's `moshafs` map, or read it with `ci_plan.py --riwayah-of ID`; implementer picks the smaller change and reports it); the PR body sentence names the riwayah. `scripts/workflow_dump.py` stays green (`--guards`, `--check HEAD`; list any new allowed difference as `allowed:`). Every unguarded and MP3Quran step stays identical.
- `scripts/ci_merge_manifest.py` and `ci_quality.py` need no change (they read gate records and aligned files, which have the same shape); confirm with a test (below).

### `tools/recitation-align/README.md`

Add a short «Riwayah text» section: the three keys, `riwayah_text fetch` and `numbers`, the cache folder, the A1 check, that al-Duri is held, and that no text is committed. No religious text in it.

## Behaviour rules and edge cases

- **Quran text.** Never altered, never stored in the app or API, never committed by the tool. The only committed artefact is the numbers file. The cache `tools/recitation-align/out/quran-text/` is git-ignored (verify with `git check-ignore`). Aligned `out/` documents hold the words as the existing Hafs documents do.
- **Blob-SHA check.** A file that fails size or blob SHA is never used and never cached; offline needs a verified cache. A manifest whose `commit` differs from the constant is refused.
- **Ayah counts.** `riwayah_export` refuses a surah whose spoken ayahs differ from `expected_ayahs` in either direction. Shu'bah: 6,236 ayahs, no ayah 0. Warsh and Qalun: 6,214 numbered ayahs plus `1:0`.
- **Ayah 0 (plan N7).** Only Warsh and Qalun surah 1 have it. Its row starts at 0 and ends where ayah 1 starts; ayah 1 starts at its own first spoken word. Every other surah: the first ayah starts at 0 (a recited basmala falls inside it, ADR 0060 decision 8).
- **Hafs and Tanzil paths are byte-identical.** `export.py` is not edited. All golden tests (`tests/golden/*`, `test_golden_*`, `test_export.py`, `test_gated_export.py`, `test_ci_plan_golden.py`, `test_itqan_published.py`) pass unchanged.
- **Shu'bah (plan N8)** uses format 2 and its own `position_in_ayah` like Warsh and Qalun, never the Hafs table.
- **Held.** `riwayah_text.fetch("duri")` and a plan for an al-Duri recitation fail with the hold reason. The 18 no-text recitations (plan N1) stay unlisted.
- **A Fatiha recorded without the basmala (Warsh, Qalun).** The aligner has no recited-or-omitted decision for an ayah 0 (it only decides for the Tanzil-style prefix). Do not add one. The gate's confidence checks decide; the case goes to the quality table and the N3 ear check. Open question 5.
- **Windows.** `PYTHONIOENCODING=utf-8` when running the CLIs (cp1256 breaks the summary). Files are written LF. Four golden tests fail on Windows only from CRLF (content identical); do not touch them and report them.

## Tests to write (all non-torch, no network, placeholders only)

`tests/test_riwayah_text.py` (build a tiny gzipped CSV in `tmp_path` with the real header and placeholder words `W1 W2 ...`; a manifest fixture with its blob SHA):
- `blob_sha` equals `git`'s hash for a known small input (hard-coded expected hex of an invented byte string, computed once).
- `fetch` returns a valid cached copy without calling the opener; deletes a corrupt cache and downloads; refuses a download with a wrong size or SHA and caches nothing; offline without a cache fails; `hafs`, `duri` and an unknown key are refused with their messages; a manifest with another commit is refused.
- `parse`: words joined in `position_in_ayah` order even when rows are shuffled; non-contiguous positions refused; `ayah 0` outside surah 1 refused; a gap in ayah numbers refused; a missing basmala refused; text kept byte for byte (a word with a combining mark survives).
- Basmala convention: a Warsh-style fixture (`1:0` with 2 placeholder words) gives `basmala_key == (1, 0)`, `prefix_words(2) == 2`, ayah 1 of surah 2 starts with the two basmala words, surahs 1 and 9 get no prefix; a Shu'bah-style fixture (`1:1` is the basmala) gives `basmala_key == (1, 1)`; `text.basmala_key` of a Tanzil dict stays `(1, 1)`.
- `counts()`, `expected_ayahs(1)` is `[0, 1..n]` for the Warsh-style fixture and `[1..n]` for the Shu'bah-style one; `numbers()` and `write_numbers` write the exact shape, sorted, minified, no text, identical bytes on a rerun.
- `align.basmala_word_count` on a Warsh-style `RiwayahAyahs` returns the basmala length for surah 2 and 0 for surahs 1 and 9 (import `align` only if torch is importable; otherwise write the case and say it could not run locally).
- Optional real-file test, skipped unless `RIWAYAH_REAL_TEXT=1`: the three files from the cache give 6,236, 6,214 and 6,214 numbered ayahs, and `numbers` equals the committed numbers file. Run it once and report the result.
- The committed numbers file: valid JSON, `commit` equals `config/mushaf.php` and the manifest, its three `files` pins equal the manifest's pins, every surah 1 to 114 present for each riwayah, `first` is 0 only for surah 1 of warsh and qalun, totals as above, and the file contains no Arabic letters (regex `[\u0600-\u06FF]`).

`tests/test_muqattaat.py`:
- `HAFS` equals the old literal (copy the literal into the test as the expected value once); `for_ayahs(load_tanzil(real file))` equals `HAFS` re-keyed to position 1.
- `derive` with invented groups and letters (like `test_front.py`): single-token ayah; a surah whose two groups are tokens 1 and 2 of one ayah; the same groups split across two ayahs; a basmala prefix skipped; a mismatch raises `MuqattaatMismatch` naming the surah.
- `align._expand_muqattaat` accepts both key shapes; `tests/test_front.py` passes unchanged.

`tests/test_riwayah_export.py` (aligned-document fixtures like `test_export.py`, `RiwayahText` built from placeholders):
- Warsh-style surah 1: ayah 0 row present, starts 0, ends at ayah 1's first word; ayah 1 starts at that word; last ends at the audio duration; segments are `[position, start, end]`, no merge, one per word.
- A surah that got the basmala prefix: spoken `position` 3 with `prefix_words == 2` becomes segment position 1; basmala-flagged words are not written.
- Shu'bah-style: no ayah 0; rows `1..n`.
- Refusals: missing ayah, extra ayah, `ayah 0` in a surah that has none, position outside `1..W`, a non-`itqan` kind, start not before end.
- Exact key order of the committed object; `encode` output is minified UTF-8; two runs give identical bytes.
- `gated_export --kind itqan --riwayah-key warsh`: a `pass` surah writes `format 2` under the itqan out root; `segments_null` ayahs (including ayah 0) get `null`; the word-start shift applies and stays within each ayah; `no_highlight` leaves an existing file byte-identical; `--riwayah-key` with another kind refused; **the same input without `--riwayah-key` writes the same bytes as before this step** (compare to the existing Hafs expectations).

`tests/test_ci_itqan.py` (extend): `ITQAN_RIWAYAT` keys equal `SHIPPED_RIWAYAT` in `itqan.py`; a Warsh recitation plans with `"riwayah": "warsh"` in every chunk entry; a Hafs recitation's entries have no `riwayah` key; an al-Duri id and an unknown riwayah are refused with their texts; a mixed dispatch (Hafs and Warsh ids) plans both; the old "is not Hafs" test is replaced, nothing else changes. `tests/test_workflow_dump.py` (extend): the workflow passes `--guards`; the new `--riwayah-key` text sits only in itqan-guarded steps. `tests/test_ci_plan_golden.py` unchanged and green.

`tools/mp3quran-ingest/tests/test_itqan*.py` (extend): the lister accepts Shu'bah, Warsh and Qalun fixtures and still refuses al-Duri and the held ids.

## Gates (exact commands; paste the real output)

```
cd tools/recitation-align && .venv/Scripts/python.exe -m pytest -q
cd tools/mp3quran-ingest && .venv/Scripts/python.exe -m pytest -q
cd tools/recitation-align && .venv/Scripts/python.exe scripts/workflow_dump.py --guards
cd tools/recitation-align && .venv/Scripts/python.exe scripts/workflow_dump.py --check HEAD
```
The recitation-align venv (Python 3.12, torch present) collects every module. Four golden tests fail on Windows only because of CRLF line endings (content identical); report them as the known failures and let nothing else fail. Never `uv run`. LF line endings in every file you write. No PHP in this step. A live check (needs the Hugging Face cache, CPU, a few minutes): align recitation 17 surah 2 or any short surah that needs the letters table, with `pilot_published.py --riwayah-key warsh`, and report that every word aligned, the lowest confidence, and the derived-table keys used; this is a feasibility report, not a calibration.

## Out of scope

- The API, the pack and the importer (step 13); any app, design, OpenAPI or ADR change; `CLAUDE.md`.
- al-Duri (plan N2), the 18 no-text recitations (N1), the jam' five.
- Committing any timing file, copying audio, adding ids to `quran.itqan_released_recitations`, a real workflow dispatch.
- The A6(a) calibration record and the N3 sample sheet for the three riwayat (they need audio and the developer's ear); the `WORD_START_SHIFT_MS` re-measure.
- The Itqan pause audit (step 5 open question) and the report and release guard for Itqan (step 6 open question 3).

## Open questions (do not decide; the developer answers)

1. **Where the API gets riwayah ayah counts.** Built: a committed numbers-only file generated from the pinned files (the Docker image has no network and no Quran text at web start). Alternative: the importer downloads the pinned file with the A1 check like the Madinah import. The plan says «from the pinned quran-text file»; confirm the committed numbers file is acceptable.
2. **Opening letters for Warsh and Qalun.** The tool spells opening-letter tokens as the same letter names as Hafs (`HAFS` groups) and derives where they sit in each riwayah's ayahs. If a riwayah recites some group differently, alignment of that word is weak and only the N3 ear check shows it. Does a scholar need to confirm the letter names per riwayah before release?
3. **The -80 ms word-start shift** (`WORD_START_SHIFT_MS`, calibrated on Hafs Afasy) is applied to Shu'bah, Warsh and Qalun files too. Keep, or measure per riwayah first (same question as plan N3)?
4. **A word with nothing alignable** (Warsh `10:53` position 5, one word in 77,431). It gets no segment, so the importer (step 13) nulls that ayah's segments and the ayah highlights at ayah level only. Accept, or give that word a zero-length span between its neighbours?
5. **Ayah-0 surah recorded without the basmala, and any `ayah == 1` site the implementer cannot classify.** No decision logic is added; the gate's confidence decides. Does the developer want a recited-or-omitted decision for ayah 0 (a new aligner rule, new calibration)?
6. **Releasing without the A6(a) calibration of a new riwayah.** The digest moves with this step. Hafs keeps its records only if the developer accepts the new `code_digest` (step 6 open question 4 is the same question).
