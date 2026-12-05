# Fiqh RAG spike: onboarding for a new agent

Everything a new session needs to continue the fiqh assistant spike without asking. Read this file first, then the "Status and next steps" section at the top of [fiqh-agent-buildlog.md](fiqh-agent-buildlog.md). Rules are in the root `CLAUDE.md` ("Fiqh RAG spike") and `spikes/fiqh-rag/CLAUDE.md`. Last updated 3 Dec 2026.

## 1. What this is

A NotebookLM-style fiqh assistant for Taybah: a question in Arabic → one section per Sunni madhhab (Hanafi, Maliki, Shafi'i, Hanbali, always all four) plus related fatwas, built only from exact quotes of our own books and fatwas, each cited (book, volume, page or fatwa link). It is an exception to non-negotiable #6, granted only because every claim is a quote that code checks letter for letter. Today it is a throwaway spike on branch `spike/fiqh-rag`; production needs an ADR and a spec update.

## 2. The developer and how to work with them

- They build Taybah alone and are learning RAG (Lance Martin's «RAG From Scratch» course) through this spike. When they describe a lesson, add it to [fiqh-agent-learning.md](fiqh-agent-learning.md) and update the course map; when a lesson changes the plan, update [fiqh-agent-notes.md](fiqh-agent-notes.md).
- Work in **small steps**. After each: the files written (one line each), the command, the real output, one thing to check by eye. Don't make them read many files at once.
- **Decisions are theirs.** Propose with a recommendation, then wait. Ask when a choice changes what gets built (they answer quickly). Tables are welcome. When they ask in Arabic or say "in simple Arabic", answer in clear Arabic.
- **Research first:** before building any technique, search for the RAG community's best practice, cite the sources, then build to it. They expect this every time.
- **Never game a score**, and everything must work for any source and passage (see `CLAUDE.md`). Report bad numbers as they are, with the cause.
- They want everything recorded: every step in the build log the same day (what, method and its source, result, what was fixed), and the checklist ticked `[x]` with the date.
- They commit; Claude never does. They watch LangSmith traces and the passages file and will catch things (they found CSS in fatwas, mid-sentence quotes, colon and semicolon problems): take their observations seriously, verify, fix generally.
- Subagents that read, label or judge fiqh text run on **Opus** with `model: opus` set explicitly. Give them self-contained briefs; verify their output (e.g. check every quotation they cite against the passage).

## 3. Read order

1. This file.
2. "Status and next steps" + checklist at the top of the build log.
3. `spikes/fiqh-rag/CLAUDE.md` (spike rules).
4. As needed: the notes (§2 decisions, §3.1 citation guarantee, §3.2 answer layout, §3.6 LLM probes, §4 sources, §7 risks, §8 open decisions, experiments table) and the learning log.
5. The build log's two reference sections: "every prompt sent to the model" and "how the data is stored".

## 4. Environment and commands

- Python 3.13 with **uv**. Always run Python through the project: `cd spikes/fiqh-rag && uv run python <script>` or `.venv/bin/python`. The system `python3` lacks the packages (`ModuleNotFoundError: dotenv`); use it only for plain file edits.
- Pinned: langgraph 1.2.25, langchain-core 1.8.5, langchain-nvidia-ai-endpoints 1.5.0, qdrant-client 1.20.0, bm25s 0.3.17, python-dotenv 1.2.4; dev pytest 9.2.0, ruff 0.17.6.
- **Checks before reporting a step:** `uv run ruff check --fix . && uv run ruff format . && uv run pytest -q` (all tests must pass). JSON files: `npx --yes prettier@3.10.1 --write <file>.json`.
- **Rebuild order** (only when sources, cleaning or chunking change): `build_passages.py` → `build_index.py` (embeddings; cached by text, but a batch hit by the content filter is retried one text at a time, so it can take 15+ minutes) → `run_eval.py` → `ask.py --all` → `build_books.py`. Run long jobs in the background.
- **Vectors are a plain memory-mapped file since 5 Dec 2026** (`vectors/`, `data/library/vectors/`; `core/vector_index.py`): the same exact cosine search Qdrant's local mode ran (proved identical on the spike index), because local mode needed over 13 GB to open the 131,736-passage library. Several processes may read it; the old `qdrant/` folders are no longer used. Production's store (Qdrant server or pgvector) is still open.
- **Shell quirks on this Mac:** an RTK hook rewrites some commands; `cat` and `curl` output can come back mangled. Use `command cat`, `command grep`, and Python's `urllib` for HTTP. In zsh, never name a variable `path` (it clobbers `PATH`).
- **Never print secrets.** `.env` holds `NVIDIA_API_KEY`, `LANGSMITH_API_KEY`, `LANGSMITH_TRACING=true`, `LANGSMITH_ENDPOINT=https://api.smith.langchain.com`, `LANGSMITH_AGENT_ID=fiqh-agent`, `LANGSMITH_AGENT_ENVIRONMENT=local`. To read names only: `command grep -o '^[A-Z_]*=' .env`.
- No heavy local model runs on the Mac (developer rule); heavy jobs go to GitHub Actions. The NVIDIA API is fine.

## 5. Code map (`spikes/fiqh-rag/`)

Scripts (top level): `build_passages.py`, `build_index.py`, `build_books.py` (readable HTML in `data/books/`), `run_eval.py` (search metrics), `ask.py` (full pipeline; `--all`, `--set`, `--strict`, `--mode quote|pointer|rerank`, `--grader`, `--rewrite`), `eval_grader.py` (grader vs the developer's 64 labels; `--thinking`, `--model=`), `draft_evalset.py` (dev set drafting; `ADDITIONS` = developer-confirmed pages), `draft_grader_labels.py`, `draft_heldout.py` (pooled candidates), `build_heldout.py <picks folder>` (held-out file from readers' picks, with checks), `nv.py` (`chat()`, `EMBEDDER`).

`core/` (one class per file):
- Sources → text: `book.py` (`Book`, `BOOKS`: four OpenITI books pinned to commits, chosen كتابs; no per-book settings), `openiti_loader.py`, `islamhouse_loader.py` (adapters → `Section`), `markup.py` (format readers: `clean_openiti`, `html_to_text`), `text_builder.py` (`TextBuilder`: shared cleaning + page/heading anchors), `html_collector.py`, `section.py`, `source_profile.py` (`SourceProfile`: a source's conventions, `colon_ends` and `statement_mark`, measured from its own text at build time; never set by hand), `chunker.py` (one chunker for all sources, `source_passages` measures the profile first: one to two pages, never mid-sentence, ids from the citation like `majmu-2.24-1`), `sentences.py` (one rule for every source: units end at . ؟ !; colon only where the profile measured `colon_ends`; a line break followed by the measured `statement_mark` ends a unit; a line break only after punctuation, or as a marked weak fallback in long unpunctuated stretches), `passage.py`, `download.py`, `normalize.py` (search copy only).
- Index and search: `cached_embeddings.py`, `store.py` (SQLite cache), `disk_chat_cache.py` (per-model namespace), `limiter.py` (35 RPM), `keyword_index.py` (BM25), `vector_index.py` (exact search over a memory-mapped file), `rrf.py`, `hybrid_search.py`.
- Graph: `fiqh_graph.py` (fan-out per branch with `Send`), `branch_graph.py` (retrieve → rank → generate → verify → grade → rewrite/fallback), `branches.py`, `branch_state.py`, `fiqh_state.py`, `config.py` (K=5 tentative, SHOWN, WINDOW_CHARS 400, TOP_WINDOWS 8, MAX_CLAIMS 4, USE_GRADER/USE_REWRITE off, NO_RETRY fatwas).
- Answering: `rerank_mode.py` (default: `windows.py`, `window.py`, `window_ranker.py`, `selection.py`), `pointer_mode.py`/`pointer.py`/`pointer_answer.py` and `quote_mode.py`/`claim.py`/`madhhab_answer.py` (retired, kept for comparison), `quote_check.py` (exact + whole sentences), `answer_grader.py` + `grade.py`, `query_rewriter.py` + `rewrite.py`, `tool_caller.py` (forced tool calls), `retry.py`.
- Evaluation: `ranking_metrics.py` (Hit Rate, Recall, Precision, MRR), `evalset.py` (`load_evalset`, strict mode).

Tests (`tests/`): fidelity of source text, TextBuilder, sentences/pointers, windows/ranking, quote check, grader loop, retry, chat-cache namespaces, ranking metrics, evalset loader.

## 6. Models, APIs and their gotchas

- **API limits (free tier, NVIDIA key: 40 requests a minute, no credit cap shown; notes §5 "Staying inside the free tier"):**
  - Every LLM and embedding call goes through the spike's shared limiter (35 a minute) and the on-disk cache (key = model setup + exact input); a rerun with unchanged inputs costs nothing. Never call the API around them.
  - **Never run two API-using scripts at the same time**: each process has its own limiter, so two together can pass 40 a minute and trigger 429s. Run long jobs one after another, in the background.
  - Embed in batches; keep local what can be local (BM25, the quote check, ranking); keep thinking off unless a step needs it (about 400–900 hidden tokens per call).
  - Every run prints its API requests (and time) so the budget stays visible; small evaluations, one experiment at a time.
  - **One run, then report; ask before running again** while the developer is evaluating (e.g. in LangSmith): repeated runs add traces and spend requests (developer, 3 Dec 2026).
  - 429/5xx/timeouts are retried with a pause (`core/retry.py`); 400/422 fail at once and are reported.
  - At 40 a minute the live flow handles only a few questions a minute: fine for the spike, never for production.
- **NVIDIA free tier models**: Chat: `nvidia/nemotron-3.5-lightning-30b-a3b` with thinking **off** (`chat_template_kwargs: {enable_thinking: False}`, about 470 → 32 output tokens). Embeddings: `nvidia/nemotron-3.5-embed-1b` (2,048 dims). Other free chat models seen live: `nemotron-3.5-super-vl-120b-a12b`, `nemotron-3-ultra-550b-a55b`, `gemma-3-4b/12b`, `nemotron-3.5-bolt-e4b`, `kimi-k3.1-pro`, `glm-5.3-flash`. **No Qwen and no rerankers** on the free tier (every NVIDIA reranker returns 410 Gone; the SDK still lists them).
- `with_structured_output` fails (`400 unknown field guided_json`): always use `ToolCaller` (forced tool call + parser).
- Small models send malformed shapes: pairs instead of objects, a string instead of a list. Accept a shape only when its meaning is unambiguous (validators in `pointer.py`, `rewrite.py`); otherwise record the error on that branch.
- **Content filter:** `422 input rejected by content safety screening` on some fiqh text (e.g. «مس الذكر», a fatwa on mixing). Refusals cost only their window or branch; they are counted and shown, never silent.
- Transient errors (429, 5xx, timeouts) are retried by `retry.py`; a 400/422 fails at once.
- **Cache bug fixed:** LangChain-NVIDIA leaves the model and thinking setting out of the cache key; `nv.chat()` gives each model setup its own namespace. Always compare models through `nv.chat(model=..., thinking=...)`.
- Thinking mode is what helps the grader (measured), at about 880 hidden output tokens per call.
- **LangSmith:** traces go to agent `fiqh-agent`, environment `local` (no `LANGSMITH_PROJECT`; the SDK refuses both). CLI at `~/.local/bin/langsmith` (`langsmith traces list --project-id 01a23779-4154-7425-934a-17b68e56955a`); the `langchain-skills` Claude Code plugin is installed. Embedding calls are not traced (own wrapper).

## 7. Evaluation toolkit

- `evalset.json`: 5 dev questions × 4 madhhabs; expected pages confirmed by the developer (drafted by keyword, confirmed in review; entries with `"via"` came from the grader review and were confirmed explicitly).
- `grader_labels.json`: 64 quotes the pipeline showed, labelled PASS/FAIL by the developer (51/13), with «ناقص» flags (11) and notes. Rubric: a quote passes if some part gives the ruling, the scholars' disagreement or the evidence for the question asked; an analogy that yields the answer counts.
- `heldout_grader_labels.json`: the 112 quotes the pipeline shows on the held-out questions, labelled blind by four Opus readers (71 PASS / 41 FAIL, 38 incomplete, 18 unsure); score a grader on it with `eval_grader.py --labels heldout_grader_labels.json`; never tune on it. Built by `draft_grader_labels.py --plain` + `build_quote_labels.py`.
- `heldout.json`: 12 held-out questions, 143 pages (28 unsure, 8 found by reading), labelled by four Opus readers from candidates pooled by four methods (`draft_heldout.py`); **never tune on it**; `--strict` leaves out unsure pages.
- Review pages (private claude.ai pages with a database; sources in `spikes/fiqh-rag/review/`): grader labels https://claude.ai/artifact/58FLiso4y9BFUeiQPw1DLz (collection `verdicts`), held-out candidates https://claude.ai/artifact/35cS3f3tsCaVoKGeYNh9TH (collection `heldout`, unused). To build such a page: Artifact tool (quickstart, `artifact-capabilities` skill, `capabilities: {db: {}}`), and read answers back with the `ArtifactData` tool (`list`, `out_dir`). The developer likes clicking agree/disagree on a page more than editing JSON.
- Metrics: search = Hit Rate, Recall, Precision, MRR at the pipeline's K (5) and at 10 (Evidently's definitions); answers = sections quoting a confirmed page (coarse) and quote-level PASS/FAIL (strict); grader = right quotes kept and wrong quotes removed (target 100% / 100%).

## 8. Sources and licensing

- **OpenITI** (open texts at pinned commits): بدائع الصنائع (Hanafi), المدونة (Maliki), المجموع شرح المهذب (Shafi'i), المغني (Hanbali); only كتاب الطهارة plus one neighbouring كتاب each are indexed. The books carry no tashkeel; never add any. Shamela scraping is avoided (terms and copyright).
- **IslamHouse** API v3 (public docs key in `islamhouse_loader.py`; policy allows AI use): 482 Arabic fatwas, only 28 have text (the rest are audio). A reply email to IslamHouse is drafted in the notes appendix, not sent.
- **Islamweb:** its terms (28 Apr 2026) forbid robots and republishing without written permission; nothing downloaded; a permission request is drafted in the notes appendix, not sent.
- **Speech-to-text exception** (approved, not built): audio-only fatwas may be transcribed if (1) every transcript quote is labelled as a machine transcription that may contain mistakes, (2) the mufti's audio clip with its start time is the primary citation and the quote check runs against the transcript, (3) Quran inside a transcript is never shown as machine text, (4) it is labelled as Taybah's transcription, never as IslamHouse's text, (5) it goes into the ADR. Options: NVIDIA Whisper, Groq Whisper, ElevenLabs Scribe, DeepSeek ASR ($0.058 an hour at the time of writing).

## 9. Production thinking so far (not decided)

- Cost per question in rerank mode: about 7,700 input + 180 output tokens over 5 branches; on DeepSeek Flash (Dec 2026 prices) about $0.0025 at peak, about $0.004–0.007 with a thinking grader. Time about 3–5 s, more with a grader.
- Recommendation recorded: self-host a small multilingual embedding model (CPU is enough); choose the answering model in step 6 by measurement (cheapest that keeps accuracy); a rented GPU only pays at high volume. Privacy: a hosted LLM sees users' questions; LangSmith must not receive real users' questions without a decision.
- Planned production shape: a Python service (FastAPI + LangGraph) behind Laravel's `/v1/fiqh/ask`, a vector store (Qdrant or pgvector, open), indexing in GitHub Actions.

## 10. Lessons and known issues

- Small models copy text badly (quote mode changed «لا فرق» into «واضح»): code copies text; the model only picks.
- A weak grader is worse than none (17/20 → 3/20 once). A grader prompt line written for one test question once inflated results; it was removed and all results since were re-measured. Every grader change is measured on labels.
- Page-level scores are coarse; quote-level labels are the real test. Keyword-drafted evaluation sets miss pages; read a "miss" before counting it.
- Known misses: Shafi'i bleeding (search never finds المجموع 2/52), Maliki intention on held-out; incomplete quotes (an answer whose question came before it); mixed windows (two issues in one window).
- The developer's observations have driven many fixes; when they point at something, check it across all sources, then fix it generally.

## 11. Open decisions for the developer

**Library labels (5 Dec 2026):** the Opus readers' library labels are accepted as ground truth *for now*. Open for any agent: prepare them for the developer's review (checklist at the top of the build log); his marks replace the Opus picks where they differ.

Decided 3 Dec 2026 (notes §2): the «not a fatwa» notice under every answer (wording approved); per-device limits, no accounts.

g44, g17 ("related" level), g49 in `grader_labels.json`; Zahiri as a fifth section; send the IslamHouse reply; send the Islamweb request; production LLM provider; Qdrant vs pgvector; label wording for transcripts.
