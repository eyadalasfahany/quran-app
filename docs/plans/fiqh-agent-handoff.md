# Fiqh RAG spike: handoff for a new session (local or cloud)

Last updated: 6 Dec 2026, end of the cloud session on `spike/fiqh-rag-5gx4qx` (merged into `spike/fiqh-rag` by PR). Paste the prompt at the bottom into a new Claude Code session opened at the repo root.

## 1. Working locally (the developer's Mac)

1. `git fetch origin && git checkout spike/fiqh-rag && git pull` (after the PR is merged).
2. `cd spikes/fiqh-rag && uv sync && uv run pytest -q` (581 tests, no API).
3. **Keys** go only in `spikes/fiqh-rag/.env` (git-ignored, never printed): `NVIDIA_API_KEY`, `DEEPINFRA_API_KEY` (picker, grader and production embedder), and the LangSmith keys if tracing. Qdrant and R2 keys go there too when a script needs them; the R2 audio keys (`R2_ACCESS_KEY_ID`, `R2_SECRET`, `AWS_*`) are for the public `quran` bucket and are never used here.
4. **Local data is not in git** (`data/`, `.cache/`, vectors are ignored). The cloud container had 7.8 GB of data and a 13 GB model/embedding cache; neither travels with the branch. Locally either:
   - rebuild: `uv run python build_library.py` then `uv run python build_index.py --library` (all 413,077 passages: about 3,560 embedding requests and 110 min with an empty cache; run in the background, alone), or
   - use the Railway Qdrant copy (below) for search, through a temporary Railway domain (qdrant-client needs `:443` on an https address; `load_qdrant.py` `client_url` does this).
5. **Never** two API-using scripts at once; one run, then report; ask before running again.

## 2. Where things stand (6 Dec 2026; details: top of `fiqh-agent-buildlog.md`)

- **Library:** 250 books + fatwas, 413,077 passages (batch 1–4), built with the model's sentence breaks; every quote checked letter for letter.
- **Qdrant on Railway (Pro, 50 GB volume):** collection `fiqh_library_20261206` (413,077 points) behind alias `fiqh_library`, verified byte for byte; `fiqh_library_20261205` (276,611) kept for rollback; `default_segment_number` 16 so no 1 GB merges.
- **Frozen sources:** private R2 bucket `private-bucket` (264 objects + `sources/manifest.json`, sha256 checked). IslamHouse frozen pages accepted by the developer.
- **Labels:** batches 3 and 4 labelled today by 34 Opus readers (`library-picks/batch3/`, `batch4/`, every file passes `check_picks.py`), merged by `build_library_labels.py`: 272 cards, 2,098 library pages added to `evalset.library.json` / `heldout.library.json` (316 unsure). The developer's `evalset.json` / `heldout.json` are unchanged. A few weak picks are listed in the build log section "Batch 3 and 4 labels" for review.
- **Evaluation on the labelled 413k library:** started 6 Dec (developer: «go ahead with both evaluation runs»): search then full answers, dev then held-out (`run_eval.py --library --set …`, `ask.py --all --library --set … --no-summary` with `DEEPINFRA_API_KEY` set). **Done:** dev search @5 hit 100% (MRR 0.94), held-out 100% (0.97); answers on a labelled page dev 20/20, held-out 47/48 (Shafi'i tayammum shows the honest fallback); quotes exact 100%; 0 API requests (all from the cache). Build log: «Evaluation with batch 3–4 labels».
- **Pipeline defaults:** hybrid search (vectors + BM25, RRF), K=5 per madhhab, sentence windows, picker DeepSeek V4 Flash 0731 on DeepInfra (thinking off), quote check, one neighbouring sentence, grader DeepSeek V4 Flash 0731 (effort low, one call, 550B fallback). Summary built, off by default.
- **App:** fiqh tab in a development build only (`FIQH_AGENT_ENABLED` never set in production or Railway); no `eas update`, no store build of it. Frames `FiqhChatSummaryDropped` and `FiqhChatEmpty` approved.
- **Licences:** modern works need no permission (developer, 6 Dec 2026). Sunni only, never a Shia source.

## 3. What remains, in order

1. **Fatwa priority: built 6 Dec 2026** (`OTHER_FATWA_PLACES` in `core/config.py`, tests in `tests/test_rerank_priority.py`); still to do: measure on dev and held-out (ask first). Original note: today `core/rerank_mode.py` puts Ibn Baz and Ibn Uthaymeen first among the chosen fatwa excerpts, so with `MAX_CLAIMS` 4 they can fill the whole section. Planned change: keep them first, but if the model also chose another scholar's fatwa, the best of those keeps the last place. A setting in `core/config.py` (one place reserved), a test in `tests/`, Haiku implementer then review; measure on dev and held-out after (ask first).
2. **Snapshot route for production builds** (developer's choice): rewrite `.github/workflows/fiqh-library.yml` so GitHub Actions builds the collection in a throwaway Qdrant and saves a snapshot to `private-bucket`; then a Railway private-network step restores it, checks it and moves the alias. GitHub holds only `NVIDIA_API_KEY` and the `R2_SOURCES_*` secrets (all set; `fiqh-secrets-check.yml` reports them).
3. **Developer review** of the library labels (`library_label_review.json`, PASS/FAIL marks) and the weak picks listed in the build log.
4. Steps 7–9: remaining experiments, the report and the production ADR (`docs/adr/0107-fiqh-assistant-production.md`, draft).

## 4. Prompt to paste

```text
We are continuing the fiqh RAG spike on branch spike/fiqh-rag (code in spikes/fiqh-rag/).
Read first, in this order: docs/plans/fiqh-agent-handoff.md (this handoff: setup, where things stand, what remains), docs/plans/fiqh-agent-onboarding.md, spikes/fiqh-rag/CLAUDE.md, then the "Status and next steps" section at the top of docs/plans/fiqh-agent-buildlog.md.
Rules that matter most: never game a score; everything must work for any source and passage; research best practice first; every API call through the shared limiter and cache; never two API-using scripts at once; one run, then report, and ask before running again; record every step in the build log the same day and tick the checklist; Opus subagents (model: opus) for any fiqh labelling or judging; Haiku implementer for code; the developer commits.
Then start with item 1 of "What remains" in the handoff.
```
