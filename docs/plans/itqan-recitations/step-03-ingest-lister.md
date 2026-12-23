# Step 3: Itqan ingest adapter and lister (Python, `tools/mp3quran-ingest`)

Plan: `docs/plans/itqan-recitations.md` (wave 1, step 3). ADR 0124 decisions 1, 4, 9, 11, 14. Brief written 18 Dec 2026. Read `.claude/agent-rules.md` and `tools/mp3quran-ingest/README.md` first. Local dev tool; never runs on the server. Do not commit, add dependencies (stdlib `urllib` only, like `api.py`), or run any upload. Never print or store the API key.

## Goal

`mp3quran-ingest itqan-list --recitation N [--quality SLUG] [--write]` reads one recitation from the Itqan API and records a reviewed entry in a committed data file. `mp3quran-ingest ingest --source itqan --recitation N` then copies its surah files once to R2 (`--via s3` only), verifying every file against Itqan's `sha256` and `size_bytes`, and writes `apps/api/resources/itqan/manifest.json` in the shape the API step (step 2) imports.

All existing tests pass unchanged (the only edit to an existing test file is one token in `tests/conftest.py`, below).

## Verified facts (18 Dec 2026)

- API base `https://api.cms.itqan.dev`. `GET /recitations/?id=11&page_size=1` gives one recitation: `id`, `name`, `reciter{id,name}`, `riwayah{id,name}`, `publisher{id,name}`, `surahs_count`, `qualities[{slug,is_default,generated,...}]`, `timing_level`. `Accept-Language: ar` gives Arabic names, `en` English.
- `GET /recitations/{id}/versions/?quality=SLUG` gives a list of `{name: "1.0", label, summary, tracks_count, created_at}`; `name` is the value for `?version=`.
- `GET /recitations/{id}/?page_size=200&quality=SLUG&version=NAME` gives `{results: [track...], count}`; track: `surah_number`, `audio_url`, `duration_ms`, `size_bytes`, `bitrate_kbps`, `sha256`, `sample_rate_hz`, `channels`, `generated`, `ayahs_timings[{ayah_key,start_ms,end_ms,duration_ms}]`. `?version=` serves audio and timings exactly as in that version.
- The key goes in header `X-API-Key`. With a valid key, `audio_url` comes back with `?c=<slug>` (e.g. `?c=taybah-139f`): Itqan asks apps to keep `c=` when downloading (usage statistics). Without the key there is no `c`.
- `storage.cms.itqan.dev` is public: HEAD and GET work without the key; `Content-Length` equals `size_bytes`; `Accept-Ranges: bytes`; `Last-Modified` and `ETag` are sent.
- The key lives in the environment variable `ITQAN_API_KEY` and in the gitignored `tools/mp3quran-ingest/.env` (`.env.example` already names it).
- Held recitations: 18, 20, 26, 29, 34 (jam', ADR 0124 decision 9). Qualities: `default` except 11 (`128kbps`), 131 (`128kbps-1`), 190 (only `192kbps-with-effects`).
- 8,600 tracks over 77 recitations: the data file will be about 1.5 MB; the committed manifest about 3.5 MB when all are copied (accepted; see Open questions).

## Rules the code must enforce

1. **Key.** Read only through `config.load_itqan_settings` (below): the environment first, then the env file (same lookup as the R2 settings). Sent only as `X-API-Key` to the API base. Never in a URL, a log line, an exception message, the data file, the manifest, or a repr. A test greps for it.
2. **`c=` parameter.** The data file and the manifest store `source_url` **without** `c`. The downloader fetches the URL **as the API returned it** (with `c`) when a key is set. So `ItqanSource.source_url(surah)` returns the stored URL without `c` (this is what `pipeline.file_entry` records) and `ItqanSource.download_url(surah)` returns the URL for HEAD and GET.
3. **Copy only.** `copy_modes = frozenset({"s3"})`. `--via worker` is refused in the CLI (message names ADR 0124 and that the Worker is pinned to `cdn.mp3quran.net`) and by `run_ingest` (existing `copy_modes` check).
4. **Bytes unchanged.** No transcode, no tag or cover-art stripping. The R2 object is the downloaded file; `size` and `sha256` of the local file must equal the listed `bytes` and `sha256`, else `IngestError` (nothing is uploaded for that surah).
5. **Key of the object** = `audio/itqan/{recitation_id}/{surah:03}-{sha256[:16]}.mp3` through the existing `keys.object_key(..., prefix="audio/itqan")`. The 16 hex digits equal the first 16 of Itqan's sha256 (test).
6. **Held and unshipped.** The lister refuses ids in `HELD_RECITATIONS = frozenset({18, 20, 26, 29, 34})` and a riwayah not in `SHIPPED_RIWAYAT = {"حفص عن عاصم"}` (the Arabic text Itqan returns with `Accept-Language: ar`; wave 2 adds entries). The same two checks run again when an entry is loaded from the data file (a hand edit cannot smuggle one in).
7. **Quality is explicit.** `--quality` defaults to `default`. The lister refuses a slug that is not among the recitation's `qualities`, or whose entry has `generated: true`, or a track with `generated: true`. It never guesses another slug: for 11 the caller passes `--quality 128kbps`; the refusal message lists the available slugs. (190's effects-only slug works only when passed explicitly; whether to list it is the developer's decision, plan N12.)
8. **User-Agent** is the existing `api.USER_AGENT` (no personal data). One request every call; no concurrency.
9. **Retries:** 429 and 5xx on API calls retry with backoff `(2.0, 4.0, 8.0)` seconds (injectable `sleep` and `backoff`, as `remote.head_file`), honouring `Retry-After` when it is an integer of at most 60. 4xx other than 429 fail at once. Error messages carry the path, never headers.

## Files to create

### `tools/mp3quran-ingest/mp3quran_ingest/itqan.py`

Module docstring in the style of `way2quran.py`. Constants: `SCHEMA = 1`, `SOURCE = "itqan"`, `KEY_PREFIX = "audio/itqan"`, `API_BASE = "https://api.cms.itqan.dev"`, `STORAGE_HOST = "storage.cms.itqan.dev"`, `COPY_MODES = frozenset({"s3"})`, `HELD_RECITATIONS`, `SHIPPED_RIWAYAT`, `SURAH_COUNT = 114`.

Classes and functions (exact names):

- `class ItqanApi` with `__init__(self, base_url: str = API_BASE, api_key: str = "", timeout: float = 60.0, *, backoff: tuple[float, ...] = (2.0, 4.0, 8.0), sleep: Callable[[float], None] = time.sleep)`; property `has_key`; `get_json(self, path: str, language: str = "ar", **params: str) -> Any` (urlencode params; headers `User-Agent`, `Accept: application/json`, `Accept-Language`, and `X-API-Key` only when a key is set; failures raise `ApiError`); `recitation(self, recitation_id: int, language: str) -> dict` (the single result of `/recitations/?id=N&page_size=1`; `IngestError` if `count != 1` or `results[0]["id"] != N`); `versions(self, recitation_id: int, quality: str) -> list[dict]`; `tracks(self, recitation_id: int, quality: str, version: str) -> list[dict]` (one request, `page_size=200`; `IngestError` unless `count == len(results)` and `count == recitation["surahs_count"]` is checked by the caller).
- `@dataclass(frozen=True) class ItqanTrack`: `surah: int`, `url: str` (no `c`), `bytes: int`, `sha256: str`, `duration_ms: int`.
- `@dataclass(frozen=True) class ItqanRecitation`: `recitation_id: int`, `reciter_id: int`, `name_ar: str`, `name_en: str`, `riwayah_ar: str`, `quality: str`, `source_version: str`, `tracks: dict[int, ItqanTrack]` (sorted by surah). Method `to_json()`.
- `strip_client_tag(url: str) -> str`: removes the query parameter `c` (and only `c`). If any other query parameter remains, raise `IngestError("an unexpected query parameter in an Itqan audio URL")`. Fragment must be empty.
- `parse_track(raw: Any, recitation_id: int) -> ItqanTrack`: validates `surah_number` int 1..114; `audio_url` `https`, host exactly `STORAGE_HOST`, path ends `.mp3`; `size_bytes` int at least 1 (not bool); `sha256` 64 lowercase hex; `duration_ms` int at least 1; `generated` is `False`. Every refusal names the recitation id and surah, never a value of the key.
- `parse_recitation(raw: Any) -> ItqanRecitation` and `parse_document(doc: Any) -> list[ItqanRecitation]`: the data-file schema below; exact key sets (refuse unknown keys); recitation ids and surah keys unique; id not in `HELD_RECITATIONS`; `riwayah_ar` in `SHIPPED_RIWAYAT`; `source_version` and `quality` non-empty text; tracks non-empty.
- `load_recitations(path: Path | None = None) -> list[ItqanRecitation]` (uses `object_pairs_hook` that refuses a repeated key; import `_refuse_duplicate_keys` from `.way2quran`), `find_recitation(recitation_id: int, path: Path | None = None) -> ItqanRecitation` (`IngestError` if absent), `stored_recitation`, `write_recitation(path, recitation)` (merge, validate the whole document with `parse_document`, write atomically with `manifest.write_json_atomic(path, doc, sort_keys=False)`), `to_document(list)` (sorted by `recitation_id`).
- `list_recitation(*, recitation_id: int, quality: str = "default", name_ar: str | None = None, name_en: str | None = None, api: ItqanApi) -> ItqanRecitation`: refuses held ids; fetches the recitation in `ar` and `en`; checks riwayah text; checks the quality rule 7; picks the version with the greatest `created_at` from `versions()` (ties: the greatest `name`); fetches the tracks with that `version`; maps with `parse_track` (url through `strip_client_tag`); requires one track per `surah_number` and `len(tracks) == surahs_count`. Names default to the API's `name` in each language; the overrides are for the developer's approved wording.
- `class ItqanSource` (frozen dataclass, the protocol in `sources.py`): fields `recitation: ItqanRecitation`, `download_urls: dict[int, str] = field(default_factory=dict)`, `source: str = SOURCE`, `key_prefix: str = KEY_PREFIX`, `copy_modes = COPY_MODES`, `record_last_modified: bool = True`. Property `meta` returns `{"moshaf_id": recitation_id, "reciter_id", "name_ar", "name_en", "riwayah": riwayah_ar, "moshaf_name": riwayah_ar, "surah_list": sorted surahs, "source_version", "quality"}`. Methods `source_url(surah)` (stored url, no `c`), `download_url(surah)` (`download_urls.get(surah)` or the stored url), `expected_file(surah) -> tuple[int, str]` (`bytes`, `sha256`). Unknown surah: `IngestError` like `Way2QuranReciter.file_for`.
- `open_source(recitation: ItqanRecitation, api: ItqanApi) -> ItqanSource`: without a key, `download_urls` stays empty (the public storage URL is used). With a key, it makes one `tracks()` call for the stored `quality` and `source_version`, and for each listed surah requires: the returned url minus `c` equals the stored url, and `size_bytes` and `sha256` equal the stored ones; otherwise `IngestError("the Itqan listing of recitation N is out of date; run itqan-list again")`. The returned urls (with `c`) become `download_urls`.

### `tools/mp3quran-ingest/mp3quran_ingest/itqan_recitations.json`

Initial content exactly: `{"schema": 1, "recitations": []}` plus a trailing newline. Written only by `itqan-list --write`. Entry shape (key order as written by `to_json`):

```json
{
  "recitation_id": 11,
  "reciter_id": 2,
  "name_ar": "...",
  "name_en": "...",
  "riwayah_ar": "حفص عن عاصم",
  "quality": "128kbps",
  "source_version": "1.0",
  "tracks": {"1": {"url": "https://storage.cms.itqan.dev/media/uploads/assets/11/recitations/106/001.mp3", "bytes": 811488, "sha256": "<64 hex>", "duration_ms": 46871}}
}
```
No `c`, no key, no timings (step 5 reads timings from the API).

### Tests (pytest; no network: a fake server on 127.0.0.1)

- `tests/fake_itqan.py`: like `fake_way2quran` (read `tests/fake_way2quran.py`): a `ThreadingHTTPServer` serving `/recitations/` (filter `id`), `/recitations/{id}/versions/`, `/recitations/{id}/` and `storage` paths from one host; configurable `api_key` (requests without `X-API-Key` equal to it get tracks without `c`; with it, `audio_url` gets `?c=taybah-test`); records every request as `(method, path, query, headers_subset)` so tests can assert the header and `c`. Placeholder bytes only (`placeholder_audio`). Fixture `itqan_host` (also add it to the imports of the test files; do not put it in `conftest.py`).
- Add the one token `"ITQAN_API_KEY"` to `R2_NAMES` in `tests/conftest.py` (so a real shell variable never reaches a test).
- `tests/test_itqan_data.py`: parse a good document; refuse each of: unknown key, missing key, duplicate `recitation_id`, duplicate JSON key (repeated surah), surah outside 1..114, bad sha256 (uppercase, 63 chars), `bytes` 0 or bool, non-https url, other host, url with a query other than `c`, `generated: true`, held id 18 (and 20, 26, 29, 34), riwayah not shipped; `strip_client_tag` keeps the rest of the URL; the object key of a track equals `audio/itqan/11/001-<first 16 hex of the listed sha256>.mp3`.
- `tests/test_itqan_list.py`: lister against the fake host: lists 3 tracks, versions pick the newest `created_at`, entry has no `?` anywhere in any url; `quality default` refused for a recitation whose qualities are `128kbps` and `with-fx` (message lists slugs) and accepted with `--quality 128kbps`; generated quality and generated track refused; a held id refused before any request is made (`requests == []`); `count != surahs_count` refused (a partial recitation with `surahs_count == 2` and 2 tracks is accepted, `surah_list` is those two); `--write` merges and is byte-idempotent (run twice, equal bytes); a second recitation keeps the first; the key never appears in stdout/stderr, the data file or any exception text (sentinel `ITQAN-KEY-DO-NOT-LEAK-5d2c19`), and `ItqanSettings` repr hides it; 403 from the API gives an error that does not contain the key; 429 then 200 retries (inject `sleep`).
- `tests/test_itqan_cli.py`: the same style as `tests/test_way2quran_cli.py` (read it first). Cases: `ingest --source itqan --recitation 11` dry run downloads, hashes, writes `out/dry-itqan-manifest.json` (use `--manifest tmp`), uploads nothing; `--upload --via s3` with the moto `store` fixture uploads, manifest entry has `source_url` without `c`, `source_etag`, `source_last_modified`, `bytes`, `sha256`, key `audio/itqan/11/001-...mp3`, record carries `source_version` and `quality`; with a key set, the storage request carried `c=taybah-test` and the HEAD too; without a key it carried no `c`; `--via worker` refused with the ADR 0124 message and **no** request made; `--moshaf` or `--reciter` with `--source itqan` refused; `--recitation` with another source refused; sha256 mismatch (served bytes differ) refused and nothing uploaded; size mismatch (HEAD `Content-Length` differs from the listed bytes) refused before the download; a stale listing (api sha differs from the data file) refused; rerun is idempotent (second run uploads 0, manifest bytes equal); `select_surahs` refuses a surah not listed; the manifest file loads in `load_manifest(path, public_base, "itqan")` and fails for source `mp3quran`.

## Files to change

### `mp3quran_ingest/config.py`

- Add `DEFAULT_ITQAN_MANIFEST = REPO_ROOT / "apps" / "api" / "resources" / "itqan" / "manifest.json"`, `DEFAULT_DRY_ITQAN_MANIFEST = TOOL_ROOT / "out" / "dry-itqan-manifest.json"`, `DEFAULT_ITQAN_DATA = TOOL_ROOT / "mp3quran_ingest" / "itqan_recitations.json"`, `DEFAULT_ITQAN_API_BASE = "https://api.cms.itqan.dev"`, `ITQAN_KEY_NAME = "ITQAN_API_KEY"`.
- Add `@dataclass(frozen=True, repr=False) class ItqanSettings` with `api_key: str`, `api_base: str`; `__repr__` returns `"ItqanSettings(api_base=..., api_key=<hidden>)"`.
- Add `load_itqan_settings(environ=None, env_file=DEFAULT_ENV_FILE, *, api_base=None) -> ItqanSettings` using the existing `_lookup`. The key is **optional** (empty string when unset); an unset key is not an error (storage is public); the CLI prints one line `itqan: no API key set; downloads carry no client tag` when empty.

### `mp3quran_ingest/sources.py`

- Docstring: Itqan is now an adapter too. In the `ReciterSource` protocol add (as documented comments) the two optional members `download_url(surah) -> str` and `expected_file(surah) -> tuple[int, str]`; they are optional because `tests/test_sources.py` defines its own source without them.
- Do not change `Mp3QuranSource`.

### `mp3quran_ingest/pipeline.py`

- In the surah loop, replace `url = source.source_url(surah)` by two names: `url = source.source_url(surah)` (recorded) and `fetch_url = getattr(source, "download_url", source.source_url)(surah)`; use `fetch_url` for `head_file` and `download_file` and keep `url` for `file_entry(source_url=...)` and `copy_via_worker`.
- `expected = getattr(source, "expected_file", None)`; after `head_file`, if `expected` is set and `remote.content_length != expected(surah)[0]` raise `IngestError(f"{name}: source Content-Length {remote.content_length} differs from the listed {expected(surah)[0]}")` before any download; after `digest` and `size` are computed raise `IngestError(f"{name}: downloaded file differs from the listed size or sha256")` if `(size, digest) != expected(surah)`, before any upload.
- A source without these members behaves exactly as before (MP3Quran and Way2Quran outputs stay byte-identical; their tests prove it).

### `mp3quran_ingest/cli.py`

- Docstring and `prog` text mention Itqan; `--source` choices `("mp3quran", "way2quran", "itqan")`; new options on `ingest`: `--recitation` (`_positive_int`, "Itqan recitation id, for example 11"), `--itqan-data` (`Path`, default `DEFAULT_ITQAN_DATA`), `--itqan-api-base` (default `DEFAULT_ITQAN_API_BASE`).
- `_check_source_args`: add the itqan branch (requires `--recitation`; refuses `--moshaf` and `--reciter`; refuses `--via worker` with: `--via worker is refused for itqan: the copy Worker is pinned to MP3Quran (ADR 0124 decision 14); use --via s3`). In the other two branches refuse `--recitation`. Existing messages are unchanged.
- `cmd_ingest`: `via` defaults to `s3` for itqan; manifest defaults `DEFAULT_ITQAN_MANIFEST` / `DEFAULT_DRY_ITQAN_MANIFEST`; `work_name = f"itqan-{args.recitation}"`; `moshaf_id = args.recitation`; `source = open_source(find_recitation(args.recitation, args.itqan_data), ItqanApi(settings.api_base, settings.api_key))` using `load_itqan_settings(env_file=args.env_file, api_base=args.itqan_api_base)`. Do not build `Mp3QuranApi` calls for itqan (constructing it makes no request).
- New subcommand `itqan-list` (naming follows `way2quran-list`; the plan's `itqan-ingest list` becomes this): `--recitation` (required), `--quality` (default `default`), `--name-ar`, `--name-en` (optional overrides), `--write`, `--data` (default `DEFAULT_ITQAN_DATA`), `--api-base`, `--env-file`. Prints: `recitation N (riwayah): T track(s) listed, quality Q, version V`, `surah_list: ...`, `total bytes: ...`, then `written: PATH` or `dry: nothing written (add --write to update the data file)`. Dry by default.
- `main` dispatches it; `IngestError` handling unchanged.

### `tools/mp3quran-ingest/README.md`

Add an «Itqan (ADR 0124)» section: the two commands, the key variable (name only), `c=` rule, copy-only, held ids, quality rule, and that `resources/itqan/manifest.json` is the output. No key value anywhere.

## Edge cases

- A recitation whose version list is empty: refuse (`no versions`).
- Two tracks with one surah: refuse. A track with `surah_number` outside 1..114: refuse the whole listing.
- `--surah` on `ingest` for an unlisted surah: `select_surahs` already refuses.
- A manifest written for an unfinished copy (some surahs) is valid; the API shows the missing surahs through `surah_list` (the manifest `surah_list` is the full listed set).
- `--source-dir` works as for the other sources (local `{NNN}.mp3`, bytes still checked against the listing).

## Gates

```
cd tools/mp3quran-ingest
uv run pytest
```
All existing tests must pass without edits (one token added to `tests/conftest.py`). Then a manual check that is **not** part of the tests: none; do not run the lister or any ingest against the live API in this step (the pilot is plan step 4).

## Out of scope

- `.github/workflows/add-reciter.yml`, `tools/recitation-align` (`ci.py`, `ci_plan.py`, merge, quality guard) and their tests: plan step 6. The plan's test «the merge refuses a missing listed surah» belongs to `ci_merge_manifest.py` in that step, not here. The equivalent here is `select_surahs` refusing an unlisted surah.
- The API side (step 2), the timings (step 5), the pilot and all copying (steps 4, 7).
- Writing the key anywhere, or committing `.env`.

## Open questions (do not decide)

- The committed manifest will be about 3.5 MB at 72 recitations (each entry carries `source_url`, `source_etag`, `source_last_modified`). Keep, or later drop `source_etag` for Itqan? Not changed here.
- `run_ingest` rewrites the manifest after every surah and deep-copies it each time: for bulk runs into the committed 3.5 MB manifest this is slow; CI uses per-chunk manifests. Leave as is unless the pilot shows a problem.
- Naming of several recitations of one reciter and riwayah (plan N17): `name_ar` and `name_en` are taken from the API or from the overrides; the developer reviews them in the data-file diff.
