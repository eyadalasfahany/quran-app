# Fiqh assistant: build log

Every step of the spike, in order: what was built, the method used and where it came from (the course or our own design), the result, and what broke and how it was fixed. Updated with every step; nothing is done until it is written here.

- Plan and decisions: [fiqh-agent-notes.md](fiqh-agent-notes.md)
- Lessons from the course (Lance Martin, «RAG From Scratch»): [fiqh-agent-learning.md](fiqh-agent-learning.md)
- Code: `spikes/fiqh-rag/` on branch `spike/fiqh-rag` (not committed; the developer commits)

**Method sources used below:** *Course* = a «RAG From Scratch» lesson (section named in the learning log). *Ours* = our own design choice, recorded in the notes. *Tooling* = library or service setup.

## Status and next steps (start here in a new session; kept current)

**Last updated: 3 Dec 2026.** Branch `spike/fiqh-rag`; nothing committed yet (the developer commits). Rules: `spikes/fiqh-rag/CLAUDE.md` (never game a score; work for any source and passage; research best practice first).

**Where things stand**
- Pipeline (default): hybrid search (vectors + BM25, RRF), K=5 passages per madhhab, sentence windows ranked by embedding + BM25, the model picks windows (`found` + numbers), code copies exact text, the quote check (letter for letter, whole sentences). Grader and rewriter built but **off** (best grader: thinking on, 94% right kept / 69% wrong removed on the developer's 64 labels; target 100% / 100%). `exclude` removed; grader reply format = the developer's rubric.
- Sentences end only at . ؟ ! or a line break (colon ends one only in المجموع; semicolon never).
- Dev set (`evalset.json`, 5 questions, developer-confirmed pages): search @5 hit 95%, recall 81%, precision 45%, MRR 0.77; answers 20/20 sections, 18/20 on a confirmed page (page score is coarse; quote labels in `grader_labels.json` are stricter).
- Held-out set (`heldout.json`, 12 questions, labelled by four Opus readers, not reviewed by the developer, his decision): search @5 hit 98%, recall 83%, precision 51%, MRR 0.90 (strict: 98/86/45/0.90). Quote-level labels (`heldout_grader_labels.json`, 112 quotes, Opus readers, blind): 71 PASS / 41 FAIL, 38 incomplete; all 11 fatwa quotes FAIL; 27 of 47 madhhab sections show only right quotes. Full-pipeline answers on held-out: 112/112 quotes kept, 47/48 sections answered, 45/48 on a confirmed page (strict 41/48); dev 43/43, 20/20, 18/20.

**Checklist** (rule: tick `[x]` with the date the moment an item is finished; never delete a ticked item)
- [x] Steps 0–4: setup, data, index, dev evaluation set, baseline search (2 Dec 2026)
- [x] Step 5a–5c: graph, exact quotes checked in code, window ranking + selection (rerank mode default) (2–3 Dec 2026)
- [x] Source-agnostic chunking, TextBuilder, colon and semicolon rules (3 Dec 2026)
- [x] Step 5d: grader, retry, fallback built and switched off; developer's 64 grader labels collected; clean grader scores measured (3 Dec 2026)
- [x] Project rule "never game a score" + whole-spike audit (3 Dec 2026)
- [x] Ranking metrics (Hit Rate, Recall, Precision, MRR) in `run_eval.py` (3 Dec 2026)
- [x] Held-out set: four Opus readers label the 494 pooled candidates → `heldout.json` (3 Dec 2026)
- [x] Held-out evaluation: search and full-pipeline answers recorded (3 Dec 2026)
- [x] Held-out quote labels: four Opus readers labelled the 112 quotes the pipeline shows on held-out, blind → `heldout_grader_labels.json` (3 Dec 2026)
- [x] Embedding cache: skip windows already known as refused before sending a batch (9 wasted requests per held-out run) (3 Dec 2026)
- [ ] Grader improvements, each researched first and measured on the developer's 64 labels **and** the held-out quote labels: contextual compression first (the grader picks only the answering sentences; fixes mixed windows like leather → camel meat), then few-shot from the developer's notes (examples from some questions, measured on others), then voting; switch the grader on only at 100% / 100%
- [ ] Incomplete quotes (dev 11/64, held-out 38/112): checked and researched (3 Dec 2026); fix waits for the developer's choice: (a) line breaks that fall mid-sentence in a source, measured per source; (b) show the context a quote depends on (sentence-window / structure-aware expansion, or the grader choosing the sentence range)
- [ ] Rewriter: original question + the books' terms merged with RRF (no `exclude`), measured on held-out
- [ ] Step 5e: the cited machine summary (approved; every sentence cites and is checked)
- [ ] Steps 6–9: model choice (cheapest that keeps accuracy), experiments, context test, report and ADR

**Open questions for the developer:** g44 (flipped to PASS, no note), g17 (FAIL, note "we can have this as an answer": a future "related" level), g49 («الدبر is the الذكر I guess»).

**Review pages** (private claude.ai pages; their sources are in `spikes/fiqh-rag/review/`): grader labels https://claude.ai/artifact/58FLiso4y9BFUeiQPw1DLz (done, pulled into `grader_labels.json`); held-out candidates https://claude.ai/artifact/35cS3f3tsCaVoKGeYNh9TH (not used: the developer chose the Opus readers' picks).

## Reference: how the data is stored (kept current)

| Place | What it holds | Text? |
|---|---|---|
| `data/raw/` | Downloaded originals (OpenITI `.txt` at pinned commits, IslamHouse `.json`), never edited | original |
| `data/passages.jsonl` | **Source of truth**: one line per passage, the text plus every citation field (`id, source_type, madhhab, source, book, author, chapter, title, text, raw_file, raw_start, raw_end, offset, volume, page_start, volume_end, page_end, url, cut_mid_sentence`). Ids come from the citation (`majmu-2.24-1`). Passages are one to two pages, cut by the shared `Chunker` | yes, exact |
| `qdrant/` | Vector DB: one point per passage. Point id = row number in `passages.jsonl`; vector = 2,048 numbers from `nemotron-3.5-embed-1b`; payload = filter labels only (`madhhab, source_type, source, book, chapter`) | **no** |
| `data/bm25/` | Keyword index over a normalised copy; returns row numbers | copy for matching only |
| `.cache/nv.sqlite` | Every embedding and LLM reply (reruns cost 0 requests) | — |
| `data/books/*.html` | Readable books with passage ids and page anchors | for reading |

- Search returns row numbers from Qdrant and BM25 (top 30 each, per branch labels), RRF merges them, and the text is read from `passages.jsonl`. One copy of the text, so nothing can drift.
- Each branch retrieves **5** passages (`K` in `core/config.py`), cut into windows; the top 8 windows go to the model.
- **Sentences and windows are not stored.** Rerank mode cuts passages into windows when a question is asked; window embeddings land in the cache like any other. Texts NVIDIA refuses to embed are remembered in the cache and left out of later batches, so each refusal costs one request, once.
- **Sentences are not stored.** `core/sentences.py` finds boundaries (after . ؟ ! or a line break; the colon only for a source with `colon_ends`, today المجموع; the semicolon never) when a question is asked and returns offsets; a quote is `passage.text[start:end]`. Same text, same numbering. At scale, sentence offsets or sentence windows may be indexed (decision later).

**Tashkeel**
- Stored text: kept exactly as the source, never added, removed or changed (test: Arabic letters and marks equal the raw slice).
- Vectors: the original text, tashkeel included, is embedded.
- BM25: a normalised copy only (`core/normalize.py`): tashkeel and tatweel removed, أ إ آ ٱ→ا, ى→ي, ة→ه, ؤ→و, ئ→ي, so «الوُضُوءُ» matches «الوضوء». Never shown.
- Quote check and display: exact, tashkeel included; only line breaks and repeated spaces may differ.
- **Finding (2 Dec 2026):** the four OpenITI books carry no tashkeel at all (0.0 marks per 100 letters; Shamela texts are unvoweled); IslamHouse fatwas carry about 10 per 100 letters. Books are shown unvoweled as in the source; tashkeel is never added.

## Reference: every prompt sent to the model (kept current)

There is no separate system message: each prompt goes to the model as the request, with a tool description (the reply format, which the model also reads). Full texts live in the files named; the table says why each exists.

| # | Prompt (file) | Used when | Why | What the model returns / what code does | Status |
|---|---|---|---|---|---|
| 1 | Quote mode (`core/quote_mode.py`) | `--mode quote` | Step 5b; course: generation from retrieved passages; rule 4 (no words of its own) | Copies 1–4 quotes itself from 5 passages + passage id; code checks every letter | Retired (the model changed letters, once the meaning); kept for comparison |
| 2 | Pointer mode (`core/pointer_mode.py`) | `--mode pointer` | Row 14: the model never writes source text | Sentences numbered <1>…<N>: `found`, then sentence ranges; code copies the text | Retired (miscounting, over-selection) |
| 3 | Window selection (`core/rerank_mode.py`) | Every question, every branch (default) | Step 5c; course: CRAG grading; the model only judges 8 short ranked windows | `found`, then 1–4 window numbers; code copies the windows | **In use** |
| 4 | Answer grader (`core/answer_grader.py`) | `--grader` only | Step 5d; course: Adaptive RAG; acceptance rule = the developer's labelling rubric | Numbers of accepted quotes | Off; being measured on the developer's 64 labels |
| 5 | Query rewriter (`core/query_rewriter.py`) | `--rewrite` only | Step 5d; course: query translation / HyDE; search again in the books' terms; never shown | `terms` (3–6) and `exclude` | Off; removing `exclude` proposed (drift; research: keep the original question, merge with RRF) |
| 6 | Exclusion note (appended to 3 and 4 after a rewrite) | After a rewrite | Passes `exclude` on | «تنبيه: المسألة لا تشمل: …» | To remove with `exclude` |

Reply formats (tool descriptions): `MadhhabAnswer`/`Claim` (1), `PointerAnswer`/`Pointer` (2), `Selection` (3: "directly answer"), `Grade` (4: "directly answer"), `Rewrite` (5). **Inconsistency found (3 Dec 2026):** prompt 4 says accept if any part answers (the developer's rubric), but `Grade` says "directly answer"; to be aligned after the developer confirms.

---

## Step 0: setup (2 Dec 2026)

**Built**
- `pyproject.toml`: Python 3.13 with uv; pinned langgraph 1.2.25, langchain-core 1.8.5, langchain-nvidia-ai-endpoints 1.5.0, qdrant-client 1.20.0, bm25s 0.3.17, python-dotenv 1.2.4; dev: pytest 9.2.0.
- `core/config.py` (models, limits, paths; loads `.env`), `core/store.py` (SQLite key-value), `core/limiter.py` (counting rate limiter), `core/disk_chat_cache.py`, `core/cached_embeddings.py`, `nv.py` (entry: `chat()` and `EMBEDDER`).

**Method**
- *Ours:* the free NVIDIA tier allows 40 requests a minute, so one shared limiter at 35 RPM, and every chat and embedding call cached on disk; a second run costs 0 requests.
- *Ours:* the chat model's "thinking" is turned off (`enable_thinking: False`): 470 → 32 output tokens on the probe.
- *Tooling:* LangChain's `InMemoryRateLimiter` and `BaseCache` / `set_llm_cache`, not our own versions.

**Result:** smoke test passed: a structured-output quote came back exact, embedding has 2,048 dims, and the second run sent 0 requests.

**Fixed**
- 401 "Invalid JWT": the key was quoted in `.env`; the probe now strips quotes (python-dotenv already does).
- IDE could not resolve `dotenv`: select the interpreter `spikes/fiqh-rag/.venv/bin/python`.
- `nv.py` held five classes: split to one class per file under `core/` (developer rule).

## Step 1: data (2 Dec 2026)

**Built**
- `core/passage.py` (`Passage`: text plus citation labels and offsets), `core/markup.py` (`strip_markup`, `html_to_text`, `arabic_only`), `core/chunking.py`, `core/download.py`, `core/book.py` (the four books, pinned to OpenITI commits), `core/openiti_loader.py`, `core/islamhouse_loader.py`, `build_passages.py`, `tests/test_passages.py`.
- Books: بدائع الصنائع (Hanafi), المدونة (Maliki), المجموع (Shafi'i), المغني (Hanbali); purity chapters plus one neighbouring chapter each as distractors. Fatwas: IslamHouse Arabic fatwas that have text.

**Method**
- *Course (Indexing):* split documents into chunks before embedding.
- *Ours:* split at the book's own headings (كتاب › باب › فصل/مسألة), long sections at paragraph starts, max 2,000 characters; every passage keeps its offsets in the raw file, volume and page, so every quote can be traced back.
- *Ours (non-negotiable #1):* the text is never altered; only markup is removed, and tests prove it byte-for-byte on the Arabic letters and tashkeel.

**Result:** 3,150 passages: Hanbali 1,210, Shafi'i 961, Hanafi 761, Maliki 145, fatwas 73 (from 28 fatwas). 5 tests pass.

**Fixed**
- IslamHouse returned 403 to urllib: added a generic User-Agent.
- Build hung on a stalled connection: timeout lowered from 300 s to 60 s.
- Category 774 fatwas were all audio-only: switched to all Arabic fatwas (only 28 of 482 have text).
- One 24k-character fatwa: added paragraph chunking.
- `html_to_text` merged paragraphs: block tags now break on the end tag too.
- A passage crossing volumes failed the citation test: added `volume_end`.
- Milestone markers inside heading titles: removed from titles.

## Step 2: index (2 Dec 2026)

**Built:** `core/normalize.py`, `core/keyword_index.py` (BM25), `core/vector_index.py` (Qdrant, local folder), `build_index.py`; readable books in `data/books/*.html` (`core/book_renderer.py`, `build_books.py`).

**Method**
- *Course (Indexing):* embed every chunk into a vector store.
- *Ours (hybrid search, notes §3.4):* BM25 keyword search too, because exact fiqh terms matter («لحوم الإبل»). BM25 runs on a normalised copy (no tashkeel, folded alef/ya/ta marbuta); the shown text is never normalised.
- *Course (Query construction):* labels stored with every vector (madhhab, source type, source, book, chapter) so search can filter.

**Result:** 3,149 of 3,150 embedded in 93 requests and 213 s. Disk: Qdrant 65 MB, BM25 5.4 MB, cache 91 MB.

**Fixed**
- NVIDIA refused one fatwa (`422 input rejected by content safety screening`, «فتوى في تحريم التعليم المختلط»): logged and left out, never silently dropped; recorded as a risk (notes §7).
- Qdrant "already accessed by another instance": two builds overlapped; the cache made the rerun free.
- Qdrant cleanup noise at exit: added `VectorIndex.close()`.

## Step 3: evaluation set (2 Dec 2026)

**Built:** `draft_evalset.py` (drafts candidates by keyword pattern, prints the evidence for each cell), `evalset.json` (5 questions × 4 madhhabs, expected volume, page and passage).

**Method**
- *Course (Adaptive RAG; evaluations):* a fixed question set with known answers, so every change is measured against the same baseline.
- *Ours:* the developer confirms every expected page in the book; nothing counts until confirmed.

**Fixed**
- Keyword drafting missed synonyms (Hanafi «المباشرة الفاحشة», Maliki «الملامسة والقبلة») and matched wrong things (the ayah «لامستم»): patterns fixed; the script prints the evidence behind each cell.
- Developer added two pages the patterns missed: Maliki camel meat (المدونة 1/114) and Shafi'i sleep (المجموع 2/15), kept in `ADDITIONS`.

## Step 4: baseline search (2 Dec 2026)

**Built:** `core/rrf.py`, `core/hybrid_search.py`, `run_eval.py`.

**Method**
- *Course (RAG-Fusion):* Reciprocal Rank Fusion to merge ranked lists; here it merges vector and BM25 results.
- *Ours:* search runs once per madhhab with a label filter, so every madhhab gets its own top 10.

**Result:** Experiments row 0: recall@10 = 19/20 = 95%, search 26 ms p50, 0 API requests (cached). Only real miss: Shafi'i on bleeding (المجموع 2/53).

**Fixed:** the first score was 90% because the evaluation set was incomplete; reading the "misses" showed the right page was found. Lesson: read a miss before counting it.

## Tooling (2 Dec 2026)

- **Branch:** work moved to `spike/fiqh-rag` (developer request).
- **Formatters:** ruff 0.17.6 for Python (lint and format, 120 columns, import sorting), prettier 3.10.1 for JSON. Ruff's first run fixed: a `frozenset` for HTML block tags, `itertools.pairwise` for the heading loop, and documented the two deliberate broad `except` blocks in `build_index.py`.
- **LangSmith tracing:** every chain and graph run goes to the LangSmith agent `fiqh-agent`, environment `local` (`.env`: `LANGSMITH_TRACING`, `LANGSMITH_ENDPOINT`, `LANGSMITH_AGENT_ID`, `LANGSMITH_AGENT_ENVIRONMENT`). `LANGSMITH_PROJECT` removed: the SDK will not trace when a project and an agent are both set. Installed the `langchain-skills` Claude Code plugin (the old `langsmith-skills` repo is deprecated) and the `langsmith` CLI 0.6.0. Embedding calls are not traced (our own cache wrapper); chat and graph runs are.

## Step 5a: graph skeleton and fan-out (2 Dec 2026)

**Built**
- `core/branch_state.py` (`BranchState`: question + branch), `core/fiqh_state.py` (`FiqhState`: question + `found`, merged across branches), `core/fiqh_graph.py` (`FiqhGraph`: `fan_out`, `retrieve`, `compile`), `ask.py` (ask one question, print each branch's top 3).
- Refactor: index paths moved into `core/config.py`; `HybridSearch.open()` loads the built indexes (used by `run_eval.py` and `ask.py`).

**Method**
- *Course (Routing; CRAG):* the graph shape from the learning log («Routing in action»).
- *Ours (notes §3.3):* every madhhab is always searched, so this is a fan-out, not a router: LangGraph's `Send` starts one `retrieve` per branch (hanafi, maliki, shafii, hanbali, fatwas) in parallel; the state's `found` field merges their results with a dict-union reducer.
- *Ours:* no LLM yet; this step only proves the graph runs and each branch gets its own results.

**Result:** «هل أكل لحم الإبل ينقض الوضوء؟» → 10 passages per branch, 0.3 s, 0 API requests. Hanbali top hit is the exact مسألة (المغني 1/138), Maliki top hit is the confirmed page (المدونة 1/114). The fatwa branch returns unrelated fatwas (no camel-meat fatwa among the 28): that is what CRAG grading in step 5c must catch. Run shows in LangSmith as `fiqh-agent`. Baseline unchanged (95%); 5 tests pass.

**Fixed:** parallel branches would each embed the same question (5 requests instead of 1): `CachedEmbeddings` now takes a lock, so the first branch embeds and the rest hit the cache.

## Step 5a fix: passage fields (2 Dec 2026)

**Found by:** the developer, reading passages and LangSmith traces.

**Fixed**
- Fatwas had `book = "IslamHouse"`, but IslamHouse is where the text came from, not a book. New field `source` ("OpenITI" or "IslamHouse"); `book` is the book title and empty for fatwas.
- `kitab` was a confusing field name (كتاب means "book", but the field held a division like «كتاب الطهارة»). Renamed to `chapter`; `Book.kitabs` renamed to `Book.chapters`.
- The old `source` field (the raw file name) is now `raw_file`.
- Fatwas showed `volume`, `page_start`, `page_end`, `start`, `end` = 0 in traces, which looks like a real page. A fatwa is a web page with no printed pages or file offsets, and its `url` is the citation, so these fields are now `None` (null) for fatwas.
- Vector labels are now madhhab, source type, source, book, chapter.

**Method** *(ours)*: a citation field must mean one thing for every source; "not applicable" is null, never a number that looks real.

**Result:** passages and index rebuilt (embeddings from the cache; 2 requests, both the one fatwa NVIDIA always refuses). 5 tests pass, baseline still 95%, `ask.py` unchanged apart from "-" for fatwa pages. Docs updated to the new field names (learning log sketches, notes §3.4 and §3.7).

## Source check: Islamweb fatwas (2 Dec 2026)

**Asked by:** the developer ("can we add islamweb to our fatwas?").

**Method** *(ours; content plan rules)*: read the site's own terms before collecting anything.

**Result:** Islamweb (owned by Qatar's Ministry of Awqaf) has no API, and its terms (updated 28 Apr 2026) forbid robots collecting data without explicit permission (§3.6) and copying or republishing content for public use without prior written consent (§4.3). Only personal, non-commercial reading is allowed. robots.txt blocks only `/newislamweb/`, but the terms decide. **Nothing was downloaded.** Notes §4 updated; a permission request in Arabic is drafted in the notes appendix (not sent).

## Step 5b: answers with exact quotes, checked in code (2 Dec 2026)

**Built**
- `core/branches.py` (the five branches and their labels), `core/claim.py` (`Claim`: passage id + exact quote), `core/madhhab_answer.py` (`MadhhabAnswer`: 1–4 claims or none), `core/quote_check.py` (`quote_problem`: plain code, no LLM), `core/branch_graph.py` (`BranchGraph`: the per-branch subgraph retrieve → generate → verify), `tests/test_verify.py` (11 cases).
- Changed: `core/branch_state.py` (passages, answer, kept, dropped, error), `core/fiqh_state.py` (`branches`), `core/fiqh_graph.py` (fans out to the subgraph), `core/passage.py` (`citation`), `ask.py` (prints quotes; `--all` runs the evaluation set), `nv.py` and `core/config.py` (timeout, retries).

**Method**
- *Course (Generation, chapter 4):* the model answers from retrieved passages only.
- *Ours (citation rule, notes §3.1):* the model writes no words of its own: each claim is an exact quote plus the passage id. `verify` keeps a quote only if (1) its passage was shown to the model, (2) the passage belongs to that branch (right madhhab), (3) it is at least 20 characters, (4) it appears letter for letter, tashkeel included, in the passage. Only line breaks and repeated spaces may differ. Failed quotes are dropped and listed with the reason, never shown.
- *Course (Adaptive RAG):* a check inside the flow, here done in code, not by an LLM.
- *LangGraph:* nodes after a `Send` receive the main state, so each branch is a subgraph with its own state; the main graph fans out to it.
- Top 10 retrieved per branch; top 5 shown to the model (about 4k–6k input tokens).

**Result** (5 evaluation questions, 25 branch runs, 15 new requests, 36 s)
- **Every quote shown passed the check: 100% exact**, by construction.
- The model copied exactly 47 of 65 quotes (72%). Diagnosis of the camel-meat drops: 1 quote cited the wrong passage id (text exact, from the passage next to it); 7 were altered: spelling "corrected" (ئ → أ in «توضئوا»), ف → و, a shadda removed, a و added, and one **changed the meaning** («لا فرق عند أحمد» → «واضح عند أحمد»). The check is essential.
- 14 of 20 madhhab sections have at least one verified quote; the others show «لم نجد نصًا».
- 2 of 25 branch outputs were malformed (the model sent `claims` as a JSON string); those branches show nothing.
- Relevance is not checked yet: e.g. the Hanafi camel-meat section kept an exact but unrelated quote (cutting hair after wudu). That is the graders' job (step 5c).

**Fixed**
- `ReadTimeout` after 60 s on a free-tier call: timeout 180 s and up to 3 retries on timeouts or dropped connections (`REQUEST_TIMEOUT`, `RETRIES`); `ask.py` closes Qdrant even on failure.
- `400 unknown field guided_json`: LangChain-NVIDIA's `with_structured_output` sends a field this model's server rejects. Switched to a forced tool call (`bind_tools` with `tool_choice`), which the step-0 probe proved works.
- The model wrote ids as `[p1]`: brackets stripped in `Claim` (the id is ours, not source text) and the field description made clearer.
- `sqlite3.InterfaceError: bad parameter or other API misuse`: five parallel branches used one SQLite connection at once. `Store` now takes a lock.
- A malformed tool call crashed the whole run: now recorded as that branch's `error`; the other branches carry on. Not retried, since the cache would return the same reply.
- Test fix: a "doubled spaces" case was wrongly listed as a failure; replaced with a dropped-word case.

**Proposed next** (not built): experiment row 14, pointer extraction (the model returns sentence numbers and code copies the text), which would remove copying errors entirely.

## Experiment row 14: pointer extraction (2 Dec 2026)

**Asked by:** the developer ("ok try first"), after step 5b showed the model alters text when it copies quotes.

**Built**
- `core/sentences.py` (`sentence_spans`: sentence boundaries as offsets, after . ؟ ! ؛ : or a line break; the text is only cut, never changed), `core/pointer.py` (`Pointer`: passage id + first and last sentence), `core/pointer_answer.py`, `core/pointer_mode.py` (`PointerMode`: numbered prompt; turns each pointer into the exact slice), `core/quote_mode.py` (`QuoteMode`: the step-5b behaviour, moved out of the graph), `tests/test_pointer.py` (3 tests).
- `core/branch_graph.py` takes a `mode` ("quote" or "pointer"); `ask.py --mode`; `core/claim.py` shares `clean_id`.
- Code now enforces the 4-quote limit (`MAX_CLAIMS`); `ask.py` reports quotes over the limit and madhhab sections answered separately.

**Method** *(ours)*: the model never writes source text. Passages are shown with numbered sentences (<1> <2> …, median sentence 51 characters, about 12 per passage); the model returns passage id + a sentence range (at most 6 sentences); code slices the passage. The quote check still runs on every quote.

**Result** (same 5 questions, 25 requests)

| | Quote mode (5b) | Pointer mode (row 14) |
|---|---|---|
| Quotes shown that are exact | 100% | 100% |
| Text altered by the model | 7 (one changed the meaning) | **0, impossible by construction** |
| Model output usable | 47/65 = 72% | 81/121 = 67% (34 sentence numbers out of range, 4 ranges too long, 2 too short) |
| Madhhab sections with a quote | 14/20 | **19/20** |
| Malformed replies | 2/25 | 0/25 |
| Quotes over the 4 limit | 0 | 29 (one Shafi'i reply returned about 60 pointers) |

- The camel-meat Shafi'i quote «لافرق عند أحمد …» now comes out exactly; in quote mode the model had changed it to «واضح عند أحمد».
- Out-of-range numbers (e.g. sentence 271 in a passage of 39) are the model miscounting; they are dropped safely and never shown.
- Relevance is still not checked, and pointer mode returns more quotes, so more off-topic ones: Maliki camel meat included «خشاش الأرض» and urine passages; the fatwa branch quoted a fatwa about spitting. The graders (step 5c) must remove these.

**Fixed:** the model ignored "1 to 4" (about 60 pointers in one reply): code now keeps the first 4 and lists the rest as over the limit. A test counted 7 sentences where the splitter correctly found 8.

**Decision:** pointer mode kept and made the default (developer, after fix 1 below).

## Row 14 fixes: one numbering, "found" first, pairs (2 Dec 2026)

**Asked by:** the developer ("why did it get it wrong?", then "fix 1 ok", "3 ok").

**Why it got numbers wrong** (checked on real cases, not guessed)
- Numbering restarted at <1> in each passage. In the Shafi'i «مس الذكر» case the model asked for sentences 13–15 of a 12-sentence passage; counted on, those were exactly the right sentences of the next passage («لا ينقض مس الأنثيين…»). It lost track of where one passage ended.
- It also invented numbers: 271–274 when the five passages had 189 sentences in all. The model is small (30B, about 3B active per token).
- Off-topic picks come from a forced answer: the model must call the tool, and small models rarely return an empty list.

**Built**
- `core/pointer_mode.py`: sentences numbered once across all shown passages (<1> … <N>); a range must stay inside one passage. The model no longer gives a passage id; code knows which passage each number is in.
- `core/pointer_answer.py`: a `found` yes/no field before the pointers. If `found` is false, nothing is shown.
- `core/pointer.py`: a pointer sent as a pair (["26", "27"]) is read as first/last; it is only the reply's structure, and code still copies the text.
- Pointer mode is now the default (`--mode quote` for the old way). Tests: 21 pass (new: numbering across passages, a range crossing two passages is dropped, `found` false shows nothing, pairs).

**Method:** *ours* (fewer things for the model to track: one numbering, no ids); *course, CRAG*: decide relevance (`found`) before selecting.

**Result** (same 5 questions; 25 requests, then 0 after the pair fix since the cache served the same replies)
- **0 invented or out-of-range numbers** (before: 34).
- **20/20 madhhab sections answered** (quote mode 14/20; first pointer try 19/20).
- 71/82 pointers usable (87%): 7 ranges too long, 4 too short (e.g. «قال:»).
- 0 malformed replies after the pair fix (4 before it).
- Still open: the model over-selects (one Shafi'i reply gave 47 ranges; 55 cut by the 4-quote limit in all), and relevance is not checked. Next options recorded as experiment rows 15 (sentence rerank) and 16 (yes/no grading); the learning log maps them to the course.

## Step 5c: window ranking + yes/no selection (CRAG) (2 Dec 2026)

**Asked by:** the developer ("go"), after choosing the reranker + yes/no design.

**Built**
- `core/window.py` (`Window`: passage + offsets; text is an exact slice), `core/windows.py` (`make_windows`: whole sentences up to 400 characters), `core/window_ranker.py` (`WindowRanker`: embedding + BM25, merged with RRF), `core/selection.py` (`Selection`: `found` + chosen numbers), `core/rerank_mode.py` (`RerankMode`: a `rank` node, the prompt, numbers → exact quotes), `core/retry.py` (retries 429, 5xx and timeouts with a pause; recognises API refusals).
- Changed: modes now take the branch state and say which passages they showed; the branch graph adds a `rank` node in rerank mode (retrieve → rank → generate → verify); `KeywordIndex` can be in memory; `CachedEmbeddings.embed_documents_or_none` (a refused text becomes None, and the refusal is remembered), now also used by `build_index.py`; tuning knobs moved to `core/config.py` (`K`, `SHOWN`, `WINDOW_CHARS`, `TOP_WINDOWS`).
- Tests: 29 pass (new: windows are exact slices of whole sentences, a long sentence stays whole, ranking order, refused windows are counted and never shown, chosen numbers become exact quotes, bad numbers dropped, retry rules).

**Method**
- *Course (re-ranking, retrieval lessons):* score small pieces against the question with something that generates nothing. The plan was NVIDIA's reranker, but **every NVIDIA rerank model is retired** (410 Gone; end of life May–Nov 2026), so windows are scored with our own hybrid method instead: embedding similarity and BM25, merged with RRF (*course: hybrid search and RAG-Fusion's RRF*).
- *Course (CRAG):* the model grades instead of writing: it says `found` yes/no, then picks numbers from only 8 short windows.
- *Ours:* code copies the chosen windows; the quote check still runs.

**Result** (5 questions, 26 requests on the final run, 53 s)
- **49/49 quotes usable**, 0 invented, 0 altered.
- **20/20 madhhab sections answered.** The Hanafi «مس الذكر» section now quotes the confirmed page (بدائع 1/30: «أنهم لم يجعلوا مس الذكر حدثا»); with embedding-only scoring that window ranked 24th of 61 and was missed.
- **Fatwas: "nothing found" for all 5 questions, which is correct**: none of the 28 text fatwas is about what breaks wudu (pointer mode had quoted a fatwa about spitting).
- Right window in the top 8 for 19/20 madhhab cases (embedding alone: 18/20); the remaining one is the Shafi'i bleeding case, which search already misses.
- Camel meat by eye: Hanafi, Shafi'i and Hanbali quotes are on the question; the Maliki window begins with the neighbouring water question before reaching «لا يتوضأ من شيء من الطعام».

**Fixed**
- `410 Gone` on every NVIDIA reranker (the SDK still lists them): switched to hybrid window scoring.
- `503 Service temporarily unavailable` stopped a run: `with_retries` now retries 429, 5xx and timeouts, pausing 5 s then 10 s; a 400 or 422 fails at once.
- `422 input rejected by content safety screening`, first on a chat call, then on one window's embedding in «مس الذكر»: a refused chat call now costs only its branch (shown as an error); a refused window is left out and counted (`NOTE 1 window(s) refused`), never silent.
- A test fake refused every window holding a word, which emptied the default single window; refusal is now a test option.

**Decision:** rerank mode is the default (developer, 3 Dec 2026). Still to come in step 5d: query construction (chapter, named sources), the answer graders (grounded, answers the question), capped retries and the fallback.

## Step 5d, part 1: is each section on the right page? (3 Dec 2026)

**Asked by:** the developer ("make rerank default and go to 5d").

**Built**
- Rerank mode is the default (`BranchGraph`, `ask.py`).
- `ask.py --all` now scores each madhhab section against the developer-confirmed pages in `evalset.json` (reusing `is_expected` from `run_eval.py`): ✓ confirmed page / ✗ not the confirmed page.
- `core/rerank_mode.py`: chosen windows are kept in rank order (best first), so the 4-quote limit keeps the best picks; test added (30 pass).

**Method** *(course: Adaptive RAG; measure before adding graders)*: an answer-level score, not just "a quote passed the check".

**Result: 15/20 sections quote a confirmed page.** The 5 others, read one by one:
- Shafi'i, touching a woman: **correct but not in the evaluation set**. المجموع 2/23 quotes the matn «وأما لمس النساء فإنه ينقض الوضوء…». Needs the developer's confirmation to add.
- Shafi'i, «مس الذكر»: **half right**. It kept side issues (الخنثى المشكل; a passage on doubt at 1/331) and not the core ruling in `majmu-00434` («أوجب الشافعي الوضوء من مس الذكر»), which the window ranker placed lower. Keeping picks in rank order did not change it.
- Bleeding «من غير السبيلين», Maliki, Shafi'i, Hanbali: **wrong**. The model chose blood and urine *from* the two outlets, the opposite of the question; the small model misses the negation «غير». The confirmed pages (المدونة 1/125, المغني 1/135) were retrieved but not chosen.

**What this means for the rest of 5d:** an answer grader (does this quote state the ruling for this exact question?), a capped retry with a rewritten query (course: query translation; e.g. «من غير السبيلين» → الرعاف، الحجامة، القيء، الدم الفاحش), and a fallback.

**Evaluation set updated (3 Dec 2026):** the developer confirmed المجموع 2/23 (`majmu-00416`) and added 2/24 (`majmu-00417`, the same discussion continued) for Shafi'i, touching a woman. Added to `ADDITIONS` in `draft_evalset.py`; `evalset.json` regenerated. Search recall@10 unchanged (95%); **confirmed-page score 16/20**. Left: Shafi'i «مس الذكر» (half right) and bleeding «من غير السبيلين» in three madhhabs (wrong).

## Source-agnostic chunking: one chunker for every source (3 Dec 2026)

**Asked by:** the developer, after checking `majmu-00417`: a passage began mid-sentence («لا تشتهى ففيه وجهان», its subject «وإن مس صغيرة» was in the previous passage). Then: "we will have a lot more resources than OpenITI … something that can apply to any source", and "make the minimum for a passage like one page".

**Why:** the old chunker lived inside the OpenITI loader and cut at OpenITI paragraph markers. Here OpenITI has a paragraph marker in the middle of a sentence, so the cut fell mid-sentence. Fatwas had a second, different chunker. Ids were counters (`majmu-00417`), so any re-chunking renumbered everything after it, including the evaluation set's ids.

**Built**
- `core/section.py` (`Section`): what every source adapter produces: labels, clean text, page anchors (where each printed page ends), heading anchors (where the text under each heading starts), and the source's "one page" length.
- `core/chunker.py` (`Chunker`): the one chunker. A passage is at least one page (the book's median page: بدائع 3,654 chars, المدونة 1,984, المجموع 1,650, المغني 1,943; 2,000 for sources without pages) and at most two. Cuts are preferred in this order: a heading, a paragraph break after a finished sentence, any finished sentence, a bare paragraph break. Never mid-sentence, except text with no sentence end within two pages, which is cut at a space and flagged (`cut_mid_sentence`).
- **Ids from the citation:** `majmu-2.24-1` = the first passage starting on المجموع vol 2, page 24; fatwas `ih-<id>-1`. Re-chunking one page changes only that page's ids.
- `core/markup.py`: `clean_openiti` returns clean text plus page and heading anchors; `strip_markup` uses it. **Proved identical** to the old cleaner on all four complete books (every one of 2,128 / 2,438 / 9,793 / 5,010 page markers placed).
- Adapters: `core/openiti_loader.py` (each chosen كتاب is one Section) and `core/islamhouse_loader.py` (each fatwa is one Section) now only read their format; `core/chunking.py` deleted.
- `core/passage.py`: `raw_start`/`raw_end` (the section's raw span), `offset` (where the passage starts in the section's clean text), `cut_mid_sentence`.
- `core/book_renderer.py` renders from Sections and anchors, so any source with pages and headings renders the same way.
- Tests (34 pass), the same for every source: every passage is an exact slice of its section's clean text; cleaning removes no Arabic text; passages cover each section with only whitespace between; passages end at a sentence or a paragraph break, or are flagged (at most 1%); every passage has a citation, and book ids match their page.

**Result**
- 1,656 passages (was 3,150). Median size: بدائع 4,052, المدونة 2,550, المجموع 1,949, المغني 2,412 (was 968, with 278 under 500), fatwas 2,044 (a short fatwa stays whole).
- The «صغيرة لا تشتهى» sentence is now whole, in `majmu-2.24-1` (المجموع 2/24).
- 1 passage cut mid-sentence: `majmu-2.445-1`, where the OpenITI text has no punctuation and no paragraph break for over 3,300 characters.
- Evaluation set: the 46 confirmed entries keep their volume and page; their ids were moved to the passage covering that page (e.g. `majmu-00416` and `majmu-00417` → `majmu-2.22-1`). The same mapping was applied to `ADDITIONS` in `draft_evalset.py`. `evalset.json` is now the source of truth; `draft_evalset.py` is only for drafting new questions.

**Fixed along the way**
- **CSS in fatwas** (developer spotted `p.MsoNormal {mso-style-parent…}` in `passages.jsonl`): Microsoft Word styling in IslamHouse HTML. Fatwa 261981 had a real `<style>` tag; fatwa 261971 had the same CSS escaped into visible text (`&lt;!--`). `html_to_text` now skips `<style>`/`<script>` content and removes `<!-- … -->` blocks; a test checks that removed blocks contain no Arabic. Both passages are clean now. *Method (ours): markup, not text, so removing it keeps the "only markup is removed" rule.*
- **Non-breaking space lost in an edit:** rewriting `markup.py` turned the invisible U+00A0 in the spaces pattern into a normal space; the HTML test caught it. It is now written as the escape `\u00a0`.
- **Slow tests:** each chapter's clean text was rebuilt once per passage; now once per section (2 s for all tests).

**Rebuild:** 1,655 of 1,656 passages embedded (1 refused by NVIDIA's content filter), 568 requests in 17 minutes: batches that hit the filter are embedded one text at a time to find the refused one, at 35 requests a minute. Index: Qdrant 34 MB (was 65), BM25 5.0 MB.

**Scores after the rebuild**

| | Old chunks | One-to-two-page passages, K=10 | **K=5 (kept)** |
|---|---|---|---|
| Search recall@10 | 19/20 | 19/20, the right page now usually ranks 1st | same search |
| Search time p50 | 25 ms | 14 ms | 14 ms |
| Quotes usable | 49/49 | 43/43 | **44/44** |
| Madhhab sections answered | 20/20 | 19/20 | **20/20** |
| On a confirmed page | 16/20 | 14/20 | **17/20** |

**Why K changed from 10 to 5** (*ours, measured from the cache with 0 requests*): with bigger passages, 10 passages per branch gave about 135 windows competing for the top 8 seats, and the right page was in view in only 16/20 cases. With 5 passages, 19/20, since search now ranks the right page in the top 5 almost every time. Same prompt size, about half the window embeddings. (Top 12 windows with K=10 also reached 19/20, but with 50% more input tokens.)

**Still wrong at K=5:** bleeding «من غير السبيلين» in Maliki, Shafi'i and Hanbali (the model picks bleeding *from* the two outlets); and the fatwa branch kept a fatwa on men and women sitting together in schools («الاختلاط بدعوى طهارة القلب», `ih-261971-1`) for touching a woman, matched on «المرأة» and «طهارة». Both are for the 5d answer grader. Fixed by K=5: Shafi'i «مس الذكر» now quotes the confirmed page. NVIDIA's filter refused one window in 4 of 5 questions (counted, left out).

**Next (approved):** `TextBuilder`, one shared class for the cleaning bookkeeping (spaces, paragraphs, page and heading anchors), so each format (OpenITI, HTML, later PDF) needs only a short reader. *Why:* the anchor logic is the hardest part to get right, and it should be written and tested once. A PDF reader must also join visual lines into paragraphs and drop running headers, footers and page numbers.

## TextBuilder: one shared cleaner for every format (3 Dec 2026)

**Asked by:** the developer: "shouldn't [clean_openiti] be a shared method of cleaning any type of paragraph?", and "we will have PDFs turned into text", so chunking and cleaning must work for any generated text.

**Why:** `clean_openiti` mixed two jobs: reading OpenITI's own markup (`# `, `~~`, `### `, `PageV01P010`, `ms0001`, which no other source uses) and the generic bookkeeping (collapse spaces, drop empty paragraphs, record exactly where pages end and headings start in the clean text). Only OpenITI got the bookkeeping; HTML had its own copy without anchors. The anchor logic is the hardest part to get right, so it should exist once.

**Built**
- `core/text_builder.py` (`TextBuilder`): `new_paragraph`, `add`, `end_of_page`, `heading`, `build` → clean text + page anchors + heading anchors. The cleaning rules for every source live here.
- `core/html_collector.py` (`HtmlCollector`): HTML → paragraphs (block tags, `<style>`/`<script>` skipped); moved out of `markup.py` (one class per file).
- `core/markup.py` is now only format readers: `clean_openiti` (about 20 lines of OpenITI parsing) and `html_to_text`, both building through `TextBuilder`. A PDF reader later: join visual lines into paragraphs, `end_of_page` at each page break, drop running headers, footers and page numbers.
- `tests/test_text_builder.py`: 5 tests (spacing only changes, page end mid-paragraph and at a paragraph end, headings are labels, a page end at the very end). 39 tests pass.

**Proof nothing changed:** the refactored readers give identical results to the previous version on all four complete books (text, all 19,369 page anchors, all 11,950 heading anchors) and on all 482 IslamHouse fatwas; the rebuilt `passages.jsonl` is byte-for-byte identical (same hash), so the index did not need rebuilding.

## Decision: a summary of findings (3 Dec 2026)

**Asked by:** the developer: "I want a summary of what the agent finds … search for a technique … he summarizes in a certain way". A summary written freely would state rulings in the model's own words, which rule 4 of the citation guarantee forbids.

**Research** (sources in the conversation; summarised): the established pattern for faithful summaries is quotes first, then a summary built only from them (claim-anchored, "attributable by construction"); a citation on every sentence (attributed summarization, e.g. WebCiteS); each sentence split into claims and checked against its cited sources (NLI or an LLM judge; MiniCheck, 770M parameters, matches GPT-4 on this at about 400× lower cost but is trained on English); unsupported sentences rewritten or removed (RARR, Chain-of-Verification).

**Decision (developer):** approved as an extension of the exception, with the template agreement → disagreement → each madhhab's view → evidence. Recorded in notes section 2 and rule 4. Built as **step 5e**, after 5d, because it needs correct sections first. Measures: share of summary sentences that pass the check, and the developer's review of the 5 summaries.

## Step 5d, part 2: answer grader, retry and fallback (3 Dec 2026)

**Asked by:** the developer ("go to 5d first"), to fix the sections still on the wrong page (bleeding «من غير السبيلين»; an off-topic fatwa).

**Built**
- `core/tool_caller.py` (`ToolCaller`): one forced tool call, used by generate, the grader and the rewriter (retries hiccups; an API refusal or malformed reply becomes an error, not a crash). Removed the duplicated code from `BranchGraph`.
- `core/answer_grader.py` (`AnswerGrader`) + `core/grade.py`: *course, Adaptive RAG*: after the quote check, the model is asked which kept quotes answer the exact case asked (with a warning about negations such as «غير»). If the grader itself fails, the exact quotes are kept and flagged.
- `core/query_rewriter.py` (`QueryRewriter`) + `core/rewrite.py`: *course, query translation / HyDE*: the books' own terms for the question and a nearby case not to confuse it with. Only steers search, ranking and grading; never shown.
- `core/branch_graph.py`: the branch is now a loop (LangGraph conditional edges): retrieve → rank → generate → verify → grade → done; or, if a madhhab section is empty, rewrite → retrieve once more (`MAX_RETRIES = 1`); or fallback: «لم نجد نصًا صريحًا في كتب المذهب» plus the 3 nearest passages as links, never as an answer. Fatwas are never retried (no fatwa on a topic is normal).
- `ask.py` shows rejected quotes, retries and fallbacks; `eval_grader.py` tests the grader on its own.
- Tests: 45 pass (grader keeps only accepted quotes; a failed grader keeps quotes and flags it; the exclusion reaches the grader after a rewrite; route; rewrite; terms sent as one string).

**First run: the grader made things much worse.** It rejected 42 quotes, including clearly correct ones (the Hanbali hadith «سئل رسول الله عن لحوم الإبل فقال توضئوا منها», the Shafi'i «وفي لحم الجزور قولان», and the correct Hanafi bleeding text «فأما حكم غير السبيلين من الجرح… ينتقض الوضوء»). Confirmed-page score fell from 17/20 to **3/20**, with 16 fallbacks. The rewriter also failed every time: the model sent its terms as one string, not a list, so no retry ran.

**Lesson (course, Adaptive RAG: "test the graders offline"):** a grader must be measured on its own before it is trusted in the flow. `eval_grader.py` labels every quote the pipeline keeps as good (from a confirmed page) or bad, and counts agreement. Everything before the grader comes from the cache.

**Fixes and measurements**
- Rewriter: terms sent as one string are split at commas (test added).
- Grader prompt softened: accept a quote if any part of it gives the ruling, the disagreement or the evidence for the case asked (windows often start with a neighbouring issue); reject only if it is entirely about another case; the «غير السبيلين» rule spelled out.
- Result with the softened prompt, same model: **good quotes kept 21/31 (68%), bad quotes removed 7/13 (54%)**. Still poor: it removes a third of the correct quotes and catches about half of the wrong ones (some "bad" labels are noise: e.g. «ملاقاة جسم الرجل للمرأة… المشهور من مذهب أحمد», المغني 1/141, is relevant but not a confirmed page).
- Full pipeline with the softened grader and the fixed rewriter: **15/20** on confirmed pages (17/20 without the grader), 23 quotes rejected, 4 sections retried, 1 fallback (Shafi'i sleep emptied). The rewriter's output is weak and can be harmful: for «من غير السبيلين» it told the grader to *exclude* «نزول الدم من الجرح», which is the very case asked; its "terms" mostly repeat the question.

**Decision (ours, measured): the grader and the rewriter are switched off by default** (`USE_GRADER`, `USE_REWRITE` in `core/config.py`; `ask.py --grader --rewrite` turns them on). The loop, the fallback and their tests stay; they are turned on when a model passes `eval_grader.py` (step 6). With them off: 17/20, 44/44 quotes, an empty section still gets the honest fallback. *Lesson:* a check run by a weak model is worse than no check: it removes correct answers with confidence.

**Bug found: the chat cache ignored the model.** The first "thinking on" and "120B" grader runs gave exactly the same scores as the small model with only 4 requests: LangChain-NVIDIA leaves the model name and `model_kwargs` (thinking) out of the key it gives a cache, so different models shared one cache entry. Earlier results are valid (every run used the same model and settings), but step 6's comparisons would have been silently wrong. Fix: `DiskChatCache` takes a namespace per model setup, set in `nv.chat()`; the default setup keeps the old key so its cached answers stay valid. `set_llm_cache` (global) removed. Tests: `tests/test_chat_cache.py`.

**Quote check: whole sentences only** (developer found a trace quote starting mid-sentence, «عنهم - أنهم لم يجعلوا مس الذكر حدثا…», whose sentence begins «(ولنا) ما روي عن عمر…»). Cause: step 5b's quote mode, where the model chose where the quote starts; the fragment was exact, so it passed. The source was not cut there (OpenITI's `~~` continuation is joined with a space). New rule in `core/quote_check.py`, for every mode: a quote must start where a sentence starts and end where one ends (boundaries from the original text; whitespace may differ). Rerank windows are always whole sentences, so nothing current was dropped; tests updated and added (50 pass). *Why:* an exact fragment can still change the meaning.

**Grader comparison with the cache fixed** (`eval_grader.py`; "good" = on a confirmed page, a rough proxy):

| Grader | Good kept | Bad removed | Output tokens per call |
|---|---|---|---|
| lightning-30b, thinking off | 21/31 | 7/13 | 25 |
| **lightning-30b, thinking on** | **29/31** | 6/13 (but all truly wrong ones: 3 bleeding + the schools fatwa) | 878 (max 2,348) |
| super-120b, thinking off | 30/31 | 4/13 (accepted the wrong bleeding quotes) | — |

Reasoning, not size, is what the grader needs (the «غير» negation). Cost: about +$0.004 per question on DeepSeek Flash (roughly double), and about 10–15 s per grader call. `BranchGraph` takes a separate `grader_llm`; `ask.py --grader` uses thinking on.

**Full pipeline, thinking grader:** 16/20 on confirmed pages and **0 wrong quotes shown** (was 17/20 with 3 wrong + 1 off-topic fatwa); 4 honest fallbacks, whose nearest-page links include the right pages (المدونة 1/125, المغني 1/135). One wrong rejection: the Maliki camel-meat window, which starts with a question about leather.
**With a thinking rewriter too:** **18/20**, best so far (Maliki camel meat and Maliki bleeding recovered by the retry). Still failing the developer's rule (below): the rewriter's «exclude» said «دم الأنف», part of the case asked, and the grader then rejected the correct «قال مالك: ينصرف من الرعاف…»; one wrong quote accepted (المغني 1/126, about an opening above the stomach).

**Developer's rule (3 Dec 2026): the grader must not drop any right quote and must exclude every bad one.** And: "if you will do anything, search the RAG communities and get the best practice for everything."

**Research: best practices** (sources in the conversation)
- Ground truth from one domain expert, binary PASS/FAIL with a short critique ("critique shadowing", Hamel Husain); 30 expert labels beat 300 non-expert ones; incomplete relevance labels distort the scores (our page-based proxy does).
- Measure the judge as a classifier: precision and recall per class, confusion matrix, class counts; choose by the cost of each error; check stability across runs.
- Self-consistency (voting) is the best-supported way to improve relevance judgements; few-shot examples (from the expert's critiques) mainly improve consistency; validate every change on the labelled set; judges' errors are correlated, so voting cannot fix everything; a weak evaluator can make CRAG worse than none.
- Mixed windows: contextual compression (LangChain `LLMChainExtractor`): keep only the sentences that answer instead of accepting or rejecting a whole document; retrieval for recall, compression for precision.
- Query rewriting: keep the original question as the anchor, add rewrites beside it and merge with RRF, use rewrites for retrieval only, freeze the question's key terms; an «exclude» field is not a recommended practice (and caused drift here).

**Proposed next (waiting for the developer):** (1) a labelling file: every distinct window for the 5 questions with a proposed PASS/FAIL and reason, corrected by the developer, as the grader's ground truth; (2) rewriter: original question + the books' terms merged with RRF, no «exclude»; (3) grader as an extractor (the answering sentences inside each window), thinking on, the developer's critiques as few-shot examples, voting tried; keep what scores best; (4) target 100% on both numbers on the labels, then more questions (step 7) to avoid fitting these five. Safe failure stays: when unsure, «لم نجد نصًا صريحًا» + nearest pages.

## Step 5d, part 3: the grader's ground truth (3 Dec 2026)

**Asked by:** the developer ("yes prepare the labelling file"), following the best practice that a grader is measured against one domain expert's binary PASS/FAIL labels with a short critique.

**Built**
- `draft_grader_labels.py`: collects every window the pipeline selects for the 5 evaluation questions, on the normal pass and on a retry with a rewritten query (thinking rewriter), with hints: on a confirmed page or not, and the thinking grader's verdict. 61 requests (mostly new thinking calls).
- `grader_labels.json`: **64 windows**. Each was read and given a proposed label and a short Arabic reason (48 PASS, 16 FAIL); 9 borderline cases are marked `check: true`; `confirmed_by_developer: false` until the developer reviews each one.

**What the proposals show**
- The thinking grader disagrees on 9 windows: it rejects 4 good ones (the mixed windows g02 and g06; g53; g57) and accepts 5 bad ones, all neighbouring مس issues (g16, g17, g18, g44, g49).
- The page-based proxy disagrees on 10, e.g. g15 (المغني 1/141, «المشهور من مذهب أحمد أن لمس النساء لشهوة ينقض»), the Hanbali ruling itself but not a page in `evalset.json`. Those pages can be added to the evaluation set once confirmed.
- The Shafi'i bleeding section has no correct window on either pass (search does not find المجموع 2/52; known since step 4).

**Next:** the developer reviews the labels; `eval_grader.py` then scores against them (precision and recall per class); then the research-based changes, each measured on the labels.

**Review page (developer asked for "an HTML where I click agree or not"):** a private claude.ai page, https://claude.ai/artifact/58FLiso4y9BFUeiQPw1DLz, listing the 64 windows grouped by question, each with the proposal, the reason and the hints, and «موافق» / «غير موافق» buttons plus an optional note. Choices are saved in the page's own store (collection `verdicts`, one document per window id: decision, final label, proposed label, note, time), which Claude reads back directly to update `grader_labels.json`. Filters: needs a look first, not yet reviewed, disagreed.

## The colon does not end a sentence (3 Dec 2026)

**Asked by:** the developer, while reviewing: many quotes start or end mid-thought; "the «:» shouldn't end a sentence; it always means someone is explaining something".

**Research:** nothing specific on the Arabic colon; recent work (AraSEG 2026; the Arabic Punctuation Dataset and "Is Arabic punctuation rule-governed?", 2024) finds Arabic punctuation is used irregularly between writers, so segmentation must not assume one convention.

**Measured** (colons in each book's passages):

| Book | «:» + more text | «:» at a line end | . ؟ ! |
|---|---|---|---|
| بدائع | 3,154 | 141 | 3,022 |
| المدونة | 2,145 | 3 | 1,279 |
| المغني | 8,558 | 44 | 11,026 |
| المجموع | 2,804 | 513 | 272 |
| fatwas | 419 | 93 | 613 |

In three books and the fatwas the colon introduces what follows («قال:»), as the developer said. This OpenITI copy of المجموع has almost no full stops: its «:» is the full stop («…طاهر وطهور ونجس: والطهور ينقسم…»).

**Built:** a per-source setting, decided by measurement. `core/sentences.py`: a sentence ends after . ؟ ! ؛ or at a line break; the colon ends one only for a source that sets `colon_ends`. `Book.colon_ends` (True only for المجموع) → `Section` → `Passage.colon_ends`; the chunker, windows, pointer numbering and the whole-sentence quote check all follow it. Tests updated to the new rule and added for both settings (52 pass before the rebuild; the passage test waits for the rebuild).

**Effect on the review:** the 64 labelled quotes stay a fixed test set for the grader, whatever shape the windows take after this change.

**Result after the rebuild:** 1,655 passages (sizes almost unchanged), 53 tests pass, 14 embedding requests. Search recall@10 unchanged (95%).
- No grader: 16/20 on a confirmed page (was 17/20). The only changed section is Maliki sleep: it now quotes المدونة 1/121 «…وهو النائم الذي ينام ساجدا أو مضطجعا…»: the Maliki position, marked ✗ only because 1/121 is not in `evalset.json` (it is g24 in the review, proposed PASS). It also kept one off-topic quote (1/135, wet dreams). The 3 wrong bleeding sections and the off-topic fatwas are as before.
- Thinking grader + rewriter: 15/20 (was 18/20): these runs move between runs because the grader and rewriter are model-run, which is why the grader is being measured on the developer's labels instead.
- Quotes no longer stop at «قال:»; some still begin with an answer whose question came before it («قال: لا، ولكن عليه الوضوء»), since «؟» still ends a sentence. The developer's «ناقص» marks will show whether that needs a fix too (sentence-window or parent context).

**Decision (ours):** keep the colon rule: it matches how the books are written, and the score moved only because of a page missing from the evaluation set.

## The developer's labels are in (3 Dec 2026)

**Review result** (read back from the review page's store): 64 of 64 decided. 61 agreed with the proposal, 3 changed FAIL → PASS: g16 («…كلمس النساء», "تشبيهًا but it gets the answer"), g44 (المجموع 2/40), g49 (حلقة الدبر under «مس الذكر», "الدبر is the الذكر I guess": المغني treats it as a separate فصل under «مس الفرج»; flagged back to the developer). Final: **51 PASS, 13 FAIL**. **11 quotes (17%) marked incomplete** («ناقص»): e.g. g24 "missing the start of the passage", g01 and g02 "the sentence is incomplete".
- `grader_labels.json` now holds the developer's label, the original proposal, the «ناقص» flag and the note; all confirmed.
- **New design idea from the developer (g17):** "if we didn't find anything but this, we can have this as an answer": a "related" level, shown only when nothing answers directly and labelled as related. Recorded as a proposal.
- **Evaluation set:** 9 pages the developer's PASS labels confirm were added to `evalset.json` (marked `"via": "grader review, 3 Dec 2026"`), e.g. المدونة 1/121 (sleep), المغني 1/141 (touching a woman). Page score: 18/20. **Caveat:** a page-level score is coarse: Maliki bleeding now "passes" because page 1/119 was added for g57, while the quotes it shows there are g55/g56, which the developer labelled FAIL. The real measure from now on is quote by quote against the labels.
- `eval_grader.py` rewritten to score the grader on the 64 labelled quotes (fixed texts, grouped by section as in the pipeline): right quotes kept and wrong quotes removed, target 100% and 100%.

## The semicolon does not end a sentence (3 Dec 2026)

**Asked by:** the developer ("semicolon should not end the paragraph").

**Measured:** بدائع 3,135 «؛», المغني 3,597; the next word is almost always «لأن / لأنه / ولأن / لما» (e.g. «…لا يجوز بها وضوء ولا غسل؛ لأن الله تعالى أثبت الطهورية للماء…»): the semicolon joins a ruling to its reason. No source uses it as a full stop (المجموع 0, المدونة 1). So no per-source exception: a sentence now ends only at . ؟ ! or a line break (plus «:» for المجموع). Tests updated (53 pass); passages, index and scores rebuilt.

## Project rule: never game a score (3 Dec 2026)

**Developer:** "I don't want you ever to do any workaround for fixing the score, or do anything that forces editing something so it can pass a test. Everything we do should work on any source and any passage." Saved in `spikes/fiqh-rag/CLAUDE.md` (the spike's rules) and in memory.

**Audit of earlier changes against the rule**
- **Found and removed:** a line in the grader prompt written for one evaluation question («فإن كان السؤال عن الخارج من غير السبيلين فلا تقبل كلامًا عن الخارج من السبيلين وحده»), added with the softened prompt in 5d part 2. It made the bleeding question pass and nothing else. **Every grader result since then is void**: the thinking grader's "29/31 kept, all truly wrong removed", the full pipeline's "16/20 with 0 wrong quotes" and "18/20 with the rewriter". They are re-measured on the developer's labels with the general prompt. No other question words remain in `core/`.
- **Tentative:** K = 5 passages per branch was chosen on the 5 evaluation questions (general mechanism: more windows crowd the top 8), so it must be re-checked on new, held-out questions before it counts.
- **Holds:** colon and semicolon rules (measured per source), whole-sentence quotes, one-to-two-page chunks, pair pointers read, developer-confirmed pages.

**Whole-spike audit (developer: "check whole project for anything like that again and if you find any please remove")**, by Claude's own scan and an independent reviewer given only the rule and the code:
- No special-casing by id, page, book key or question in production code; no tests bent to pass; no hidden failures (refusals and errors are printed).
- **Removed:** the grader prompt line «انتبه لأدوات النفي والاستثناء في السؤال (مثل: غير، إلا، لا، ليس)», which is general in wording but was added because of the bleeding failure and never validated beyond it.
- **Kept, labelled:** the grader's acceptance rule («اقبل الاقتباس إذا كان فيه، ولو في جزء منه…»), which is the developer's own labelling rubric; best practice gives the judge the human's rubric.
- **Reverted:** the 9 pages added to `evalset.json` from the review. They were inferred from PASS labels, but the developer never explicitly confirmed adding pages, and they raised the page score from 16 to 18. They return only with explicit confirmation.
- **`run_eval.py`** now also reports recall at the pipeline's K (5), not only at 10.
- **`core/config.py`:** K marked tentative (chosen on the evaluation questions); WINDOW_CHARS and TOP_WINDOWS marked as set up front, not tuned.
- A docstring example naming an evaluation topic made neutral.
- **Docs:** the learning log's claim that thinking mode catches «غير» marked void and pending re-measurement; the notes' K=5 row marked tentative.
- **Honest scores now:** recall@10 = recall@5 = 19/20; answers 43/43 usable, 20/20 sections, **15/20 on a confirmed page**. Grader re-measured on the developer's labels with the general prompt.
- **Questions back to the developer:** confirm adding the 9 pages; g44 flipped to PASS with no note (its proposal reason said «في المس بالذكر لا مس الذكر»); g17 FAIL but note says "we can have this as an answer"; g49 «الدبر is the الذكر I guess».

**Clean grader results** (general prompt; scored on the developer's 64 labels; target 100% and 100%):

| Grader setup | Right quotes kept | Wrong quotes removed |
|---|---|---|
| lightning-30b, thinking off | 38/51 (75%) | 7/13 (54%) |
| lightning-30b, thinking on | **48/51 (94%)** | **9/13 (69%)** |
| super-120b, thinking off | 47/51 (92%) | 6/13 (46%) |

- Thinking helps; size does not. No setup meets the developer's rule. The earlier claims ("all wrong bleeding quotes removed", "0 wrong quotes shown") do not survive without the question-specific line: removing it was right.
- Recurring errors match the research: mixed windows rejected whole (g02 leather → camel meat, g06 belching → camel meat): contextual compression (keep only the answering sentences); nearby issues accepted (g17/g18 مس الفرج and الخنثى under touching a woman; g58/g60 exits from the two outlets under bleeding).
- **Caution (project rule):** few-shot examples built from these 64 labels and measured on the same 64 would inflate the score. Proper practice: split by question (examples from some questions, measure on others), and add new, held-out questions labelled the same way (step 7).

## Prompt changes, the 9 pages, ranking metrics, held-out questions (3 Dec 2026)

**Developer decisions:** align the grader's reply format to their rubric; remove `exclude`; add the 9 pages; draft new questions.

- **Grader reply format** (`core/grade.py`) now states the developer's rubric (some part gives the ruling, the disagreement or the evidence), matching the grader prompt; before, it said "directly answer", contradicting the prompt.
- **`exclude` removed** everywhere (rewriter prompt and format, grader prompt, window-selection note, display). Test replaced: the grader prompt carries no exclusion.
- **9 pages added** to `evalset.json`, now with the developer's explicit confirmation (`"via": "grader review; adding confirmed by the developer, 3 Dec 2026"`). Page score 18/20 (caveat stands: Maliki bleeding passes on page 1/119 while its shown quotes are labelled FAIL).
- **Ranking metrics** (developer shared Evidently's guides: "Evaluating recommender systems" and "open-source RAG evaluation tool"): what we called recall@10 is Hit Rate@K. `core/ranking_metrics.py` (Hit Rate, Recall, Precision, MRR; binary labels, so no NDCG) + tests; `run_eval.py` reports all four at the pipeline's K (5) and at 10, and takes `--set` for the held-out file. Evidently's library itself not adopted (we have LangSmith and our scripts; the page gives no version or install details). Current search on the 5 dev questions: **@5: hit rate 95%, recall 81%, precision 45%, MRR 0.77; @10: 95%, 87%, 28%, 0.77**.
- **Held-out questions** (step 7 brought forward; project rule: settings tuned on the 5 dev questions must be re-checked on questions nothing was tuned on). Research: TREC-style pooling (candidates from several independent methods) + expert confirmation; assessor blind to which system found what; freeze the set. `draft_heldout.py`: 12 new purity questions chosen because the four indexed books cover them (two where المدونة likely has nothing, to reward an honest «لم نجد»); candidates pooled from hybrid, vector-only, BM25-only and a word pattern written before any search (DEPTH 5 each): **494 candidates, 232 found by only one method**. Review page (blind to method): https://claude.ai/artifact/35cS3f3tsCaVoKGeYNh9TH (tick the right pages, «لا يوجد في هذا الكتاب», add a page, drop a question).

## Held-out set built; search holds up (3 Dec 2026)

**Developer decision:** the held-out ground truth is the picks of four readers on **Opus** (model set explicitly; the first four, launched without an explicit model, were stopped and relaunched), used without the developer's review. Each reader read every pooled candidate of its 3 questions in full under the developer's rubric, and checked its own quotations.

**Built:** `heldout-picks/` (the readers' four files, kept); `build_heldout.py` → `heldout.json` (same shape as `evalset.json`, each entry `labelled_by`, `reason`, `unsure`), which: checks every pick is one of its card's candidates; flags picks whose reason starts «غير متأكد» as `unsure`; adds pages a reader found by reading neighbours that no pooling method surfaced (`"via": "found by reading"`, TREC pooling's known gap); **checks every «quotation» in every reason against its passage** (parts around «…» separately). `core/evalset.py` (`load_evalset`, with `strict` to leave out unsure pages; test added); `run_eval.py` and `ask.py` take `--set` and `--strict`; `ask.py` scores a book with nothing on the question as right only when it shows nothing.

**Result:** 12 questions, 48 cells, 143 confirmed pages (28 unsure, 8 found by reading), 1 «none» (Maliki, laughter in prayer: المدونة rules only on the prayer). Quotations in reasons: 0 not found in their passage.

**Search on held-out (nothing tuned on these questions):**

| @5 (the pipeline's K) | Hit rate | Recall | Precision | MRR |
|---|---|---|---|---|
| Dev (5 questions) | 95% | 81% | 45% | 0.77 |
| Held-out (12) | 98% | 83% | 51% | 0.90 |
| Held-out, strict | 98% | 86% | 45% | 0.90 |

Search holds up on new questions, so K=5 does not look fitted to the dev questions for search. Caveat: our hybrid search was one of the four pooling methods, which flatters it; the 8 pages found by reading partly offset that. Only miss: Maliki intention (q03), not in the top 10. Full-pipeline answers on held-out: running.

## Held-out answers: the full pipeline holds up (3 Dec 2026)

**What:** the full pipeline (rerank mode, grader and rewriter off; nothing changed) on the 12 held-out questions, compared with the 5 dev questions. Commands: `uv run python ask.py --all --set heldout.json` and `--strict`; dev: `ask.py --all` and `--strict`.

**Method:** *Course (evaluations) and project rule:* settings tuned on the dev questions (`K`, `TOP_WINDOWS`, the window-selection prompt) count only if they hold on questions nothing was tuned on.

| Full pipeline | Quotes kept (quote check) | Madhhab sections answered | Sections quoting a confirmed page |
|---|---|---|---|
| Dev (5 questions) | 43/43 | 20/20 | 18/20 (90%) |
| Held-out (12) | 112/112 | 47/48 | 45/48 (94%) |
| Held-out, strict | 112/112 | 47/48 | 41/48 (85%) |

- **Not on a confirmed page (held-out):** Shafi'i wiping the head, Maliki intention (the search miss already known), Maliki order. Strict adds 4: Maliki tanning and Maliki touching the mushaf (quoted where only unsure pages exist), Hanafi beard, Hanbali laughter.
- **Maliki laughter in prayer:** nothing shown, correctly (the one «none» cell). The 48th section that is not "answered" is this one.
- **Fatwas:** 11 quotes across 12 questions (not scored: no fatwa ground truth).
- **Content filter:** 9 windows refused over 9 sections, left out and shown as notes.
- **Caveat:** this score is page-level (coarse). Whether each shown quote answers the question is not yet labelled for held-out (next checklist item).

**Found:**
- **The first held-out run differed from every later run.** The first run kept 107 quotes; four reruns since (two with fixed `PYTHONHASHSEED`) keep 112 with identical text, and 5 sections differ (vomit, touching the mushaf, beard, continuity). The chat cache keys on the exact prompt, so the prompts differed between two back-to-back runs of the same code; cause not found. The numbers above are the cached (stable) answers.
- **9 requests on every rerun:** `CachedEmbeddings.embed_documents_or_none` sends a whole batch before checking the "refused" cache, so a batch holding a window NVIDIA already refused is sent and refused again on every run (the one-by-one fallback then hits the cache). Not fixed yet.
- **Process note (developer, 3 Dec 2026):** Claude reran the held-out and dev sets six times in a row without reporting in between, while the developer was evaluating in LangSmith: about 58 extra traces to `fiqh-agent` / `local` and 44 NVIDIA requests (under 20 a minute). The limiter is per process, so it does not protect against two runs at once. Rule kept: one run, then report; ask before running while the developer is evaluating.

## Embedding cache: refused texts are never resent (3 Dec 2026)

**Found by:** the other session's held-out run (9 requests on every rerun). **Cause:** `embed_documents_or_none` sent each batch first and checked the "refused" cache only in the one-by-one fallback, so a batch holding a text NVIDIA had already refused was sent and refused again every run.

**Fix** (`core/cached_embeddings.py`): known-refused texts are taken out before batching and returned as None; only the rest is sent. General: works for any source and any text. **Test:** `tests/test_cached_embeddings.py` (a fake client that refuses one text: the second call sends only the new text, never the refused one, not even in a batch). 57 tests pass. No API run was made for this fix.

## Held-out quote labels; the incomplete quotes checked and researched (3 Dec 2026)

**Asked by:** the developer ("you continue"; then: is «ناقص» a passage-level problem? "check the 11 and research first").

**Built**
- `draft_grader_labels.py`: `--set`, `--out`, `--plain` (only what the pipeline shows today, no hints, so labellers stay blind). Held-out run: 112 quotes, 0 API requests, tracing off.
- Four Opus readers (model set explicitly) labelled them blind under the developer's rubric: PASS/FAIL, a separate incomplete flag, a reason quoting the answering words. Files kept in `heldout-quote-labels/`.
- `build_quote_labels.py` → `heldout_grader_labels.json` (same shape as `grader_labels.json`; checks every quote labelled once and every «quotation» in a PASS reason is in its quote: 0 not found). `eval_grader.py --labels` scores a grader on it. 57 tests pass.

**Result: quote-level truth on held-out is much harsher than the page score.**
- 112 quotes: **71 PASS, 41 FAIL**, 38 incomplete, 18 unsure (strict: 59 PASS, 35 FAIL).
- Madhhab quotes: 71 PASS, 30 FAIL. **All 11 fatwa quotes FAIL** (off-topic fatwas shown for 10 of 12 questions; on the dev set the fatwa branch mostly said "nothing found").
- Of 47 madhhab sections shown: 41 have at least one right quote, **27 have only right quotes**, 6 have only wrong ones. The page score said 45/48: a section can sit on the right page and still show wrong quotes.
- FAIL by branch: Maliki 12, fatwas 11, Shafi'i 8, Hanafi 6, Hanbali 4.
- So the grader matters more than the dev set suggested: about 3 in 10 madhhab quotes shown on new questions do not answer.

**The incomplete quotes: where the cut is**
- *The developer's 11 (dev, labelled on windows cut under the old rules):* all 11 sit inside their passage, none at a passage edge: **not a passage-level problem**. 9 of 11 were cut at a colon or semicolon (start after «قال:» / «فإن قيل:», end at «يعني:» / «أنه قال:» / «؛»): the rule fixed on 3 Dec already moves those boundaries. The other 2 (g03 starts «وكذلك…», g19 ends «فأجابت:» + line break) are whole sentences that depend on their neighbours.
- *Held-out (today's rules): 38 of 112 still incomplete* (بدائع 11/26, المجموع 13/28, المغني 9/28, المدونة 3/19, fatwas 2/11). Only 2 start at a passage start and 5 end at a passage end. Starts: 23 begin right after a finished sentence, so they are whole sentences that lean on what came before (a reply «قلنا:», a pronoun, «رواه البخاري», «متفق عليه», «وإن كان», a reason «لأن»); **13 begin after a line break that has no . ؟ ! before it**: the source breaks lines in the middle of a sentence and our rule treats every line break as a sentence end. Ends: 22 end on . ؟ ! (complete sentence, but the point comes next), 6 end on an introducing colon, 10 have no end punctuation.
- So the colon/semicolon fix was not enough: two causes remain, **mid-sentence line breaks in the source** and **dependence on neighbouring sentences**.

**Research** (sources in the conversation)
- *Sentence-window retrieval:* match on a small unit, then show it with its neighbouring sentences (commonly ±1 to ±3), clipped at section boundaries. *Parent-document / small-to-big:* match small, return the structural parent. Practitioner guidance: sentence-window for dense prose, parent-document for texts with natural sections; published evidence is thin and mixed, so test on our own corpus.
- *Decontextualization* (Choi et al. 2021) and *propositions* (Chen et al., EMNLP 2024) make a sentence stand alone by **rewriting** it: not allowed for shown text here (the source is never altered); usable only as a search copy.
- We already do small-to-big (windows inside one-to-two-page passages). What is missing is the expansion step when a window is shown.

**Options for the developer (nothing built yet)**
1. Line breaks: measure per source how often a line break follows . ؟ ! (or the source's own full stop); where a source breaks lines mid-sentence, a line break alone should not end a sentence there (set in its adapter, like `colon_ends`).
2. Context: (a) fixed expansion by neighbouring sentences; (b) structure-aware expansion to the unit the source itself marks (a «قلت … قال» exchange, a مسألة / فصل / فرع heading); (c) the grader picks first and last sentence around the chosen window (contextual compression), code copies. Each to be judged on held-out by blind readers, never tuned there.

## Line breaks: one shared rule, dry-run only (3 Dec 2026)

**Developer decisions:** (1) wrong line breaks get one reusable rule for every source, in the shared sentence code, no per-source switch; (2) context for quotes: sentence-window retrieval with the grader choosing the sentence range (option c), fixed neighbours (option a) as fallback.

**Measured** (no API): line breaks that follow a finished sentence (closing quotes/brackets aside): بدائع 84%, المدونة 93%, المغني 80%, fatwas 61%, **المجموع 6%** (its line breaks are print line-wraps).

**Rule tried in a dry run** (nothing written, index untouched): a sentence ends only after . ؟ ! (plus «:» where `colon_ends`); a line break counts only when the text before it ends with that punctuation.
- بدائع, المدونة, المغني, fatwas: clean. Sentences grow slightly (median 97→102, 81→85, 249→288, 74→120 chars); 381 of 872 passages would change in total across all sources, mostly المجموع.
- **المجموع exposes a real property of this copy: long stretches with no punctuation at all.** 379 stretches over 1,000 chars (the longest 14,353) contain no . ؟ ! or «:»; inside them the only marks are line breaks (median 5), «*» and brackets, no commas. Result: windows up to 3,301 chars (p90 1,754) and **145 passages cut at a space** (today 1). The old rule hid this by treating line-wraps as sentence ends, which is where the mid-sentence quote starts came from.

**Fallback tried in the dry run** (*community practice: recursive splitting, e.g. LangChain's RecursiveCharacterTextSplitter: split at the strongest separator, fall back to a weaker one only inside a piece that is still too long*): inside a stretch longer than a limit, line breaks end units again. With a limit of 1,000 chars (600 gives similar numbers): hard cuts back to 1; units resting on a weak boundary: المجموع 41%, بدائع 2%, fatwas 4%, المغني and المدونة about 0%; window p90 under 850 chars everywhere.

**State:** `core/sentences.py` is unchanged (current rule); 57 tests pass; nothing rebuilt. Waiting for the developer: adopt the rule with the fallback (units on a weak boundary can be flagged so quotes built on them are known), and/or look for a better-punctuated Shafi'i text. A rebuild needs API requests for the passages that change (about 400) and for new windows.
