# mp3quran-ingest

Local developer tool (ADR 0061, plan `docs/plans/recitation-timings.md`, step B4). It copies the surah files of an MP3Quran recording to Taybah's Cloudflare R2 bucket, measures and hashes them, and writes `apps/api/resources/mp3quran/manifest.json`. The API imports that manifest at web start; production never calls MP3Quran and never holds R2 keys.

It also copies Way2Quran reciters (ADR 0074, plan `docs/plans/way2quran-reciter.md`). The same tool writes `apps/api/resources/way2quran/manifest.json` for them. See [Way2Quran](#way2quran).

## Where it runs

- **On the developer's machine, or in the `add-reciter` GitHub workflow (ADR 0061, amended 5 Nov 2026; Way2Quran in ADR 0074).** Never on Railway. Locally, credentials come from the environment or a local `.env` file. In GitHub they come from the `taybah-app / production` environment's secrets, read only by the align job. See [Run in GitHub Actions](#run-in-github-actions).
- The tool is separate from `tools/recitation-align` (the aligner) and has its own virtualenv.
- It needs `ffmpeg` on PATH for the duration measurement. Homebrew installs it in `/opt/homebrew/bin`.

## Setup

```bash
export PATH=/opt/homebrew/bin:$PATH
cd tools/mp3quran-ingest
uv sync
uv run pytest -q
```

## Safe by default: dry run unless `--upload`

`ingest` never writes to R2 unless you pass `--upload`. Without it the run is a dry run. It prints `MODE: dry run (no uploads)` first, builds no S3 client and makes no Worker call, even when `.env` holds full credentials. `--dry-run` is still accepted as a no-op, but it cannot be combined with `--upload`.

With `--upload` the first line is `MODE: UPLOAD via worker to bucket quran` or `MODE: UPLOAD via s3 to bucket quran`.

## Commands

```bash
# 1. Snapshot the catalogue (reciters in Arabic and English, riwayat, timing readings)
uv run mp3quran-ingest catalogue --out ../../apps/api/resources/mp3quran/catalogue.json

# 2. Dry run (the default): downloads, measures and hashes, uploads nothing, needs no credentials
uv run mp3quran-ingest ingest --moshaf 253 --surah 59 --manifest out/dry-manifest.json

# 3. Real run: add --upload. Reusing local files skips downloads;
#    their bytes are still checked against the source Content-Length.
uv run mp3quran-ingest ingest --moshaf 253 --source-dir ../recitation-align/out/audio/mp3quran-253 --upload
```

Options: `--surah N` (repeatable; default every surah in `surah_list`), `--source-dir`, `--work-dir`, `--manifest`, `--upload`, `--via worker|s3`, `--api-base`, `--env-file`.

- Without `--upload`, `--manifest` defaults to `out/dry-manifest.json`. With `--upload` it defaults to `apps/api/resources/mp3quran/manifest.json`, the committed path.
- `--via` only applies with `--upload`. It defaults to `worker`.

### Recommended sequence for Islam Sobhi (moshaf 253, 109 surahs)

1. Dry run all 109 from the local files, which are already downloaded and size-checked:
   `uv run mp3quran-ingest ingest --moshaf 253 --source-dir ../recitation-align/out/audio/mp3quran-253`
2. Inspect `out/dry-manifest.json` (counts, bytes, durations, keys).
3. Upload, with the same command plus `--upload`.

## Way2Quran

Way2Quran reciters (ADR 0074) come from `--source way2quran --reciter ID`, not `--moshaf`. Only the Hafs files (`hafs-an-asim`) are used; other riwayat are never copied. Nothing here calls the MP3Quran API for them.

- **Data file.** `mp3quran_ingest/way2quran_reciters.json` holds, per reciter, the Taybah reciter id (never reused), slug, names, page URL and `files`: surah number to the exact file name. The files list is the reciter's `surah_list`. Each reciter ships only when every listed surah is in the committed manifest (ADR 0061, partial-recording rule).
- **Lister.** To add a reciter, run the lister, review the JSON diff, then dispatch the workflow. It reads the reciter page, keeps the Hafs URLs, sends one HEAD per file and never downloads audio. A dry run prints the entry; `--write` updates the data file.

  ```bash
  uv run mp3quran-ingest way2quran-list --slug hossam-el-din-ebadi --reciter-id 2 \
    --name-ar "حسام الدين عبادي" --name-en "Hossam El Din Ebadi"            # dry run
  uv run mp3quran-ingest way2quran-list --slug hossam-el-din-ebadi --reciter-id 2 \
    --name-ar "حسام الدين عبادي" --name-en "Hossam El Din Ebadi" --write    # records the entry
  ```

- **Ingest.** `uv run mp3quran-ingest ingest --source way2quran --reciter 1 --surah 1 --surah 2` is a dry run. Add `--upload --via s3` to copy. `--via worker` is refused for this source: the copy Worker is pinned to MP3Quran (ADR 0074 decision 9). The default manifest with `--upload` is `apps/api/resources/way2quran/manifest.json`; a dry run writes `out/dry-way2quran-manifest.json`.
- **Bytes.** Files are copied as they are (no transcode, no tag or cover-art stripping). `size_bytes` equals the source `Content-Length`, and the sha256 names the source bytes. Each file also records `source_last_modified`; `source_etag` is `null`, because Way2Quran sends no ETag.
- **Hidden until released.** The import writes a Way2Quran reciter inactive unless its id is in `quran.way2quran_released_reciters` (empty at first), so a merged manifest alone never publishes it.
- **Timings.** Way2Quran publishes none. Every surah is aligned by `tools/recitation-align` (`pilot_published.py --source-kind way2quran --moshaf ID --aligner-only`) and exported with `--kind way2quran --source aligner`.
- **Where it runs.** The `add-reciter` workflow with `source` set to `way2quran` (below), or locally with the same commands.

## Itqan (ADR 0124)

Itqan (Fanar) recitations come from `--source itqan --recitation ID`. Wave 1 ships Hafs only; the lister refuses any other riwayah until wave 2 adds it to the shipped list.

- **Key.** `ITQAN_API_KEY` is optional, read from the environment first and then from `.env` (the name only is in `.env.example`). It is sent only as the `X-API-Key` header to the API base and is never printed, logged or written. Without it, downloads still work (storage is public) but carry no client tag.
- **Lister.** `uv run mp3quran-ingest itqan-list --recitation 11 --quality 128kbps` is a dry run; add `--write` to record the entry in `mp3quran_ingest/itqan_recitations.json`. It reads the newest version of the chosen quality, refuses a generated quality or track, and requires one track per listed surah. Pass `--name-ar` and `--name-en` only for the developer's approved wording. Review the JSON diff before committing.
- **Quality.** `--quality` is never guessed: a recitation with no `default` quality (11, 131, 190) needs the slug passed explicitly. A refusal lists the slugs the recitation has.
- **Held.** Recitations 18, 20, 26, 29 and 34 (jam') are held back (ADR 0124 decision 9): the lister and the data file refuse them.
- **The `c=` rule.** Itqan asks apps to keep `c=` on downloads when a key is set. The data file and the manifest store `source_url` without it; the downloader fetches the URL with it.
- **Copy only.** `--via worker` is refused for this source (the Worker is pinned to MP3Quran, ADR 0124 decision 14); the default is `--via s3`. Each file is checked against the listed `bytes` and `sha256` before upload, and a changed listing is refused until `itqan-list` runs again.
- **Ingest.** `uv run mp3quran-ingest ingest --source itqan --recitation 11` is a dry run; add `--upload` to copy. The default manifest with `--upload` is `apps/api/resources/itqan/manifest.json` (the output the API imports); a dry run writes `out/dry-itqan-manifest.json`.

## Copy modes

- **`--via worker` (default with `--upload`).** The Cloudflare Worker in `tools/r2-copy-worker/` fetches each surah from the MP3Quran CDN and writes it to R2 itself, so the audio never crosses the home upload link. This tool still downloads or reuses the local file, because it needs the local bytes for the sha256, the duration and the alignment. It then posts `{source_url, key, bytes, sha256}` to the Worker and checks the result with an S3 `HEAD` (the size must match). The local file is never uploaded in this mode. Setup is in [`tools/r2-copy-worker/README.md`](../r2-copy-worker/README.md).
  - A Worker that answers 200 `exists` or 201 `copied` is a success. Any other status fails that surah with the Worker's reason. The run stops there, as in the s3 mode.
  - 502, other 5xx and timeouts are retried: three retries after the first attempt, with waits of 2, 4 and 8 seconds. 400, 401, 404, 409 and 422 are never retried.
- **`--via s3`.** Uploads the local file straight to R2 with boto3 (the direct path).

## What one surah does

1. HEAD the source file: Content-Length, ETag and Last-Modified. Reject any byte count that differs. A HEAD that
   fails with a 5xx, a timeout or a connection error is retried three times (waits 2, 4 and 8 seconds); a 4xx is
   never retried. A missing ETag is recorded as `null`.
2. Download (or reuse `--source-dir`) and verify the bytes against Content-Length. A short download stays as `.part`; the next run resumes it.
3. Measure the duration by decoding the first audio stream with ffmpeg (`-map 0:a:0`, `out_time_us` after `-f null`).
   Files with an embedded cover image (a PNG stream) are measured on their audio only. The bytes are never altered.
4. sha256 of the file. The key is `audio/mp3quran/{moshaf_id}/{surah:03}-{sha256[:16]}.mp3`, so changed bytes get a new key.
5. Unless this is a dry run: copy (`--via worker` asks the Worker; `--via s3` uploads with `Cache-Control: public, max-age=31536000, immutable` and `Content-Type: audio/mpeg`), then HEAD the object and compare its size.
6. Record the file in the manifest.

A run is resumable. Downloads continue from `NNN.mp3.part`; a surah whose key already exists in R2 with the same size is not copied again. The manifest is rewritten atomically after each surah, so an interruption keeps every finished surah.

## Environment

| Variable | Required | Default |
| :--- | :--- | :--- |
| `R2_ACCOUNT_ID` | for `--upload` (both modes) | none |
| `R2_ACCESS_KEY_ID` | for `--upload` (both modes) | none |
| `R2_SECRET_ACCESS_KEY` | for `--upload` (both modes) | none |
| `R2_BUCKET` | no | `quran` |
| `R2_PUBLIC_BASE` | no | `https://audio.taybah-app.com` |
| `R2_COPY_WORKER_URL` | for `--via worker` | none |
| `R2_COPY_TOKEN` | for `--via worker` | none |

Copy `.env.example` to `.env` in this folder and fill it in. `.env` is gitignored (root `.gitignore`). Real environment variables win over the file. The tool never prints or logs a secret value, and error messages name only the missing variables. `R2_COPY_WORKER_URL` must be `https`; plain `http` is accepted only for `127.0.0.1` and `localhost` (used by the tests).

## Manifest

`schema: 1`, `source: "mp3quran"`, `generated_at`, `public_base`, and `moshafs[]`. Each moshaf has its ids and names (Arabic and English, as UTF-8), `riwayah`, `moshaf_name`, `server`, `surah_list` (as integers) and `files[]`. Each file has `surah`, `key`, `url`, `bytes`, `sha256`, `duration_ms`, `source_url` and `source_etag` (`null` when the source sends no ETag). A file also has `source_last_modified` (the header as sent) only when its source records it; the MP3Quran source does not, so MP3Quran manifests have no such field. The output is sorted and deterministic. `generated_at` changes only when the content does, so a no-op rerun leaves the file byte-identical.

## Sources

`mp3quran_ingest/sources.py` defines `ReciterSource`: the manifest record of one reciter (`meta`), `source_url(surah)`, the R2 key prefix (`audio/mp3quran`), the manifest `source` string, the allowed copy modes (`worker`, `s3`) and whether `Last-Modified` is recorded. `Mp3QuranSource` is the MP3Quran adapter. `pipeline.run_ingest` and `cli` work through it. A source that does not allow a copy mode refuses that `--via` value on upload (dry runs are not checked). Local file names stay `{NNN}.mp3` whatever the source URL is.

## Tests

`uv run pytest -q` runs offline: a local fake of the MP3Quran API and CDN, a local fake of the copy Worker (`tests/fake_worker.py`, which writes into a moto S3 mock), and moto for R2. The tests also fence off `.env` and the R2 variables in the shell. Dev-only dependencies are `pytest` and `moto[s3]` (both released within 12 months, checked 4 Nov 2026). `boto3` is the one runtime dependency. `httpx` was not used (its last release fails the 12-month rule).

## Scope and costs

- Hafs recordings only (`rewaya_id` 1); other riwayat are refused (ADR 0061 §10).
- Uploads cost R2 requests and storage. About 1.2 GB and about $0.02 a month per reciter. See ADR 0061 §12 and set a billing alert before the first batch.

## Run in GitHub Actions

Workflow: `.github/workflows/add-reciter.yml` (manual, `workflow_dispatch`). It copies one or more reciters to R2, aligns them on CPU runners and opens one PR per reciter. It never pushes to the default branch and never deploys. Its `source` input picks the path: `mp3quran` (the default, Hafs moshafs with published timings) or `way2quran` (Way2Quran reciters, aligned by the aligner only).

### Setup (developer, once)

1. **Environment `production`** (Settings → Environments). Restrict deployment branches to `main`. Add the three R2 secrets to this environment, not to the repository: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. Only the align job declares this environment, so only that job can read them. An optional required reviewer adds a human gate before any upload.
2. **Allow PR creation** (Settings → Actions → General → Workflow permissions): enable "Allow GitHub Actions to create and approve pull requests". Without it `gh pr create` fails.
3. The workflow file must be on the default branch before it can be dispatched from the Actions tab. Run it from `main`, because the environment accepts only `main`.

The bucket name (`quran`) and public base (`https://audio.taybah-app.com`) are plain values in the workflow, not secrets.

### Dispatch

Actions → "Add reciter (MP3Quran or Way2Quran)" → Run workflow, or from the terminal:

```bash
gh workflow run add-reciter.yml --ref main -f moshaf_ids=253 -f chunks=6
gh workflow run add-reciter.yml --ref main -f source=way2quran -f moshaf_ids=1 -f chunks=6
```

`source` is `mp3quran` (default) or `way2quran`. `moshaf_ids` is comma-separated and checked by a pattern (digits and commas only); for `way2quran` these are reciter ids. `chunks` (default 6, 1 to 20) sets how many align jobs each moshaf or reciter gets; surahs are balanced by Tanzil text length. A resumed run (`resume_run_id`) reuses only hand-offs of its own source; Way2Quran hand-offs are named `align-w2q-ID-CHUNK` and MP3Quran ones `align-ID-CHUNK`, so the two never collide.

### What the jobs do

1. **plan** (no secrets). For `mp3quran`, refuses with every reason in one message a moshaf that is not Hafs, has no published timings (its folder is not in `ayat_timing/reads`), is in `mp3quran_held_moshafs` or `mp3quran_duplicates`, or is already in the committed manifest with all its surahs. For `way2quran`, it reads only the reciter data file and the committed Way2Quran manifest, and makes no MP3Quran call. It refuses an id not in the data file, a reciter with no Hafs files, and a reciter already complete in the committed manifest. The published-timings and held/duplicates checks do not apply. Otherwise both split the surah list into chunks.
2. **align** (one job per chunk, `taybah-app / production` environment, 300-minute limit). Ingests the chunk's surahs with `--upload --via s3`. For `mp3quran` it fetches the published timings for them and aligns the words inside each published span with `pilot_published.py --fallback-aligner`. For `way2quran` there are no published timings to fetch: `pilot_published.py --source-kind way2quran --aligner-only` aligns every surah. Either way it uploads one hand-off artifact: `align-ID-CHUNK` (mp3quran) or `align-w2q-ID-CHUNK` (way2quran).
3. **finalize** (one job per moshaf or reciter, no secrets, `contents: write` only here). Merges the chunk parts into the committed manifest (`mp3quran/manifest.json` or `way2quran/manifest.json`, created when absent). It refuses a reciter with any missing surah, so a partial reciter never ships. It exports `apps/api/resources/recitation-timings/mp3quran/<id>/` or `.../way2quran/<id>/` (`--source aligner` for Way2Quran), runs `uv run pytest -q` here, writes the quality table, pushes `reciter/<id>-<run_id>` (`reciter/way2quran-<id>-<run_id>` for Way2Quran) and opens the PR, titled "Reciter: MP3Quran moshaf <id>" or "Reciter: Way2Quran reciter <id>".

### Review and deploy

1. Read the PR: the manifest diff, the new timing files, and the quality table (lowest ayah confidence per surah and ayahs below 0.4). Counts only; no text is in the PR.
2. Merge. A PR per moshaf edits `manifest.json`, so a second PR can conflict after the first merges; rebase it or rerun the workflow on the new `main`.
3. Railway deploys on merge. The web start imports the manifest and the timings, as for Azkar. Nothing is uploaded from Railway.

### Known limits

- A held moshaf (253 today) is refused until the developer removes it from `mp3quran_held_moshafs` in `apps/api/config/quran.php`.
- The 300-minute align limit against a chunk on 4 CPU cores is not yet measured. Raise `chunks` if a job times out.
- Installing `torch` in finalize (for the test suite) is a large download; the uv cache keeps repeat runs faster.
