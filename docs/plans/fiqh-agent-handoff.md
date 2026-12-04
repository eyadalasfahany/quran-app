# Fiqh RAG spike: handoff for a new session (local or cloud)

Last updated: 4 Dec 2026. Paste the prompt at the bottom into a new Claude Code session opened at the repo root.

## 1. Before a cloud session (the developer does these)

Facts from the official docs (https://code.claude.com/docs/en/cloud-environments.md, checked 4 Dec 2026): an environment has a **setup script** (runs as root before Claude starts; cached for about 7 days when it finishes in about 5 minutes), **environment variables** (visible to anyone using the environment; not available to the setup script), **network secrets** (the proxy adds a key to requests for listed hosts, so the key never enters the machine), and a **network level** (None, Limited with an allowlist, Full). Only the setup script's output carries over between sessions.

1. **Commit and push** branch `spike/fiqh-rag` (Claude does not commit). The repo is **public**: keys stay out (`.env` is git-ignored) and so does the model-reply cache.
2. **Environment setup script** (environment dialog at claude.ai/code): installs the toolchain only.
   ```bash
   #!/bin/bash
   pip install --quiet --break-system-packages uv || pip install --quiet uv || true
   ```
3. **Network:** level Limited, "Allow package managers" checked, and these allowed domains: `integrate.api.nvidia.com`, `api.smith.langchain.com`, `api3.islamhouse.com`, `api.github.com`, `raw.githubusercontent.com`, and the cache host (step 5).
4. **Keys:** `NVIDIA_API_KEY` and `LANGSMITH_API_KEY` as network secrets if the plan offers them (hosts `integrate.api.nvidia.com` and `api.smith.langchain.com`); otherwise as environment variables (the environment is private to the developer). Plain environment variables: `LANGSMITH_TRACING=true`, `LANGSMITH_ENDPOINT=https://api.smith.langchain.com`, `LANGSMITH_AGENT_ID=fiqh-agent`, `LANGSMITH_AGENT_ENVIRONMENT=cloud`.
5. **The model-reply cache (optional, saves repeating model calls):** compress `spikes/fiqh-rag/.cache/nv.sqlite` (240 MB → 78 MB gzip), upload it to a **private** R2 bucket (never the public audio bucket), make a time-limited download link (at most 7 days), and set it as the environment variable `FIQH_CACHE_URL`; allow the R2 host in step 3.
6. **Project setup runs by itself:** `.claude/settings.json` has a SessionStart hook that runs `spikes/fiqh-rag/scripts/cloud-session-setup.sh` in cloud sessions on this branch only (a no-op anywhere else). It runs `uv sync`, restores the cache from `FIQH_CACHE_URL` if set, and rebuilds the spike and library passages (no API). The agent then runs `uv run python build_index.py` once (about 35 embedding requests with a filled cache; about 600 requests and 20 minutes from an empty one, because batches the content filter refuses are retried one text at a time) and `uv run pytest -q` (88 tests).

## 2. Where things stand (details: the top of `fiqh-agent-buildlog.md`)

- Pipeline: hybrid search (vectors + BM25, RRF) per madhhab → sentence windows → the model picks windows → code copies exact text → letter-for-letter quote check → one neighbouring sentence of context → **grader on** (`nvidia/nemotron-3-ultra-550b-a55b`, thinking on): dev 52/55 right kept, 9/9 wrong removed; held-out 77/77 and 35/35 (labels confirmed by the developer where Opus disagreed, plus a blind 20-quote spot-check). A grader failure withholds that section's quotes.
- Progress messages (fixed Arabic wording, streamed) and the approved «not a fatwa» notice under every answer.
- **Summary (step 5e): built, switched off.** Two Opus readers found 21 of 57 summary sentences unsupported (wrong attribution, an opponent's argument given to the madhhab, claims from silence). **Ground truth now comes from a scholar (the developer's mother)**, reviewing 20 sentences on <https://claude.ai/artifact/Gt61J9KBNysjzgJppFy1K3> (collection `verdicts`). The developer is not a fiqh expert: never ask him to judge fiqh content.
- **Library batch 1 ready, not embedded:** 20 whole books, 5 per madhhab (`core/library_books.py`), 59,248 passages in `data/library/passages.jsonl`, all fidelity tests pass. Embedding waits for step 6.
- Shamela: permission request sent 4 Dec 2026, waiting. Its download and MCP are for research only until they answer.

## 3. What remains, in order (each step: research first, one run then report, docs the same day)

1. **Summary decision:** pull the scholar's answers (`ArtifactData` list on the page above), make her labels the ground truth (`summary_labels.json`), run `eval_judge.py` once. Then decide with the developer: keep the written summary with a calibrated judge, or the **extractive summary** (one exact key sentence per madhhab picked by the model, a fixed category per madhhab, the opening line written by code).
2. **Step 6, model choice:** research paid providers and prices; candidates for the grader, the window picker, the summary and the **embedding model**; each measured on the dev and held-out labels for accuracy **and time per answer** (the developer: answers must never take minutes). A hosted model through a paid API is fine.
3. **Embed library batch 1** with the chosen embedding model (about 1,185 requests at 50 per request), then re-measure search and the grader on dev and held-out against the big library.
4. **Rewriter** (built, off): measure on held-out.
5. **Steps 7–9:** remaining experiments, the long-context test, the report and an ADR draft for production (hosting proposal: Qdrant on Railway, library built in CI and stored on R2, Python service behind Laravel, per-device limits and a spending cap, answers streamed, conversation history on the device).
6. **Conversational follow-ups** (a spike step before the app): rewrite a follow-up into a full question from the conversation, then the same pipeline.
7. Production and the app follow the main repo's rules (`CLAUDE.md`): plan, ADR, frames in `screens/` first, then code.

## 4. Prompt to paste

```text
We are continuing the fiqh RAG spike on branch spike/fiqh-rag (code in spikes/fiqh-rag/).
Read first, in this order: docs/plans/fiqh-agent-handoff.md (this handoff: setup, where things stand, what remains), docs/plans/fiqh-agent-onboarding.md, spikes/fiqh-rag/CLAUDE.md, then the "Status and next steps" section at the top of docs/plans/fiqh-agent-buildlog.md.
If this is a cloud session: the SessionStart hook has already run uv sync and built the passages (handoff section 1 step 6); run build_index.py once and pytest, and report the output.
Rules that matter most: never game a score; everything must work for any source and passage; research best practice first; every API call through the shared limiter and cache; never two API-using scripts at once; one run, then report, and ask before running again; record every step in the build log the same day and tick the checklist; Opus subagents for any fiqh labelling or judging; the developer commits.
Then start with item 1 of "What remains" in the handoff.
```
