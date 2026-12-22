# Fiqh assistant: build log

Every step of the spike, in order: what was built, the method used and where it came from (the course or our own design), the result, and what broke and how it was fixed. Updated with every step; nothing is done until it is written here.

- Plan and decisions: [fiqh-agent-notes.md](fiqh-agent-notes.md)
- Lessons from the course (Lance Martin, «RAG From Scratch»): [fiqh-agent-learning.md](fiqh-agent-learning.md)
- Code: `spikes/fiqh-rag/` on branch `spike/fiqh-rag` (not committed; the developer commits)

**Method sources used below:** *Course* = a «RAG From Scratch» lesson (section named in the learning log). *Ours* = our own design choice, recorded in the notes. *Tooling* = library or service setup.

## Status and next steps (start here in a new session; kept current)

**Last updated: 7 Dec 2026.** Branch `spike/fiqh-rag`. Rules: `spikes/fiqh-rag/CLAUDE.md` (never game a score; work for any source and passage; research best practice first).

**Where things stand**
- **Latest (7 Dec 2026): every shown quote must carry evidence, switched on (developer).**
  - `USE_DALIL = True`, `DALIL_STEP = "both"`.
  - Code keeps only windows with a sign of a verse, the Prophet or a Companion in them or the 4 sentences after them. The picker chooses among those and copies the evidence sentence. Code checks the copy exists and carries a sign, then widens the quote to it.
  - Measured by Opus readers, blind: 92–93% of shown quotes answer and carry evidence (was 81–85%); sections answered 41/48 on held-out (was 46). Still 2 model calls per madhhab.
  - Production: code only; the library in Railway Qdrant and the sources in R2 are unchanged. Qdrant neighbour reads are now cached per passage (`core/qdrant_neighbours.py`).
  - Merged to main 7 Dec 2026; Railway `fiqh-agent` redeploys from main.
- **Latest (6 Dec 2026, evening): go-live tasks 1–3 built; task 3 code deployed to `fiqh-agent` (Laravel not redeployed, assistant off); task 4 next.** One real question ran end to end in the container: 71 s, 16 requests, all five sections answered, limits counted (device 1, spend $0.0041); the summary was refused by the code check (an uncited sentence), so the answer went out with quotes only. Query embedder is now DeepInfra `nvidia/Nemotron-3.5-Embed-1B-BF16|prefixed` (same gate scores as NVIDIA). Details: «Limits deployed and one question end to end».
- **Earlier (6 Dec 2026, evening): go-live tasks 1–2 done.** Service `fiqh-agent` in `taybah-app` / `production`, private (no domain), health `/health`, volume `fiqh-agent-volume` at `/app/.cache`. Search is Qdrant hybrid (dense + BM25 sparse, prefetch + RRF, ADR 0107). Health: **413,077 passages** on `:8080`. Sparse `bm25` on 413,076 of 413,077 points. Search gate (NVIDIA query embedder = the index): @5 hit 100% / 100%, MRR 0.90 / 0.90 (file 0.94 / 0.97) — drop reported, not tuned. The DeepInfra query embedder scored 0% dense hit in the `|plain` format; `|prefixed` matches (see «Limits deployed and one question end to end»). Laravel `@quran/mobile` has `FIQH_AGENT_URL` + `FIQH_AGENT_KEY` (reference); `FIQH_AGENT_ENABLED` stays unset. Snapshot rewrite of `fiqh-library.yml` is **not** a serve blocker. Details: «Python service on Railway».
- **Earlier (6 Dec 2026): the whole library (413,077 passages, 250 books + fatwas) is in Railway Qdrant, collection `fiqh_library_20261206` behind alias `fiqh_library`, verified byte for byte; the 276k collection of 5 Dec is kept for rollback; volume 50 GB (Pro). The frozen sources are in `private-bucket` (264 objects + `sources/manifest.json`, every object read back and its sha256 matched, 6 Dec 2026).** Earlier (5 Dec 2026, night): the library is in Railway Qdrant. Collection `fiqh_library_20261205` behind alias `fiqh_library`: 276,611 points (245,280 book passages from 140 books + 31,331 fatwa passages: IslamHouse plus four Ibn Baz and Ibn Uthaymeen fatwa books), every payload checked byte for byte against the local files, HNSW = exact top 10 on 50 of 50 queries; private again (temporary domain deleted). The volume (5 GB) is nearly full. Batch 4 (110 more OpenITI books, no death-year limit) is built and embedded locally (413,078 passages in all, 6 Dec 2026); its Qdrant load waits for a bigger volume, and search has not been re-measured with it (ask first). Details: «The library in Railway Qdrant; Ibn Baz and Ibn Uthaymeen fatwa books; batch 4 chosen».
- **Latest (5 Dec 2026), the whole library:** 40 Sunni books (10 per madhhab) + fatwas, 131,736 passages, every book labelled by Opus readers (971 pages, 175 unsure; not yet reviewed by the developer: `library_label_review.json`). Exact cosine search over a memory-mapped file (`core/vector_index.py`; Qdrant's local mode ran out of memory). Search @5 hit 100% dev and held-out; full answers on a labelled page dev 19/20, held-out 47/48; every shown quote exact (153/153). Sentence breaks inside weak stretches from the AraSEG model; neighbouring-passage context capped at 786 chars; the cited summary on in the app's dev build (fiqh tab, Liquid Glass). Details: «Evaluation on the whole library, both batches labelled (5 Dec 2026)». The bullets below are earlier snapshots.
- Pipeline (default): hybrid search (vectors + BM25, RRF), K=5 passages per madhhab, sentence windows ranked by embedding + BM25, the model picks windows (`found` + numbers), code copies exact text, the quote check (letter for letter, whole sentences). Grader and rewriter built but **off** (best grader: thinking on, 94% right kept / 69% wrong removed on the developer's 64 labels; target 100% / 100%). `exclude` removed; grader reply format = the developer's rubric.
- Sentences end only after . ؟ ! (the colon only for a source measured to use it as a full stop; the semicolon never). A line break counts only when the text before it ends with that punctuation; inside a stretch over 1,000 chars with no punctuation, line breaks end units again and those units are marked weak (one rule for every source, `core/sentences.py`).
- Dev set (`evalset.json`, 5 questions, developer-confirmed pages): search @5 hit 95%, recall 81%, precision 45%, MRR 0.77; answers 20/20 sections, 18/20 on a confirmed page (page score is coarse; quote labels in `grader_labels.json` are stricter).
- Held-out set (`heldout.json`, 12 questions, labelled by four Opus readers, not reviewed by the developer, his decision): search @5 hit 98%, recall 83%, precision 51%, MRR 0.90 (strict: 98/86/45/0.90). Quote-level labels (`heldout_grader_labels.json`, 112 quotes, Opus readers, blind): 71 PASS / 41 FAIL, 38 incomplete; all 11 fatwa quotes FAIL; 27 of 47 madhhab sections show only right quotes. Full-pipeline answers on held-out: 112/112 quotes kept, 47/48 sections answered, 45/48 on a confirmed page (strict 41/48); dev 43/43, 20/20, 18/20.
- After the line-break rule (3 Dec 2026, latest numbers): dev search @5 95/81/45/0.77, answers 18/20 on a confirmed page; held-out search @5 98/81/50/0.89, answers 44/48; held-out quotes starting mid-sentence 28 → 16. The quote labels (`grader_labels.json`, `heldout_grader_labels.json`) are fixed texts for testing a grader; they predate this rule.
- Ruler changed (3 Dec 2026): answers are matched by their answer words. Search @5 with it: dev hit 95%, recall 81%, precision 41%, MRR 0.77; held-out hit 98%, recall 78%, precision 43%, MRR 0.87 (strict 98 / 81 / 37 / 0.86). Earlier page-based numbers are not comparable. Answer-level scores under the new ruler: not yet run.

**The path one answer takes, model by model (kept current; last updated 5 Dec 2026)**

| # | Step | What it does | Model today | Decided or still to test |
|---|---|---|---|---|
| 1 | Embed the question | Turns the question into a vector for the meaning search | Nemotron 3.5 Embed 1B (NVIDIA) | **Decided: keep it** (developer, 5 Dec), served from DeepInfra in production (`nvidia/Nemotron-3.5-Embed-1B-BF16`, same vectors, no re-embedding). Qwen3-Embedding-8B, BGE-M3 and EmbeddingGemma 300M tested, none better on held-out; no model above today's price |
| 2 | Search | Vectors + BM25, merged with RRF; top 5 passages per madhhab and for the fatwas, from one grouped search | none (local) | Done: grouped search, identical to five filtered searches, ~12× faster |
| 3 | Picker | Picks the windows to quote for each madhhab (`found` + numbers) | **DeepSeek V4 Flash 0731 on DeepInfra, thinking off** (developer, 5 Dec 2026; was Nemotron 3.5 Lightning, now its fallback) | Dev, library, same grader: 20/20 answered, 56 quotes, 0 removed by the grader (Lightning 19/20, 45, 8); the 17 quotes only it found all answer on my reading; held-out not run (developer's choice) |
| 4 | Quote check | Code copies and checks every quote letter for letter against the source | none (code) | Always on |
| 5 | Grader | Keeps a quote only if it answers the question for that madhhab | **DeepSeek V4 Flash 0731 on DeepInfra, effort low, one call** (developer, 5 Dec 2026; was Nemotron 3 Ultra 550B on NVIDIA) | Held-out after the developer's label decisions: 79/81 right kept, 30/31 wrong removed (3 mistakes: g29, g75, g87; the 550B 4); dev 51/56, 9/9; ~$0.30 per 1,000 answers (550B ~$6); a 3-call vote (2 mistakes) was measured and not wanted; the 550B stays one config line away |
| 6 | Summary | Writes the labelled summary across the madhhabs; code checks every sentence cites its quotes; a judge checks it | Nemotron 3 Ultra 550B, thinking on (160 s in the timed run) | **To test:** DeepSeek V4 Flash 0731, thinking on (S2) |
| 7 | Notice | Fixed «not a fatwa» text, added by code | none (i18n text) | Wording approved (3 Dec) |

Also decided (5 Dec): DeepInfra hosts the models in production; fallback chain DeepSeek → gpt-oss-120b → Nemotron (the grader's order to be revisited); reasoning effort below high where it holds; no BF16 550B. Details: notes, decision table.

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
- [x] Grader measured to the developer's bar on held-out: 550B, thinking on, 1 neighbour: 77/77 and 35/35 after the developer judged the 12 disagreements and a blind 20-quote spot-check (20/20 agree); dev 52/55 and 9/9 (3 Dec 2026)
- [x] The 3 right dev quotes the 550B grader drops (g02, g57, g58): look at why, then decide on switching the grader on → read (a misreading of «يتوضأ من», an implicit link, a scope reading); developer: switch the grader on now, try other models in step 6 (3 Dec 2026)
- [x] Grader switched on: `USE_GRADER = True`, `GRADER_MODEL` = 550B, thinking on; `ask.py --no-grader` turns it off; `eval_grader.py` defaults to the same model (3 Dec 2026)
- [ ] Grader improvements, each researched first and measured on the developer's 64 labels **and** the held-out quote labels: contextual compression first (the grader picks only the answering sentences; fixes mixed windows like leather → camel meat), then few-shot from the developer's notes (examples from some questions, measured on others), then voting; switch the grader on only at 100% / 100%
- [x] Incomplete quotes, part 1: checked and researched; one shared line-break rule with a marked fallback for unpunctuated text; passages and index rebuilt (3 Dec 2026)
- [x] Incomplete quotes, part 2 (developer's choice): sentence-window context, the grader chooses the first and last sentence around the chosen window (option c); fixed neighbouring sentences (option a) if that is not good enough; judged on held-out by blind readers → done: (c) tried and dropped, (a) built with 1 neighbour (3 Dec 2026)
- [x] Span extractor (option c) built and measured once on the developer's 64 labels, then its replies checked from the cache: 71% right kept / 77% wrong removed, below the whole-quote grader on keeping (94%); not a code fault, the model's judgement (3 Dec 2026)
- [x] Developer decided: option (a), fixed neighbouring sentences by code; wrong-quote removal stays a separate yes/no grader (3 Dec 2026)
- [x] Option (a) built: `core/context.py`, a `context` step in the branch graph, `--context N` in `ask.py`, 4 tests (3 Dec 2026)
- [x] Option (a): choose the number of neighbours (1, 2 or 3) from a blind Opus reading of the developer's 11 incomplete quotes, then check that number once on the 38 held-out incomplete quotes → 1 neighbour, tentative (3 Dec 2026)
- [x] Probe of 11 free models for the forced tool call: 10 usable, `gemma-3-12b-it` not served (3 Dec 2026)
- [x] Other free thinking models as the grader: each usable model once on the 64 labels, one run at a time; the best one once on the 112 held-out labels → 550B, bolt, 120B, lightning measured; others skipped (same picture); 550B taken to held-out (3 Dec 2026)
- [x] Run-to-run differences investigated: prompts are identical today (sequential, threaded and the real graph, model stubbed); index access serialized; an outage can no longer be remembered as a refusal; cause of the earlier differences not pinned down (3 Dec 2026)
- [x] Evaluation ruler: expected answers matched by their answer words, page rule only as fallback (3 Dec 2026)
- [x] Intent call (ADR 0114): one call for fiqh / related / rewrite / named madhhab, built behind `FIQH_INTENT` (off), 20 tests (8 Dec 2026)
- [x] Intent call: labelled set of related and unrelated follow-ups and named madhhabs, measured once (plan `fiqh-answer-modes.md` step 2): 41 items, two blind Opus readers, all right on dev and held-out; labels await the developer (8 Dec 2026)
- [x] Source filter in the search (plan `fiqh-answer-modes.md` step 3): branches, left-out books and muftis, in both searches and the rewrite retry; `sources` on `/ask`; `filtered` on the answer; 31 tests, no API run (8 Dec 2026)
- [x] Fast graph (plan `fiqh-answer-modes.md` step 5): one search with the dalil flag, one pick, split by madhhab, fast summary; behind `FIQH_FAST` (off); 19 tests, no API run (8 Dec 2026)
- [x] Answer modes and source sheet in the service and Laravel (plan `fiqh-answer-modes.md` step 7): `GET /sources`, `mode`/`sources` on the ask, `GET /fiqh/sources`, contract (8 Dec 2026)
- [ ] App answer modes and source sheet (plan step 8): code done 8 Dec 2026; iPhone 17 screenshot review and the open points below still to do
- [x] Signs of evidence as whole words (`core/dalil_signs.py`); found by the step-4 count on Railway (9 Dec 2026)
- [x] Evidence flag written on Railway Qdrant (plan step 4): 209,503 of 413,077 passages (50.7%), indexes `author` and `has_dalil_sign` added (9 Dec 2026)
- [ ] Re-check the detailed evidence step («both») on dev and held-out with whole-word signs (developer, 9 Dec 2026)
- [ ] Shamela books into the library (plan `fiqh-shamela-library.md`, developer 9 Dec 2026): selection, loader, build order, workflows and append code done and tested 9 Dec 2026; waiting for the developer's commit and push to run `fiqh-breaks.yml -f target=shamela`, then the Shamela rows are built and appended to live Qdrant from row 413,078
- [ ] Shamela batch 2, six Shariah categories in the fatwas branch (plan `fiqh-shamela-library.md` «Batch 2», developer 21 Dec 2026): `CATEGORIES` extended, Sunni labels (1,042 of 1,075 kept) and the append workflow built 21 Dec 2026; waiting for the developer's commit and push, then `fiqh-breaks.yml -f target=shamela` and `fiqh-shamela-append.yml`
- [ ] Go live (developer, 9 Dec 2026): Railway fiqh service with `FIQH_INTENT` on, `FIQH_FAST` on if step 6 passes, and `FIQH_QUOTE_LINKS` on. The links need, first: the link store uploaded to R2 (the runbook's upload, the developer's R2 keys) and `QUOTE_LINKS_URL`, `QUOTE_LINKS_SHA256`, `QUOTE_LINKS_PATH` set on `fiqh-agent` (none is set on 9 Dec 2026)
- [x] (9 Dec 2026: measured; dev and held-out, blind Opus readers; the fast summary's judge caught 0 of 3 wrong summaries on held-out, so the fast summary is not fit to ship as is: the developer decides) Fast evaluation (plan step 6): needs the library index and keys; `ask.py --all --library --fast --save …` on dev, then held-out, blind Opus readers
- [ ] Rewriter: original question + the books' terms merged with RRF (no `exclude`), measured on held-out
- [x] Multi-query search (`FIQH_MULTI_QUERY`): built, measured on dev (mixed, build log «Multi-query search and the cigarettes question»), switched on by the developer (21 Dec 2026)
- [ ] Multi-query: held-out check, and a live check that the fatwas now answer «هل تنقض السجاير الوضوء؟» (needs Railway access)
- [ ] Fast answer with no quote: say «لم نجد نصًا» instead of the «closest texts» lead (frame first, developer 21 Dec 2026)
- [x] Railway fiqh-agent: remove `FIQH_DALIL_REQUIRED` — checked by the developer, it is not set; the cause was elsewhere (21 Dec 2026)
- [x] Fatwas branch since Shamela batch 2: measured on the live collection, the batch-2 books do not push the fatwas out; the answering fatwa is 4th of 5 (21 Dec 2026)
- [x] Answers on the edge of a section's 5 places: K = 10 passages per section, dev and held-out checked, live (21 Dec 2026)
- [x] Faster search: progress for the search step, parallel section queries, int8 quantization in RAM with rescoring (21 Dec 2026)
- [x] Conversational answer: opening line, first-person steps, follow-up offers (ADR 0127, 21 Dec 2026)
- [ ] Measure how often a tapped follow-up offer finds a text
- [x] Progressive answer: sections published as they are checked, summary written out sentence by sentence (ADR 0131, 22 Dec 2026)
- [ ] Measure how much sooner the first section appears on live questions (ADR 0131)
- [ ] Fast answer with no quote: now opens with «فلم أجد نصًا صريحًا في سؤالك» (ADR 0127); check the empty list below it on a device
- [ ] Step 5e: the cited machine summary (approved; every sentence cites and is checked) → next after the grader run; at the top of the answer, labelled; checker researched and measured on the developer's labels first; then step 6
- [ ] Answer in two parts (developer approved, 5 Dec 2026; steps 0–3 done 5 Dec 2026: ADR, approved frames, payload, runner; steps 5–6 done 5 Dec 2026: Laravel, contract; step 7 done 5 Dec 2026: the app hook polls through partial; the answer is now a chat, chat frames approved and the card frames replaced 5 Dec 2026): the checked quotes are shown as soon as they are ready; the summary appears above them only after the judge passes it, or a short note if it was dropped; the summary text is never streamed word by word (nothing unchecked reaches the reader). Touches `serve.py` (run status gets the quotes before the summary) and the app's polling screen; plan first, then a Haiku brief
- [ ] Summary judge gap (5 Dec 2026): no judge catches every unsupported sentence (DeepSeek 6/21, the 550B 1/8 on a partial run); the summary is DeepSeek-written and DeepSeek-judged meanwhile (developer). Close it with the extractive summary or a judge that catches 21/21
- [ ] Summary judge calibration: a scholar (the developer's mother) labels the 20 spot-check sentences (sent 4 Dec 2026), possibly all 57; her labels are the ground truth; then `eval_judge.py`; then decide written vs extractive summary
- [x] Shamela permission request sent by the developer through the contact form (4 Dec 2026)
- [ ] Shamela: waiting for their reply; meanwhile the downloaded library is read for research only (reader, fiqh books per madhhab, page numbering, letter-for-letter comparison with OpenITI)
- [x] Library expansion stage 1–2: OpenITI fiqh list (387 books) and batch 1 (20 books) read and chunked: 59,266 passages in `data/library/passages.jsonl`; embedding waits for step 6 (4 Dec 2026)
- [ ] Steps 6–9: model choice (cheapest that keeps accuracy), experiments, context test, report and ADR. Step 6 candidates for the grader/selection step, each scored on `grader_labels.json` and `heldout_grader_labels.json`: thinking LLM (today), small LLMs, DeepSeek Flash, a reranker/cross-encoder, and **Jev** (developer's suggestion, 3 Dec 2026; TypeSafe AI's "System One" model, official blog and docs read the same day): no text generation, typed decisions; a yes/no question ("Noul") returns a probability 0–1, docs suggest thresholds 0.7 / 0.3 with a review band; `POST https://api.typesafe.ai/v1/systemone` (state + questions with instructions and optional criteria; several questions per request); claimed latency 70–500 ms; price $0.042 per million input tokens, output free (about $0.00015 per question for our grader); policy: inputs not used for training, hosted in the United States, retention "as long as reasonably necessary"; **not stated:** Arabic or multilingual support, any public accuracy benchmark, self-hosting or open weights, rate limits, free tier. jevai.net is an unofficial site: use only api.typesafe.ai. **Waiting for the developer to buy an API key** (3 Dec 2026); then add `TYPESAFE_API_KEY` to `.env` and score it on both label files
- [x] Cloud session step 0: passages (1,650), library (59,248), index (1,649/1,650, 633 requests), 88 tests pass; SessionStart script fixes proposed (4 Dec 2026)
- [ ] SessionStart setup script: accept the `spike/fiqh-rag` branch prefix; restore the cache when the file is empty; `pipefail` (proposed 4 Dec 2026, waiting for the developer)
- [x] Step 6 research: paid providers, prices, speed and Arabic evidence for the grader, picker and embedding model; table and proposal in notes §3.6.1 (4 Dec 2026)
- [x] Step 6 measuring plan written, no runs (notes §3.6.2) (4 Dec 2026)
- [x] Step 6 embedding choice: keep the free NVIDIA `nemotron-3.5-embed-1b` for now; E1–E3 not run (developer, 4 Dec 2026)
- [x] Dev preview step 3: Python service `serve.py` on 127.0.0.1 (stdlib HTTP, one worker, queue 3, 5-minute run limit, 1-hour keep), `GraphFactory` shared with `ask.py`, `AnswerPayload` from the final state; 169 tests pass, no API call (5 Dec 2026)
- [x] Passage neighbours: `section_id`, `next_id`, `gap_after` on every passage (exact join to the section text); 7 tests, built-file test runs after the rebuild (5 Dec 2026)
- [x] Summary switched on (developer, 5 Dec 2026: "answers will have summaries … when the scholar approves or disapproves we will adapt"); a run that runs out of time after every section is ready returns the sections without the summary; the stream is read on a helper thread so a hanging call cannot hold the answer; 4 runner tests (5 Dec 2026)
- [x] The service searches the whole library (`serve.py`, library=True) (5 Dec 2026)
- [x] Fiqh tab drawn (developer, 5 Dec 2026: "a new separate item in the menu nav at the bottom, liquid glass"): frame `MainFiqhTab`; the five fiqh frames get the bar with the item selected; FiqhAsk loses its back button and its footnote names the labelled summary (5 Dec 2026)
- [x] Dev preview steps 4–5: Laravel gate, client and endpoints (`/api/v1/dev/fiqh/questions`), contract regenerated (additions only); Fiqh tests 33/33, phpstan, pint, architecture 17/17; full suite 2,276 passed, 3 failures from the container (root, seerah data), none in code touched here (5 Dec 2026)
- [x] Dev preview step 9: runbook `docs/runbooks/fiqh-dev-preview.md` (5 Dec 2026)
- [x] Dev preview steps 6–8 in the app (development builds only): the «اسأل» tab (iOS `prominent`, Android and rail a separate glass circle `FloatingTabAccessory`), `FiqhAskScreen` with its states, 12 components each with its test, polling hook (2 s, 5-minute give-up); lint and tsc clean, 154 fiqh tests, full jest 2 failing suites, both from before (5 Dec 2026)
- [ ] Developer decides the app's open points from the dev preview build (build log «The fiqh tab in the app»): «الإجابة» header and back chevron vs one tab screen, the new strings, the banner colour, iOS 26 «More»; then the iPhone 17 simulator comparison
- [ ] Developer approves `MainFiqhTab` and the updated fiqh frames (captions say «بانتظار الموافقة») — fiqh chat frames approved (developer, 6 Dec 2026): FiqhAsk, FiqhChatEmpty, FiqhChatStreaming, FiqhChatAnswer, FiqhChatSummaryDropped, FiqhCitationSheet, FiqhError, FiqhLimit, FiqhFollowUp, FiqhNewChat
- [ ] Scholar's verdicts on the summary sentences: adapt the writer and judge to them (developer, 5 Dec 2026)
- [ ] Step 6: developer picks the grader and picker candidates, buys a key, approves the provider adapter; then B0 baseline → G1–G4 → P1–P3 → T, one run then report
- [ ] Fiqh chat / follow-up conversations — plan `docs/plans/fiqh-chat.md`, ADR `docs/adr/0109-fiqh-chat-follow-ups.md` (6 Dec 2026): query condenser + condense node (Step 1), condenser cache-key audit (Step 2), follow-up dev set labelled by developer (Step 3), scope check: an LLM decides fiqh or not and replies to off-topic questions, which count against the daily limit (Step 4, developer decision 6 Dec 2026), scope evaluation on a developer-labelled set, 100% of fiqh kept (Step 5), `FiqhOutOfScope` frame for approval (Step 6), Laravel history + `out_of_scope` (Step 7), user.db schema (Step 8), repository (Step 9), persistence + history in existing `useFiqhChat` / `useFiqhQuestion` / `fiqh-api.ts` (Step 10), out-of-scope turn in the app (Step 11), end-to-end review (Step 12). Chat screen exists in memory (6 Dec 2026)
- [x] Embedding: a refused batch is split in halves instead of sent text by text (3 requests instead of 51 for a batch refused as a whole); 3 tests, 91 pass (4 Dec 2026)
- [x] Embed library batch 1 with the free NVIDIA model: 59,248/59,248, 2,184 requests, 70 min; own index in `data/library/` (4 Dec 2026)
- [x] Re-measure search on dev and held-out against the library: library switch built (`--library`), 3 tests, 94 pass; dev @5 hit 65%, held-out 79% (were 95%, 98%), mostly because only 4 of 20 library books are labelled; like for like (labelled book only) 90% / 96%; search p50 about 900 ms (was 26 ms) (4 Dec 2026)
- [x] Re-measure the grader against the library: dev 53/56 kept, 6/6 removed; held-out 75/77 kept, 19/24 removed; the 7 changed verdicts had identical input, so the cause is the 550B's run-to-run variance, not the library; 79 requests (4 Dec 2026)
- [ ] Grader repeatability: measure each candidate over several fresh runs (not cached) before it can be switched on; fold into step 6
- [x] Library batch 1 had no fatwas: the IslamHouse fatwas added after the books (59,302 passages, book rows unchanged), index rebuilt with 0 requests (4 Dec 2026)
- [x] Labels for the 16 unlabelled library books: 17 Opus readers (web-guided), 448 pages added (81 unsure, 6 found by reading) in `evalset.library.json` / `heldout.library.json`; originals unchanged (4 Dec 2026)
- [x] Full answers on the library, dev: 20/20 sections answered and on a labelled page, 40 quotes, 7 removed by the grader, 86 requests, 267 s (5 Dec 2026)
- [x] Full answers on the library, held-out: 44/48 answered, 43/48 on a labelled page, 92 quotes, 22 removed by the grader, 183 requests, 506 s (5 Dec 2026)
- [x] Clipped context and weak boundaries measured, no API: context clipped at a passage edge for 60% (dev) and 54% (held-out) of quotes, the section always continues there; weak quotes mostly far from any full stop (5 Dec 2026)
- [x] Neighbouring-passage context: researched (Elastic surrounding chunks, LlamaIndex PrevNext and sentence window, dsRAG RSE, LangChain parent document, SCAR); plan written (5 Dec 2026)
- [x] **Bug found (5 Dec 2026):** OpenITI `<span class="matn">` / `matn-hr` markup left in the passage text of 5 library books (نهاية المحتاج 34,419 bits, رد المحتار 25,542, حاشية الدسوقي 12,780, الذخيرة 891, روضة الطالبين 751); shown quotes could contain it
- [x] A1: the span markup is removed as markup, a tag broken across a line wrap included; the matn-hr rule starts a new paragraph; 3 tests (no tag left in any passage, library and spike); passages rebuilt, 0 requests; every label still finds its answer words (5 Dec 2026)
- [x] A1+A3 follow-up: re-embed the library (12,719 passage texts not embedded before, about 255–300 requests) and the spike (62 texts, about 2 requests); **until then the library vector index does not match its passages (rows shifted from row 1,439): do not run library search, `run_eval.py --library` or `ask.py --library`**; ask the developer first → done by the «Weak boundaries C» rebuild below (library 131,735 embedded, index rebuilt and streamed; spike 1,636); the library index matches its passages again (5 Dec 2026)
- [x] Weak boundaries at the root: developer chose options A and C (5 Dec 2026)
- [x] Weak boundaries A1 (markup) and A3 (statement mark) done; A2 (join printed lines) dropped as a per-book rule: mid-sentence line wraps occur in every book (1–10% of line ends on a particle) and only matter in weak stretches, where C decides (5 Dec 2026)
- [x] Source conventions measured, not set by hand (developer, 5 Dec 2026: "we should be able to correctly add any source with the same code"): `core/source_profile.py` measures `colon_ends` and `statement_mark` from each source's own text at build time; `Book.colon_ends` removed; weak units 7.8% → 5.4% of all library units (5 Dec 2026)
- [x] Weak boundaries C: free models researched; AraSEG's fine-tuned CAMeLBERT is the best measured free option (88.4 F1 with no punctuation, 83.7 on religious text), LLMs weaker; plan C1 → C2 (5 Dec 2026)
- [x] Weak boundaries C (next): measure C1 with hidden punctuation on held-out well-punctuated books (0 requests; ask before the model download) → recall 81.4%, precision 32.0% on 11 books; the label-free ruler undercounts the model (5 Dec 2026)
- [x] Weak boundaries C: blind reading of real weak-stretch cuts by four Opus readers: model 6.3% mid-phrase vs our line breaks 36.5% (251 cuts, agreement 30/32); no fine-tuning needed (5 Dec 2026)
- [x] Weak boundaries C: model breaks in the build for every source (`core/segmenter.py`, cached by stretch text), rebuild, re-embed the changed passages → spike 1,637 passages (1,636 embedded, 12 requests) and library 131,736 (131,735 embedded; the passage build with the model's breaks, then 2,636 embedding requests, then the streamed index rerun at 0 requests); one Shamela footer refused, as before (5 Dec 2026)
- [x] GitHub Actions workflow (manual) that computes the model's breaks and uploads only offsets, for the Mac build (developer: option a, 5 Dec 2026) → `.github/workflows/fiqh-breaks.yml` (6c14f61); it can be dispatched only once it is on the default branch, so tonight's rebuild ran the model in the container (5 Dec 2026)
- [x] (old item, kept) Weak boundaries C: research the model (AraSEG, Naqta, others; licence, size, CPU speed); test it free of labels by hiding the punctuation of well-punctuated books it was not tuned on and scoring how many real full stops it finds; then use it only inside weak stretches, its boundaries marked as model boundaries; ask before any model download or run → done by the items above (5 Dec 2026)
- [x] Neighbouring-passage context: build to the plan (sentence window counted across the passage edge, same section only, capped, exact slices checked against the joined section text, cross-page citation), tests, re-measure locally (0 requests), then one dev run on the developer's go → built (5 Dec 2026): `core/section_neighbours.py`, cap not yet set (measured after the rebuild), local re-measure and dev run pending
- [x] Neighbouring-passage context: set `CONTEXT_MAX_CHARS` from the unit-length distribution of the rebuilt library, then re-measure clipped context locally (0 requests) → 786, the library-wide p99 of units with a letter; quotes missing context on a side: dev 62% → 0%, held-out 52% → 7% (6 sides stopped by the cap) (5 Dec 2026)
- [x] Vector store for the whole library: Qdrant's local mode needs over 13 GB to open 131,735 vectors; replaced by the same exact cosine search over a memory-mapped float32 file (`core/vector_index.py`), identical top 30 on 102 of 102 spike searches; library index 1.1 GB, built in 99 s at 0 requests, search median 121 ms (5 Dec 2026)
- [ ] Developer decides the spike's vector store: keep the file index, or run a Qdrant server locally (a binary; running a downloaded binary was refused in the cloud container); production's store (Qdrant server or pgvector) stays open. **The developer approved the Qdrant server speed test in the cloud (official release binary), 5 Dec 2026 evening** → measured (build log «Qdrant server speed test»): Qdrant 16 ms vs our exact grouped search 47 ms per answer, but approximate (final top 5 identical in 82–84 of 85 branch answers); the decision stays the developer's
- [x] Library labels by batch: `draft_library_labels.py --batch`, per-batch drafts and picks folders, merge of every batch; batch 1 reproduced byte for byte (5 Dec 2026)
- [x] Batch 2 labels: draft (after the library index is rebuilt), Opus readers on `library-picks/batch2/`, merge → 68 cards, 886 candidates, 17 Opus readers, 523 pages added; both batches: 971 library pages (175 unsure, 30 found by reading); review file rebuilt with all 971 (5 Dec 2026)
- [x] Evaluate dev and held-out on the whole library (40 books) with both batches' labels → search @5 hit 100% / 100%; full answers on a labelled page dev 19/20, held-out 47/48 (was 43/48), every quote exact (153/153); 64 + 157 requests (5 Dec 2026)
- [x] Library readers' labels accepted as ground truth for library scores, for now (developer, 5 Dec 2026); not reviewed by him, like the held-out set
- [x] **Open for any agent:** prepare the library labels for the developer's later review: per card, the picks with their quoted reason, the unsure ones (81) first, in a file he can mark PASS/FAIL like `grader_labels.json`; his marks replace the Opus picks where they differ (developer, 5 Dec 2026: "accept Opus for now, add it as a todo later") → `library_label_review.json` (448 picks, 81 unsure first), `build_label_review.py`; FAIL marks applied by `build_library_labels.py` (5 Dec 2026)
- [ ] Library batch 3 (developer, 5 Dec 2026: "start with the next 100 OpenITI books"): 25 per madhhab chosen by one written rule (`select_library_batch.py`), build with the model's breaks, embed, rebuild the index, search re-measured on dev and held-out; then the rest of the OpenITI fiqh list the same way
- [x] Batch 3 chosen by rule: `select_library_batch.py`, 100 books, 25 per madhhab, reviewed and fixed (header punctuation, same print, another author's file, pinned downloads, letter keys, header titles); 258 tests pass (2cc59d8, 5 Dec 2026)
- [x] Batch 3 rule change: punctuation no longer leaves a book out, the break model finds sentence ends; 14 books joined (9c509ef, 5 Dec 2026)
- [x] Batch 3 build: 245,334 passages, 245,333 embedded (2,277 requests, 73 min), index rebuilt; search re-measured: like for like unchanged (@5 hit 100%, MRR 0.92), raw @5 hit dev 85% / held-out 88% because unlabelled batch-3 passages fill 2.4 of the top 5 (5 Dec 2026)
- [x] Batch 3 labels: Opus readers on pooled batch-3 candidates (`draft_library_labels.py --batch batch3`, `library-picks/batch3/`), as batches 1–2; then search and full answers re-measured on all 140 books — done 6 Dec 2026: 17 Opus readers per batch, every file passes `check_picks.py`; merged into `evalset.library.json` / `heldout.library.json` (272 cards, 2,098 library pages added, 316 unsure, 35 found by reading); re-measurement waits for the developer's go-ahead
- [x] Ibn Baz and Ibn Uthaymeen fatwa books in the fatwas branch (4 books, 31,278 passages), with their fatwas first among those the model chose (b0d9323); library rebuilt, the 245,334 earlier rows byte-identical; 627 requests (5 Dec 2026)
- [x] One evaluation run for the fatwa priority order and search with batch 4 (developer approved, 6 Dec 2026): see «Evaluation on the 413k library» (221 requests)
- [x] Batch 3 labels are the gap now: every unconfirmed section on dev and held-out cites only unlabelled batch-3/4 books; label them (Opus readers) before judging the 413k library — done 6 Dec 2026: 17 Opus readers per batch, every file passes `check_picks.py`; merged into `evalset.library.json` / `heldout.library.json` (272 cards, 2,098 library pages added, 316 unsure, 35 found by reading); re-measurement waits for the developer's go-ahead
- [ ] Developer: the priority order fills every fatwa section with Ibn Baz and Ibn Uthaymeen (28 of 28 held-out fatwa citations); keep it, or keep a place for other fatwas
- [x] Library loaded into Railway Qdrant: `fiqh_library_20261205`, alias `fiqh_library`, 276,611 points, every payload verified byte for byte; temporary domain deleted (5 Dec 2026)
- [x] Batch 4 chosen by rule, no death-year limit (developer): 110 books, 241M characters (b78d687, 5 Dec 2026)
- [x] Batch 4 built and embedded locally: 136,466 new passages (413,078 in all), the 276,612 earlier rows byte-identical; 413,077 vectors, 3,560 requests, 110 min (6 Dec 2026)
- [x] Railway upgraded to Pro and the Qdrant volume grown to 50 GB (developer, 6 Dec 2026)
- [x] Whole library in Qdrant: `fiqh_library_20261206`, 413,077 points, every payload byte for byte, alias `fiqh_library` moved; `fiqh_library_20261205` kept for rollback; temporary domain deleted (6 Dec 2026)
- [x] Batch 4 labels (Opus readers) — done 6 Dec 2026: 17 Opus readers per batch, every file passes `check_picks.py`; merged into `evalset.library.json` / `heldout.library.json` (272 cards, 2,098 library pages added, 316 unsure, 35 found by reading); re-measurement waits for the developer's go-ahead
- [x] Search and full answers re-measured on dev and held-out with the batch 3–4 labels (developer approved, 6 Dec 2026): see «Evaluation with batch 3–4 labels»; 0 requests (every call from the cache)
- [x] Fatwa priority: keep Ibn Baz and Ibn Uthaymeen first, but keep one place for another scholar's fatwa when the model chose one (developer, 6 Dec 2026: «maybe other fatwas but if we found ibn baz or othaimen then ok»); see the handoff, item 1 → built and tested (6 Dec 2026); measurement on dev and held-out still to run
- [x] Developer: a private R2 bucket and a token scoped to it for the frozen sources (the environment's R2 keys reach only the public audio bucket) → `private-bucket`, see below (6 Dec 2026)
- [ ] Developer: repository secrets `NVIDIA_API_KEY`, `QDRANT_URL`, `QDRANT_API_KEY` and a Qdrant address a runner can reach, then the first `fiqh-library.yml` run
- [x] Rights for the modern works: not needed (developer, 6 Dec 2026: «the modern work doesn't need rights.. we can use them its ok»)
- [x] `FiqhChatSummaryDropped` and `FiqhChatEmpty` approved; captions updated, design rebuilt (developer, 6 Dec 2026)
- [x] The two differences from the frames accepted: the citation chip on its own line under each quote, and summary cite numbers on the baseline at 11 pt (developer, 6 Dec 2026)
- [x] Unknown summary outcome: readers see only the checked quotes; the dev line «لم يصل الملخص…» stays dev-only (developer, 6 Dec 2026)
- [x] Private R2 bucket `private-bucket` and a token scoped to it, as environment variables `R2_SOURCES_BUCKET`, `R2_SOURCES_ACCESS_KEY_ID`, `R2_SOURCES_SECRET_ACCESS_KEY` (developer, 6 Dec 2026); they reach the next session, not the one that asked
- [x] **Next session, first:** upload the frozen sources (pinned OpenITI files and fatwa downloads, exactly as fetched) into `private-bucket` → 254 OpenITI files + 10 IslamHouse pages + manifest; 0 missing, 0 differing (6 Dec 2026)
- [ ] Developer: compare the IslamHouse pages from the Mac's `data/raw/` with the manifest's sha256 (the API is not pinned, so the bucket holds the copy fetched on 6 Dec 2026); if they differ, upload the build's copy
- [x] GitHub repository secrets `NVIDIA_API_KEY`, `R2_ACCOUNT_ID`, `R2_SOURCES_ACCESS_KEY_ID`, `R2_SOURCES_SECRET_ACCESS_KEY` and variable `R2_SOURCES_BUCKET`; checked set by `fiqh-secrets-check.yml` (no values printed; 6 Dec 2026)
- [x] Python service on Railway (`fiqh-agent`, private, health `/health`, 413,077 passages) (6 Dec 2026)
- [x] Sparse BM25 backfill on `fiqh_library`: 413,076 of 413,077 points (one text tokenised to nothing) (6 Dec 2026)
- [x] Search gate vs file scores (NVIDIA query embedder = the index): @5 hit 100% / 100%, MRR 0.90 / 0.90 (file was 0.94 / 0.97). DeepInfra query embedder was 0% dense hit — left unset, not tuned (6 Dec 2026)
- [x] Laravel production routes `/api/v1/fiqh` (deleted `/dev/fiqh`); gate is `FIQH_AGENT_ENABLED` only (6 Dec 2026)
- [ ] Rewrite `fiqh-library.yml` for the snapshot route (developer chose it, 6 Dec 2026): sources and embedding cache from `private-bucket`, a throwaway Qdrant inside the job, snapshot to `private-bucket`, then a step on Railway's private network restores it as a new collection, checks it, moves the alias; Qdrant keeps no public address. Not a serve blocker: the collection is already loaded.
- [ ] Developer marks `library_label_review.json` PASS/FAIL (unsure first), then `build_label_review.py` and `build_library_labels.py`; re-run the library evaluation on the marked sets
- [x] Library search speed split (0 requests): Qdrant local-mode vector search is 779 ms of the 805 ms p50; the BM25 label mask is 15 ms, BM25 2.5 ms; nothing changed (5 Dec 2026)
- [ ] Vector search on the library: a Qdrant server with an HNSW index (production plan) instead of local mode; the five branches share one search lock, so about 4 s of search per answer today; measure before production
- [ ] Speed (developer, 4 Dec 2026): an answer must not keep people waiting minutes. Stream each madhhab's quotes as they are ready; summary last, with a hard deadline of seconds, or skipped; step 6 measures time per answer for every candidate
- [ ] Production (developer, 3 Dec 2026), after the spike: where to host the fiqh service; how Laravel is involved (the app calls only our API, non-negotiable #2); a name for the agent; ADR + spec section
- [ ] Mobile app: a conversational fiqh screen (follow-up questions in one conversation), drawn first as frames in `screens/` (ADR 0087), then built with the frontend rule (own components, tests, apple-design, iPhone 17 simulator check)
- [ ] Every answer ends with a fixed notice (developer, 3 Dec 2026): this is not a fatwa; we only search the books to help; ask Dar al-Iftaa or the relevant scholars for your own case. Fixed i18n text added by code, never generated; wording approved (3 Dec 2026, text in notes §2); to build in production
- [x] Abuse and cost limits decided: per-device limits (App Attest / Play Integrity) + daily limit per device + total daily spending cap; no accounts (notes §2) (3 Dec 2026)
- [x] Build the per-device limits and spending cap (ADR 0108, Proposed): attestation stub + opaque id in Laravel, counters and caps in the Python service; deployed to `fiqh-agent`, one question checked end to end (6 Dec 2026)
- [x] Query embedder on Railway switched to DeepInfra `|prefixed`; gate @5 hit 100% / 100%, MRR 0.90 / 0.90, same as NVIDIA; 17 requests (6 Dec 2026)
- [ ] Summary refused by the citation check on the end-to-end question (sentence 1 named two madhhabs without their quotes): measure how often this happens on dev before any change; never tune on one question
- [x] One grouped search instead of five filtered searches (developer, 5 Dec 2026: the madhhab stays metadata): every passage scored once, each branch ranked inside its own labels; identical to the five searches on 17 questions × 5 branches × k 5 and 10 (170/170), 47 ms instead of 580 ms (median), 0 requests (5 Dec 2026)
- [x] One question timed stage by stage (developer approved, 5 Dec 2026): `time_question.py`, 16 requests; 221 s in all, first section at 42 s, every branch done by 60 s, then the summary 160 s; tokens and paid-price cost per stage in the build log «One question, timed» (5 Dec 2026)
- [x] Step 6 run 1: Nemotron 3.5 Embed 1B on DeepInfra gives NVIDIA's vectors (cosine min 0.9999 with the card's `query:` / `passage:` labels; 0.26 without) and identical search on dev and held-out; no re-embedding needed; 24 requests (5 Dec 2026)
- [x] DeepInfra chat models through `chat("deepinfra:<id>")` (langchain-openai 1.8.5, openai 2.54.0): one retry layer (core/retry.py), `max_tokens` sent by DeepInfra's name, its own limiter and cache namespace; 412 tests, 0 requests (5 Dec 2026)
- [x] Step 6 runs 2 and 3: Qwen3-Embedding-8B and BGE-M3 on DeepInfra, scored on dev and held-out against Nemotron; neither does at least as well on held-out at @5 (Qwen ties within a point, BGE-M3 loses one hit and 3 points of recall, gains MRR); Nemotron stays (rule: «same or better»); 100 requests (5 Dec 2026)
- [x] Step 6 run 4: EmbeddingGemma 300M ($0.002/M, 768 dims) on DeepInfra: held-out @5 hit 98% (same), recall 73% (−4), MRR 0.85 (−0.02); slightly below Nemotron on every number; Nemotron stays; 50 requests (5 Dec 2026)
- [x] Step 6 grader run 1 (dev labels): DeepSeek V4 Flash 0731 on DeepInfra. Sent without an effort it did not reason on the forced tool call (8–20 output tokens): 56/56 right kept, 5/9 wrong removed. Fixed: thinking on sends an explicit effort (low by default, developer); at low: 51/56 right kept, 9/9 wrong removed, p50 1.6 s, p95 9.4 s; the 550B: 52/55 and 9/9. 70 requests (5 Dec 2026)
- [x] Grader: DeepSeek at effort medium on dev: 51/56 right kept, 9/9 wrong removed (same counts as low; g58 removed instead of g65), p50 1.3 s, max 4.0 s; 34 requests (5 Dec 2026)
- [x] Grader: DeepSeek V4 Flash at effort low on the held-out labels: 75/77 right kept, 30/35 wrong removed (the 550B: 77/77 and 35/35); fails the bar; 54 requests, p50 1.1 s, max 4.3 s (5 Dec 2026)
- [x] Grader: the 550B as DeepInfra serves it (fp4, the model's own thinking default) on held-out: 73/77 right kept, 34/35 wrong removed (NVIDIA's service, 3 Dec: 77/77, 35/35); 54 requests, p50 2.1 s, max 5.5 s (5 Dec 2026)
- [x] Grader: NVIDIA's 550B again on today's held-out file: 75/77 right kept, 33/35 wrong removed; 16 of 54 calls fresh (inputs changed since 3 Dec), 38 replayed from the cache; the fp4 copy (73/77, 34/35) is about as good as NVIDIA's today (5 Dec 2026)
- [x] Grader option B, a panel of three models (550B on DeepInfra, DeepSeek V4 Flash low, gpt-oss-120b low), majority vote, on held-out: 74/77 right kept, 33/35 wrong removed: 5 mistakes, no better than the 550B alone (5); gpt-oss-120b alone 68/77, 26/35; 54 requests (5 Dec 2026)
- [x] Grader decision (developer): no grader or panel meets 100% / 100% on today's held-out inputs; the developer said the cheapest is likely if they are close («most probably we will take the cheapest»), not yet a decision; then the fallback chain's grader order → **DeepSeek V4 Flash, asked 3 times, majority vote** («i think we can depend on deepseek.. use it its much cheaper and we can switch later.»); then «i don't want the vote in the pipeline.. asking once is ok»: **one DeepSeek call** (5 Dec 2026)
- [x] Grader switched to one DeepSeek call: `GRADER_MODEL` = DeepSeek V4 Flash (effort low), `SUMMARY_MODEL` kept on the 550B; then check from the cache that `eval_grader.py` reproduces 79/81, 30/31 with 0 requests → `core/config.py` and `tests/test_config_models.py`; 465 tests pass; the default grader from the cache: dev 51/56, 9/9; held-out 79/81, 30/31; 0 requests (5 Dec 2026)
- [x] The fallback chain's grader order (DeepSeek → gpt-oss-120b → Nemotron decided for every step; gpt-oss-120b was the weakest grader measured, 20 mistakes on held-out): developer to confirm → **DeepSeek, then the 550B** («yes set deepseek then 550B»); built: 30 s per DeepSeek try, 2 tries, then the 550B on NVIDIA; 488 tests pass; held-out from the cache unchanged (79/81, 30/31, 0 requests) (5 Dec 2026)
- [x] Grader evidence mode built: for each accepted quote the grader copies the sentence(s) that answer, and code checks the copy letter for letter against the quote; off by default, `eval_grader.py --evidence`; 18 tests, 433 pass; no requests (5 Dec 2026)
- [x] Grader evidence mode, run 1, dev, DeepSeek V4 Flash (low): 18/56 right kept, 9/9 wrong removed (without evidence: 51/56, 9/9); 31 accepted quotes dropped by the check, 24 of them exact copies that run past the quote into the neighbouring sentence the grader is shown unmarked: a fault in the design, not the model; 550B run held; 34 requests (5 Dec 2026)
- [x] Grader evidence mode measured: run 2 on dev with the quote marked by tags: DeepSeek 34/56 right kept, 9/9 wrong removed, worse than without evidence mode (51/56, 9/9); **dropped** (developer: if worse, go back); the 550B and held-out runs not made; the code stays, off by default; 34 requests (5 Dec 2026)
- [x] Grader self-consistency, dev, DeepSeek V4 Flash (low): sample 0 (temperature 0, cached) + samples 1, 2 (temperature 0.6): majority of 3: 52/56 right kept, 9/9 wrong removed; any of 3: 53/56, 7/9; one sample alone 51–52/56; g16, g49, g57 dropped by all three; 68 requests (5 Dec 2026)
- [x] Grader few-shot examples (option 2): allowed by the developer under two conditions; built; dev, DeepSeek (low), 3 + 3 examples from the other questions: 49/56 right kept, 9/9 wrong removed (without examples 51/56, 9/9): not better; 34 requests (5 Dec 2026)
- [x] Grader self-consistency on held-out (developer: «try deep seek with the 3 times»), DeepSeek V4 Flash (low), no examples: majority of 3: 77/79 right kept, 31/33 wrong removed, 4 mistakes (one call: 5; NVIDIA 550B: 2); g79 and g82 kept by all three; 108 requests (5 Dec 2026)
- [x] Held-out labels g79 and g82 FAIL → PASS (developer: «g79 has the answer.», «g82 also can be accepted as an answer.»; both were his FAIL on 3 Dec); labels 81 PASS / 31 FAIL; re-scored from saved outputs, 0 requests: DeepSeek ×3 majority 79/81 and 31/31 (2 mistakes: g75, g87), NVIDIA 550B 77/81 and 31/31 (4) (5 Dec 2026)
- [x] Picker P4 run 1, dev, library: DeepSeek V4 Flash (thinking off) as picker, DeepSeek grader, summary off: 20/20 sections answered, 15/20 on a confirmed page, 56 quotes, 0 removed by the grader; last baseline (Lightning picker, 550B grader): 19/20, 41 quotes, 8 removed; two steps changed at once, so the Lightning + DeepSeek-grader baseline is needed; 63 requests, 72 s (5 Dec 2026)
- [x] Picker baseline, dev, library: Lightning picker with today's DeepSeek grader: 19/20 answered (Hanbali bleeding empty), 15/20 on a confirmed page, 45 quotes, 8 removed by the grader, 36 requests, 46 s; the same 5 sections off a confirmed page as with the DeepSeek picker; the dev labels (`evalset.library.json`) have no pages from the batch-3 books, which those sections now quote, so the page score cannot compare the pickers (5 Dec 2026)
- [ ] Dev page labels for the batch-3 books (Opus readers, as for batch 2), then re-score both picker runs from their logs
- [x] Picker decision (developer): «no, we can go with deepseek for this as well..»: DeepSeek V4 Flash, thinking off, with Lightning as its fallback; held-out not run, by his choice (5 Dec 2026)
- [x] Picker switched in the pipeline (`PICKER_MODEL`, Lightning fallback, 30 s per try, 2 tries), reviewed and committed → 506 tests pass; default dev run: 20/20 answered, 54 quotes, 0 removed by the grader, fallbacks 0; 27 requests, because the timeout is part of LangChain's cache key (5 Dec 2026)
- [ ] Embedding lock: the cache's lock makes the five branches embed their windows one after another (rank took 26.7 s; each batch 2–13 s); let independent batches run in parallel, the cache write alone locked (proposal, waiting for the developer)
- [ ] `time_question.py` polish: model names are blank (ChatNVIDIA does not put `model` in invocation_params), and the `branch` node is listed twice (the outer node and its subgraph share the name)
- [x] Embedding sentence trimmer (trim only, after context; `USE_TRIM` off) built and measured once: cuts 30–38% of shown text but loses part of the answer in 10 of 74 held-out right quotes, so it fails the bar and stays off (6 Dec 2026)
- [x] Model trimmer (one DeepSeek call per kept quote, may only trim) built and measured once: held-out answer cores kept 70/74 (95%), 23% of right-quote text cut, adds about 4–19 s per answer; fails the 100% bar, stays off (6 Dec 2026)
- [ ] Off-topic openings: developer to decide (keep both trimmers off, or accept a trimmer below the bar, or another approach)
- [x] Smaller picker windows (B: `FIQH_WINDOW_CHARS=200`, default still 400) measured once: shown text −20% dev / −22% held-out, pages unchanged (20/20, 47/48), one held-out section swapped (Shafi'i tayammum now answered, Hanbali mash now «لم نجد نصًا»); 280 requests; developer to decide (6 Dec 2026)
- [x] Reranker trimmer measured once with two rerankers (Qwen3-Reranker-8B on DeepInfra, Nemotron 3.5 Rerank 8B on NVIDIA), relevant at the reranker's own 0.5: Qwen 64/74 held-out answer cores kept (like embeddings), 1 s; Nemotron trims nothing (its probabilities never reach 0.5); the model trimmer (70/74) stays the best (7 Dec 2026)
- [x] Highlight design frame `FiqhChatAnswerFocus` drawn (whole quote shown, non-answer text in `ink-muted`), waiting for approval (7 Dec 2026)
- [x] Book-structure markers (option 3) measured with no API: cutting a quote before its first issue marker would lose an answer core in 12 of 29 held-out right quotes, and line-start measurement cannot tell issue markers from argument markers; not built (7 Dec 2026)
- [x] Relative reranker rule (developer: «switch to relative threshold»; log-odds ≥ the quote's mean, now `RERANK_RULE` default) measured from the cache (0 requests): Qwen 67/74 held-out cores (absolute 64), Nemotron 64/74 (absolute trimmed nothing); the model trimmer (70/74) still drives the highlight (7 Dec 2026)
- [x] Highlight + summary last (ADR 0110; developer pre-approved tonight's frames): frames updated, service `focus` step (model trimmer, parallel with the summary), Laravel `focus` / `focus_pending` + contract regenerated (7 Dec 2026)
- [x] App: summary after the sections as a step (no spinner), quote focus drawn in normal ink with the rest in `inkMuted`, wording «أعلاه»; lint and tsc clean, fiqh tests pass except 11 FiqhAskScreen tests that fail the same on HEAD (7 Dec 2026)
- [x] All failing tests fixed (developer: «fix all failing tests»): spike 783 pass + 1 skipped where the machine has no IPv6 (a new test checks the IPv6 choice without a socket); app 11,031/11,031 (send/retry no longer hold the press open, the layout mocks mock the hook file instead of the index, five stale FiqhAskScreen assertions follow 04fe945, the Downloads snapshot and saved-duas test follow ADR 0098's glass buttons); API 2,345 run, 2,331 pass, 14 skipped (Pest.php pins `App\` away from pint's own root for the arch tests, PackBuilder blocks the write with a folder instead of chmod which root ignores, Seerah tests follow the sign-off in 35b28e2); the cloud shell's APP_ENV / DB_PASSWORD / QUEUE_CONNECTION / MAIL_MAILER overrides were the other API failures, no code change (7 Dec 2026)
- [x] Daleel (Quran / hadith) in passages, steps 1–2 (developer: «yes start 1 and 2»): research done; `measure_dalil.py` (no API) finds a matched ayah (4+ words) in 20% of library passages and a matched hadith text (8+ words) in 18%, but only 19–21% of the labelled right quotes contain either, while about half show a sign of evidence: a hard filter would empty most sections (7 Dec 2026)
- [ ] Daleel: developer to choose (boost / label at build time; evidence role in the grader call; Opus precision check of the matcher)
- [x] Rule from the developer: «all passages we return to users contain a daleel, even any sign of it». Measured with no API: extending a quote forward to the first evidence sentence (up to 4 sentences, same passage then the next) leaves 19/20 dev and 40/42 held-out sections with evidence; the 3 emptied are Maliki (المدونة); extended quotes grow by a median 296–429 characters (7 Dec 2026)
- [x] Evidence finder built (`core/dalil_finder.py`, parallel with the grader, off by default as `USE_DALIL`); 806 tests pass, 1 skipped (7 Dec 2026)
- [x] Matcher with 11 more hadith and athar books (Sunni Shamela copies from OpenITI): right quotes caught dev 12→17/56, held-out 15→18/81; still far below the ~half that show evidence, so the model finder stays (7 Dec 2026)
- [x] Evidence rule: one measured run on dev and held-out with `--dalil`, both ways (finder after the picker, and inside the picker) (7 Dec 2026)
- [x] Evidence rule: Opus readers checked every shown quote of both ways, blind, two per quote (7 Dec 2026)
- [x] Evidence rule: developer chose `DALIL_STEP = "both"` and switched `USE_DALIL` on (7 Dec 2026)
- [ ] (superseded) Evidence rule (measured 7 Dec 2026: grade, pick, pick + sign, filter, both): developer picks `DALIL_STEP` (measured: "pick" shows more good quotes at the same precision) and decides on the remaining gap (about 1 in 7 held-out quotes still has no evidence for the question itself)
- [ ] Developer: redeploy Railway `fiqh-agent` and Laravel, then an app update (store build or OTA per fingerprint); one live question to check the focus on real answers
- [ ] Book footnote numbers (developer, 7 Dec 2026: "yes", hide them): the printed books' «(1)» «(2)» markers point to page footnotes that OpenITI/Shamela copies do not carry (seen live on Ibn Baz, مجموع الفتاوى 23/41–42), so they lead nowhere. Research first, then measure each source's own markers by shared code at build time (no hand list), remove them as markup with tests proving no other letter changes, rebuild and reload production
- [ ] Tappable verses and hadith in answers (developer, 7 Dec 2026: "add the clickable part of quran and hadith in our plan"): code finds each quoted verse `{…}` by exact match against the app's own Quran text (opens that ayah in the mushaf) and each quoted hadith `«…»` against the app's hadith collections, Musnad Ahmad included once the pilot ships (opens it on the hadith screen); no match = plain text, never a guess. Needs: a matcher in the service (reuse the exact matcher from `measure_dalil.py`), match ids in the payload, Laravel + contract, frames for the tappable look (ADR 0087), then the app. Plan and ADR before code. **Decided (developer, 8 Dec 2026): the agent never searches the Quran or the hadith collections for evidence of its own; choosing evidence is for scholars. Only verses and hadith that a scholar's book or fatwa already quotes are linked.**
  - Plan written 8 Dec 2026 (not started): `docs/plans/fiqh-quote-links.md` (offline matcher per library passage, links placed into each quote by code-point offsets, Laravel validation, frame first); ADR draft `docs/adr/0113-fiqh-quote-links.md` (Proposed). Waiting for the developer: five open questions in the plan, §10.
  - [x] Steps 2–4 (matcher), 5 (measure), 7, 9, 10 (store, answer time, fetcher), 11 (Laravel, live on Railway), 12–14 (app), published to the store builds as EAS Update group 101fef98 (iOS) / fd45411b (Android) with the summary fix (8 Dec 2026)
  - [x] Step 6, round 1: thresholds frozen, Quran 10+ words, hadith links off (no run length reached the 100% bar); build log «Quote links, round 1» (8 Dec 2026)
  - [x] Step 7, full build: 49,200 ayah links in 24,011 of 413,078 passages, 230 books, store 5.3 MB, sha256 in `links/manifest.json` (8 Dec 2026)
  - [x] Step 8, round 2: 125 of 125 true (100 random + 25 split); review page https://claude.ai/artifact/Wb6QBsaJcfPn3vcasbuMZF (8 Dec 2026)
  - [x] Live in production: store uploaded to `private-bucket` as `quote-links/passage_links-e137f20d3aa0.sqlite`, the four variables set on `fiqh-agent`, boot log «store downloaded and verified», 71,471 links (developer: «B ok, and move to production», 14 Dec 2026)
  - [ ] **[dev]** Review the round 2 page (https://claude.ai/artifact/Wb6QBsaJcfPn3vcasbuMZF)
  - [ ] **[dev]** Step 15: device check on the iPhone 17 simulator and VoiceOver/TalkBack once the switch is on
  - [x] Hadith links on from 20 words, by the developer's decision (option B, about 95% in round 1); store rebuilt, sha256 in `links/manifest.json` (8 Dec 2026)
  - [ ] Hadith links: revisit with matn-only matching or a reviewed per-collection list; no automatic isnad/matn split reaches 100% (research in «Quote links, round 1»)
- [x] App: the summary waited for nothing, so when it arrived while quotes were still being written it showed at once and the later sections were written above it, with the highlight re-colouring the written quotes at the same moment (developer, 8 Dec 2026: «the passages rewritten and summary written»). Reproduced in a screen test (partial answer, then done with summary and focus mid-reveal: the summary showed at 3.9 s, Hanbali and fatwas were written after it). Fix in `FiqhTurn.tsx`: a live turn keeps the summary (or its dropped note) back, with the pending step line, until every section is written; two regression tests fail on the old code and pass now; fiqh jest 35 suites, 333 tests green. Not changed: a highlight that arrives after a quote is written still re-colours it, because the focus comes only with the done answer (8 Dec 2026)
- [x] Push when the answer is ready, code (ADR 0132): service, API and app built and tested (22 Dec 2026)
- [x] Real device attestation, code (ADR 0133): API and app built and tested with test certificates (22 Dec 2026)
- [x] Real device attestation, live on iPhone: Railway values set, API deployed, a real proof accepted from 1.0.8 (28) (22 Dec 2026)
- [ ] Real device attestation, live on Android: one real proof from a phone with the Play internal build
- [ ] Turn the stub off (`FIQH_ATTESTATION_ALLOW_STUB=false`) once most readers have updated
- [x] Push when the answer is ready, live on iPhone: deployed; the notification came and opened the answer on 1.0.8 (28) (developer, 22 Dec 2026)
- [x] Push shows the start of the checked summary, code (ADR 0132 amended) (22 Dec 2026)
- [x] Push shows the start of the checked summary, deployed (22 Dec 2026); not yet seen on a phone
- [x] Privacy policy covers the fiqh assistant, live in Arabic and English (22 Dec 2026)
- [x] Delete cached results and device counts after 30 days, code (ADR 0108 amended) (22 Dec 2026)
- [ ] Delete after 30 days, live: deploy the fiqh service, publish the policy text, check the first deletion (about 5 Jan 2027)
- [ ] Push when the answer is ready, live on Android: needs the Android build with Firebase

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
- **Sentences are not stored.** `core/sentences.py` finds units (after . ؟ !; the colon only for a source with `colon_ends`, today المجموع; the semicolon never; a line break only after such punctuation, or as a marked weak fallback inside a long unpunctuated stretch) when a question is asked and returns offsets; a quote is `passage.text[start:end]`. Same text, same numbering. At scale, sentence offsets or sentence windows may be indexed (decision later).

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

## Line-break rule adopted and rebuilt (3 Dec 2026)

**Developer:** adopt the rule with the fallback (yes); look for another Shafi'i text (no); API runs (go). Jev: later, once a key is bought.

**Built**
- `core/sentences.py`: `sentence_units` (start, end, weak), `sentence_spans`, `on_weak_boundary`; `LONG_STRETCH = 1000` (from the source measurements; 600 gave similar numbers). The chunker, windows, pointer numbering and the whole-sentence quote check all use it unchanged.
- `ask.py` marks a quote that starts or ends at a fallback line break and counts them.
- Tests: `tests/test_sentences.py` (6: a mid-sentence line break does not end a sentence; one after punctuation does, even behind a closing quote; a colon before a line break introduces what follows; text only cut, never changed; a long unpunctuated stretch falls back and is marked weak; a short one never does). `tests/test_verify.py` updated to the rule. 63 pass, including the source-fidelity tests on the rebuilt passages.

**Rebuild:** 1,650 passages (was 1,655), still 1 cut at a space; index 11 embedding requests (the rest cached), 23 s.

**Results** (grader and rewriter off; one sequential job: dev 46 requests, held-out 102)

| | Dev before → after | Held-out before → after |
|---|---|---|
| Search @5: hit rate / recall / precision / MRR | 95 / 81 / 45 / 0.77 → same | 98 / 83 / 51 / 0.90 → 98 / 81 / 50 / 0.89 |
| Sections on a confirmed page | 18/20 → 18/20 | 45/48 (cached runs; first run 44) → 44/48 |
| Quotes shown / on a weak boundary | 43 → 45 / 5 | 112 → 107 / 18 |

**How quotes start and end on held-out (mechanical check on the shown quotes):** starts in the middle of a sentence after a line break: **28 of 112 → 16 of 106**; ends without sentence punctuation: 19 → 17; over 800 chars: 7 → 8. The 16 left are fallback boundaries, mostly المجموع. Page scores moved within the run-to-run wobble, slightly down on held-out (reported as is). Whether readers find fewer quotes incomplete needs a new blind labelling, best done after part 2.

**Process slip:** the mechanical check re-collected the held-out quotes expecting 0 requests from the cache; it made 10 (tracing off) and returned 106 quotes, not 107: the same run-to-run difference in prompts already noted, now a checklist item.

## Why the held-out numbers looked worse after the line-break rule: the ruler, not the search (3 Dec 2026)

**Asked by:** the developer ("why are our numbers worse?"). Checked from the cache, 0 API requests.

- Only two held-out cells changed their first-hit rank: Hanbali «مدة المسح» 1 → 4, Maliki continuity 4 → 3.
- **Cause: the expected pages are pinned to the old passage cuts.** `heldout.json` stores each right passage as the page where the *old* passage started. 12 of the 143 were re-cut (5 ids gone, 7 with changed text). Example: مسألة 410 «يوما وليلة للمقيم، وثلاثة أيام ولياليهن للمسافر» was in the old passage starting on المغني 1/208; it is now in the passage starting on 1/209, which search ranks **2nd**, and which the pipeline does quote as the Hanbali answer. The page rule marks it ✗ (it does not cover page 208) and gives credit to the neighbour on 1/207–209, which does not contain the ruling.
- **Measured with a ruler that does not depend on the cuts** (is every phrase the labeller quoted as the answer present in the top 5?), on the old passages (index rebuilt in a temp folder from cached vectors) and the new ones: **identical: hit 98%, recall 78%, MRR 0.86 both.** The page ruler gives 83% / 0.90 on the old and 81% / 0.89 on the new. So search did not get worse; the 45 → 44 sections is the same artifact.
- **Lesson:** ground truth pinned to chunk ids or start pages breaks when chunking changes; anchor it on the answering text. The held-out labels already carry the labellers' quoted words; the dev set (`evalset.json`) has only pages.
- **Proposed (not built):** make `run_eval.py` and `ask.py` score by the quoted answer words where a label has them, and keep the page rule only as the fallback; for the dev set, add the answering words from the developer's PASS quotes in `grader_labels.json`.

## The ruler fixed: labels follow the text (3 Dec 2026)

**Developer:** "yes fix the ruler then continue".

**Built**
- `core/ranking_metrics.py`: an expected entry is matched by its **answer words** (`"answer"`: exact phrases of the source, at least 25 chars, whitespace aside) when it has them: a passage is a place of the answer if it holds one of the phrases; the answer counts as found in the top K when every phrase is there (after a re-cut the phrases may sit in neighbouring passages). The page rule stays only as the fallback. `ask.py` uses the same function for "quotes a confirmed place".
- Held-out: `build_heldout.py` takes the answer words from the readers' verified «quotations»; it now reads the passages as they were at labelling time from `heldout-picks/passages-at-labelling.jsonl` (123 passages, kept with the picks), so the labels no longer depend on today's cuts. 135 of 143 entries carry answer words; 8 fall back to the page.
- Dev: `anchor_evalset.py` adds answer words to `evalset.json` from the developer's own PASS quotes (cut into sentences): 24 of 58 expected pages; the rest keep the page rule. How labels are matched changed; no label changed.
- Tests: answer words follow the text across a re-cut (the المغني 1/208 → 1/209 case), an answer split over two passages, phrases; 67 pass in all.

**Search with the new ruler** (cache only): dev @5 hit 95%, recall 81%, precision 41%, MRR 0.77; held-out @5 hit 98%, recall 78%, precision 43%, MRR 0.87; held-out strict 98 / 81 / 37 / 0.86. Not comparable with the page-based numbers before this entry.

## Run-to-run differences: what was checked (3 Dec 2026)

**Why:** four held-out runs of the same code had kept 107, 112, 107 and 106 quotes.

**Checked** (model stubbed, tracing off, 0 API requests)
- Prompts for all 60 held-out branch runs: two sequential processes identical; six runs with different `PYTHONHASHSEED` identical in vector list, keyword list and top 5; **the real graph (parallel branches) three times: identical to each other and to the sequential build.**
- One threaded run out of about 800 threaded searches returned a different fifth passage for one branch (المغني 1/104 for 1/141, a near-tie in the RRF merge); never reproduced.
- Vector scores do change under threads, but only by 5.5e-17 (the smallest gap between neighbouring ranks is 3e-6): ruled out as the cause.

**Fixed on the way**
- `core/serial.py`: one lock around the steps that touch the shared indexes (vector search, keyword search and its in-memory builds, window scoring), since neither Qdrant's local mode nor bm25s promises thread safety. Costs milliseconds; model calls stay parallel.
- `core/cached_embeddings.py`: an outage (429, 5xx, timeout) could have been remembered as "this text is refused" for good. Only a real refusal (e.g. 422) is remembered now; an outage fails the run. The cache was checked: its 6 remembered refusals are all genuine 422s. Test added.

**Not explained:** the earlier quote-count differences. Likeliest contributors, none proven: transient API failures during a first run after a rebuild (a failed call shows nothing for that branch, a rerun fills it), and the rare threaded retrieval difference. `ask.py` prints ERROR lines and the request count, so a first run that differs from a rerun can be checked there. Lesson already recorded: a cached rerun proves nothing about repeatability.

## Span extractor (option c): built, measured, replies checked (3 Dec 2026)

**What:** the developer's choice for incomplete quotes ("c if not a"): the grader also chooses where each quote starts and ends.
- `core/span_extractor.py` (`SpanExtractor`), `core/extraction.py` (`Extraction`: a list of first/last sentence pairs), `--extract` in `ask.py` and `eval_grader.py`, `tests/test_span_extractor.py` (5 tests; 71 pass in all).
- For every kept quote, code builds a block: the quote's sentences plus `CONTEXT_SENTENCES = 2` neighbours on each side, clipped at the passage, merged when two blocks of one passage touch. Sentences are numbered once across the section's blocks. The model returns ranges; code copies the text. A range must stay inside one block and must not overlap an accepted one. The quote check runs again on the result.
- The prompt is general and carries the developer's rubric (the ruling, the scholars' disagreement or the evidence); it names no question, topic or book.

**Method and source:** contextual compression (LangChain `LLMChainExtractor`: keep only the answering sentences), sentence-window retrieval (match small, show with neighbours), Provence (sentence-level pruning, from none to all). *Ours:* numbered sentences and code-copied text, so the model cannot alter a letter.

**Result** (one run, `uv run python eval_grader.py --thinking --extract`, the developer's 64 labels, 33 API requests):

| Grader (same model, thinking on) | Right quotes kept | Wrong quotes removed |
|---|---|---|
| Whole quote, yes/no | 48/51 = 94% | 9/13 = 69% |
| Span extractor | 36/51 = 71% | 10/13 = 77% |

- Target is 100% / 100%; neither reaches it. The extractor loses far more right quotes.
- The ranges it returns are long: median 834 chars, longest 3,690.
- 8 of the 15 lost right quotes are from المجموع (long sentences).

**Replies checked from the cache** (0 API requests; the script blocks the API and would stop on a cache miss):
- The model returned 35 ranges for 33 sections. **All 35 were valid; the code discarded none.** So this is not a fault in the range check.
- 48 blocks; 37 hold at least one right quote; 29 of those got a range.
- The 15 lost right quotes: 12 sit in 8 blocks the model gave no range to; 3 sit in blocks where the model's range covers other sentences.
- In sections with two or more blocks, the model returned fewer ranges than blocks in 8 of 14 sections. The first block got a range in 25 of 33 sections, later blocks in 9 of 15: a small lean to the first block, not the main cause.

**Conclusion:** the model's judgement, not the code. One call is asked to do two jobs over several passages (judge each, and choose boundaries), and it does worse than the plain yes/no on the same quotes.

**Not run:** the held-out labels (approved, but waiting until the design settles). Answer-level scores under the new ruler.

**Waiting for the developer:** fall back to option (a), fixed neighbouring sentences, done in code with no model call (it cannot drop a quote), and keep the removal of wrong quotes as a separate yes/no grader. An untested alternative, not recommended before (a): one extractor call per block.

## Probe: which free models can return a sentence range (3 Dec 2026)

**What:** one forced tool call per model (the extractor's reply format), thinking on, neutral non-religious Arabic text, tracing off, one after another. 11 API requests. A probe of the format only; it says nothing about fiqh judgement.

| Model | Time | Range returned | Usable |
|---|---|---|---|
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | 11.0 s | 3–4 | yes |
| `nvidia/nemotron-3-ultra-550b-a55b` | 6.2 s | 3–4 | yes |
| `moonshotai/kimi-k3.1-pro` | 18.2 s | 3–4 | yes |
| `z-ai/glm-5.3-flash` | 123.8 s | 3–4 | yes, slow |
| `minimaxai/minimax-m3.1-flash` | 48.2 s | 2–4 | yes |
| `mistralai/mistral-large-4-1t-a52b` | 147.5 s | 3–4 | yes, slow |
| `stepfun-ai/step-5-preview` | 13.2 s | 3–4 | yes |
| `thinkingmachines/inkling-2-small` | 6.3 s | 2–4 | yes |
| `google/gemma-3-12b-it` | 0.4 s | none | no: `[404] Not Found` |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | 5.0 s | 3–3 | yes |
| `nvidia/nemotron-3.5-bolt-e4b` | 0.8 s | 3–4 | yes |

**Result:** 10 of 11 answer in the right format. Next: each as the whole-quote grader on the developer's 64 labels, one run at a time, starting with `nemotron-3-ultra-550b-a55b` (largest, and fast here).

## Context by code: fixed neighbouring sentences (option a) (3 Dec 2026)

**Developer decision:** go with option (a). The model no longer chooses where a quote starts and ends.

**What:**
- `core/context.py`: `context_blocks` (moved out of the span extractor, which now imports it: one copy) and `with_context`. For each kept quote: the sentences it covers plus `n` sentences before and after, same passage, clipped at the passage's ends. Two quotes of one passage whose neighbourhoods touch become one block, so no text shows twice. A quote that cannot be placed is kept unchanged: this step can never drop a quote.
- `core/branch_graph.py`: a `context` step after `grade` (`BranchGraph(..., context=CONTEXT_SENTENCES)`, 0 = off; skipped with `--extract`). The widened quote goes through the same quote check; if one ever failed, the original quotes would stay.
- `ask.py --context N`. `core/config.py`: `CONTEXT_SENTENCES = 2`, **not chosen yet** (see below).
- `tests/test_context.py`: 4 tests (exact slice that passes the quote check, clipped at the ends, touching quotes share a block, nothing lost). 75 tests pass.

**Method and source:** sentence-window retrieval (match on a small unit, show it with its neighbours; common practice 1 to 3 sentences each side), researched earlier in this log. No model call, no API request.

**Measured in code** (no API; the labelled quotes, grouped by section as the pipeline shows them):

| Neighbours each side | Dev (64 quotes): blocks, median chars, longest | Held-out (112 quotes): blocks, median chars, longest |
|---|---|---|
| 0 (today) | 55, 461, 1,259 | 97, 386, 1,462 |
| 1 | 50, 878, 3,946 | 90, 817, 2,255 |
| 2 | 48, 1,100, 4,085 | 84, 1,209, 2,592 |
| 3 | 46, 1,457, 4,455 | 83, 1,461, 3,383 |

- Every widened quote passes the quote check (0 failures in all eight rows).
- The cost is length: one neighbour each side about doubles what is shown; two nearly triples it. Sentences in these books are long, so one neighbour can be over 1,000 characters.

**Choosing the number (running):** a blind Opus reader judges the developer's 11 incomplete quotes at 0, 1, 2 and 3 neighbours (44 excerpts, shuffled, no sign of which is which): does the excerpt stand alone, and does it drag in a separate issue. The smallest number that fixes them is then checked once on the 38 held-out incomplete quotes.

**Reader's result** (one Opus reader, 44 excerpts, verdicts kept in the session scratchpad):

| Neighbours each side | Stand alone, all 11 | Stand alone, the 8 right quotes | Also carry a separate issue (of 11) |
|---|---|---|---|
| 0 (today) | 5 | 3 | 5 |
| 1 | 6 | 6 | 7 |
| 2 | 8 | 6 | 8 |
| 3 | 6 | 6 | 10 |

- On the 8 right quotes (the 3 wrong ones should not be shown at all), one neighbour takes "stands alone" from 3 to 6; two and three neighbours do no better and add more unrelated text.
- Not steady: one quote (g24) stands alone at 1 and 3 neighbours but not at 2, because the extra sentence is itself a reply whose question is missing. More context can add a new dangling start.
- One right quote (g08) is not fixed at any number. A fixed number cannot fix every case.
- The reader found 3 of the developer's 8 "incomplete" right quotes readable as they are (g02, g03, g52): the reader's bar is looser than the developer's.
- Weak evidence: 11 quotes, one reader. The reader listed the items it was unsure about (replies with a missing question, an excerpt ending mid-hadith).

**Set:** `CONTEXT_SENTENCES = 1`, marked tentative in `core/config.py`. **Not done:** the check on the 38 held-out incomplete quotes (one more Opus reading, about twice this size); waiting for the developer's word.

## Other free models as the grader (3 Dec 2026)

Whole-quote yes/no grader, thinking on, the developer's 64 labels, one run each, one at a time (`uv run python eval_grader.py --thinking --model <id>`). Target 100% / 100%.

| Model | Right quotes kept | Wrong quotes removed | API requests |
|---|---|---|---|
| lightning-30b (earlier, for comparison) | 48/51 (94%) | 9/13 (69%) | 33 |
| `nvidia/nemotron-3-ultra-550b-a55b` | 48/51 (94%) | 9/13 (69%) | 33 |
| `nvidia/nemotron-3.5-bolt-e4b` | 49/51 (96%) | 5/13 (38%) | 33 |

- The 550B model, about 18 times larger, gives the same two totals. Its mistakes: right quotes removed g02, g53, g57; wrong quotes kept g17, g18, g58, g60. (g17 is the quote the developer noted "we can have this as an answer".)
- A bigger model did not help. The limit looks like the task as asked (one yes/no on a whole quote), not model size.
- The bolt model (smallest, fastest) says yes to almost everything: it keeps one more right quote but lets 8 of 13 wrong quotes through (g17, g18, g37, g38, g56, g58, g60, g62); right quotes removed g06, g42. Not usable as the grader.
- Four wrong quotes pass both the 550B model and bolt: g17, g18, g58, g60.

## Dev pipeline run with context on (3 Dec 2026)

`uv run python ask.py --all` (dev, 5 questions, `CONTEXT_SENTENCES = 1`, grader and rewriter off). One run.

- quotes kept 37/37 = 100% (every widened quote passes the letter-for-letter, whole-sentence check); on a weak boundary 3; over the limit 8; madhhab sections answered 20/20; on a confirmed page 18/20; fallback 0.
- API requests: 0, 1.2 s: every model and embedding call came from the cache, because the context step is code and the inputs before it did not change.
- Sections and pages are unchanged from the run before context (20/20, 18/20). Fewer, longer quotes are shown, because neighbouring quotes merge into one block.

## Held-out check of one neighbour (3 Dec 2026)

One blind Opus reader, the 38 held-out quotes marked incomplete, each at 0 and 1 neighbour (71 distinct excerpts, shuffled). **Stricter instruction than the dev reading** (a dangling opening or ending alone makes an excerpt not stand alone), because the dev reader was looser than the developer. So 0-vs-1 inside held-out is a fair comparison; the dev and held-out counts are not.

| Quotes (held-out label) | Stand alone at 0 | Stand alone at 1 | Fixed by 1 | Made worse by 1 | Also carry a separate issue, 0 → 1 |
|---|---|---|---|---|---|
| All 38 | 0 | 11 | 11 | 0 | 12 → 15 |
| 21 right (PASS) | 0 | 7 | 7 | 0 | 2 → 3 |
| 17 wrong (FAIL) | 0 | 4 | 4 | 0 | 10 → 12 |

- One neighbour helps and never hurts: 0 of 21 right quotes stand alone today, 7 with one neighbour.
- 14 of the 21 right quotes still do not stand alone at one neighbour; for 11 of them the missing text is before. A fixed number cannot fix every case (as on dev, g08).
- The cost: a little more unrelated text (2 → 3 of the right quotes).
- Reader's unsure items: openings like «(ومنها)», «(وأما) الثاني» that point to a list outside the excerpt, marked as standing alone.

**Decision kept:** `CONTEXT_SENTENCES = 1` (tentative). Not tried on held-out: 2 neighbours.

## Developer relabels four quotes (3 Dec 2026)

The four wrong quotes that passed both the 550B model and bolt were shown to the developer (g17, g18 from المغني 1/134 on touching a woman; g58, g60 from المجموع 2/6 and 2/9 on bleeding). **Developer:** all four are right (g17: «its right.. not wrong»; g18, g58, g60: «right», confirmed as PASS when asked).

- `grader_labels.json`: g17, g18, g58, g60 FAIL → PASS, each with a dated `developer_note`. Labels now **55 PASS / 9 FAIL** (were 51 / 13).
- Changed only because the developer confirmed it (project rule). The models were right on these four and the labels were wrong; earlier grader scores in this log were measured on the old labels.
- Grader scores re-computed on the new labels (whole-quote yes/no grader; target 100% / 100%):

| Grader | Right quotes kept | Wrong quotes removed | Mistakes | API requests |
|---|---|---|---|---|
| lightning-30b, thinking on | 51/55 (93%) | 8/9 (89%) | right removed g02, g06, g57, g60; wrong kept g56 | 33 |
| **ultra-550b, thinking on** | **52/55 (95%)** | **9/9 (100%)** | right removed g02, g53, g57 | 0 (cache) |
| bolt-e4b, thinking on | 53/55 (96%) | 5/9 (56%) | right removed g06, g42; wrong kept g37, g38, g56, g62 | 0 (cache) |
| lightning-30b, thinking off | 50/55 (91%) | 2/9 (22%) | 5 right removed, 7 wrong kept | 34 |
| super-vl-120b, thinking off | 55/55 (100%) | 5/9 (56%) | wrong kept g37, g55, g56, g62 | 33 |

- The 550B model is the first grader to remove every wrong quote on the developer's labels. It still drops 3 right quotes; two of them (g02, g57) are marked incomplete.
- The lightning runs missed the cache (33 and 34 requests): their earlier replies were stored before the cache was split per model setup. Scored on the old labels, the fresh lightning run gives the same totals as before (48/51, 9/13).

## The grader judges each quote as it will be shown (3 Dec 2026)

**Why:** two of the three right quotes the 550B grader drops (g02, g57) are ones the developer marked incomplete. The grader ran before the context step, so it judged the cut quote while the reader sees it with its neighbours.

**What:**
- `core/answer_grader.py`: `AnswerGrader(llm, context=0)`. With `context` > 0 each numbered quote in the prompt is the quote with its own neighbouring sentences (`core/context.with_context`, one quote at a time, not merged), i.e. what the reader sees. The verdict still applies to the quote; the context step widens it afterwards. Prompt wording unchanged.
- `core/branch_graph.py`: the grader gets the same `context` as the step after it.
- `eval_grader.py --context N` (default `CONTEXT_SENTENCES`, now 1). `--context 0` reproduces every earlier grader score.
- Test added (the prompt carries the neighbours, the quote itself is returned); 76 pass.

**Method and source:** sentence-window retrieval (judge and show the sentence with its window); judge best practice: the judge sees what the human labeller saw in use.

**Measuring:** 550B, thinking on, the developer's 64 labels, `--context 1`; then 550B once on the 112 held-out labels, and the developer is shown only the quotes where 550B and the Opus labels disagree.

**Result on the developer's 64 labels** (`uv run python eval_grader.py --thinking --context 1 --model nvidia/nemotron-3-ultra-550b-a55b`, 34 API requests incl. one timeout retried, no grader errors):

| 550B, thinking on | Right quotes kept | Wrong quotes removed | Right quotes removed |
|---|---|---|---|
| quote alone (`--context 0`) | 52/55 (95%) | 9/9 (100%) | g02, g53, g57 |
| quote + 1 neighbour (`--context 1`) | 52/55 (95%) | 9/9 (100%) | g02, g57, g58 |

- Same totals. Context fixed g53 and lost g58; g02 and g57 (both marked incomplete by the developer) are dropped either way, so being cut was not the reason.
- Wrong quotes: still all 9 removed.

**Found from a trace the developer read** (g64, a fatwa on spitting towards the qibla, FAIL, ending «…صلى الله عليه وسلم قال :»): the labelled quotes were cut by the sentence rules of their day (the colon, the semicolon and every line break then ended a sentence). Checked in code against today's rule (no API):
- **45 of the 64 dev labelled quotes** and **17 of the 112 held-out ones** start or end mid-sentence by today's rule; today's pipeline would never show them (the whole-sentence quote check drops them).
- So every grader score with `--context 0` judged text the reader will never see. With `--context 1` the grader sees each quote widened to whole sentences plus one neighbour (g64 now runs to «…فيَدْفنها . رواه البخاري .»), which is the pipeline's text.
- The labels themselves are unchanged: they judge the meaning of the passage, which the developer gave on the text in front of him.

**Result on the 112 held-out labels** (Opus readers; `--labels heldout_grader_labels.json --context 1`, 550B, thinking on; 57 API requests, about 75 minutes, no grader errors):

| Set | Right quotes kept | Wrong quotes removed |
|---|---|---|
| Dev (developer's 64) | 52/55 (95%) | 9/9 (100%) |
| Held-out (Opus 112) | 68/71 (96%) | 32/41 (78%) |

- All 11 wrong fatwa quotes removed (none of the fatwas shown on held-out answers its question).
- 12 disagreements: 3 right quotes removed (g53, g79, g82), 9 wrong quotes kept (g21, g63, g64, g71, g75, g85, g87, g94, g104). 6 of the 12 are labels the Opus readers marked unsure.
- Two of the "wrong kept" are a measuring effect of context: g85 and g94 are headings only («مطلب في الترتيب في الوضوء»), labelled FAIL as bare quotes, but with one neighbour the shown text gives the ruling (the Hanafi and Shafi'i views on order; the definition and views on continuity). The grader judged what the reader would see.
- The 12, in full: `spikes/fiqh-rag/review/heldout-disagreements.md`, for the developer to judge. Labels change only on his word.
- Review page for the developer: https://claude.ai/artifact/529scPXDhqDnACB3G8SwLn (collection `verdicts`: `label` PASS/FAIL + `note` per id).

**With the grader vs without it** (same quotes; without the grader every quote is shown):

| Set | Without grader: right shown / wrong shown | With 550B grader: right shown / wrong shown | Share of shown quotes that are wrong |
|---|---|---|---|
| Dev (developer) | 55 / 9 | 52 / 0 | 14% → 0% |
| Held-out (Opus) | 71 / 41 | 68 / 9 | 37% → 12% |

## Developer's review of the 12 held-out disagreements (3 Dec 2026)

Pulled from the review page (`verdicts`, 12 of 12 answered):
- 9 quotes the Opus readers marked FAIL and the grader kept: developer says **PASS** (g21, g63, g64, g71, g75, g85, g87, g94, g104). Applied to `heldout_grader_labels.json` with `confirmed_by_developer` and a dated note. Labels now 80 PASS / 32 FAIL.
- 3 quotes the grader removed (g53, g79, g82): the page saved «صحيح» for each. **The developer meant "550B is right"**, not "the quote is right" (the page's button wording was ambiguous: our fault). Set to **FAIL**, confirmed by the developer. Labels now 77 PASS / 35 FAIL.

**550B on held-out, re-scored from the cache (0 API requests):** right quotes kept 77/80 (96%), wrong quotes removed **32/32 (100%)**. Dev: 52/55 (95%), 9/9 (100%).
- On both sets the 550B grader now removes every wrong quote. The only gap left: 3 right quotes dropped on each set.
- Where the Opus readers and the developer disagreed, the developer sided with 550B in all 9 FAIL→PASS cases: the Opus readers were stricter than the developer on "neighbouring case" quotes.

**Final held-out score (0 API requests): right quotes kept 77/77 (100%), wrong quotes removed 35/35 (100%).** Dev: 52/55 (95%), 9/9 (100%).

**Caveat, stated plainly:** the developer judged only the 12 quotes where 550B and the Opus readers disagreed, so the held-out 100% is partly by construction: where both were wrong together, nobody looked. Known as "adjudicating only disagreements" bias. The held-out set has also now been used to judge this grader. Before the grader counts as passing, it needs either (a) the developer spot-checking a random sample of the 100 quotes where 550B and Opus agreed, or (b) new held-out questions labelled first, then the grader run once.
- **Spot-check started (option 1, developer's choice):** 20 quotes drawn at random (seed 20261203) from the 100 held-out quotes where 550B and the Opus readers agreed, 14 of the 68 PASS and 6 of the 32 FAIL, shown blind (no grader or reader verdict on the page), each with its neighbour sentences. Buttons «جواب صحيح» / «ليس جوابًا». Page: https://claude.ai/artifact/DpAFny7yNHWN6Fgs5GjF7j (collection `verdicts`); the answer key stays in the session scratchpad.
- **Spot-check answers pulled (20/20):** every quote was marked «جواب صحيح». Agrees with the key on the 14 PASS; differs on all 6 FAIL (g40, g84, g91, g92, g98, g103), among them g84 (the mixed-education fatwa the developer himself called "totally different topic" earlier) and three fatwas on praying behind a radio. Looks like a button misunderstanding, not a judgement; asked the developer; **no label changed**.
- **Spot-check settled:** shown the 6 again, the developer confirmed all 6 are not answers (FAIL): the all-«جواب صحيح» clicks were the button, not a judgement. **Developer agrees with the key on 20 of 20** random agreed quotes (14 PASS, 6 FAIL). The 20 are marked `confirmed_by_developer` in `heldout_grader_labels.json` (32 of 112 held-out labels now confirmed by him: the 12 disagreements and these 20). No label changed.

**Where the 550B grader stands (thinking on, 1 neighbour sentence):** held-out 77/77 right kept, 35/35 wrong removed; the random check found no hidden shared mistake in 20 of the 100 agreed quotes. Dev: 52/55 right kept (g02, g57, g58 dropped), 9/9 wrong removed. Open before switching it on: the 3 dev quotes; speed (10–60 s per section on the free tier); production model (step 6).
- **Developer (3 Dec 2026):** the production model can be a hosted model through a paid API; it need not run on our own servers (notes §2). Corrects my earlier "too big to run ourselves": that only rules out self-hosting.

## Why the 550B grader drops 3 right dev quotes (3 Dec 2026)

Read from the cached replies and their reasoning (0 API requests; 550B, thinking on, 1 neighbour). Each was alone in its section, so the grader returned an empty list.
- **g02** (المدونة 1/114, camel meat): the grader read «لا يتوضأ من شيء من الطعام والشراب» as "do not make wudu *with* food and drink", mixing up «يتوضأ من» (wudu *because of*) with «يتوضأ بـ» (wudu *with*), which the passage also uses. A reading mistake.
- **g57** (المدونة 1/119, bleeding): the grader saw only the madhy ruling and missed Malik's dismissal «قطرا قطرا استنكارا» of wudu from what drips or flows; the word «الدم» is not in the quote, so the link is implicit.
- **g58** (المجموع 2/6, bleeding): the grader judged the list (Ibn al-Mundhir: who requires wudu «منه») to be about blood from the anus, i.e. from one of the two passages. The developer judged it right (3 Dec). With the quote alone the grader kept it; with one neighbour it dropped it.

No prompt change follows from these (project rule: nothing written for one case). General options, each to be measured on both sets: majority vote of 3 calls (self-consistency); a different model in step 6.

## Grader switched on (3 Dec 2026)

**Developer decision:** switch the grader on now (it removes every wrong quote on both sets; when it drops a right one, that madhhab shows «لم نجد نصًا صريحًا» and the nearest pages, never a wrong answer); try other models in step 6; majority voting only if no step-6 model passes alone.
- `core/config.py`: `USE_GRADER = True`, `GRADER_MODEL = "nvidia/nemotron-3-ultra-550b-a55b"`.
- `ask.py`: `--grader/--no-grader` (default on); the grader (and the rewriter, still off) use `GRADER_MODEL` with thinking on.
- `eval_grader.py --model` defaults to `GRADER_MODEL` (pass `--model nvidia/nemotron-3.5-lightning-30b-a3b` for the earlier default).
- 76 tests pass. One dev run with the grader on: running.
- **Grader failure (developer, 3 Dec 2026): show nothing.** If the grader call fails after 3 tries, the section's quotes are withheld (rejected with "grader did not run") and the section falls back to «لم نجد نصًا صريحًا» + nearest pages. `core/branch_graph.py` `grade`; test added (77 pass); `ask.py` prints "grader did not run, quotes withheld".

**Order agreed (developer, 3 Dec 2026):** (1) dev run with the grader on; (2) research how to check a cited summary; (3) build step 5e, the summary **at the top**, labelled as machine-written, every sentence citing shown quotes, dropped whole if any sentence fails; (4) the developer labels some summaries and a checker must match him; (5) step 6, every model job tested, the summary included. Research (2) started.

**Dev run with the grader on** (`uv run python ask.py --all`, 22 API requests, 237 s for 5 questions):

| | Grader off (earlier today) | Grader on (550B) |
|---|---|---|
| Quotes shown | 37 | 26 (13 removed by the grader) |
| Madhhab sections answered | 20/20 | 17/20 (3 fall back to «لم نجد نصًا صريحًا» + nearest pages) |
| Sections on a confirmed page | 18/20 | 16/20 |
| Fatwas | none shown | none shown (all wrong ones removed) |

The 3 fallbacks:
- Maliki, bleeding: both quotes were g55/g56, FAIL in the developer's labels: correct fallback.
- Shafi'i, bleeding: g58, the known drop (developer: PASS).
- Hanafi, touching a woman: a new window (بدائع 1/30, Ibn al-Sikkit: «اللمس إذا قرن بالنساء يراد به الوطء», the Hanafi reading of the verse). Not in the labels; asked the developer.

## Research: checking a cited summary (3 Dec 2026)

Web research (subagent; sources in the learning log). Findings:
- Generation: sentence-level citations (ALCE, LongCite, Anthropic Citations); **attribute first, then generate** (choose quotes, then one sentence per quote) and **extract-then-write** (FRONT) cut unsupported sentences.
- Checking: AIS is the human standard; ALCE checks recall (all cited quotes together support the sentence) and precision (leave one citation out). Partial support is the main false pass for every checker. Small NLI checkers (MiniCheck, AlignScore) are English-trained; **no checker has been tested on classical Arabic**, so ours can only be measured on our own labels. DeepEval's faithfulness metric counts "unsure" as pass: wrong tool for our rule.
- Omitted disagreement is not caught by a per-sentence check; code must check that every madhhab with quotes appears.
- Calibration (Hamel Husain): binary labels with a reason, about 100 per failure mode, train / dev / test split, report true-pass and true-fail rates separately, run the test split once.

## Step 5e: the checked summary, built (3 Dec 2026)

**Developer decisions:** the summary sits at the top; it is written only from the final shown quotes and takes no side ("summarize the final answers based on their text without being into any of the answers"); a preference stated in a quote is attributed to its scholar. Also: the Hanafi Ibn al-Sikkit quote the grader removed is **right**: added to `grader_labels.json` as **g65** (PASS, confirmed by the developer; dev labels now 65: 56 PASS / 9 FAIL).

**What:**
- `core/summary_sentence.py` (`cites`, then `about`, then `text`: attribute first, then generate), `core/summary.py`, `core/support_verdict.py`.
- `core/numbered_quotes.py`: the final quotes numbered once for the whole answer; the summary, its checks and the printed answer share it.
- `core/summary_check.py` (code, no model): every sentence cites shown quotes; a sentence about a madhhab cites that madhhab's quotes and no other's; every branch with quotes is covered (catches an omitted view); no quote numbers inside the text.
- `core/summarizer.py`: the writer prompt (neutral, approved order, only the cited quotes, no preference of its own) and the judge prompt (each sentence with only its cited quotes; partial support or a wrong attribution = not supported). Any failure drops the whole summary; the dropped draft is kept for evaluation, never shown.
- `core/fiqh_graph.py`: a `summarize` node that runs once after all branches. `core/fiqh_state.py`: `summary`, `summary_error`, `summary_draft`.
- `core/notice.py`: the approved «not a fatwa» notice, printed under every answer by code.
- `core/config.py`: `USE_SUMMARY = False` (off until the judge matches the developer's labels), `SUMMARY_MODEL = GRADER_MODEL`. `ask.py --summary`; quotes now print with their numbers.
- `tests/test_summary.py`: 6 tests (numbering, code checks, a checked summary shown, every failure drops it, string citations, runs once after all branches). 83 pass.

**Method and sources:** attribute-first generation and extract-then-write; ALCE-style recall check per sentence (precision by leaving one citation out: not built yet); coverage checked in code. Sources in the learning log.

**Running:** one dev run with `--summary`.

**Fixed: tests sent traces to LangSmith** (the developer saw one-letter questions «س» there). The tests that run a real LangGraph graph (e.g. the new summary test) were traced, because `core/config.py` loads `.env` with `LANGSMITH_TRACING=true`. `tests/conftest.py` now sets tracing off before anything loads `.env` (`load_dotenv` does not override a set variable); `tests/test_tracing.py` proves it. 84 tests pass. The «س» runs already in LangSmith are test runs and can be deleted there.

## Progress messages while waiting (3 Dec 2026)

**Developer:** people may wait a long time while the agent searches, checks or writes; show messages while it works.

**What:**
- `core/progress.py`: `progress(stage, branch)` sends an event on LangGraph's custom stream (`get_stream_writer`); a no-op outside a running graph. `message(event)` turns it into fixed Arabic wording, e.g. «نبحث في كتب الحنفية…», «نتحقق من كل نص من كتب الشافعية حرفًا بحرف…», «نتأكد أن نصوص المالكية تجيب عن السؤال نفسه…», «نكتب ملخصًا لما وجدناه…», «نراجع كل جملة من الملخص مع نصوصها…».
- `core/branch_graph.py`: every step announces itself before it runs (`_announced`). `core/summarizer.py`: announces writing and checking.
- `ask.py`: runs with `graph.stream(stream_mode=["custom", "values"], subgraphs=True, version="v2")` and prints each message as it arrives with the seconds since the start, as the app will.
- `tests/test_progress.py`: 3 tests. 87 pass. Checked first with stub graphs that events from the per-branch graphs reach the stream.

**Method and source:** LangGraph streaming docs (custom stream mode, `get_stream_writer`, `subgraphs=True`, `version="v2"`).

**Decision (confirmed by the developer, 4 Dec 2026: Arabic only for now):** the wording is fixed and ours, in Arabic only for now (no English version yet); the model's own reasoning ("thinking" text) is not shown. It is unverified generated text about fiqh (non-negotiable #6), mostly English, and can mention rulings that the checks later reject. In the app the wording comes from the i18n files and reaches the phone as a server-sent stream through Laravel.

## First summary run (3–4 Dec 2026)

`uv run python ask.py --all --summary` (dev). **Stopped after 2 of 5 questions: the internet connection dropped** (DNS failure on integrate.api.nvidia.com) while writing the third summary, and the error ended the whole run.

- **Camel meat: dropped by the code check.** Sentence 8 spoke of the Hanbalis but cited quote [4], a Shafi'i quote (the hadith of Jabir b. Samura as the Shafi'i book reports it). The check worked as designed. The draft also shows things to review: a scholar's preference attributed to «صاحب النص» (allowed if the quote says it), a Hanafi line «يُحمل على غسل اليدين…».
- **Touching a woman: shown (code check and judge passed).** Read by me: mostly faithful, but at least one sentence looks loose: «استدل الشافعية بقوله تعالى … وبحديث عائشة … فلم ينقض وضوءه» puts Aisha's hadith beside the verse as if it supports the same view, while in the quote it is the evidence that the touched person's wudu is not broken. If the developer agrees, the judge passed a partially supported sentence: exactly the known weak point (partial support).
- Hanafi had no quotes for this question (the grader had removed the Ibn al-Sikkit quote, now labelled right as g65), so the summary speaks of three madhhabs.

**Fixed:** a failure while writing or checking the summary (here, a lost connection) now drops only the summary; the answer is still shown with its quotes (`core/summarizer.py`; test added; 88 pass).

**Next:** rerun once the connection is back; then the developer labels the summary sentences (the judge must match his labels; the planned split and size from the research).

**Rerun, all 5 dev questions** (4 new API requests; the rest from the cache; 319 s): **summaries shown 2, dropped 3.** Progress messages printed as designed.

| Question | Summary | Why |
|---|---|---|
| Camel meat | dropped (code) | a sentence on the Hanbalis cited a Shafi'i quote |
| Touching a woman | shown | one loose sentence (Aisha's hadith), see above |
| Sleep | dropped (no output) | the writer's thinking used all 8,000 tokens (`finish_reason: length`, 26,872 chars of thinking); fixed: `SUMMARY_MAX_TOKENS = 16000` |
| Touching the penis | shown | judge passed; but see below |
| Bleeding | dropped (code) | sentences on the Shafi'is and Malikis cited only a Hanafi quote; one sentence gave a Hanbali quote to the Shafi'is |

**The main finding: a book of one madhhab reports the views of others.** بدائع (Hanafi) says «وعند الشافعي لا ينتقض»; المجموع (Shafi'i) has a whole «مذاهب العلماء» section. The writer then gives those reported views to the book's own madhhab, or to the reported madhhab while citing the other book:
- Bleeding: the Shafi'i and Maliki views taken from the Hanafi book; the code check dropped it.
- Touching the penis (shown): «الشافعية لهم في مس الذكر أقوال: منهم من أوجب … ومنهم من قال لا ينقض مطلقا» and «استدل القائلون بعدم النقض من الشافعية بحديث طلق» come from المجموع's survey of *other* scholars' views, not Shafi'i views. The code check cannot see this (the sentence cites the Shafi'i book) and **the judge passed it**.

A general fix (any source, any passage), for the developer to choose: label every quote by its book («من كتب الحنفية») and tell both writer and judge that a book may report other scholars' views, which must be attributed to whoever the text names, never to the book's madhhab. And a decision: may the summary state madhhab X's view from a book of madhhab Y (as «حكاه صاحب البدائع»), or only from X's own books?

**Developer decision (4 Dec 2026): option 1, strict.** A madhhab's view in the summary comes only from that madhhab's own books; what a book reports of other scholars or madhhabs is not summarized.

**Fix applied (general, any source):**
- `core/numbered_quotes.py`: each quote is labelled by where it comes from («من كتب الحنفية», «فتوى»), not as "the Hanafi view".
- `core/summarizer.py` writer: «قد يحكي كتاب مذهبٍ أقوال غير أهل مذهبه…: لا تذكر قول مذهب إلا من كتب ذلك المذهب، ولا تنسب إلى مذهب ما يحكيه كتابه عن غيرهم، ولا تلخّص ما يحكيه الكتاب عن غير أهل مذهبه.»
- Judge: a sentence that gives a madhhab a view or evidence its book reports from others is unsupported, even if the quote is from that madhhab's book.
- The code check already enforces "a sentence about a madhhab cites only that madhhab's quotes".
- `SUMMARY_MAX_TOKENS = 16000`. Test updated; 88 pass. One dev run: running.

**Fixed: the judge prompt repeated every quote under every sentence** (the developer saw it in a trace: 10 sentences, the same long quotes pasted again and again). Size grew as sentences × quotes. Now the cited quotes are listed once, numbered, and each sentence names its quotes («جملة 2 (تستند إلى [1][3]): …»); the judge is told to judge each sentence only by its own numbered quotes. In that trace this cuts the judge prompt to roughly a fifth. Test updated (each quote appears once); 88 pass. The run in progress still uses the old layout; the next run uses the new one.

Seen in that same trace, for the developer's labelling: sentence 2 says «الحنابلة لم يذكروا حكم الملموس صراحة» (a claim from silence, not in the text); sentence 8 gives the Malikis the verse «إذا قمتم إلى الصلاة» as evidence, but in the quote it is about sleep (it came in through the neighbour sentence); sentence 10 says «إجماع علماء المدينة والكوفة» where the text says «ما زالوا يرون». The judge should mark all three unsupported.

**Run with the strict-attribution fix** (5 dev questions, 13 API requests, 1,806 s with two network outages): summaries shown 2, dropped 3.

| Question | Summary |
|---|---|
| Camel meat | shown |
| Touching a woman | dropped by the judge (sentences 2 and 5; it caught the claim from silence, missed the sleep verse and the overstated «إجماع») |
| Sleep | not written: 3 timeouts in a row; answer shown without a summary |
| Touching the penis | not written: connection lost; answer shown without a summary |
| Bleeding | shown |

Problems in the two shown summaries (supported by the quotes, so the judge passed them):
- **Repetition:** the template's "disagreement" and "each madhhab" parts restate the same views (camel meat: the Shafi'i two views twice, the Hanbali milk point twice).
- **Omission:** the Hanbali quote on camel meat is about camel milk; the summary never states the Hanbali view on the meat itself.
- **The book's own voice copied:** «يرى أصحابنا الثلاثة من الحنفية…» repeats «أصحابنا» from the Hanafi book, as if Taybah were Hanafi.
- **Misattribution still passes the judge:** «يرى الحنفية أن خروج النجس من البدن هو زوال النجس لا تنجيس للبدن» is the *opposing* (Shafi'i) argument that بدائع reports before «(ولنا)». The new writer rule did not stop it and the judge did not catch it.

The two interrupted questions are being rerun alone; then the labelling page.

**Fixed: one answer waited about 18 minutes** (seen by the developer in LangSmith). Every call had 3 tries of 180 s, so a slow summary could wait 3 × 180 s for the writer and again for the judge (about 18.5 min). Summary calls now get one try each with up to 300 s (`SUMMARY_TIMEOUT`); a slow summary is dropped, never retried (`ToolCaller(..., attempts=1)`, `with_retries(..., attempts=)`). 88 tests pass. This is a cap for the spike on the free tier, not a target.

**Speed target for production (developer, 4 Dec 2026: even 3 minutes is far too long):** recorded as a step-6 requirement. The plan:
- Show each madhhab's quotes as soon as its branch is done (stream), never wait for the slowest step; the summary arrives last or not at all, under a hard deadline of seconds.
- Faster, paid models and providers (no free-tier queue); thinking off or short for the writer if it still passes the labels; a shorter summary template (also fixes the repetition).
- Every step-6 candidate is measured for time per answer next to accuracy.

**The 2 interrupted questions, rerun** (7 API requests; still the old wait settings): sleep **dropped by the judge** (sentence 2: «زوال العقل بغير نوم…» given to three madhhabs; 871 s); touching the penis **shown** (255 s).

**All 5 dev questions with the strict-attribution fix: 3 shown (camel meat, bleeding, touching the penis), 2 dropped by the judge (touching a woman, sleep).** Every shown summary still has at least one sentence I read as misattributed or misframed, e.g. «الشافعية مذهبهم أن مس الذكر ينقض الوضوء، وفي المذهب أقوال أخرى منها الاستحباب أو الاشتراط بالشهوة…» (those are other scholars' views from المجموع's survey, not views within the Shafi'i school) and «الحنابلة يستندون … إلى أقوال … والشافعي والمشهور عن مالك» (a list of who agrees, framed as evidence). The writer rule is not followed reliably and the judge does not catch it. The summary stays off.

**Next:** the developer labels every sentence of the 5 summaries (shown and dropped), so the judge is measured on his labels; then a general writer fix: summarize only what a book states as its own madhhab's view (its markers, e.g. «عندنا», «مذهبنا», «قال أصحابنا», «(ولنا)», «قال مالك»), each measured on the labels.

## Writer fix: a madhhab's view only from what its book states as its own (4 Dec 2026)

**Developer:** go with the writer fix ("2"); with a big library he cannot approve every question and summary.

**What (general, any source):** `core/summarizer.py` writer: take a madhhab's view and evidence only from what the book states as its own school's, its imam's or its companions' (markers such as «عندنا», «مذهبنا», «قال أصحابنا», «ولنا», «قال مالك», «المذهب», «الصحيح من المذهب»); an opponent's view or argument that the book quotes to answer it, or a list of who agrees, is neither the school's view nor its evidence; never copy the book's own pronouns («أصحابنا», «عندنا»), name the school; never repeat a point already made. Judge: an opponent's argument given as the school's evidence, or a list of who agrees given as evidence, is unsupported. 88 tests pass. One dev run: running.

## Source check: Maktabati/shamela-vectors on Hugging Face (4 Dec 2026)

The developer found it. Read from its dataset cards (https://huggingface.co/datasets/Maktabati/shamela-vectors, https://huggingface.co/datasets/Maktabati/shamela-bm25):
- 8,589 Shamela books, about 11.5 million chunks (plus 6,236 Quran verses); Parquet, 43 GB; BM25 as SQLite FTS5, 23 GB; hybrid with RRF like ours.
- Embeddings: `intfloat/multilingual-e5-base`, 768 dimensions, cosine. Chunks: 512 tokens with 50 overlap, per page (cut mid-sentence). Text kept with full tashkeel (`text`) plus a normalized copy (`text_norm`).
- Metadata: Shamela book id, title, author, death year, volume and page («V02P045»), Shamela category (e.g. the fiqh categories per madhhab), offsets within the page, sha256. No chapter headings stated.
- Licence: embeddings and metadata CC BY 4.0, BM25 CC BY-SA 4.0; the texts "subject to their respective licenses" (Shamela). Source: `AuthenticIlm/Shamela4_Full_DB`.

## Summary labels: Opus readers, developer spot-checks 20 (4 Dec 2026)

**Developer decision:** Opus readers label the summary sentences; he spot-checks 20 at random (as for the held-out quotes). One-time calibration of the judge, not approval of each answer.

**Tooling built (no API):**
- `ask.py --save FILE`: one line per answer with the numbered quotes and the summary sentences (shown or dropped draft) and why it was dropped.
- `core/summarizer.py`: the judge split out as `Summarizer.unsupported(summary, numbered)`, used by the pipeline and by the evaluation.
- `eval_judge.py`: scores the judge on `summary_labels.json`: unsupported sentences caught (must be 100%, a miss would be shown) and supported sentences passed (reported; a false flag only drops a summary). 88 tests pass.

**Plan:** when the writer-fix run ends, save its summaries from the cache (0 API requests), Opus readers label each sentence blind (no judge verdict shown), the developer spot-checks 20, then `eval_judge.py` once.

## Source check: the Shamela MCP (4 Dec 2026)

The developer found it. Web research only (not connected). Sources: https://shamela.ws/mcp-guide/, https://shamela.ws/page/terms, https://shamela.ws/page/privacy, https://shamela.ws/page/support.
- Very likely official: documented on shamela.ws, server at `https://mcp.shamela.ws`; free, read-only, no key or account; rate limits exist, numbers not published.
- Described as able to find books and authors, search, open original pages, browse tables of contents, resolve printed page references and check quotations mechanically. Tool names and the matching rule (exact or normalized, with or without tashkeel) are not documented; only a live `tools/list` would show them.
- Terms (updated 19 Sep 2026): allowed «للبحث والقراءة والتوثيق المشروع»; forbidden: getting around request limits, rebuilding the whole index. No right to reuse content beyond what the rights holders allow. Silent on use inside another app, showing results to end users, caching and bulk download. Their own warning matches our design: «التحقق الآلي من تطابق الألفاظ لا يثبت صحة النسبة أو المعنى».
- Book links use shamela.ws ids (`shamela.ws/book/{id}/{page}`); whether they match the Hugging Face Shamela ids is not stated.
- Same publisher: a «تنزيل المكتبة» (download the library) link, and an API with keys requested from Shamela by email (per a third-party package README).
- Unofficial look-alikes exist (Quran Gallery kb-mcp, scrapers on GitHub); not for us.

**Assessment:** fits the terms as a research and checking tool during the spike (e.g. confirm our citations and printed pages for the dev and held-out quotes). Inside the app (a live dependency at answer time, results shown to users, caching) needs Shamela's written permission. Their download and API, with permission, may be a better bulk source than the Hugging Face copy.

**Shamela's own download** (https://shamela.ws/page/download, read 4 Dec 2026): the desktop program, version 1448.11 (Windows iso 108 MB, macOS dmg 218 MB, Linux tar 117 MB), plus the full data folder `https://dev.shamela.ws/downloads/shamela-database-1448.zip` (size not given) that replaces the program's «database» folder. No licence or usage terms on the page; the site calls itself «مشروع مجاني لا يهدف للربح». Books listed with «ترقيم الكتاب موافق للمطبوع» have printed-page numbering. Format of the data folder not stated (Shamela 4 desktop format). Assessment: fine to download and read for research and checking in the spike; shipping its text in the app needs written permission (their terms keep reuse rights with the rights holders); Quran text in it is excluded (non-negotiables 1 and 3).
- Permission request to Shamela drafted (notes, appendix «permission request to al-Maktaba al-Shamela»); right-to-left fixes (no Latin words or digit list markers mid-text) and a subject line added; **sent by the developer on 4 Dec 2026**.

**Run with the writer fix** (5 dev questions, 9 API requests, 1,081 s, no outages): summaries shown 2 (touching a woman, touching the penis), dropped 3 (camel meat and bleeding by the judge, one sentence each; sleep by the code check: a sentence about the Malikis without a Maliki quote).

**Labelling started:** the 5 summaries saved from the cache (`ask.py --all --summary --save summaries_dev.jsonl`, 0 requests): **57 sentences** (shown and dropped). Two Opus readers label every sentence independently and blind (no judge verdict shown): SUPPORTED only if everything is in the cited quotes; partial support, overstatement, wrong attribution, a book's report of others or an opponent's argument given as the madhhab's, a claim from silence, or evidence taken from another issue = UNSUPPORTED. Then the developer spot-checks 20 at random, then `eval_judge.py` once.

## Library expansion, stage 1: the OpenITI fiqh book list (4 Dec 2026)

**Developer:** start the OpenITI book list now; embed only after step 6 picks the models.

**What:** downloaded OpenITI's published metadata (`OpenITI/kitab-metadata-automation`, `output/OpenITI_Github_clone_metadata_light.csv`, 13,368 book versions, 8,792 primary) into `data/openiti_meta/` (git-ignored; no model API). Fiqh books chosen by their catalogue tags (Shamela, JK and OpenITI category tags such as «فقه حنفي», «الفقه الحنفي», `_HANAFI`; usul al-fiqh, Shia, Zaydi and Ibadi fiqh left out), primary versions only. List saved as `data/openiti_meta/fiqh_books.json`.

| Group | Books | Characters | Estimated passages (spike average 2,642 chars) |
|---|---|---|---|
| Hanafi | 59 | 116 M | 44,000 |
| Maliki | 76 | 157 M | 60,000 |
| Shafi'i | 81 | 181 M | 69,000 |
| Hanbali | 74 | 94 M | 36,000 |
| General fiqh (comparative, hadith fiqh) | 70 | 115 M | 44,000 |
| Fatwas | 27 | 51 M | 19,000 |
| **Total** | **387** | **715 M** | **about 270,000** |

- None is marked as uncorrected OCR. Largest books per madhhab include حاشية ابن عابدين، المبسوط، البناية (Hanafi); البيان والتحصيل، مواهب الجليل، النوادر والزيادات (Maliki); الحاوي الكبير، نهاية المطلب، بحر المذهب (Shafi'i); المغني، الشرح الكبير، الإنصاف، كشاف القناع، فتاوى ابن تيمية (Hanbali).
- Scale: about 270,000 passages = about 5,400 embedding requests at 50 per request (about 2.6 hours at 35 a minute on the free tier); 2,048-dimension vectors about 2.2 GB, about 0.55 GB with int8 quantization.
- Licence: OpenITI is CC BY-NC-SA (fits: the app earns nothing); books by modern authors (died 1350 H or later) need a per-book check under `docs/content-plan.md` before they ship.

**Next (stage 2, no API):** the developer picks the first batch; read and chunk those books with our pipeline and measure real passage counts.

**Summary sentence labels in (two Opus readers, blind, 57 sentences):** reader A 20 unsupported, reader B 21; they agree on **56 of 57** (only s15 differs: «أشهرهما الانتقاض» where the text says both views are «مشهوران»; kept UNSUPPORTED, the stricter, until the developer decides). **21 of 57 sentences (37%) unsupported.** Kinds: an opponent's argument given to the madhhab (s30, s34, s35, s56); other scholars' views given to a madhhab (s16, s22, s23, s27, s28, s44); a list of who agrees used as evidence (s19); claims from silence (s13, s25, s29); evidence from another issue or a wrong detail (s09, s10, s14, s18, s43, s57).
- Saved as `summary_labels.json` (each sentence with both readers' reasons and whether they agreed).
- Spot-check page for the developer, blind, 20 sentences (s15 plus 7 unsupported and 12 supported drawn at random, seed 20261204): https://claude.ai/artifact/Gt61J9KBNysjzgJppFy1K3 (collection `verdicts`).

**Ground truth for the summary (developer, 4 Dec 2026):** the developer is not a fiqh expert and cannot judge whether a summary sentence is faithful. The 20-sentence page was sent to a scholar (the developer's mother), with Arabic instructions, by email invite. Her answers become the ground truth; the Opus readers' labels count only where she agrees. **The summary design decision waits for her review** (options on the table: keep the written summary with a calibrated judge, or an extractive summary: one exact key sentence per madhhab picked by the model, a fixed category per madhhab, and the opening line written by code).

**Stage 2 proposal: first batch, 5 standard works per madhhab (20 books, about 100 M characters, about 38,000 passages, about 760 embedding requests later):**

| Madhhab | Books (OpenITI primary version) |
|---|---|
| Hanafi | بدائع الصنائع (in the spike), المبسوط للسرخسي, الهداية للمرغيناني, فتح القدير لابن الهمام, حاشية ابن عابدين |
| Maliki | المدونة (in the spike), النوادر والزيادات لابن أبي زيد, الذخيرة للقرافي, مواهب الجليل للحطاب, الشرح الكبير للدردير |
| Shafi'i | المجموع (in the spike), الأم للشافعي, روضة الطالبين للنووي, مغني المحتاج للشربيني, نهاية المحتاج للرملي |
| Hanbali | المغني (in the spike), الكافي لابن قدامة, الإنصاف للمرداوي, كشاف القناع للبهوتي, شرح منتهى الإرادات للبهوتي |

Note: the spike's 4 books use OpenITI's Shamela versions (e.g. `Mughni.Shamela0008463-ara1`); the primary versions in the metadata are often the JK versions, which may follow another printed edition and page numbering. Keep one version per book, chosen for printed-page numbering, and keep the spike's versions for the 4 we have. Waiting for the developer's choice.

## Library expansion, stage 2: batch 1 read and chunked (4 Dec 2026)

**Developer:** approved the 20-book list; start stage 2.

**Choosing one copy per book** (downloaded the candidates, measured pages, headings, full stops and colons; `data/openiti_meta/batch1_chosen.json`):
- Shamela-based copies kept wherever they exist (punctuated, top-level headings, printed-page markers), like the spike's four.
- Three planned books had no usable copy: فتح القدير (only an unpunctuated JK copy: 32 full stops in 6.3 M characters, no headings), الشرح الكبير للدردير (JK and a sparse Shia copy), and مغني المحتاج's primary copy (2–32 full stops). Replaced by: **البحر الرائق لابن نجيم** (Hanafi, Shamela copy), **حاشية الدسوقي على الشرح الكبير** (Maliki; carries the Dardir commentary it annotates), and مغني المحتاج's punctuated Shamela copy (`Shamela0011444BK2`).
- `colon_ends` measured per copy (a general rule, not per case): «:» ends sentences only where a copy has over three times as many colons as full stops: المجموع (1:12) and الذخيرة (1:4.6); all others 1:2 or less.

**Code (no API):** `core/library_books.py` (batch 1: the 4 spike books as whole books plus 16, each pinned to a commit), `core/openiti_loader.py` reads a book whole when it has no chosen chapters (one section per top-level heading), `build_library.py` writes `data/library/passages.jsonl` and reports counts; the spike's own passages and index are untouched. 88 tests pass. Running.

**First result and a fix:** cutting a whole book at every top-level heading gave **100,046 passages**, far below the one-page minimum in some books (المغني: 7,582 sections, one per فصل; رد المحتار: 6,952 passages under 500 characters), and 3,649 cuts at a space. **Fixed (general rule):** a whole book is cut into كتاب-sized sections, as the spike's chosen chapters were: each top-level «كتاب …» heading starts a section, the فصول and أبواب inside stay as heading anchors; text before the first كتاب is «مقدمة»; a book with no كتاب headings (حاشية الدسوقي) is one section. 88 tests pass.

**Result (`.venv/bin/python build_library.py`, 48 s, no API):**

| Book | Madhhab | Passages | Median chars | Weak units |
|---|---|---|---|---|
| بدائع الصنائع | Hanafi | 1,758 | 4,032 | 2.8% |
| المبسوط | Hanafi | 4,756 | 2,591 | 19.8% |
| الهداية | Hanafi | 769 | 2,225 | 2.2% |
| البحر الرائق | Hanafi | 1,942 | 3,314 | 12.3% |
| رد المحتار | Hanafi | 3,386 | 3,470 | 3.3% |
| المدونة | Maliki | 1,865 | 2,252 | 0.2% |
| النوادر والزيادات | Maliki | 5,541 | 1,421 | 0.5% |
| الذخيرة | Maliki | 3,774 | 1,551 | 39.1% |
| مواهب الجليل | Maliki | 2,138 | 3,313 | 3.2% |
| حاشية الدسوقي | Maliki | 1,568 | 4,751 | 23.0% |
| المجموع | Shafi'i | 7,632 | 1,800 | 35.6% |
| الأم | Shafi'i | 1,597 | 3,540 | 9.9% |
| روضة الطالبين | Shafi'i | 3,792 | 1,444 | 0.2% |
| مغني المحتاج | Shafi'i | 2,494 | 2,406 | 2.8% |
| نهاية المحتاج | Shafi'i | 2,936 | 3,814 | 13.8% |
| المغني | Hanbali | 3,719 | 2,405 | 0.1% |
| الكافي | Hanbali | 1,084 | 1,944 | 0.2% |
| الإنصاف | Hanbali | 4,472 | 1,309 | 0.3% |
| كشاف القناع | Hanbali | 2,580 | 2,099 | 0.3% |
| شرح منتهى الإرادات | Hanbali | 1,463 | 2,204 | 10.0% |
| **Total** | | **59,266** (Hanafi 12,611, Maliki 14,886, Shafi'i 18,451, Hanbali 13,318) | | |

- 36 times the spike's 1,650. Embedding later: about 1,186 requests, about 35 minutes on the free tier. 121 passages cut at a space (no sentence end within two pages).
- "Weak units": the share of sentence units that end at a line break inside a long unpunctuated stretch (the marked fallback). High in الذخيرة (39%), المجموع (36%), حاشية الدسوقي (23%), المبسوط (20%): quotes from them more often start or end at a weak boundary.
- Not done yet: a letter-for-letter fidelity check of the new passages against their sources (the same check the spike's tests run).

**Fidelity check on the library (developer asked, 4 Dec 2026):** the spike's own passage tests, run on the library build (`FIQH_PASSAGES=data/library/passages.jsonl uv run pytest tests/test_passages.py`; the tests take the file from that variable, default unchanged). **All 9 pass**: every passage is an exact slice of its source's clean text, cleaning removes no Arabic, passages cover each section with only whitespace between, passages end at a sentence or are flagged (the fallback stays under 1%), and every passage has a valid citation.
Two problems the first run found, fixed:
- **The «مقدمة» section began at offset 0**, so it carried OpenITI's metadata header (#META# lines) as if it were book text. Whole books now start after `#META#Header#End#`.
- **8 passages had no valid page citation**, because the source's own page markers are wrong there (الذخيرة: «PageV04P2170» between 169 and 171, «3354» between 53 and 55, and a «0/0»; المجموع: a title page before the first marker). They are **left out** of the index (never shown without a valid citation), listed by `build_library.py`, and kept in `data/library/uncited.jsonl` so the coverage test still accounts for them. The source is not edited.
- Library now: **59,248 passages**. 88 spike tests pass.

## Cloud session handoff (4 Dec 2026)

**Developer:** wants to continue in a cloud session with everything it needs. Checked the official cloud-environment docs (setup script, environment variables, network secrets, network levels, what persists). Built:
- `spikes/fiqh-rag/scripts/cloud-session-setup.sh`: `uv sync`, restores the model-reply cache from `FIQH_CACHE_URL` if set, rebuilds the spike and library passages; no API; acts only when `CLAUDE_CODE_REMOTE=true` and on `spike/fiqh-rag` (checked: a no-op locally).
- `.claude/settings.json`: a SessionStart hook that runs it.
- `docs/plans/fiqh-agent-handoff.md` rewritten: what the developer sets in the environment (setup script, allowed domains, keys as network secrets or variables, the optional cache link), where things stand, what remains in order, and the prompt to paste.
- Found: the GitHub repo is **public**; keys stay out (git-ignored), the cache must go to a private store (R2), and the developer was told his full name is in the Shamela draft in the notes.

## Cloud session, step 0: rebuild what git does not hold (4 Dec 2026)

**What:** the first cloud session (environment "Taybah", network unrestricted, keys as environment variables) rebuilt the git-ignored data. **Method:** *Tooling*, the handoff's rebuild order (`uv sync` → `build_passages.py` → `build_library.py` → `build_index.py` → `pytest`).

**Result so far:**
- `uv sync`: ok. Tests before any data existed: 83 passed, 5 skipped (the skipped ones need `data/`).
- `build_passages.py`: 17 s, **1,650 spike passages** (بدائع 72 + 193, المدونة 33 + 31, المجموع 593 + 186, المغني 187 + 301, IslamHouse 54); 454 audio-only fatwas skipped; 1 passage cut at a space (`majmu-2.445-1`).
- `build_library.py`: 86 s, **59,248 passages** (hanafi 12,611, maliki 14,876, shafii 18,446, hanbali 13,315), the same 8 passages left out for wrong page markers as the local run, 121 cut at a space. Same totals as the local build, so the pinned downloads reproduce.
- `build_index.py`: **1,649 of 1,650 passages embedded**, 2,048 dims, **633 requests in 1,145 s (19 min)**; disk: Qdrant 34 MB, BM25 5.0 MB, cache 47 MB. One passage refused by NVIDIA's content filter (an IslamHouse page that begins with a shamela.ws link).
- `pytest`: **88 passed**.

**Why 633 requests, not the handoff's "about 35":** 12 of the 33 batches (50 passages each) were refused by the content filter and then embedded one passage at a time to find the refused text (51 requests each). Only one passage was refused on its own, so the filter refuses batches that no single passage in them triggers. The local first build on 3 Dec cost the same (568 requests, 17 min, see "Rebuild" above). About 35 requests is the cost only when the cache already holds these texts. Recorded for step 6: a provider whose filter refuses whole batches of fiqh text makes a fresh library index (1,185 batches) far more expensive than its batch count suggests.

**Found in the SessionStart setup script** (not changed; proposed to the developer):
- **It never acts in a cloud session.** It runs only when `git branch --show-current` is exactly `spike/fiqh-rag`, but a cloud session works on its own branch with a suffix (this one: `spike/fiqh-rag-5gx4qx`). Proposed: accept the `spike/fiqh-rag` prefix.
- **The cache restore can be skipped for good.** It restores only when `.cache/nv.sqlite` does not exist, but any run that opens the cache creates an empty one (here, the first `pytest` made a 12 KB file). Proposed: restore when the file is missing or empty of entries, and add `set -o pipefail` to the download.
- Both build steps together take about 1 min 45 s, well inside the hook's 600 s timeout.

**Environment notes:** `rtk` is not installed in the cloud container, so commands run without the prefix. Railway's token here is a workspace token (`rlwy_wksp_…`); it reaches both projects through Railway's API, while the CLI's `whoami` and `list` fail with it because they ask for a user. R2 key: reads the `quran` bucket; listing all buckets is denied.

## Step 6 research: paid providers, prices, speed (4 Dec 2026, web only, no API runs)

**What:** candidates for the grader, the window picker and the embedding model, with price, speed, hosting and Arabic evidence; written to the notes as §3.6.1 (table, proposal of what to measure first, sources). **Method:** *Ours*, research before measuring (project rule): three web-research agents collected leads; every number kept in the notes was then re-read from a primary or machine-readable source (OpenRouter's public model and per-provider endpoint API for prices; Artificial Analysis provider pages for speed; DeepInfra, Voyage, Google, OpenAI pages; the NVIDIA model card on Hugging Face; HELM Arabic Enterprise; QIMMA).

**Result:**
- **The same grader model is sold by paid hosts** (Nemotron 3 Ultra 550B: DeepInfra, CoreWeave, Fireworks, Baseten), with 2.7–3.8 s to the first answer token on Artificial Analysis versus 10–60 s per call on our free tier. It already meets the bar on our labels, so only time and cost would change.
- **Fastest alternative:** gpt-oss-120b on Cerebras (1.56 s to first answer token). **Cheapest:** DeepSeek V4 Flash or gpt-oss-120b on DeepInfra (about $0.001 of grader per answer). **Claude Haiku 5.5:** $0.10 / $0.50, thinking can be off, forced tool calls allowed.
- **Our embedding model is now open weights** (`nvidia/Nemotron-3.5-Embed-1B-BF16`, released 2 Dec 2026, OpenMDW-1.1 licence, commercial use allowed, Matryoshka down to 512 dims): it can be self-hosted without changing search results.
- Embedding the library once costs well under $10 for every hosted candidate (45M tokens × $0.01–0.15 per 1M); voyage-4 is free within its first 200M tokens.
- **Arabic evidence is thin:** no public benchmark covers classical fiqh; HELM Arabic and QIMMA test few of these exact models; a 2026 benchmark finds tool calls 5–10% less accurate in Arabic. Our own label files remain the test.

**What was fixed during the research:** the agents could not open pages with their fetch tool and worked from search snippets, which disagreed (e.g. three different prices for one model). Every figure was re-read from the source with plain HTTP from the container; one claim (a paper said to find gpt-oss-20b weak at Arabic tool calls) did not match the paper's abstract and was replaced with what the abstract says.

## Step 6 measuring plan (4 Dec 2026, written, no runs)

**What:** how each step-6 candidate is scored and timed, written to the notes as §3.6.2. **Method:** *Ours*, from the project's evaluation rules (developer labels as ground truth, held-out never tuned on, 100% / 100% bar for the grader) and the code as it stands (`eval_grader.py`, `run_eval.py`, `ask.py`, `nv.py`).

**Result:** grader scored on both label files with the 100% / 100% bar; picker and embedding scored on whole answers and search metrics against a baseline; time measured only on real API calls (the disk cache would otherwise hide latency), per call p50 / p95 and per answer (to the first section and to the last). Order: B0 baseline → G1–G4 graders → P1–P3 pickers → E1–E3 embeddings → T time per answer, one run then report.

**Found while writing it:**
- `nv.chat()` reaches only NVIDIA, so any paid provider needs a small adapter through the same limiter and cache (proposed, not built).
- The cache returns repeated inputs in about 0 s, so timings from cached runs would be wrong; per-call timing must mark cache hits.
- The answer-level numbers last recorded (dev 18/20, held-out 44/48) predate the answer-word ruler, so a baseline run (B0) comes first.

**Waiting for the developer:** which candidates, which key to buy, approval to build the adapter.

## Decision: embedding model (4 Dec 2026)

**Developer:** use the free embedding model for now. `nvidia/nemotron-3.5-embed-1b` (2,048 dims, NVIDIA free tier) stays for search and window ranking; the paid embedding candidates in notes §3.6.1 are not measured for now (E1–E3 dropped from the step-6 order). Recorded in notes §2. This unblocks embedding library batch 1 (checklist), which is an API run and waits for the developer's go.

## Embedding: split a refused batch in halves (4 Dec 2026)

**What:** when NVIDIA's content filter refuses a batch, `CachedEmbeddings` now splits it in halves (recursively) instead of sending every text alone. **Why:** the cloud index build cost 633 requests for 1,650 passages because 12 of 33 batches were refused and each was retried text by text (51 requests), yet only one text was refused on its own: most refusals are of the batch as a whole. At that rate the library (1,185 batches) would have cost about 22,500 requests (about 11 hours). **Method:** *Ours*, general practice for isolating a failing input by halving (delta debugging, Zeller and Hildebrandt 2002); no embedding provider documents a method for refused batches (searched 4 Dec 2026).

**Result:** a batch refused only as a whole now costs 3 requests (was 51); one refused text among 50 costs at most 13 (1 + 2 per halving). Texts are never changed: only their grouping into requests differs, and each text still gets its own vector. A refused text is still remembered, counted and listed, never silently dropped; an outage is still never remembered as a refusal. Estimated library cost: about 2,000–2,500 requests (about 1–1.2 hours) if refusals look like the spike's, at most about 6,300 if every refused batch hides one refused text.

**Tests** (`tests/test_cached_embeddings.py`, fake client, no API): the refused text is found in its place with order kept and 9 requests for 16 texts (one by one: 17); a batch refused only as a whole costs 3 requests and marks nothing refused; every text reaches the API byte for byte (tashkeel and a trailing space kept). **91 tests pass.**

**Fixed while building:** the first version sent a refused one-text half twice (once in the split, again in the one-text fallback); the test's request count caught it, and one-text halves now go straight to the fallback.

**Checked (developer's go, 2 requests):** is a passage's vector the same alone as inside a batch? Two passages embedded inside a whole (unrefused) batch in the cloud index build (`mudawwana-1.171-1`, `mudawwana-1.172-1`) were embedded again alone, through the limiter, without the cache: **identical, bit for bit** (cosine 1.000000000, largest difference 0). How passages are grouped into requests does not change their vectors on this model.

## Library batch 1: embedding run (4 Dec 2026, started)

**What:** `build_index.py --library` (new option): embeds `data/library/passages.jsonl` (59,248 passages) with the free NVIDIA model and writes its own BM25 and Qdrant indexes under `data/library/` (git-ignored), so the spike index the evaluations use stays as it is. Paths in `core/config.py` (`LIBRARY_*`). 91 tests pass. **Method:** *Tooling*, the same embedding path as the spike (`CachedEmbeddings`, shared limiter and cache, refused batches split in halves). Developer's go: 4 Dec 2026.

**Result:** **59,248 of 59,248 passages embedded**, none refused, 2,048 dims; **2,184 requests in 4,185 s (70 min)** at 35 a minute (estimate was 2,000–2,500). Splitting refused batches in halves is what made this fit: text by text, the same refusals would have cost several times more. Disk: Qdrant 1.2 GB, BM25 134 MB, the cache now 1.7 GB (only in this cloud container: lost if the container is reclaimed). Spike index unchanged.

**Found:** Qdrant's local (folder) mode warns above 20,000 points ("not recommended… consider Qdrant in Docker or Qdrant Cloud"). Searching the library from the folder may be slow; measured when search is re-run on the library. For production this supports the hosting proposal already in the handoff (a Qdrant server on Railway).

## Library batch 1: search re-measured (4 Dec 2026)

**What:** a library switch for search. `core/config.py` `index_paths(library)` returns the passages file and both index paths, used by `build_index.py --library` and `HybridSearch.open(library)`, so building and searching can never point at different builds. `run_eval.py --library` searches the library and prints which index it used. **Method:** *Tooling*; the ruler is unchanged (answer words where a label has them, else volume and page, `core/ranking_metrics.py`), so the library's different chunking does not change what counts as found. Tests (`tests/test_index_paths.py`): the default is the spike index; the library paths are their own and share none with the spike; search opens exactly the paths it is asked for. **94 tests pass.**

**Result** (`uv run python run_eval.py --library --set …`, 17 requests in total: the question vectors not cached yet in this container):

| | spike index (baseline) | library, whole madhhab | library, labelled book only (like for like) |
|---|---|---|---|
| dev @5 hit / recall / precision / MRR | 95 / 81 / 41 / 0.77 | **65 / 38 / 22 / 0.37** | 90 / 79 / 40 / 0.76 |
| held-out @5 | 98 / 78 / 43 / 0.87 | **79 / 42 / 26 / 0.50** | 96 / 72 / 40 / 0.88 |
| held-out strict @5 | 98 / 81 / 37 / 0.86 | **82 / 51 / 24 / 0.50** | 98 / 77 / 35 / 0.87 |
| search time p50 (max) | 26 ms | about 900 ms (3.6–4.1 s) | |

@10, whole madhhab: dev 75 / 55 / 16 / 0.38; held-out 85 / 58 / 19 / 0.50; strict 89 / 68 / 17 / 0.51.

**Cause of the drop, as measured (not fixed):**
- **Labels cover 4 of the library's 20 books.** The labels name pages in the spike books only (بدائع الصنائع، المدونة، المجموع، المغني); the library has five books per madhhab. On average 64–68% of each madhhab's top 5 now come from the 16 unlabelled books, and every such passage counts as wrong whether or not it answers the question. Maliki is hit hardest (7 of 12 held-out misses, 2 of 5 dev): المدونة is one of five Maliki books, and its top results are from الذخيرة and مواهب الجليل. Whether those passages answer the questions is a fiqh judgement and was not made here.
- **Like for like, the larger index costs a few points.** Searching only the labelled book inside the library (its whole text now, not only the spike chapters) gives 90 / 96 / 98% hit rate @5, against 95 / 98 / 98% on the spike index; MRR is about the same. The rest of the drop is the unlabelled books.
- These library numbers therefore undercount, and they are reported as measured. The labels were not changed. Fair whole-madhhab numbers need labels for the other 16 books: Opus drafts, the developer confirms (checklist).

**Speed:** search went from 26 ms to about 900 ms at p50 (max 4.1 s) on 59,248 points in Qdrant's local folder mode, which warns above 20,000 points. The cause is not split out yet: the local mode's search and the per-query BM25 label mask (a Python pass over every passage) are the two suspects. Each branch searches once, so this adds roughly a second per answer if the five searches overlap and up to about 5 s if the local client serialises them (not measured), not minutes; it is measured again before production (checklist).

**Not run:** the grader against the library (about 90 slow requests on the free 550B): waiting for the developer's go.

## Library batch 1: the grader re-measured (4 Dec 2026)

**What:** `eval_grader.py --library` finds each labelled quote, and the neighbouring sentence shown with it, in the library's passages instead of the spike's. The quotes and labels are unchanged; only the passage around each quote can differ, because the library cuts whole books. **Developer's go:** 4 Dec 2026 ("go for grader then labels").

**Result, dev** (`uv run python eval_grader.py --thinking --context 1 --library`, 550B, 32 API requests):

| dev labels | spike index (3 Dec) | library |
|---|---|---|
| right quotes kept | 52/55 (95%) | **53/56 (95%)** |
| wrong quotes removed | 9/9 (100%) | **6/6 (100%)** |
| right quotes removed | g02, g57, g58 | g42, g49, g57 |
| not testable | 0 | 3 (g19, g62, g64, all FAIL) |

- The grader holds on library context: the same share kept, every testable wrong quote removed. Which right quotes it drops moved (g02 and g58 now kept; g42 and g49 now removed); g57 is removed both times. The 32 requests are the sections whose shown context changed; the rest came from the cache.
- 56 right quotes now, not 55: the dev label file holds 65 quotes (56 PASS, 9 FAIL); the 3 Dec score was recorded on 64.
- **Found: library batch 1 has no fatwas.** g19 and g64 are IslamHouse fatwa quotes (`ih`), and the library has 0 fatwa passages (the spike has 54), so they cannot be found; g62 (المغني) falls across a passage boundary in the library's cut. On held-out, all 11 untestable quotes are fatwas. In the pipeline the fatwas branch would have nothing to search: checklist item added.

**Result, held-out** (`uv run python eval_grader.py --thinking --context 1 --library --labels heldout_grader_labels.json`, 47 API requests):

| held-out labels | spike index (3 Dec, final) | library |
|---|---|---|
| right quotes kept | 77/77 (100%) | **75/77 (97%)**: g75, g87 removed |
| wrong quotes removed | 35/35 (100%) | **19/24 (79%)**: g04, g34, g53, g79, g82 kept |
| not testable | 0 | 11 (all fatwa quotes, all FAIL) |

**Cause, checked in code (no API): not the library.** For all 7 quotes whose verdict changed, the text the grader was shown (question plus quote with one neighbour, built by `core/context.py`) is **identical** in the spike and the library passages; only 6 of the 47 sections differ at all, and those are other quotes. The prompt holds nothing else. All 47 sections were sent fresh (47 requests): this container's cache does not hold the 3 Dec replies. So this is the first fresh repeat of the 550B grader on identical inputs, and **7 of 101 verdicts changed** at `temperature=0` with thinking on (the dev run also moved 4 right-quote verdicts, some with changed context). Three of the five wrong quotes now kept (g53, g79, g82) are the ones the developer set to FAIL on 3 Dec after the ambiguous button: borderline quotes.

**What it means:** the 3 Dec "100% / 100% on held-out" was one run, scored from its cache; a fresh run of the same model on the same text scores 97% / 79%. The grader is not yet repeatable enough to switch on (the bar is 100% / 100%), and every grader score from now on needs more than one fresh run. A cached rerun proves nothing about repeatability (lesson of 3 Dec, now measured). Nothing was tuned; the labels were not touched.

**Fatwas added to the library (developer's go, 4 Dec 2026).** They were left out by the plan, not by a decision: library batch 1 was planned as 20 OpenITI books, and `build_library.py` called only the OpenITI loader. It now appends the IslamHouse fatwas after the books: 59,302 passages; all 59,248 book rows byte-identical to before, and the 54 fatwa passages identical to the spike's. Passage tests on the library build: 9 pass; 94 in all. `build_index.py --library`: **0 requests** (all from the cache), 220 s, 59,301/59,302 vectors: the one left out is the fatwa NVIDIA has refused since step 2 («فتوى في تحريم التعليم المختلط»), as in the spike index; BM25 still finds it.

**Grader with the fatwas** (same command, 9 requests: only the fatwa sections were new; the rest from today's cache): dev **53/56 kept, 8/8 removed**, 1 not testable (g62, المغني across a passage boundary); held-out **75/77 kept, 30/35 removed**, 0 not testable. Every fatwa quote (all FAIL) was removed; the 5 wrong quotes kept and 2 right removed are the same as above.

**Decision (developer, 4 Dec 2026): the library labels may be made with the web.** The Opus readers may search reputable Sunni sources to learn each madhhab's position before judging; a pick must still be one of our candidates, judged on its own text, with its quotation checked letter for letter. Each card lists the pages used (`web_sources`). Brief: `spikes/fiqh-rag/library-picks/BRIEF.md`. This is for ground truth only; the assistant itself still never searches the web.

**Fixed: LangSmith traces from the cloud session.** The installed langsmith rejects `LANGSMITH_AGENT_ENVIRONMENT=cloud` (accepted: local, development, staging, production), so cloud runs were not traced (the runs themselves were unaffected). Set to `development` in the cloud environment (developer, 4 Dec 2026); it applies from the next session start, and is set per command until then.

## Library labels: pooled, readers running (4 Dec 2026)

**What:** ground truth for the 16 library books no label covers, so whole-library search scores stop undercounting. **Method:** the held-out set's method (TREC-style pooling, every candidate read in full by an Opus judge under the developer's rubric), with the developer's addition of the web as a guide (above). Pool (`draft_library_labels.py`, 0 API requests): per question and madhhab, only from the madhhab's unlabelled books: the hybrid search's top 10 (so @10 is fully judged), vector-only top 5, BM25-only top 5, and the held-out word pattern top 5 (held-out only: patterns were written before any search ran; none are written for the dev questions now, after seeing results). `pool()` in `draft_heldout.py` takes an optional depth (default unchanged).

**Result of the pool:** 68 cards (17 questions × 4 madhhabs), 894 candidates, 691 distinct passages (`library_labels.draft.json`; the passages as they were when labelled in `library-picks/passages-at-labelling.jsonl`, so labels never depend on a later re-cut). By method: hybrid 680, vector 340, BM25 340, pattern 236.

**Readers:** 17 Opus readers (model set explicitly), one per question, reading about 50 candidates each in full; brief in `library-picks/BRIEF.md`. Each checks its own file with `library-picks/check_picks.py` (stdlib only: every pick is a candidate on its card, `none` agrees with the picks, every pick has a «quotation» of 25+ characters, every quotation is in its passage letter for letter); `build_library_labels.py` runs the same check, then writes `evalset.library.json` and `heldout.library.json`: the original sets plus the readers' picks. **The original label files are not changed.** Whether the readers' labels count as ground truth is the developer's decision.

**Readers finished (4 Dec 2026).** All 17 files pass `check_picks.py`. **Found while they ran: a fault in how they were launched.** The readers shared one scratchpad folder, and some saved cards under generic names (`hanafi.txt`, `hanbali.txt`, `hanb.txt`, `hb.txt`, `b1.txt`, `b2.txt`); one reader (h01) saw its file overwritten by another reader's card mid-read and re-read from its own folder. The picks check catches a pick taken from the wrong card, but not a candidate a reader never read. The eight readers whose cards had no card-named copy (d03, d04, d05, h04, h05, h07, h08, h12) were asked to confirm: each re-printed its cards and compared ids (h07 and h12 byte for byte); all eight had read their own cards; none changed. **Next time:** each reader gets its own folder, named in its brief.

**Built:** `uv run python build_library_labels.py` (0 API requests): 68 cards, **448 library pages added** (81 unsure, 6 found by reading next to a candidate), every pick a candidate and every quotation in its passage letter for letter. Expected pages per question × madhhab now: median 9.5 (dev) and 10 (held-out), from 3 to 17. The readers flagged their borderline calls for the developer (e.g. tayammum definitions that name turab, side cases that state the ruling in passing); all such picks are marked unsure, so `--strict` leaves them out.

**Library search against the library labels** (`uv run python run_eval.py --library --set …`, 0 API requests):

| @5 | hit rate | recall | precision | MRR |
|---|---|---|---|---|
| dev (5 questions, 20 cells) | **100%** | 45% | 71% | 0.93 |
| held-out (12, 48 cells) | **100%** | 41% | 76% | 0.93 |
| held-out strict | **100%** | 45% | 67% | 0.84 |

@10: dev 100 / 67 / 57 / 0.93; held-out 100 / 67 / 64 / 0.93; strict 100 / 70 / 54 / 0.84. Search time p50 about 750 ms. Every madhhab now has an answer in its top 5 for every question (Maliki laughter in prayer, «none» in المدونة, is answered by the other Maliki books).

**How to read it:**
- Against the old labels (one book per madhhab) the same search scored 65% / 79% hit rate: the drop was the unjudged books, as measured this morning, not the search.
- **Recall is capped, not worse:** with about 10 right pages per cell, 5 results can find at most about half; recall@5 is no longer comparable with the spike's (1–3 pages per cell). Hit rate, precision and MRR are the comparable measures.
- **Pooling flatters our search:** the hybrid search's own top 10 was in the pool, so every passage it returns was judged, while passages no method surfaced were not (6 were found by reading). Same caveat as the held-out set; it is standard TREC practice, not a fix.
- These are Opus labels, web-guided, not reviewed by the developer: whether they count is the developer's decision (checklist).

## Library search speed: where the time goes (5 Dec 2026)

**What:** each part of one hybrid search timed separately on the library index (59,302 passages), for the 17 dev and held-out questions × 4 madhhabs = 68 searches (scratch script; the question vectors come from the cache, 0 API requests). **Method:** *Tooling*, `time.perf_counter` around each step of `HybridSearch.search`.

| Part | p50 | p95 | max |
|---|---|---|---|
| Qdrant vector search, local folder mode, madhhab filter | **779 ms** | 862 ms | 1,056 ms |
| BM25 label mask (Python pass over every passage) | 15.5 ms | 23 ms | 30 ms |
| BM25 search | 2.5 ms | 3.1 ms | 6 ms |
| question vector (cache) | 0.4 ms | 170 ms | 231 ms |
| RRF merge | 0.0 ms | 0.1 ms | 0.1 ms |
| **total** | **805 ms** | 971 ms | 1,307 ms |

**Result:** the vector search is 97% of the time. Qdrant's local mode keeps no index: it compares the question with every stored vector of the madhhab (it warns above 20,000 points for this reason). The BM25 mask suspected yesterday is 2%: not worth changing. The question-vector p95 is the first read of each question from the 1.7 GB cache file (later reads are 0.4 ms).

**What it means for an answer:** the five branches share one lock around index searches (`core/serial.py`, for thread safety), so their vector searches run one after another: about 4 s of search per answer on the library, before any model call. Not minutes, but the largest fixed cost. The standard fix is the one the handoff already proposes for production, a Qdrant server, whose HNSW index searches in milliseconds at this size (Qdrant docs: local mode "is not recommended for collections with more than 20,000 points"). Nothing changed in the spike; checklist item added.

## Full answers on the library: dev (5 Dec 2026)

**What:** the whole pipeline as it stands (hybrid search K=5, sentence windows, picker, quote check, the 550B grader on, summary off) on library batch 1, for the 5 dev questions. `ask.py --library` (new option, the same `index_paths` switch as search). **Developer's go:** 5 Dec 2026. Command: `uv run python ask.py --all --library --set evalset.library.json` (**86 API requests, 267 s**).

| Dev, grader on | spike index (3 Dec) | library (5 Dec) |
|---|---|---|
| Quotes shown | 26 | **40** (40/40 pass the letter-for-letter check) |
| Removed by the grader | 13 | 7 (3 of them fatwa quotes) |
| Madhhab sections answered | 17/20 (3 fallbacks) | **20/20** (0 fallbacks) |
| Sections quoting a labelled page | 16/20 | **20/20** (against `evalset.library.json`) |
| Fatwas shown | none | none (4 fatwa windows refused by the content filter) |
| Time, 5 questions | 237 s | 267 s (about 53 s per question) |

- **Books quoted:** 13 of the 20: المجموع 11, المغني 6, بدائع الصنائع, المبسوط, الذخيرة, مواهب الجليل and حاشية الدسوقي 3 each, الكافي and البحر الرائق 2, روضة الطالبين, رد المحتار, النوادر and المدونة 1 each. Shafi'i sections quote المجموع almost only (11 of 12).
- **Weak boundaries rose to 8** (quotes that start or end at a line break, not punctuation; 3 on the spike): some library books have less punctuation (المبسوط: 19.8% weak units at build time). The quotes are still exact text; they are marked, as the rule says.
- **8 quotes over the per-section limit** were not shown (Shafi'i and Hanbali sleep, 4 each).
- **How to read "20/20":** a labelled page now includes the Opus readers' library labels (not yet accepted by the developer), with about 10 right pages per section instead of 1–3, so a section is far likelier to hit one. It says every section quoted a page a reader judged to answer; it is not a check of every quote. The grader is the 550B whose verdicts vary run to run (4 Dec).
- **Time:** about 53 s per question, most of it the grader's thinking calls (the five branches run in parallel; search adds about 4 s, measured above). Within "not minutes", but long; step 6 measures faster graders.

## Full answers on the library: held-out (5 Dec 2026)

**What:** the same pipeline as the dev run above, on the 12 held-out questions (never tuned on). **Developer's go:** 5 Dec 2026. Command: `uv run python ask.py --all --library --set heldout.library.json` (**183 API requests, 506 s**, about 42 s per question).

| Held-out | spike index, grader off (3 Dec, after the line-break rule) | library, grader on (5 Dec) |
|---|---|---|
| Quotes shown | 112 (112/112 exact) | **92** (92/92 exact) |
| Removed by the grader | – | 22 (incl. every fatwa quote) |
| Madhhab sections answered | 47/48 | **44/48** (4 fallbacks) |
| Sections quoting a labelled page | 44/48 | **43/48** (against `heldout.library.json`) |
| Fatwas shown | (all 11 fatwa quotes labelled FAIL by the readers) | none |

- **Not the same setup:** no held-out run with the grader on exists for the spike index, so this table mixes two changes (library and grader). The four fallbacks are the grader at work (it removed every quote the section had): Shafi'i wiping the head, Maliki wiping on khuffs, Hanbali vomit, Maliki laughter in prayer. One section quotes a page no reader labelled: Shafi'i vomit. A fallback shows «لم نجد نصًا صريحًا» and the nearest pages, never a wrong answer.
- **Books quoted:** 19 of the 20 (all but one Shafi'i book); مواهب الجليل 12, المجموع 11, المغني 10. Held-out spreads across the library far more than dev did.
- **Weak boundaries 14, over the per-section limit 22, 6 fatwa windows refused by the content filter.**
- **Same caveats as dev:** the labels include the Opus readers' library labels (not yet accepted by the developer); the 550B grader varies run to run.

## Clipped context and weak boundaries: measured (5 Dec 2026)

**Developer's question:** when a quote sits at the edge of its passage, or ends at a line break, should we take the sentence from the neighbouring passage? **Method:** ours, local, no API: for every quote the two runs above showed, does the shown block (quote plus one context sentence each side) reach its passage's start or end, and does the same section (same heading) go on in the next or previous passage? For weak quotes, how far after the quote is the next . ؟ ! (searching into the next passage of the section)? Script kept in the scratchpad for now.

| | dev (40 quotes) | held-out (92 quotes) |
|---|---|---|
| Block reaches the passage start | 13 | 33 |
| Block reaches the passage end | 12 | 20 |
| Either edge (context clipped on that side) | **24 (60%)** | **50 (54%)** |
| …and the section continues there | 24 of 24 | 50 of 50 |
| Weak quotes | 8 | 14 |
| …next . ؟ ! within 500 chars | 3 | 2 |
| …none found even in the next passage | 2 (both المجموع) | 6 (all المجموع) |

- **Context is clipped for over half the quotes**, because `core/context.py` stops at the passage's ends. The library's consecutive passages of a section join exactly (58,156 of 58,163 pairs contiguous, no overlap), so continuing into the neighbour gives exact source text.
- **Weak boundaries are a different problem:** the source has no full stop for a long stretch (punctuation per 1,000 characters: الذخيرة 0.20 «.», المبسوط 1.64, المجموع 1.66, against 3+ in better-punctuated books). Extending to the next full stop fixes a few; most need hundreds or thousands of characters, and المجموع's often none. Those stay marked weak.
- **Next:** research sentence-window / auto-merging / neighbouring-chunk expansion (sources first), then build one rule for every source: cross into the neighbouring passage of the same section, never across a heading, with a cap; exact slices only, tested. Re-measure locally, then one dev run on the developer's go.

## Library labels accepted for now (5 Dec 2026)

**Developer, 5 Dec 2026:** "accept opus for now, add it as todo later somewhere other agents can pick from." The Opus readers' library labels (`evalset.library.json`, `heldout.library.json`; brief `library-picks/BRIEF.md`) are ground truth for library scores until the developer reviews them. The review is an open checklist item (top of this log) and an open decision (onboarding §11), so any agent can prepare it. The source sets `evalset.json` and `heldout.json` are unchanged.

## Neighbouring-passage context: research (5 Dec 2026)

**Question (developer):** a quote at the edge of its passage gets no context sentence on that side (54–60% of quotes, measured above). Should we take the sentence from the neighbouring passage?

**What the RAG community does (sources):**
- **Elastic, "Fetch surrounding chunks" (2024)** (https://www.elastic.co/search-labs/blog/advanced-chunking-fetch-surrounding-chunks): chunks are numbered within each chapter; a hit brings its neighbours n−1 and n+1 "for that chapter"; at a chapter edge it takes two on the other side (n−2 or n+2). Never crosses a chapter. No measured result.
- **LlamaIndex `PrevNextNodePostprocessor`** (https://developers.llamaindex.ai/python/framework-api-reference/postprocessor/prev_next/): fetches neighbouring nodes by their stored prev/next links after retrieval, `num_nodes` default 1, mode previous / next / both; a node is included once (keyed by id). Beta, no measured result.
- **Sentence-window retrieval** (DeepLearning.AI, "Building and Evaluating Advanced RAG", https://learn.deeplearning.ai/courses/building-evaluating-advanced-rag/lesson/k3gmx/sentence-window-retrieval): what we already use; the window is tuned by starting at 1 and increasing it while measuring answer quality and cost.
- **Small-to-big / parent document** (LangChain `ParentDocumentRetriever`, https://python.langchain.com/docs/how_to/parent_document_retriever): search small units, return the larger parent they belong to.
- **Relevant Segment Extraction** (dsRAG, https://github.com/D-Star-AI/dsRAG; practitioner write-up https://machinelearningplus.com/gen-ai/relevant-segment-extraction-rse-building-better-context-by-assembling-contiguous-chunks-for-better-rag-performance/): relevant chunks cluster in a document, so contiguous chunks are joined into one segment within one document, capped by a maximum segment length and a maximum total. dsRAG reports on its KITE benchmark (GPT-4o graded 0–10): top-k 4.72 → RSE 6.73.
- **Auto-merging vs sentence window:** one head-to-head, on medical records QA (arXiv 2503.17933): auto-merging 79.5, sentence window 74.5, BM25 68.0. One domain only.
- **Against fixed expansion** (SCAR, a 2026 arXiv paper seen only in a search summary; paper and numbers not yet verified): fixed neighbours are token-inefficient; expanding by relevance cut context tokens 27%. A reason for a cap, not a source we rely on.

**What they agree on:** expand by position, not by a new search; stay inside the structural unit (chapter, section, document); include a unit once and merge touching expansions; cap the length; measure the window size rather than assume it.

**Fit to our rules:** our expansion runs after the grader (`add_context` in `core/branch_graph.py`), by code, with no model call, and every widened block goes through the letter-for-letter check again. So it costs no API request and cannot change which quotes are kept; it only changes what context is shown around them.

**Plan (to build, nothing changed yet):**
1. **Count the window in sentences across the passage edge.** `core/context.py` builds its sentence units from the quote's passage joined with the previous and next passages *of the same section* (same `raw_file` and `raw_start`, contiguous offsets; 58,156 of 58,163 neighbouring pairs in the library are). `CONTEXT_SENTENCES` stays 1: the same window, no longer cut at an artificial edge. This is Elastic's chapter-scoped neighbours and LlamaIndex's prev/next, at our sentence level.
2. **Never cross a heading** (a new section), a different book, or a fatwa (each fatwa passage stays as it is). At a section edge the window is clipped, as today.
3. **Exact text:** a widened block is a slice of the joined section text and is checked against it letter for letter; tests prove the slice equals the source and that nothing crosses a section.
4. **Citation:** a block that runs into the next passage can start or end on another page; it cites the page range (start of the first passage to end of the last), so a reader finds every word on the printed pages named.
5. **Cap:** one rule for every source: a context sentence longer than a fixed number of characters is not added (a weak unit in an unpunctuated stretch can be over 1,000 characters). The number is set from the distribution of unit lengths across all library books, not from any question, and re-checked on held-out.
6. **Weak boundaries:** not fixed by this step. Extending to the next full stop helps only a few (3 of 8 dev, 2 of 14 held-out within 500 characters; المجموع often has none). Those quotes stay marked weak; that mark is honest.
7. **Measure:** locally first (0 requests): how many clipped blocks are fixed, how long blocks get, page ranges; then one dev run on the developer's go.

## Weak boundaries: where they come from, and what others do (5 Dec 2026)

**Developer's question:** is the weak boundary our fault, from how we make passages? What could fix it from the start? And what do Anthropic and other providers do with such text? Research and local measurement only (0 requests); nothing built.

**Where they come from (measured on library batch 1, `sentence_units` per book):** a unit is weak when it ends at a line break with no . ؟ ! before it. Our line breaks come from OpenITI's `# ` lines, which `core/markup.py` reads as paragraphs. Three causes, two of them ours:

| Book (worst first) | weak units | median line (chars) | line breaks with no punctuation before | cause |
|---|---|---|---|---|
| الذخيرة | 39.2% | 348 | 96.4% | the source is barely punctuated (0.20 «.» per 1,000 chars) |
| المجموع شرح المهذب | 35.6% | **113** | 45.6% | `# ` lines are **printed lines**, not paragraphs: breaks fall mid-sentence, even mid-name («وسليمان\nابن يسار»); the edition marks new statements with «*» (0.91 per 1,000 chars), which we ignore |
| حاشية الدسوقي | 22.9% | 263 | 41.7% | **page layout plus leftover markup**: each printed page has the base text on top (`<span class="matn">`), a rule (`matn-hr`), then the commentary; a commentary sentence running onto the next page is interrupted by that page's base text («…والأظهر\n</span><span class="matn-hr">…»). The span tags are still in our text (bug above) |
| المبسوط | 19.8% | 415 | 46.1% | mixed: some breaks inside a hadith («صلوات الله عليه\nفأمرني») |
| نهاية المحتاج, رد المحتار | 13.8%, 3.3% | 190, 203 | ~45% | same matn / commentary layout as الدسوقي |
| المغني, الكافي, كشاف القناع, … | ≤0.3% | | ≤20% | well punctuated: nearly no weak units |

So: **partly ours.** (1) We treat every `# ` line as a paragraph, but in some editions it is a printed line. (2) We leave the base-text/commentary markup in the text and ignore the edition's own statement markers. (3) Only الذخيرة's weakness is mostly the source itself.

**What providers do (sources):**
- **Anthropic Citations API** (https://platform.claude.com/docs/en/build-with-claude/citations): plain-text documents are "automatically chunked into sentences" for citation; for content where that does not fit, a *custom content document* lets you give your own blocks, and "no additional chunking is done": the cited unit is exactly your block. The quoted text is returned from the source, never generated. This is our design already (our own units, code-checked quotes); it says the unit definition is the integrator's job.
- **Anthropic Contextual Retrieval** (https://www.anthropic.com/engineering/contextual-retrieval): a model writes 50–100 tokens of context for each chunk, prepended **for embedding and BM25 only**; top-20 retrieval failures 5.7% → 2.9% (with reranking 1.9%). It fixes *finding* a chunk that lacks context, not where a shown quote starts or ends; for us the generated context would be religious-adjacent text, so it needs the developer's decision even if never shown (non-negotiable #6).
- **OpenAI file search** (defaults reported in OpenAI's community forum and SDK reference): fixed 800-token chunks with 400 tokens of overlap, ignoring sentences; overlap ensures a short sentence is whole in some chunk. It hides the problem from search; it does not give exact sentence-bounded quotes.
- **Google Vertex AI RAG Engine + Document AI layout parser** (https://docs.cloud.google.com/vertex-ai/generative-ai/docs/layout-parser-integration): chunks follow the document's layout, each chunk's text from one layout element (heading, paragraph, list); default 1,024 / 256 overlap. Structure first, which is the direction of option A below.
- **The models themselves** read meaning across unpunctuated text well; the weak mark is about where *we* cut a displayed quote, not about the model's understanding. An LLM can therefore choose an end point if given fine numbered units (our span extractor already does this with sentences; it scored 71% / 77% on the developer's labels, 3 Dec).

**Research on segmenting unpunctuated Arabic:** AraSEG (Findings of EMNLP 2026, arXiv 2606.08025): a genre-diverse Arabic sentence-segmentation corpus and models, built because existing methods lean on punctuation; it names historical texts with little or none. Naqta (https://huggingface.co/MostafaMaroof/Naqta): an MIT-licensed XLM-RoBERTa punctuation-restoration model trained partly on classical books, author-reported macro F1 0.896 on a mixed set, none reported for classical text alone. Neither is validated on fiqh commentaries.

**Options to fix it from the start (for the developer; none built):**
- **A. Read the edition's structure correctly (ours, no model, per source and measured, like `Book.colon_ends`):** (A1) remove the matn/commentary span markup as markup (the bug) and treat `matn-hr` as a hard break that is not a sentence end; (A2) a per-source setting, measured, for editions whose `# ` lines are printed lines (short median line, many breaks without punctuation): such lines join with a space, so a wrapped sentence is not cut; (A3) a per-source list of the edition's own statement markers (المجموع's «*»), measured. Letters never change; only how markup becomes whitespace. Fixes most of المجموع and the commentaries; not الذخيرة.
- **B. A better-punctuated edition** of the worst books where OpenITI or Shamela has one (Shamela permission pending): measure punctuation per version and pick by number. Fixes الذخيرة if such a version exists.
- **C. A boundary model that only returns positions** (AraSEG / Naqta style, inserted characters never kept): units in weak stretches end where the model says. Changes the developer's rule "sentences end only after . ؟ !", needs his decision, a local model (ask first) and a check against labels.
- **D. A model picks the end at query time** over word-numbered units in weak stretches only (like the span extractor): API cost per answer; measured on the developer's labels first.
- **E. Overlap chunking** (OpenAI / Vertex style): helps search and clipped context, not weak quotes; the planned neighbouring-passage window covers the context part better.

**Recommendation:** fix the bug first (A1, needed anyway), then A2 and A3 (ours, deterministic, any source, measured per source), re-measure weak units per book; then B for what remains; C or D only if a measured gap is left.

**Decision (developer, 5 Dec 2026): options A and C.** A reads each edition's structure (ours, no model); C adds a boundary model that returns positions only, so a source added later with little or no punctuation (an unpunctuated book, a transcript) still gets sentence units. This changes the rule "sentences end only after . ؟ !" for weak stretches only: where the source has punctuation, it still decides; inside a stretch the rule now marks weak, the model's positions are used and marked as model boundaries. Letters are never added or changed; any punctuation the model writes is thrown away, only its positions are kept. Order: A first (the bug is needed anyway, and C should be measured on text A has cleaned), then C, measured before it is switched on.

## Option C: a free sentence-boundary model, researched (5 Dec 2026)

**Developer, 5 Dec 2026:** the model must be free (like the NVIDIA model we use); it is only for preparation (run once when a source is added, never per question). Research only; nothing downloaded or run.

**How much text it must cover:** 20.6 M characters of library batch 1 sit in weak units (13.7% of book text, 59,380 units; measured locally on the pre-A1 passages). Through an LLM on the free NVIDIA tier at about 2,000 characters a request that is about 10,300 requests, about 5 hours at 35 a minute, and it grows with every book; a small local model does it once on CPU at no cost.

**The evidence: AraSEG** (Elkholy, Elmadani, Habash, Alhafni, Findings of EMNLP 2026, arXiv 2606.08025; code MIT, https://github.com/mbzuai-nlp/araseg; data CC BY-SA 4.0; models on Hugging Face, collection `MBZUAI/arabic-sentence-segmentation`: `sentseg-camelbert-NoPnx-PA`, `-NoPnx-NP`, `-PA`, `-NP`). A manually annotated Arabic sentence-segmentation benchmark over 8 genres, including Religion (Quran, the first 75 hadith of al-Bukhari, Bible), tested with and without punctuation and paragraph breaks. Test-set F1 (Table 14), "no punctuation, paragraphs kept" (our weak stretches):

| System | All genres | Religion |
|---|---|---|
| CAMeLBERT fine-tuned (≈110 M parameters, MIT base) | **88.4** | **83.7** |
| Dependency parser (flat) | 82.8 | 75.2 |
| Gemini-3.1-Pro (best LLM) | 79.6 | 83.0 |
| GPT-5.5 (dev set) | 76.4 | – |
| SaT / wtpsplit (MIT, multilingual) | 63.7 | 39.5 |
| NLTK, spaCy, PySBD (punctuation-based) | 45.2 (paragraph ends only) | – |

- Small fine-tuned encoders beat every LLM; LLMs "under-segment" (high precision, low recall) and must regenerate the text, which is then aligned back.
- **Religion is the genre that transfers worst** (−17 to −39 F1 when left out of training): in-domain training data matters, and fiqh is not in AraSEG.
- AraSEG is Modern Standard Arabic only, and its sentences follow the CAMeL Treebank (split first at , . ; ? ! : then corrected by hand; 11.7 words on average): smaller units than ours, which end only at . ؟ !.

**Other free candidates:** Naqta (Apache-2.0, 0.6 B, XLM-R; punctuation restoration, trained partly on classical books, no sentence-boundary score); 1-800-BAD-CODE xlm-roberta punctuator (Apache-2.0, 47 languages, Arabic scored only on news with gold punctuation, says "unlikely to be of production quality"); hadith-segmentation-bert (MIT; sanad/matn tagging, not sentences). The NVIDIA free catalogue (checked 5 Dec) shows no Qwen LLM (the strongest open LLMs in AraSEG) and no Arabic-specific model; our Nemotron models are untested on this task.

**Options for C (all free):**
- **C1. AraSEG's `sentseg-camelbert-NoPnx-PA` as is**, on CPU in the cloud container, only inside weak stretches. Best measured free model; MSA-trained and with smaller units than ours, so measured on our books first.
- **C2. Fine-tune it on our own well-punctuated fiqh books (recommended).** المغني, كشاف القناع, الكافي, الإنصاف and others have ≤0.3% weak units: their real . ؟ ! give free, in-domain labels in our own sentence definition. Remove the punctuation, train the model to find where it was, hold out whole books to test (the "hide the punctuation" check). AraSEG shows in-domain data is what Religion lacks. Training a 110 M model needs a GPU for speed (a free notebook GPU, or hours on CPU); ask before.
- **C3. An NVIDIA free LLM** with the AraSEG prompt, returning positions: free but about 10,300 requests for this batch alone and weaker in the paper; a comparison only.

**Plan (nothing runs without the developer's go):** after A1–A3, measure C1 on held-out well-punctuated books with the punctuation hidden (F1 against their real full stops, 0 API requests); if short, C2; switch on only with a measured score, its boundaries marked as model boundaries.

## A1: leftover span markup removed (5 Dec 2026)

**What:** `core/markup.py` now removes the HTML span tags some Shamela-derived OpenITI books carry (`<span class="matn">`, `<span class="matn-hr">`, `</span>`), as markup; the `matn-hr` rule (the printed line between a page's base text and its commentary) starts a new paragraph. Tags broken by OpenITI's line wrap are rejoined first (نهاية المحتاج: 887, every one continued on a `~~` line; found by the new test, not assumed). Letters are never touched: no tag sits between two Arabic letters in any raw file (checked after the rejoin: 0). **Method:** ours; the rule "only markup is removed" (spike CLAUDE.md), proven by tests. Implemented by a Haiku subagent to a written brief (repo delegation rule), reviewed here.

**Tests:** 3 new (span markup removed and the rule starts a paragraph; a tag broken across a line wrap; no tag left in any built passage). `pytest`: 97 passed (spike passages); `FIQH_PASSAGES=data/library/passages.jsonl pytest tests/test_passages.py`: 12 passed, including the existing "cleaning removes no Arabic text" and "every passage is an exact slice of its section".

**Rebuild (0 requests):** spike 1,650 passages, 1 text changed (same ids, same order). Library 59,302 → 59,157 passages (shorter texts cut into fewer passages): 8,777 texts changed, 723 ids gone, 578 new; 9,353 texts need embedding. All 850 labels (`evalset*.json`, `heldout*.json`; 89 without answer words match by page) still find their answer words in the rebuilt text (labels match by answer words, so they survive a re-cut).

**Weak units after A1:** 7.8% → 7.4% of all units (59,380 → 56,201). By book: حاشية الدسوقي 22.9% → 19.3%, نهاية المحتاج 13.8% → 11.5%, الذخيرة 39.2% → 36.8%, رد المحتار 3.3% → 2.7%; the rest unchanged. As expected: A1 is a correctness fix (no markup in shown quotes); المجموع (35.6%) needs A2/A3.

**Not yet done:** the re-embed (checklist; asks first). Until it runs, the library vector index does not match its passages.

## A3 and source conventions measured by shared code (5 Dec 2026)

**Developer, 5 Dec 2026:** fixes must work for books and sources we do not have yet, never for one book ("we should be able to correctly add any source with the same code and get what we want"; spike CLAUDE.md "Everything must work for any source").

**What:** `core/source_profile.py` (`SourceProfile.measure(texts)`) measures a source's conventions from all its sections' text when it is built; `Chunker.source_passages(sections)` applies them before cutting, and both loaders use it, so any adapter that yields clean `Section`s gets them. Nothing is set by hand: `Book.colon_ends` is removed. Two conventions:
- **`statement_mark`** (new, A3): a character that starts at least 5% of a source's lines and sits at a line start at least 80% of the time; a line break followed by it ends a sentence unit (`core/sentences.py`). Threshold from source measurements, not scores: structural marks measure 86.0% (المجموع, spike chapters) to 94.3% (المجموع, whole book); ordinary punctuation at most 75.9% («(» in بدائع الصنائع, highest of 20 books); 0.8 is the middle of that gap. (A first value of 0.9, set from whole books only, missed the spike's chapters; corrected from that measurement.) Sources under 200 lines (a single fatwa) are not measured.
- **`colon_ends`** (existing rule, now measured): «:» is a full stop where a source has more than 3 times as many colons as full stops (and at least 50 of the two). **This corrected a wrong hand setting:** المجموع was set True from the spike's chapters (3,317 colons, 245 full stops), but the library uses the whole book (17,640 colons, 24,339 full stops), so it is now True for the spike build and False for the library. Colon use also varies inside books (10 books have colon-heavy كتابs, e.g. الأم 12 of 42); left to C, not measured per section, because colon-heavy sections include dialogue («قلت: … قال: …») where «:» introduces speech.

**A2 dropped as a per-book rule (measured):** a line ending on a word that cannot end a sentence (في، على، ابن …) occurs in every book (1.3–9.9% of line ends), not only in المجموع, and line breaks only become boundaries inside weak stretches. Deciding whether a line break there ends a sentence is C's job; the C1 test compares the model with and without line breaks as paragraph breaks.

**Tests:** 107 pass (spike passages), library `tests/test_passages.py` 12 pass; new `tests/test_source_profile.py` (statement mark found, ordinary bracket not taken, too-small source, colon ratio both ways and under the minimum, applied to every section and passage) and 3 in `tests/test_sentences.py` (a mark at a line start ends a unit, not inside a line, not weak). Built by a Haiku subagent to written briefs (repo delegation rule), reviewed here.

**Rebuild (0 requests):** spike 1,650 → 1,647 passages (المجموع: `*`); library 59,302 → 59,211. Measured profiles: المجموع `*` (library and spike), colons: الذخيرة True, spike المجموع True, all others False. All 850 labels still find their answer words.

**Weak units (library, before A1 → now):** 7.8% → **5.4%** (59,380 → 39,207). المجموع 35.6% → 17.7%, حاشية الدسوقي 22.9% → 19.3%, نهاية المحتاج 13.8% → 11.5%, الذخيرة 39.2% → 36.8%; the rest unchanged. Left for C: الذخيرة, المبسوط, the commentaries, المجموع's remainder.

**Re-embed needed** (checklist): 12,719 library texts and 62 spike texts were never embedded; until then neither vector index matches its passages.


## Option C, step 1: the model tested with hidden punctuation (5 Dec 2026)

**What:** AraSEG's no-punctuation model (`MBZUAI/sentseg-camelbert-NoPnx-NP`, MIT code, https://github.com/mbzuai-nlp/araseg; model commit `3abc4398`) run on CPU here, no API. Label-free test: 60 library passages from each of 11 well-punctuated books (passages with no weak unit, seed 0), all punctuation removed the way AraSEG removes it, and the model asked where sentences end; a full stop, question or exclamation mark in the source counts as a true end. **Method:** the paper's own "no punctuation" condition (Table 14), on our books.

**Result (300,352 words):** recall 81.4%, precision 32.0% (F1 46.0); 67.5% of its cuts fall where the source has some mark (comma, colon, semicolon or full stop) and 32.5% where it has none. Precision is low on this ruler because the model also ends sentences at clause marks (the paper's sentences are shorter than ours) and because a source's missing full stop is counted against the model (كشاف القناع: 72% of its cuts at no mark, but read examples show most are real unpunctuated sentence starts before a base-text lemma). So the label-free score undercounts the model; the blind reading below decides.

The second variant (`NoPnx-PA`, line breaks kept as paragraph breaks) was stopped by the 30-minute background limit and not rerun: inside weak stretches the line breaks are mostly print wraps, so the variant that ignores them is the one that fits.

## Option C, step 2: blind reading of real cuts, the model wins (5 Dec 2026)

**What:** the real question, on the text that needs it: 70 weak stretches drawn from the library in proportion to weak text (17,109 stretches, 27.9 M chars), each cut both ways: our line-break fallback and the model. Up to 2 cuts of each system per stretch, 251 cut points; each shown as the 40 words before and 25 after, line breaks turned into spaces so the reader cannot tell which system cut. Four Opus readers (`model: opus`), each with its own folder and the same brief: END (a full stop could stand here), CLAUSE (a comma or semicolon could; the statement goes on), MID (cuts words that belong together). 32 items judged by two readers for agreement. Rule for "better" fixed before the verdicts were read: fewer MID cuts than ours, by more than the readers' disagreement. No API requests. Scripts: scratchpad `cut_sample.py`, `cut_score.py`.

| Cuts | n | END | CLAUSE | MID |
|---|---|---|---|---|
| Our line-break cuts | 115 | 53.9% | 9.6% | **36.5%** |
| The model's cuts | 190 | 68.9% | 24.7% | **6.3%** |
| Both cut here | 54 | 96.3% | 3.7% | 0.0% |
| Only ours | 61 | 16.4% | 14.8% | 68.9% |
| Only the model | 136 | 58.1% | 33.1% | 8.8% |

- Readers agree on 30 of 32 items judged twice (94%); the gap (30 points) is far beyond that.
- By book the model's MID cuts are 0–2 everywhere except المجموع (4 of 9; small sample); ours are worst in الذخيرة (11 of 24) and المجموع (5 of 8).
- The model cuts about ten times as often (1,677 cuts against 159 in the drawn stretches): its units are short, often at a clause pause, which suits quoting (a quote ends at a pause, not mid-phrase) and the sentence window adds the neighbours.
- Speed: about 1,000 words a second on 4 CPUs; the library's 3.3 M weak words take about an hour, once (cached by the stretch's text).

**Decision (developer, 5 Dec 2026, before he left for the night):** "if it makes it better, add it"; no fine-tuning needed (6.3% MID). The model runs in the build, for every source (option a), with a manual GitHub Actions workflow that computes the cuts and uploads only offsets (no source text), so the Mac build reads them.

## Dev preview, step 3: the Python service (5 Dec 2026)

**What:** the fiqh agent as a local HTTP service for the Laravel dev proxy (`docs/plans/fiqh-app-dev-preview.md`, Contract and Step 3). `serve.py` listens on 127.0.0.1 only, port `FIQH_SERVE_PORT` (default 8765), and refuses to start without `FIQH_AGENT_KEY` in `.env`. Routes: `POST /ask` (202 with an id), `GET /ask/{id}` (the run: status, progress, answer, error code), `GET /health` (no key; a passage count only). The key is compared in constant time; wrong or missing key is 401; a bad question is 422 (3 to 500 characters after trimming); a full queue is 429; an unknown id is 404; a body over 16 KiB is 413.

**Method:** *Ours* (the plan). The stdlib `ThreadingHTTPServer` (no new dependency); one worker thread, because the limiter and the local Qdrant store are per process. The stream loop is `ask.run()`'s. `GraphFactory` builds the graph for `ask.py` and `serve.py` alike; `ask.py` keeps every flag and its print order.

**Files:** `serve.py`; `core/graph_factory.py`, `core/answer_payload.py`, `core/progress_collector.py`, `core/run_record.py`, `core/question_runner.py`, `core/fiqh_handler.py`, `core/fiqh_http_server.py`; `ask.py` (construction moved, nothing else); `.env.example` (two empty keys, no values); tests `tests/test_answer_payload.py`, `tests/test_progress_collector.py`, `tests/test_question_runner.py`, `tests/test_serve.py`, and the fake graph in `tests/fake_graph.py` (placeholder quotes only).

**Result:** `ruff check`, `ruff format`, `pytest -q`: all passed, 169 tests. No question was run and no API request was made; the service was never started against the real graph (the one test that runs `serve.py` checks only that it refuses to start without a key).

**Decisions to check:** the queue limit counts waiting runs, so a running run plus three queued are held at once; `/health` needs no key; a run's time limit is checked between stream parts, so one blocked API call can run past it until its own timeout.

## Summary on, and the fiqh tab (5 Dec 2026)

**Developer, 5 Dec 2026 (overnight instructions):** "answers will have summaries AI model will write.. do it and then when scholar approves or disapproves we will adapt"; "the ai will be a new separate item in the menu nav at the bottom of the mobile, liquid glass".

**What:**
- `core/config.py`: `USE_SUMMARY = True`. Nothing else about the summary changed: it is written only from the final shown quotes, every sentence cites them, code checks and the judge check every sentence, and any failure drops the whole summary (step 5e). `--no-summary` turns it off in `ask.py`.
- `core/question_runner.py`: the summary is two long thinking calls (up to 5 minutes each), so it could hold an answer far past the service's 5-minute limit, which was checked only between stream parts. The stream is now read on a helper thread and the worker waits with a deadline. When time runs out after every branch has finished, the answer is the sections with the summary dropped (`summary_error` "timeout", `summary_dropped` true); before that, the run fails with "timeout" as before. A helper left behind finishes its current call and is dropped. Method: *Ours*. 4 tests (time out before and after the branches, with the manual clock and with a real hanging call).
- `serve.py`: searches the whole library.
- Design: iOS 27's `prominent` tab (expo-router 58 `NativeTabs.Trigger prominent`: "shows the tab on its own surface in the tab bar, which stays visible when the tab bar minimizes"; Apple: `UITabBarController.prominentTabIdentifier`) is exactly a separate Liquid Glass item. Frame `MainFiqhTab` draws it as a glass circle at the bar's trailing end (left in RTL), the same material as the bar; Android's floating bar and the rail get the same circle. On iOS 26 (no `prominent`) a sixth tab may move into «More» on iPhone: to check on the simulator. Development builds only.

**Result:** 179 tests pass, 1 skipped until the rebuild (spike); `check:html`: 354 frames, all loaded, linked and free of inlined images.

## Neighbouring-passage context, built (5 Dec 2026)

**What:** the plan above, steps 1–4. Each passage records its section (`section_id`), the next passage of that section (`next_id`) and the exact whitespace between them (`gap_after`), so `prev.text + prev.gap_after + p.text` is an exact slice of the section text (tested on constructed sections; on the built files after the rebuild). `core/section_neighbours.py` joins a passage with its neighbours in the same section; `core/context.py` counts the sentence window across that join (never across a section, a book or a fatwa); a widened quote is checked letter for letter against the joined text and must be whole sentences there, else the originals stay; it is cited with the pages its text covers (`Passage.citation` now prints a range, «كتاب 2/30–31», when a passage runs onto another page). The evaluation score still looks only at the quote's own passage, so context cannot change a score. The grader sees each quote with the same context the reader will see.

**Method:** Elastic's surrounding chunks and LlamaIndex's prev/next (sources in the research entry above), at our sentence level. *Ours*: the exact gap, the re-check against the joined text, the page range.

**Also fixed:** a passage cut at a model sentence break (the chunker's rank 5) did not record that break (its `breaks` kept only offsets strictly inside the text), so the end looked like a mid-sentence cut to the built-file test and, worse, the joined text did not end a sentence there. A break at the passage end is now kept (`len(text)` in `breaks`).

**Cap:** `CONTEXT_MAX_CHARS` is `None` (no cap) until it is set from the unit-length distribution of the rebuilt library (plan step 5).

**Result:** 196 tests pass. No API request.

## Library labels by batch (5 Dec 2026)

The batch-1 label scripts treated "a book with no label in the sets" as unlabelled; with batch 2 that would re-pool batch-1 books whose candidates were all judged "not a pick". Now each batch is named with its books, draft file and picks folder (`core/library_batches.py`); `draft_library_labels.py --batch batch2` pools candidates only from batch 2's books with the same methods and depths (TREC-style pooling, as before); `check_picks.py --batch`; `build_library_labels.py` merges every batch that has picks. A test proves that batch 1 alone rebuilds today's `evalset.library.json` and `heldout.library.json` byte for byte.

## Running the API and app gates in a cloud container (5 Dec 2026)

Lessons for any agent running `composer qa` in a Claude cloud container (the developer's Mac is unaffected):
- **composer install:** GitHub zip downloads (api.github.com, codeload.github.com) are refused by the proxy; git clones work, so `composer install --prefer-source`. `phpstan/phpstan` has no git source in the lock; its zip was rebuilt from a git clone at the locked commit (`git archive`) and placed in composer's cache under `files/phpstan/phpstan/<sha1 of the dist URL>.zip`. Composer disables plugins as root: `COMPOSER_ALLOW_SUPERUSER=1 composer dump-autoload` so Pest's `--parallel` exists.
- **Environment:** the container's shell exports about 40 Laravel variables (`DB_USERNAME=root`, `CACHE_STORE`, mail, session); phpunit.xml's `<env>` does not override existing variables, so tests must run with `env -i PATH=$PATH HOME=$HOME php vendor/bin/pest --parallel`.
- **Artefacts of a source install, not code faults:** Pint's source package maps a second `App\` directory (`vendor/laravel/pint/app`), which breaks the architecture test (17/17 pass with it hidden); tests that expect a write to fail pass as root (PackBuilder, Seerah release checks). The developer's Mac (dist install, not root) has neither.

## The fiqh tab in the app (5 Dec 2026)

**What (plan steps 6–8, adapted to the tab):** a Haiku implementer worked from the brief; I reviewed the diff.
- `src/core/dev/fiqh-preview.ts`: `isFiqhPreviewEnabled()`, true only with `__DEV__` and the development variant's scheme `taybah-dev` (already in the config). The implementer first added `extra.appVariant` to `app.config.ts`; I removed it after review, because `@expo/fingerprint`'s default preset hashes the config's `extra` section (`SourceSkips.ExpoConfigExtraSection` is not skipped), so the next production update would have needed a store build (OTA-by-default rule). A production bundle shows no tab, no screen and makes no call; the route redirects home.
- `app/(main)/_layout.tsx`: the `(fiqh)` tab. iOS: `NativeTabs.Trigger prominent`, label «اسأل», `text.bubble` / `chat`. Android and the rail: `FloatingTabBar` takes an `accessory`, the new `FloatingTabAccessory` (64 glass circle, 8 from the bar, in the bar's own row, so screen clearance is unchanged).
- `src/core/api/client.ts`: `apiGet` takes `pathParams` for `{id}` paths (encoded once).
- `src/features/fiqh/`: API module (types from the contract), `useFiqhQuestion` (idle → asking → polling → done | error; 2 s poll, 5-minute give-up, an older run ignored once a newer one starts, the typed text kept on every error), `FiqhAskScreen` and 12 components, each with its test. Quotes are shown exactly as received (no line limit, no trimming); the summary is shown only when the server kept it, labelled, with its cited numbers. Tests use placeholder text only.

**Gates:** `npm run lint` and `npx tsc --noEmit` clean; 154 tests in the touched files; full jest: 2 failed suites (DuasFavoritesScreen, DownloadsScreen snapshot), both failing before this change; EventMiniMap, failing in the baseline, passed (flaky under load). `expo-doctor` 19/20: 12 packages behind the SDK's patch versions, from before (no dependency changed).

**Open, for the developer:**
1. Frame `FiqhAnswer` shows a «الإجابة» header with a back chevron; the tab is one screen with states (no push), so the built screen keeps the title «اسأل في الفقه» and no back button. Pick one; the frame or the screen follows.
2. Strings not in the frames (the implementer's wording): «جارٍ البحث…», «اكتب سؤالًا من ٣ إلى ٥٠٠ حرف.», the `fiqh.dev.*` lines, and all English strings.
3. The development banner uses the theme's gold highlight, not the frame's yellow.
4. Not checked on a device: iOS 26 (no `prominent`) may move a sixth tab into «More»; the iPhone 17 simulator comparison with `MainFiqhTab` and `FiqhAnswer`.
5. TanStack Query is not in the app (the plan named it); the hook polls with timers. No dependency was added.


## Segmenter: dynamic padding (5 Dec 2026)

**Why:** the library rebuild ran the break model at about 3 stretches a second on the container's 4 CPUs (about 10 hours for the 40 books). Every window was padded to 512 tokens; a typical stretch is about 1,500 characters, well under that.
**What:** `core/segmenter.py` `strided_logits` sorts the windows by length and pads each batch to its own longest window (dynamic padding, as Hugging Face's `DataCollatorWithPadding`). Padding is masked, so the model's logits for real tokens do not change.
**Check:** 120 stretches spread over the five spike sources, old code vs new: identical breaks (2,588 of 2,588, 0 stretches differ); 522 s vs 710 s (about 26% faster; both runs shared the CPU with the build). Segmenter and chunker tests pass (12). The rebuild was restarted from `build_library.py`; breaks already computed stay in `.cache/breaks.sqlite`.

## Context cap set from the library (5 Dec 2026)

**What:** `CONTEXT_MAX_CHARS = 786` in `core/config.py`: a neighbouring sentence longer than 786 characters is not added to a quote's context, and expansion stops on that side (plan step 5 of the neighbouring-passage context).
**Method:** *Ours*, one rule for every source, not from any question: the 99th percentile (nearest rank) of the lengths of all sentence units across the rebuilt library, measured by `measure_units.py` with the shared `core/sentences.py` units and the model's breaks; passages cut mid-sentence left out.
**Found while measuring:** الفروع's median unit was 1 character: the print has rows of dots («. . . .») as separator lines, and each dot ends a unit. The text is right and stays as it is; a unit with no letter is not a sentence, so `measure_units.py` now counts such units apart (127,714 across the library, 85,971 of them in الفروع), for every source. 1 test added.

| Units with a letter (40 books + fatwas) | count | p50 | p90 | p95 | p99 | max | > 500 | > 1,000 |
|---|---|---|---|---|---|---|---|---|
| All | 2,202,994 | 79 | 306 | 458 | **786** | 1,116 | 4.15% | 0.00% |
| Strong (end at punctuation) | 1,310,737 | 109 | 419 | 574 | 857 | 1,000 | 6.97% | 0.00% |
| Weak (model or line-break ends) | 892,257 | 60 | 127 | 154 | 218 | 1,116 | 0.01% | 0.00% |

Per-source p99 (40 books and the IslamHouse fatwas, key `ih`): median 813, highest 909 (the fatwas). The plan feared weak units over 1,000 characters; with the model's breaks in long stretches there are almost none (the longest unit is 1,116), so the cap now trims only the longest 1% of ordinary sentences.

**Re-measured clipped context (local, 0 requests):** the quotes the two library runs showed (`ask.py --library`, earlier today), located in the rebuilt passages, run through the real `context_blocks` with one sentence each side. A side counts as missing when no sentence was added there.

| | dev | held-out |
|---|---|---|
| Quotes found whole in one rebuilt passage | 26 of 40 | 82 of 92 |
| Passage only: quotes missing context on a side | 16 (62%), 18 sides at the passage's edge | 43 (52%), 44 sides at the edge |
| With section neighbours, no cap | **0** | **0** |
| With neighbours and the 786 cap | **0** | **6 (7%)**, all stopped by the cap |

- The quotes not found whole in one passage: 15 now span two rebuilt passages (exact in the joined text, which is what the context code checks against); 9 held `<span class="matn">` markup in the old run (removed by A1, 0 tags in the rebuilt library) or were artefacts of the script's regex.
- The six capped sides are neighbours longer than 786 characters. A shorter context is the cap's intended cost; whether those long neighbours should be shown is the developer's call when he reads answers.
- `pytest -q`: 199 passed (the built-file tests ran on the rebuilt library); `ruff check`, `ruff format --check` clean. Scripts kept in the scratchpad.

## The developer's review file for the library labels (5 Dec 2026)

**What:** the checklist's open item. `build_label_review.py` writes `library_label_review.json`: one item per Opus reader pick in `evalset.library.json` and `heldout.library.json` (448, of which 81 unsure; the unsure come first), each with `label: null` for the developer to write `"PASS"` or `"FAIL"` and a `developer_note`, as in `grader_labels.json`. An item shows the question, madhhab, citation, passage id, the reader's reason and the exact quoted words. Keys are `<d|h><case>-<madhhab>-<passage id>`, stable across rebuilds; rebuilding keeps every mark.
**How a mark acts:** `build_library_labels.py` drops every reader pick marked FAIL from the two library sets (it prints how many); the developer's own confirmed labels are never touched. After that, rebuilding the review file shows a removed pick at the end as `"stale": true` with its FAIL mark kept, so his work is never lost. Batch 2's picks join the file when it is rebuilt after their merge.
**Method:** *Ours*, the same PASS/FAIL file the developer already used for the quote grader. A Haiku implementer built it from my brief (`core/label_review.py`, `build_label_review.py`, 4 lines in `build_library_labels.py`, `tests/test_label_review.py`: 7 tests, placeholder text only); I reviewed the diff.
**Result:** `pytest -q` 206 passed; ruff clean; two rebuilds without marks give the same file; `build_library_labels.py` with no marks gives byte-identical sets. No API request.

## Library index: out of memory, now streamed (5 Dec 2026)

**What happened:** the rebuild chain embedded all 131,736 library passages (2,636 requests; texts the API's filter refused are left out as before, count below), then the kernel killed `build_index.py --library` at 13 GB (exit 137, cgroup out of memory) before Qdrant was written. Cause: every vector was kept as a Python list of floats until the end (about 32 bytes a number), twice the size of the last library build.
**Fix:** `build_index.py` `index_all` embeds a batch and upserts it at once; no batch's vectors are kept. `VectorIndex` gained `create(size)` and `add(rows)` (`build` is now both). Row numbers are still the passages' positions. Method: *Tooling*, streaming the writes, as Qdrant's docs batch uploads. 1 test (`tests/test_build_index.py`: fake embedder, temporary Qdrant folder, a refused passage left out).
**Rerun:** `build_index.py --library` from the embedding cache: **vectors 131,735 / 131,736, dims 2048, 0 requests, 395 s**; peak memory about 5 GB (during BM25), was killed at 13 GB; disk: Qdrant 2,704 MB, BM25 260 MB, cache 4,546 MB. The one passage left out is a Shamela file footer («تم إعداد هذا الملف آليا…») the API's filter refuses, as before. Qdrant warns that local mode is not meant for over 20,000 points (already a production checklist item: a Qdrant server).

## Vector store: Qdrant's local mode cannot open the library; exact search from a file (5 Dec 2026)

**What happened:** with the library index written, `draft_library_labels.py` was killed for lack of memory the moment it opened the store. Opening it alone was killed too. `qdrant_client` 1.20's local mode (`local/local_collection.py`, `load_vectors`) reads every stored row with `fetchall`, keeps every vector as a Python list (about 8.6 GB for 131,735 × 2,048), then copies them into a float64 array (2.2 GB): over the container's limit, and over a 16 GB Mac's. Qdrant's own warning says local mode is not meant for more than 20,000 points.
**Options:** (1) a Qdrant server, the production plan's answer; fetching its binary worked, but running a downloaded binary was refused by the container's permission check, and the developer's Mac runs no Docker (ADR 0003): his call, checklist item added. (2) The same search without local mode: local mode does not use an HNSW graph; it scores every vector exactly (normalised vectors, dot product) over a float32 numpy array. The same computation over a memory-mapped float32 file changes nothing in retrieval and keeps the vectors on disk.
**What:** option 2, behind the same `VectorIndex` interface (`create`, `add`, `build`, `search(vector, k, **labels)`, `close`), so no caller changed. Folder: `vectors.f32` (L2-normalised float32), `labels.jsonl` (the five filter labels), `rows.json`, `meta.json` (written last; without it the folder is not an index). Search scores 8,192 rows at a time, only the rows the labels allow, under the shared `NUMERIC` lock; ties keep file order. Paths: `vectors/` and `data/library/vectors/` (git-ignored); the old `qdrant/` folders are left on disk, unused. A Haiku implementer built it from my brief; I reviewed it and changed the label columns to object arrays (no padding to the longest chapter title). 17 tests (`tests/test_vector_index.py`).
**Method:** *Tooling*: exact (flat) inner-product search over normalised vectors, FAISS's `IndexFlatIP` baseline and what Qdrant's local mode itself runs.
**Proof of no change:** on the spike index, old (Qdrant local) vs new (file), top 30 for the 17 dev and held-out questions × 6 filters (none and each branch): **same set and same order in 102 of 102 searches**, largest score difference 2.4e-7 (float32 rounding); 0 requests.
**Library:** 131,735 vectors, 1,101 MB, built in 99 s from the cache (0 requests), peak memory 2.5 GB. Full hybrid search (vector + BM25 + RRF) over the library, 17 questions × 5 branches: **median 121 ms**, max 616 ms (it was about 900 ms on the 59,302-passage library with local mode), peak memory 2.4 GB including passages and BM25.
**Gates:** `pytest -q` 220 passed; ruff clean. `qdrant-client` stays in `pyproject.toml` (the old folders and the equivalence check use it) until the developer decides.

## Batch 2 labelled (5 Dec 2026)

**What:** the same method as batch 1 (TREC-style pooling, Opus readers under the developer's rubric, `library-picks/BRIEF.md`). `draft_library_labels.py --batch batch2` pooled 886 candidates (719 distinct passages) from the 20 batch-2 books for the 17 dev and held-out questions × 4 madhhabs (68 cards; hybrid top 10, vector top 5, BM25 top 5, held-out word patterns top 5), 0 API requests. 17 Opus readers (`model: opus`), one per question file as in batch 1, read every candidate in full, some guided by Sunni web pages (Dorar, Islamweb, IslamQA, Dar al-Ifta, binbaz.org.sa), and wrote `library-picks/batch2/[dh]NN.json`. Every file passed `check_picks.py --batch batch2` (each pick a candidate on its card, every «…» quotation letter for letter in its passage); several readers fixed a failing quotation before passing. `build_library_labels.py` merged both batches.
**Result:** batch 2 added 523 pages; with batch 1, **971 library pages** (175 «غير متأكد», 30 neighbours found by reading, 11 of them added to the batch-2 snapshot from the library). The developer's review file (`library_label_review.json`) now lists all 971, unsure first. **A test changed, and why:** `test_batch1_alone_reproduces_the_built_library_sets_exactly` compared a batch-1-only build with the built files; once batch 2 is in those files it must fail (it did, 1 of 220; I first committed the merge before reading that result, then fixed it). Its point is kept in two exact tests: all batches rebuild the committed sets byte for byte, and batch 1 alone gives exactly the start of every built expected list (batch 2 changed none of batch 1's labels). No label changed. `pytest -q`: 221 passed.
**Reader notes worth knowing:**
- Some readers saw passages that answer their question but were pooled for another question's card (e.g. a ruling on laughing in prayer inside a passage pooled for camel meat). They left them unlabelled, as the brief says: pooling judges only what the methods retrieved for that question, so whole-library scores can still undercount (Buckley and Voorhees). Not added by hand.
- Two readers overwrote each other's generic scratch files (`hanafi.txt` …) in the shared scratchpad. It cannot corrupt a label: every pick must be on its own card and every quotation must match that passage.
- A reader marks «غير متأكد» when a passage gives the ruling only in passing, by analogy, or inside another chapter; such picks count as expected pages like the others (`--strict` leaves them out).

## Evaluation on the whole library, both batches labelled (5 Dec 2026)

**Search** (`run_eval.py --library`, the file vector index, 131,736 passages, 40 books + fatwas; 0 API requests):

| | dev (20 cells) | held-out (48 cells) |
|---|---|---|
| @5 hit rate | **100%** | **100%** |
| @5 recall / precision | 28% / 77% | 24% / 79% |
| @10 recall / precision | 52% / 75% | 42% / 71% |
| MRR | 0.91 | 0.93 |
| search time p50 / max | 118 / 459 ms | 120 / 455 ms |

Before (batch 1 labelled, 59,302 passages, 4 Dec): @5 hit 65% dev, 79% held-out, mostly because 4 of 20 books were unlabelled; like for like 90% / 96%. Now every library book has labels and every cell has a labelled page in the top 5. Recall is low because a cell now has many expected pages (up to 20+) and @5 shows five; it is not what the reader sees as an answer. Dev: the first labelled hit is rank 1 in 17 of 20 cells (two at rank 2, one at rank 4: Hanbali, blood from elsewhere than the two passages). Held-out: rank 1 in 42 of 48 cells, rank 2 in 5 (Maliki head-wiping, Maliki and Shafi'i intention, Maliki khuff duration, Hanbali beard), rank 5 in 1 (Hanbali khuff duration); search p50 132 ms, max 471 ms on the rerun that printed the table, 0 requests.

**Full pipeline, dev** (`ask.py --all --library --set evalset.library.json --no-summary`: hybrid search K=5, windows, picker, exact-quote check, 550B grader, context with neighbours and the 786 cap; summary off to compare like for like with the earlier library run): **64 requests, 204 s**.

| | earlier today (batch 1 library, 59,302 passages) | now (whole library, 131,736) |
|---|---|---|
| quotes kept (exact check) | 40/40 | 41/41 |
| madhhab sections answered | 20/20 | 20/20 |
| on a labelled page | 20/20 | **19/20** |
| rejected by the grader | 7 | 8 |
| requests | 86 | 64 |

**The drop, as it is:** Hanbali, «هل خروج الدم من غير السبيلين ينقض الوضوء؟». Search now brings الشرح الكبير 1/173–174 (the chapter on what comes out of the two passages) into the top 5; the grader rejected the two المغني windows on the same point but kept this one, so the section shows one exact quote that answers a different case (the two passages, not elsewhere). A wrong quote shown, the grader's miss (the 550B's run-to-run variance was measured on 4 Dec: 7 verdicts changed on identical input). Not fixed: no prompt or threshold is changed for one question. The fatwa branch found nothing on all five questions («لم نجد نصًا»), as before.

**Full pipeline, held-out** (`ask.py --all --library --set heldout.library.json --no-summary`, same setup; held-out is never tuned on): **157 requests, 446 s**.

| | earlier today (batch 1 library) | now (whole library) |
|---|---|---|
| quotes kept (exact check) | 92/92 | 112/112 |
| madhhab sections answered | 44/48 | **48/48** |
| on a labelled page | 43/48 | **47/48** |
| rejected by the grader | 22 | 22 |
| requests / time | 183 / 506 s | 157 / 446 s |

Also counted: 19 kept quotes start or end on a weak boundary; 27 candidates dropped over the per-section quote limit. The five sections the earlier run missed (four empty, one off its labelled pages) are all on a labelled page now, quoted from: Shafi'i head-wiping الحاوي الكبير 1/135–136; Maliki khuff duration التاج والإكليل 1/466–468 and الكافي 1/176–177; Shafi'i vomit البيان 1/192–195 and الحاوي الكبير 1/198–201; Hanbali vomit مطالب أولي النهى 1/140–141; Maliki laughter الذخيرة 1/235–236 (read from both run logs).

**The miss, as it is:** Maliki, «هل تخليل اللحية واجب في الوضوء؟». The one kept quote is from الذخيرة 1/254–255 (passage `dhakhira-1.254-1`, on washing the part of the beard that hangs below the chin). The reader's label for الذخيرة 1/255 matches by its answer words («روى ابن القاسم ليس عليه تخليل لحيته في الجنابة كما في الوضوء», «الرابع إذا قلنا لا يجب التخليل في الوضوء…»), which sit in the next passage, `dhakhira-1.255-1`. So the section shows the neighbouring discussion, not the ruling on تخليل: a real miss under the scorer's rule (answer words, `core/ranking_metrics.py`), not changed. The fatwa branch found nothing on all twelve questions («لم نجد نصًا»), as on dev.

**Summary of the library evaluation:** search has a labelled page in the top 5 for every cell on both sets; full answers are on a labelled page in 19/20 (dev) and 47/48 (held-out), every shown quote is exact (153/153), and the two misses are a grader miss (dev) and a neighbouring passage chosen over the answering one (held-out). These scores rest on the Opus readers' library labels, which the developer has not reviewed yet (`library_label_review.json`, 971 picks, 175 unsure).

## Library batch 3: the next 100 OpenITI books, chosen by rule (5 Dec 2026)

**Developer:** asked about syncing thousands of books. What the docs hold: OpenITI's fiqh list (387 books in stage 1, about 270,000 passages, about 5,400 embedding requests) and Shamela's thousands (8,589 books in `Maktabati/shamela-vectors`), which wait on Shamela's permission (sent 4 Dec) and would need re-cutting and re-embedding anyway (other model, 768 dims; chunks cut mid-sentence). Decision: "start with the next 100 OpenITI books".

**Method (*Ours*, one rule, reproducible for later batches):** batches 1–2 were picked by hand as standard works; 100 books are picked by a rule in code (`select_library_batch.py`, `core/openiti_catalogue.py`, `core/copy_measure.py`):
- Books: exactly one Sunni madhhab by OpenITI's catalogue tags (Shamela, JK and OpenITI tags); uṣūl al-fiqh left out; any Shia, Zaydi, Ibadi or Imami marker leaves the book out; authors who died before 1350 H; not already in the library.
- Copies: never a Shia-library copy (a `Shia@` collection tag or a `Shia…` version id), even of a Sunni book (developer, 5 Dec 2026); never uncorrected OCR; at least 10 printed-page markers (a quote must cite a page); at least one full stop per 10,000 characters (batch 1's rejected فتح القدير copy had one per about 200,000; sparser stretches are handled by the model's breaks). Shamela-based copy first, then the largest file (a BK1/BK2 split), then the most full stops. Pinned to each repo's current commit.
- Order: 25 per madhhab, earliest author first.
- Cost known before starting: the break model ran about 10 hours for the 40 books on this container's 4 CPUs (before dynamic padding, about 26% faster now); embedding is cached, so only new passages cost requests.


**Result of the selection** (`select_library_batch.py --batch batch3 --per-madhhab 25`, no model API; 185 copies downloaded at their pinned commits; `library_batch3.json`, committed 2cc59d8): **100 books, 25 per madhhab, 162.8 M characters** (Hanafi 37.2 M, Maliki 39.0 M, Shafi'i 66.6 M, Hanbali 20.1 M); authors from 182 H (أبو يوسف) to 1014 H. 19 books walked past for want of a usable copy; among madhhab-tagged books, 25 have only a Shia-library or uncorrected copy and are left out, 3 are uṣūl, 3 by authors who died after 1349 H. 258 tests pass.

**Fixed while reviewing (each a general rule, not a hand edit):**
- The first run counted punctuation in OpenITI's metadata header: خبايا الزوايا's copy has 36 full stops and 67 colons in its header and **none in its text**. Measures now cover only the text after the header; 8 unpunctuated books left the list.
- Shamela-based copies are every `Sham…` version (Shamela, Sham19Y, ShamAY), not only `Shamela…`.
- Copies are downloaded at the pinned commit, not from `master`, so what was measured is what is built.
- Keys are letters only (`[a-z]+`): the label scripts parse passage ids with `[a-z]+-…`.
- **Same print:** OpenITI files Shirbini's مغني المحتاج (Shamela 0011444, BK1) under Nawawi's منهاج الطالبين; batch 2 already holds BK2 of that print. A copy whose Shamela print number is already in the library is not used (also caught Shalabi's حاشية, the same print as batch 2's تبيين الحقائق). منهاج الطالبين is now its own copy (Shamela 0012096).
- **Another author's file:** a copy whose header gives a death year more than 10 years from the catalogue's is not used (e.g. a فتح القدير copy whose header names an author who died 681 H). It also left out التهذيب في اختصار المدونة: its header says 372 H, the catalogue 438 H (the sources differ on this author's date); left out, not forced in. OpenITI's 9999 placeholder is not a year, and Sham19Y exports name the field `006.AuthorDIED`.
- **Titles and authors** come from the file's own header (it describes the text we quote), so كنز الراغبين's copy is shown as «حاشيتا قليوبي وعميرة» by its real authors. Two titles keep OpenITI's «¶» line-wrap marker in both metadata and header (كفاية النبيه, مسائل رواية صالح); listed, not edited.
- Several chosen copies are sparsely punctuated (e.g. الكسب: 18 full stops in 94,518 characters); the model's breaks cover them, as for batch 2.

**Next:** `build_library.py` (started; passages for 140 books with the model's breaks, local), then `build_index.py` (only new passages cost requests), then search on dev and held-out (0 requests). The batch-1–2 passages are backed up as `data/library/passages.batches12.jsonl`.

**Rule changed: punctuation no longer leaves a book out (developer, 5 Dec 2026: "why books left out? shouldn't our free Ara model add the punctuation on them?").** The «one full stop per 10,000 characters» floor was carried over from batch 1, which left out فتح القدير's unpunctuated copy before the break model existed. The model does not add punctuation (the text is never changed); it finds sentence ends, and it was measured exactly on this case: books with their punctuation hidden (recall 81.4% of real full stops; blind readers: 6.3% of its cuts mid-phrase against 36.5% for our line breaks). Punctuation is still measured and still preferred between copies of one book; only the printed pages are required. Rerun: **14 books joined** (Hanafi: الحجة على أهل المدينة, الجامع الصغير, السير, مختصر القدوري, النتف في الفتاوى, بداية المبتدي, تحفة الملوك; Shafi'i: السنن المأثورة, الإقناع للماوردي, الوسيط, فتاوى ابن الصلاح, دقائق المنهاج, خبايا الزوايا; Hanbali: مسائل رواية عبد الله); the 14 latest-walked books move to the next batch (e.g. الجوهرة النيرة, النجم الوهاج, حاشيتا قليوبي وعميرة, الفتاوى الكبرى). Batch 3 is now 138.4 M characters; only التهذيب في اختصار المدونة is walked past (header author's date). فتح القدير stays out by the other-author rule: its only copy's header names an author who died 681 H. Expect more model work in the build: these 14 are almost wholly weak stretches.

**Build restarted (5 Dec 2026).** The first `build_library.py` run was stopped when the rule changed; it writes only at the end, so the batch-1–2 passages were untouched. It now runs detached (`nohup setsid`), because a background task in this session is stopped after 2 hours and the break model needs longer for batch 3; a watcher reports when it ends or fails. Log: the session scratchpad `build_library_b3.log`. Breaks already computed for batches 1–2 come from `.cache/breaks.sqlite`, so only batch 3's weak stretches run through the model.

**Build stopped on a book with no citable page, fixed by rule (5 Dec 2026).** After 5.5 minutes `build_library.py` crashed (`no median for empty data`) on الآثار لمحمد بن الحسن: its chosen Shamela copy had 236 passages and **none citable**; كتاب الآثار's copy had 942 passages and only 6 citable. Cause: those copies mark nearly every page `PageV00P000` (OpenITI's marker for an unnumbered page: 1,023 of 1,097 markers), and the copy rule counted any marker as a page. **Fix (one rule for every copy):** only citable markers count (a real volume and page, the same test the build uses to keep a passage), at least 10 of them, and at least half of a copy's markers must be citable. Rerun: both books now use their JK copies, where every page is numbered (242 of 242, 346 of 346); two Hanbali books with only unnumbered copies left (الوقوف والترجل, المسائل التي حلف عليها أحمد), two joined (الفتاوى الكبرى لابن تيمية, الاختيارات الفقهية). شرح التلقين keeps 2,201 of 3,100 markers citable (71%); its passages on unnumbered pages are left out by the build, as for every book. `build_library.py` now reports a book with no citable passage instead of crashing. Batch 3: 100 books, 143.2 M characters. Build restarted.

**Second stop: a stale download (5 Dec 2026).** The rebuilt run reported الآثار لمحمد بن الحسن again with no citable passage, although its newly chosen JK copy numbers all 346 pages. Cause: `OpenITILoader` cached each book as `data/raw/<key>.txt`, and the key stayed the same when the rule changed the chosen copy, so the build read the earlier run's Shamela copy (كتاب الآثار likewise). **Fix (general):** a book's raw file is named by commit and version (`Book.raw_name`: `data/raw/openiti/<sha[:10]>/<version>.txt`), so a changed copy or pin is always downloaded afresh; `download` creates the folder. The 40 earlier books are downloaded once more under the new names at the same pinned commits (same text, so cached breaks and embeddings still apply); the spike's own files are untouched. 1 test; 259 pass. Build restarted.

**Batch 3 passages built (5 Dec 2026).** `build_library.py`, 37 min wall time (105 min CPU), no model API; the break model ran only on batch 3's weak stretches (batches 1–2 from the cache). **245,334 passages** (was 131,736): Hanafi 51,745, Maliki 62,821, Shafi'i 80,020, Hanbali 50,694, fatwas 54. 720 passages left out for want of a citable page, 678 of them شرح التلقين's unnumbered pages (expected from its 71% citable markers); 1,181 cuts at a space (no sentence end within two pages). Every batch-3 book has passages. Backups of the batch-1–2 state: `data/library/passages.batches12.jsonl`, `vectors.batches12/`, `bm25.batches12/`. Next: `build_index.py --library` (running; only passages not in the embedding cache cost requests).

**Batch 3 indexed and search re-measured (5 Dec 2026).** `build_index.py --library`: **245,333 of 245,334 passages embedded** (the one refused is the same Shamela file footer as before), **2,277 requests in 73 min** (only passages not in the cache cost requests); disk: vectors 2,055 MB, BM25 388 MB, cache 7.9 GB. `run_eval.py --library`, 0 requests:

| | before (40 books) | now (140 books), as scored | now, like for like (batch-3 passages set aside) |
|---|---|---|---|
| @5 hit rate dev / held-out | 100% / 100% | **85% / 88%** | 100% (68 cells) |
| MRR dev / held-out | 0.91 / 0.93 | 0.56 / 0.58 | 0.92 |
| @10 hit rate dev / held-out | 100% / 100% | 95% / 96% | |
| search time p50 | 118–132 ms | 249–274 ms | |

**Reading it honestly:** the scored drop is the labelling gap, as after batch 1 (hit 65% before its books were labelled): the 100 new books have no labels, so their pages count as wrong even when they answer. Batch-3 passages fill on average 2.4 of the top 5 (all 5 in 5 cells); most often the comparative and long works: عيون الأدلة (18 times), شرح التلقين (14), عيون المسائل (9), الممتع (9), بحر المذهب, التهذيب, التعليقة (7 each). With them set aside, the old books rank as before, so nothing broke. Whether the new passages answer is unknown until they are labelled (Opus readers, pooled, as batches 1–2): that is the next step, and the real score of the 140-book library waits for it. Also measured: search p50 doubled with the library (about 120 → 260 ms per branch); one first-query outlier of 4.4 s (dev, a cold start). Scratch script: `b3_topk.py` (session scratchpad).

## One grouped search instead of five filtered searches (5 Dec 2026)

**Why (developer, 5 Dec 2026):** «we can have the madhab as meta data.. but not search by madhab». Each answer ran five filtered searches (four madhhabs + fatwas), each scoring the whole 245k-passage library again, one after another under the shared numeric lock.

**Method.** Exact search allows grouping without changing a result: score every passage once (cosine over the vector file, BM25 over every row), then for each branch take its own top 30 on each side and merge them with RRF (k = 60), exactly as the filtered search did, so each branch's ranks are still counted inside the branch. This is the "search once, group by a metadata field" pattern (Qdrant's and Elasticsearch's group-by / collapse, Vespa's grouping), done in our own code because our index is an exact file scan.
- `core/top_rows.py` (new): the one selection rule for vectors and BM25, best first, ties by the lower row (stable), BM25 keeps only scores above 0.
- `VectorIndex.scores` / `mask` / `row_numbers`; `KeywordIndex.scores` (bm25s's own `get_scores`, the path its `retrieve` ranks by; checked in a test to 1e-6). `HybridSearch.search_groups(query, k, groups)`; `search(**labels)` is `search_groups` with one group, so grouped and filtered are one implementation. Label masks are built once per label set and cached.
- `FiqhGraph`: a `search` node runs first and sends each branch its passages; `BranchGraph.retrieve` uses them on the first pass and searches its own branch only on a rewrite retry. A graph built without a search (a test's fake branch) runs as before.
- Built by a Haiku implementer from a written brief; diff reviewed here; 72 new tests (placeholders only), 331 pass, ruff clean. No existing test edited.

**Result (library, 0 API requests; the question embeddings came from the cache).** A scratch script reimplemented the old code exactly (masked vector scan, bm25s `retrieve` with a weight mask, RRF) and compared it with `search_groups` on the 17 questions (5 dev + 12 held-out) × 5 branches × k 5 and 10:

| | five filtered searches (old code) | one grouped search |
|---|---|---|
| same passages, same order | | **170 / 170** |
| time per answer, median / max | 580 / 664 ms | **47 / 61 ms** |

**One thing to know:** bm25s breaks exact BM25 score ties in its own order; the new rule puts the lower row first. On these 17 questions no tie changed a result (170/170), but on another question an exact tie could order two passages differently from before. The progress messages are unchanged (no new string); the shared search's ~50 ms happens before the first branch message.

**Next:** the Qdrant server speed test (approved) and the one-question timer run (approved), one after the other.

## Qdrant server speed test on the library (5 Dec 2026)

**Why:** the developer asked how fast the vector database would be for real users, and approved running the official Qdrant server in the cloud container (5 Dec 2026). Production's plan (notes §3.3) is a Qdrant service on Railway.

**Setup (production-like, following Qdrant's docs):** Qdrant **1.20.0**, the official `x86_64-unknown-linux-gnu` release binary from GitHub, listening on 127.0.0.1 only, telemetry off, in the session scratchpad (nothing in the repo). One collection of all **245,333** library vectors (2,048 dims, cosine), the full vectors **on disk**, **int8 scalar quantization kept in RAM**, HNSW `m = 16`, `ef_construct = 100`, keyword payload indexes on `madhhab` and `source_type`. Each answer sends the five branch filters (four madhhabs + fatwas) as **one batch request**, top 30 each, rescoring with the full vectors (oversampling 2). BM25 stays in the Python service. Container: 4 CPUs, 15 GB RAM. A scratch script (not committed) compared each Qdrant result with our exact search on the 17 questions (5 dev + 12 held-out); 0 API requests (question embeddings from the cache).

**Loading — what went wrong first, and the fix (Qdrant's own bulk-upload advice):**
1. Default settings with `wait=False`: the disk filled at about 123k points (about 11 GB of segment files for 1 GB of vectors) because Qdrant kept merging segments during the upload and the old copies stayed until each merge ended.
2. HNSW off during upload (`m = 0`) and `wait=True`: still 12 GB at 94k points (a disk guard stopped it at under 3 GB free).
3. **Optimizer off during the upload (`max_optimization_threads = 0`, `m = 0`), then switched on once (`m = 16`, one thread):** upload 158 s, merge and index 60 s, **3 segments, 2.5 GB on disk**. For Railway: load with the optimizer off, or the volume needs several times the data's size.

**Results:**

| | time for the five branches (median / max) | same as the exact search |
|---|---|---|
| our exact grouped search (file scan + BM25, previous entry) | 47 / 61 ms | exact by definition |
| Qdrant HNSW, `hnsw_ef = 64` | 15.8 / 16.3 ms | vector top-30 recall 98.9% (min 87%); final top 5 identical in 82/85 branch answers, top 10 in 76/85 |
| Qdrant HNSW, `hnsw_ef = 128` | 16.6 / 20.5 ms | recall 99.3% (min 87%); top 5 83/85, top 10 80/85 |
| Qdrant HNSW, `hnsw_ef = 256` | 16.3 / 24.8 ms | recall 99.6% (min 93%); top 5 84/85, top 10 82/85 |
| Qdrant exact (no HNSW, quantized + rescore) | 120 ms | not compared |
| BM25 over every row (local) | 0.6 ms | — |

Qdrant's times include its HTTP round trip on the same machine; on Railway the private network adds a little more. **Memory:** the Qdrant process held 0.59 GB of its own memory (quantized vectors, HNSW graph, payload indexes) plus 2.0 GB of file pages from reading the full vectors for rescoring (reclaimable cache; whether Railway bills that cache was not checked). **Disk:** 2.5 GB.

**Reading it honestly:**
- Both are fast next to the model calls (seconds each); search is no longer where an answer's time goes.
- Qdrant is about 3× faster but **approximate**: at the best setting, 1 of 85 branch answers had a different top 5 than the exact search. Our search today is exact and identical to what every evaluation number was measured on.
- At 245k passages, keeping the exact file search costs no extra service (Qdrant on Railway was estimated at $11–17 a month). Qdrant pays off as the library grows (the exact scan grows with every passage; the full OpenITI fiqh list is about 387 books against today's 140) or under many users at once (one exact search keeps a CPU busy for about 45 ms).
- **The developer decides** (open item: the spike's vector store and production's). My proposal: keep the exact file search for the spike; revisit Qdrant when the library passes about a million passages or when load tests show many users at once, and measure its accuracy on the labels then.

## One question, timed stage by stage (5 Dec 2026)

**Why:** the developer approved one run with a timer and token counter on every stage, to replace the cost and speed estimates (notes §3.6.1) with measured numbers.

**Method.** `time_question.py` (committed bd304c3): a LangChain callback records every graph node and model call (seconds, input and output tokens, per branch); a wrapper records embedding calls; time to the first section = the first branch to finish. One new question that is in no evaluation set (combining two prayers while travelling), so no call came from the cache; the library index; ask.py's default flags (grader on, summary on). **16 API requests.** Records in `data/timing/20261205T143217Z.json` (git-ignored).

**Where the time went (free NVIDIA tier):**

| stage | time | what it is |
|---|---|---|
| shared search | 4.0 s | first question after loading the library (memory map read, label masks built); warm it is ~50 ms (previous entries) |
| rank, every branch | 26.7 s | embedding each branch's sentence windows (5 batches of 11–31 windows, 3–11k chars). The cache's lock makes the branches wait for each other: the batches finished at 12.7, 16.5, 18.5, 21.8 and 26.7 s, so each took 2–13 s alone |
| picker (`generate`), 5 calls | 0.7–13.1 s | Nemotron 3.5 Lightning 30B, thinking off |
| grader, 4 calls | 16.5–20.9 s | Nemotron 3 Ultra 550B, thinking on (fatwas kept no quote, so no grader call) |
| **first section ready** | **42 s** | all four madhhabs by 60 s |
| summary writer | **160.6 s** | 550B, thinking on: 5,311 output tokens |
| **whole answer** | **221 s** | |

The summary was then **dropped by the code's citation check** (sentences 6, 8, 13 and 14 speak about a madhhab without citing its quotes), so its judge call did not run; an answer whose summary passes the check makes one more 550B call.

**Tokens measured, and what they would cost on a paid host** (list prices from notes §3.6.1; nothing was paid, this ran on the free tier):

| stage | calls | tokens in / out | today's model on a paid host | cheaper candidate |
|---|---|---|---|---|
| picker | 5 | 8,103 / 190 | Nemotron Lightning (DeepInfra 0.06 / 0.16): ~$0.0005 | — |
| grader | 4 | 4,133 / 1,874 | 550B (DeepInfra 0.40–0.50 / 1.76–2.20): ~$0.005–0.006 | gpt-oss-120b (DeepInfra): ~$0.0005; Haiku 5.5: ~$0.0013 |
| summary writer | 1 | 3,233 / 5,311 | 550B: ~$0.011–0.013 | not measured |
| embeddings | 6 requests | 38,739 chars (tokens not reported) | at $0.01 per million tokens: well under $0.001 | — |
| **one answer** | **16** | **15,469 / 7,375 chat tokens** | **~$0.017–0.020** (+ the judge when the summary passes) | |

The 4 Dec estimate was $0.03–0.04 per answer with today's models; the measured figure is about half, because the grader's prompts were shorter than estimated (787–1,255 tokens, not 1,500). The summary is two thirds of the cost and three quarters of the time.

**Reading it honestly:**
- One question only, on the free tier, whose speed is not a paid host's: these times show where the time goes, not what users would wait on a paid host (step 6 measures that, run by run).
- The developer's rule "never minutes" is broken today only by the summary (160 s). The quotes stream earlier: first section at 42 s.
- The 26.7 s of window embedding is partly our own lock (each batch alone took 2–13 s): a code fix, proposed, not made.
- The timer shows no model names (ChatNVIDIA's invocation parameters do not carry `model`; the node tells which model it was) and lists the `branch` node twice; small polish, listed in the checklist.

## Step 6, run 1: our embedding model on DeepInfra (5 Dec 2026)

**Why:** the developer chose DeepInfra for production (5 Dec 2026). DeepInfra hosts our embedding model (`nvidia/Nemotron-3.5-Embed-1B-BF16`, fp16, $0.015 per 1M tokens). If its vectors equal NVIDIA's, the library's 245k vectors stay as they are.

**Method.** The DeepInfra adapter (a8b9704; `FIQH_EMBED_MODEL=deepinfra:<id>|<format>`, its own limiter, cache keys and vector folder). The first request failed with `402` (no balance on the new account; the developer added credit). Then `check_embed_match.py`: 20 spike passages and the 5 dev questions, embedded on DeepInfra in both formats the model card allows, compared with the NVIDIA vectors already in the cache (no NVIDIA request). Then `run_eval.py` on dev and held-out twice, once with NVIDIA's query vectors (cache) and once with DeepInfra's, against the same spike index (`vectors.<slug>` is a git-ignored symlink to `vectors`, allowed because the vectors were shown equal).

**Result:**

| format | cosine to NVIDIA's vectors (25 pairs) |
|---|---|
| `prefixed` (`query: ` / `passage: `, the card's labels) | min 0.9999, median 1.0000, max 1.0000 |
| `plain` (no labels) | min 0.11, median 0.26, max 0.31 |

Search with DeepInfra's query vectors: **every rank identical** to NVIDIA's on the 5 dev and 12 held-out questions (`diff` of the two outputs: no line apart from timing); dev @5 hit 95%, recall 81%, MRR 0.77; held-out @5 hit 98%, recall 77%, MRR 0.87. **24 requests** in all (12 + 12). The slowest search that included a DeepInfra query embedding took 1.26 s; per-call embedding times are measured in run T.

**What it means:** production can embed questions and windows on DeepInfra with today's model and today's index: no re-embedding, every evaluation number still holds. NVIDIA's service already added the labels itself; DeepInfra needs them in the text sent (only what is sent; the stored text is never changed). The Qwen3-8B and BGE-M3 runs (2 and 3) still test whether another model finds better pages.

## DeepInfra chat models, built (5 Dec 2026)

**Why:** the developer chose DeepSeek V4 Flash on DeepInfra for the grader, picker and summary (notes, step 6). The installed NVIDIA client cannot reach DeepInfra (it appends `/v1` to any base URL), so DeepInfra chat uses LangChain's OpenAI client, the client DeepInfra's own docs use.

**Method.** Built by the Haiku implementer to a brief, then reviewed and changed here:
- `chat("deepinfra:<model id>")` (nv.py) returns `core/deepinfra_chat.py`'s `ChatOpenAI` on `https://api.deepinfra.com/v1/openai`: temperature 0, the DeepInfra limiter, the request timeout, a disk cache namespace `<full model string>|thinking=<flag>`. Thinking off sends `reasoning_effort: "none"` (docs.deepinfra.com/chat/reasoning.md). Every NVIDIA string builds exactly what it built before (same cache namespaces).
- **Dependencies:** `langchain-openai==1.8.5` (resolves with `langchain-core==1.8.5`). The resolver first picked `openai` 3.65.0, released the same day; pinned instead to `openai==2.54.0` (uploaded 11 Aug 2026), a release with some months of use, which langchain-openai accepts.
- **Review changes:** (1) the SDK's own retries are off (`max_retries=0`): ToolCaller already retries through `core/retry.py`, and two layers would multiply attempts during an outage (3 × 3). `core/retry.py` now also reads the OpenAI client's errors: `status_code` 429 or 5xx and its timeout and connection errors are retried; any other 4xx fails at once, as for NVIDIA. (2) `max_tokens` goes in the body under that name: ChatOpenAI renames it `max_completion_tokens`, which DeepInfra's chat docs do not list, so the cap could have been ignored.
- **Tests** (no network; an httpx MockTransport records the request; an autouse guard fails any test whose request would leave the process): the endpoint, model id and key header; `reasoning_effort` on and off; `max_tokens` in the body; a forced tool call carries `tool_choice` for the schema name; usage reaches `usage_metadata` (so the stage timer counts tokens); reasoning text in a reply is not read as the answer; the limiter is asked before each request; callbacks pass through; construction makes no request; a missing key is a clear error without the value; status-based retry rules (`tests/test_retry_status.py`).

**Result:** `pytest` 412 passed, `ruff check` and `ruff format --check` clean. 0 requests by design. **One fault in the process:** before the guard was in place, the implementer's first test version sent a few real requests to DeepInfra (at most about 9; the first answered `402`, no balance). In this cloud session the proxy adds the real key to requests for that host, so any sent after the balance was added may have cost a fraction of a cent. The guard now makes that impossible in these tests.

**Next:** step 6 run of the grader (DeepSeek V4 Flash 0731, thinking on) on the dev labels, when the developer says go.

## Step 6, runs 2 and 3: two other embedding models (5 Dec 2026)

**Why:** the developer wants a model other than Nemotron if it does as well or better («if it got same or better results we use it instead»). Candidates from notes §3.6.1: Qwen3-Embedding-8B (the strongest open multilingual model in late-2026 MTEB comparisons) and BGE-M3 (100+ languages, 8k context).

**Method.** Each model embedded the 1,637 spike passages on DeepInfra (`FIQH_EMBED_MODEL=deepinfra:<id>|<format>`, its own vector folder and cache keys; the passages and BM25 are shared), then `run_eval.py` on dev (5 questions) and held-out (12). Query formats from each model's card, not tuned: Qwen gets its instruction on the query side only; BGE-M3 gets the text as it is. Nemotron was scored again from the cache (0 requests) for a side-by-side comparison. The first attempt of run 2 stopped before any request: `DEEPINFRA_API_KEY` was not set in the shell (no `.env` in this container); rerun with the proxy placeholder.

**Result** (hybrid search as the pipeline runs it: vectors + BM25, RRF):

| | Nemotron 3.5 Embed 1B (today) | Qwen3-Embedding-8B | BGE-M3 |
|---|---|---|---|
| dims | 2,048 | 4,096 | 1,024 |
| dev @5: hit / recall / MRR | 95% / 81% / 0.77 | 95% / 82% / 0.79 | 95% / 83% / **0.85** |
| **held-out @5: hit / recall / MRR** | **98% / 77% / 0.87** | 98% / 76% / 0.87 | 96% / 74% / 0.89 |
| held-out @10: hit / recall | 98% / 88% | **100%** / 88% | 98% / 87% |
| requests (passages + questions) | 0 (cache) | 33 + 17 | 33 + 17 |
| embedding time for 1,637 passages | — | 172 s | 106 s |
| slowest search incl. one query embedding | 1.26 s (run 1) | 2.4 s | 0.89 s |

**Reading it honestly:**
- Held-out is the set that decides. At @5, the depth the pipeline uses, Qwen ties Nemotron within one point (recall 76% vs 77%), and BGE-M3 is below it: one more cell missed (الموالاة, Maliki, from rank 3 to 6) and 3 points less recall; its higher MRR means that when it finds a page it ranks it a little higher.
- On the developer's rule («same or better») neither replaces Nemotron. The sets are small (47 held-out cells: one cell is about 2 points), so the three models are close; these numbers cannot show a real difference of a few points either way.
- BM25 carries part of every result (the same word search under each model), which narrows the gaps between embedding models.
- The search times are single requests to DeepInfra, not a speed test (that is run T).

**Decision proposed:** keep Nemotron 3.5 Embed 1B (on DeepInfra in production, same vectors, no re-embedding). Waiting for the developer.

**Cost:** 100 requests in all, under one cent. The two extra vector folders (`vectors.deepinfra-Qwen-…`, `vectors.deepinfra-BAAI-bge-m3-…`, 27 MB and 7 MB) are git-ignored.

## Step 6, run 4: EmbeddingGemma 300M, the cheapest candidate (5 Dec 2026)

**Why:** the developer ruled out any embedding model above today's price (notes, «Embedding price cap»), then asked to test the cheapest long-enough multilingual model on DeepInfra: `google/embeddinggemma-300m`, $0.002 per 1M tokens (7.5× cheaper than Nemotron 1B), 768 dims, 2,048-token limit.

**Method.** As runs 2–3. Formats from the model card (ai.google.dev/gemma/docs/embeddinggemma/model_card), added to `core/embed_formats.py` before any measurement: query `task: search result | query: `, passage `title: none | text: ` (the card's default title for every source; the card says a real title can help, not tried, so nothing is tuned). A passage over the 2,048-token limit would have been refused and reported, never cut: **none was** (1,637/1,637 embedded).

**Result:**

| | Nemotron 1B (today) | **EmbeddingGemma 300M** |
|---|---|---|
| price per 1M tokens / dims | $0.015 / 2,048 | $0.002 / 768 |
| dev @5: hit / recall / MRR | 95% / 81% / 0.77 | 95% / 78% / 0.75 |
| **held-out @5: hit / recall / MRR** | **98% / 77% / 0.87** | 98% / 73% / 0.85 |
| held-out @10: hit / recall | 98% / 88% | 98% / 83% |

50 requests (33 + 17), embedding the 1,637 passages took 167 s; the slowest search including one query embedding 1.4–1.7 s.

**Reading it honestly:** below Nemotron on recall and MRR on both sets (held-out recall −4 points, about two cells' worth), same hit rate. On the developer's rule («same or better») it does not replace Nemotron. Its saving would be about 7 cents per 1,000 answers (embedding is ~1% of an answer's cost), so the price gap does not change the choice.

**All four embedding runs together:** Nemotron 1B is not beaten on held-out by Qwen3-8B (tie), BGE-M3 (−1 hit, −3 recall) or EmbeddingGemma 300M (−4 recall). Proposed again: keep Nemotron 3.5 Embed 1B on DeepInfra.

## Step 6, grader run 1: DeepSeek V4 Flash on the dev labels (5 Dec 2026)

**Why:** the developer chose DeepSeek V4 Flash (pinned snapshot `deepseek-ai/DeepSeek-V4-Flash-0731`) on DeepInfra as the grader candidate. It replaces the 550B only if it meets the bar: every right quote kept, every wrong quote removed (dev 64 labels; then held-out).

**Method.** `eval_grader.py --model "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731" --thinking` (1 neighbouring sentence, as the pipeline), with the stage timer (per-call time).

**First attempt: no reasoning happened.** 56/56 right kept, **5/9 wrong removed** (g55, g56 Maliki; g61, g62 Hanbali kept: passages on what breaks wudu in general, not on blood). Every reply was 8–20 output tokens (read from the cached replies): the verdict alone. Cause: «thinking on» sent nothing, relying on DeepInfra's documented default (`high`, docs.deepinfra.com/chat/reasoning.md), but with a forced tool call the model answered without reasoning. 34 requests; p50 0.67 s.

**Fix (5 Dec 2026):** thinking on always sends an explicit `reasoning_effort`; the level is a setting (`DEEPINFRA_REASONING_EFFORT`, default **low**, developer: «if we can make reasoning effort less than high then please do»; `FIQH_REASONING_EFFORT` overrides it for one run), and the cache key carries the level, so answers given at another level are never reused. A 2-request check with a placeholder arithmetic question: forced tool call at `low` → 27 reasoning tokens; at `none` → 0. 414 tests pass (db79c2d).

**Rerun at effort low:**

| grader | right kept | wrong removed | right quotes removed | p50 / p95 / max per call | requests |
|---|---|---|---|---|---|
| 550B, thinking on (3 Dec, free tier) | 52/55 (95%) | 9/9 (100%) | g02, g53, g57 | slow (free tier) | 0 (cache) |
| DeepSeek V4 Flash, no reasoning | 56/56 (100%) | 5/9 (56%) | — | 0.67 / 1.6 / 2.2 s | 34 |
| **DeepSeek V4 Flash, effort low** | **51/56 (91%)** | **9/9 (100%)** | g16, g18, g49 (Hanbali), g57 (Maliki), g65 (Hanafi) | 1.6 / 9.4 / 10.2 s | 34 |

(The label file today holds 65 quotes, 56 PASS and 9 FAIL, last changed 3 Dec 18:12; the 550B's 52/55 was measured earlier that day. Why there is one PASS more was not traced here; both DeepSeek runs read the current file. A like-for-like comparison is the 550B on the current file, 0 requests if its answers are cached.)

**Reading it honestly:**
- Neither DeepSeek setting meets the bar on dev. Reasoning trades the 4 wrong quotes kept for 5 right quotes removed; at low it removes one right quote more than the 550B did.
- Three of the five right quotes it removed are the ones the developer flipped from FAIL to PASS or questioned (g16 «كلمس النساء», g49 حلقة الدبر under «مس الذكر», still an open question) and their neighbour g18: the same contested مس cluster the 550B grader also disagreed on (3 Dec). g57 is removed by both graders. No label was changed for this run.
- Speed: p50 1.6 s per call, but the slowest calls took 9–10 s (reasoning length varies); the grader's calls in one answer run in parallel per branch, so the slowest call sets the wait.
- Not yet measured: effort medium, and the held-out labels (the 550B's 77/77 and 35/35 there are the bar that counts).

**Rerun at effort medium** (developer: «try medium»; `FIQH_REASONING_EFFORT=medium`, its own cache key):

| grader | right kept | wrong removed | right quotes removed | p50 / p95 / max per call | requests |
|---|---|---|---|---|---|
| DeepSeek V4 Flash, effort low | 51/56 (91%) | 9/9 (100%) | g16, g18, g49, g57, g65 | 1.6 / 9.4 / 10.2 s | 34 |
| **DeepSeek V4 Flash, effort medium** | **51/56 (91%)** | **9/9 (100%)** | g16, g18, g49, g57, g58 | 1.3 / 2.6 / 4.0 s | 34 |

Same counts; one quote swaps (g65 Hanafi kept now, g58 Shafi'i removed: g58 is also the one the 550B removed with one neighbour, 3 Dec). The four removed by both levels are the contested مس cluster (g16, g18, g49) and g57 (removed by the 550B too). Medium was faster than low in this run (p95 2.6 s vs 9.4 s); one run each, so this says more about DeepInfra's load at the time than about the level. More reasoning did not change the result on dev.

## Step 6, grader run 2: DeepSeek V4 Flash on the held-out labels (5 Dec 2026)

**Method.** `eval_grader.py --model "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731" --thinking --labels heldout_grader_labels.json`, effort low (the default; medium was no better on dev). 112 quotes: 77 PASS, 35 FAIL (Opus readers' labels, the 12 disagreements judged by the developer, 3 Dec).

**Result:**

| grader | right kept | wrong removed | requests | p50 / p95 / max per call |
|---|---|---|---|---|
| 550B, thinking on (3 Dec) | **77/77 (100%)** | **35/35 (100%)** | — | slow (free tier) |
| **DeepSeek V4 Flash, effort low** | 75/77 (97%) | 30/35 (86%) | 54 | 1.1 / 2.5 / 4.3 s |

Wrong quotes kept: g04 (Maliki, المضمضة), g29 (Shafi'i) and g34 (Hanbali) on المسح على الخفين, g79 and g82 (Shafi'i, تخليل اللحية). Right quotes removed: g75 (Hanafi), g87 (Maliki).

**Reading it honestly:** on the set that decides, DeepSeek fails the developer's bar on both sides (7 mistakes against the 550B's none), mostly by keeping wrong quotes: passages on the question's topic that do not give the ruling asked, the error the fiqh-retriever paper (arXiv 2608.20246) names as the main one. It is much faster (p50 1.1 s) and cheaper, but the bar is not a trade-off. No prompt, label or threshold was changed for it.

**What it leaves:** the 550B stays the grader. Before production, the 550B must be measured as DeepInfra serves it (fp4, notes §3.6.1), since the 3 Dec numbers are NVIDIA's service. The fallback chain decided today (DeepSeek → gpt-oss-120b → Nemotron) assumed DeepSeek first; for the grader that order no longer holds (for the developer).

## Step 6, grader run 3: the 550B as DeepInfra serves it (5 Dec 2026)

**Why:** DeepSeek failed the bar, so the 550B stays the grader, and production will call it on DeepInfra, which serves a 4-bit (fp4) copy (its model list: `quantization: fp4`; a BF16 copy is listed at $1.00 / $5.00 per 1M). The 3 Dec scores are NVIDIA's service.

**Thinking switch, checked first (3 requests, forced tool call, a placeholder arithmetic question):** DeepInfra's request schema shows no thinking control for this model and its reasoning docs do not list it. Nothing sent → 182 reasoning tokens; the card's `chat_template_kwargs.enable_thinking: true` → the same 182; `reasoning_effort: high` → 267. So, unlike DeepSeek, the 550B reasons with nothing sent, as on NVIDIA. A named level `default` (send nothing) was added so the run matches NVIDIA's setup (9004352; 415 tests).

**Result** (`FIQH_REASONING_EFFORT=default eval_grader.py --model "deepinfra:nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B" --thinking --labels heldout_grader_labels.json`):

| grader, held-out (112) | right kept | wrong removed | p50 / p95 / max per call | requests |
|---|---|---|---|---|
| 550B on NVIDIA (3 Dec) | 77/77 (100%) | 35/35 (100%) | slow (free tier) | — |
| **550B on DeepInfra, fp4** | **73/77 (95%)** | **34/35 (97%)** | 2.1 / 4.8 / 5.5 s | 54 |
| DeepSeek V4 Flash, low | 75/77 (97%) | 30/35 (86%) | 1.1 / 2.5 / 4.3 s | 54 |

Wrong quote kept: g34 (Hanbali, المسح على الخفين; DeepSeek kept it too). Right quotes removed: g62 and g64 (Hanbali, القيء), g80 (Shafi'i) and g83 (Hanbali, تخليل اللحية).

**Reading it honestly:** the DeepInfra copy does not reproduce the 3 Dec score: 5 mistakes where NVIDIA's had none. Two causes are possible and not yet separated: (1) the fp4 copy judges differently from NVIDIA's; (2) run-to-run variation: the 3 Dec 100% came after the developer judged the 12 disagreements, and a reasoning model at temperature 0 is not fully repeatable («Run-to-run differences», 3 Dec). The next check that separates them costs nothing if cached: NVIDIA's 550B on today's held-out file.

## Step 6, grader run 4: NVIDIA's 550B again on today's held-out file (5 Dec 2026)

**Why:** to separate the two possible causes of the DeepInfra copy's 5 mistakes (fp4 copy vs run-to-run variation). The developer ruled out DeepInfra's BF16 copy (too expensive).

**Method.** `eval_grader.py --thinking --labels heldout_grader_labels.json` (the pipeline's grader: NVIDIA `nvidia/nemotron-3-ultra-550b-a55b`, thinking on, 1 neighbour), free tier.

**Result:**

| grader, held-out (112) | right kept | wrong removed | mistakes | calls fresh / cached |
|---|---|---|---|---|
| 550B on NVIDIA, 3 Dec | 77/77 | 35/35 | none | — |
| **550B on NVIDIA, today** | **75/77 (97%)** | **33/35 (94%)** | g04, g34 kept; g75, g87 removed | 16 / 38 |
| 550B on DeepInfra, fp4, today | 73/77 (95%) | 34/35 (97%) | g34 kept; g62, g64, g80, g83 removed | 54 / 0 |
| DeepSeek V4 Flash, low, today | 75/77 (97%) | 30/35 (86%) | g04, g29, g34, g79, g82 kept; g75, g87 removed | 54 / 0 |

**What it shows:**
- NVIDIA's own 550B no longer scores 100% on today's held-out file: 4 mistakes. The DeepInfra fp4 copy makes 5. The two are about equally good; the fp4 copy is not shown to be weaker.
- Only 16 of the 54 calls were fresh: the other 38 found the same prompt in the cache (the 3 Dec answers). So 16 grader inputs differ from 3 Dec. The likely cause is the passage rebuilds after the 3 Dec measurement (the spike now has 1,637 passages, from the line-break and sentence-cut changes), which change a quote's neighbouring sentence; not traced quote by quote.
- The same few quotes trip every grader: g34 (all three), g04, g75 and g87 (NVIDIA today and DeepSeek). They are the hard cases of this set; no label was changed.
- The 3 Dec 100% was one run on the inputs of that day. On today's inputs, no grader meets the developer's bar of 100% / 100%. The bar is the developer's; it is not lowered here.

**Cost:** 16 NVIDIA free-tier requests (no charge); fresh calls took up to 32 s each on the free tier.

## Step 6, grader option B: a panel of three models (5 Dec 2026)

**Why:** no single grader met the bar on today's held-out inputs. A panel of different models voting by majority matched human labels better than one large judge in Verga et al., «Replacing Judges with Juries» (arXiv 2404.18796), at a fraction of the cost. Developer: «try B».

**Method.** The third panel member, gpt-oss-120b on DeepInfra (`openai/gpt-oss-120b`, bf16, $0.037 / $0.17 per 1M, effort low), graded the 112 held-out quotes (`eval_grader.py --model "deepinfra:openai/gpt-oss-120b" --thinking --labels heldout_grader_labels.json`, 54 requests). The vote was then computed in code from the three runs' outputs (no API call): a grader's verdict on a quote is its label unless the run lists the quote as a mistake; valid only because every run judged all 112 (0 «not testable»). A quote is kept when at least 2 of 3 keep it. Script kept in the session scratchpad (`panel_vote.py`), not in the spike: a one-off calculation.

**Result (held-out, 112 quotes: 77 PASS, 35 FAIL):**

| grader | right kept | wrong removed | mistakes |
|---|---|---|---|
| 550B on DeepInfra, fp4 | 73/77 | 34/35 | 5: g34 kept; g62, g64, g80, g83 removed |
| DeepSeek V4 Flash, low | 75/77 | 30/35 | 7 |
| gpt-oss-120b, low | 68/77 (88%) | 26/35 (74%) | 18 |
| **panel of the three, majority** | **74/77** | **33/35** | **5: g04, g34 kept; g62, g64, g80 removed** |
| (for comparison) NVIDIA 550B today + DeepInfra 550B + DeepSeek, majority | 75/77 | 33/35 | 4 |

gpt-oss-120b per call: p50 1.5 s, max 5.3 s.

**Reading it honestly:** the panel makes as many mistakes as the 550B alone (5); it trades one wrong quote removed for one right quote kept. gpt-oss-120b is the weakest grader tested (18 mistakes), so a panel of cheap models built on it is unlikely to do better. g34 is kept by every grader, so no vote removes it. Option B does not reach the bar. The developer said that if the graders are close «most probably we will take the cheapest»; that is recorded as his leaning, not a decision, since the bar is his.

## Held-out label g34 changed by the developer (5 Dec 2026)

**What:** the developer asked whether the labels could be wrong («i think grader should remove the wrong ones, maybe we labbelled wrong?»). The 7 held-out quotes that two or more of the four grader runs disagreed with were listed with their labels and reasons: g04 and g34 (FAIL, Opus readers, never reviewed by the developer); g62, g64, g75, g87 (PASS, already the developer's own decisions, 3 Dec); g80 (PASS, Opus readers, not reviewed). Every quote was shown with its text, question and the readers' reason; the developer was reminded that judging only the quotes graders disagree on raises scores partly by construction.

**Developer's verdict:** «g34 the grader was right»: **g34 FAIL → PASS** (المغني 1/214, «ولا يمسح إلا على خفين…» under «ما مدة المسح على الخفين؟»), applied to `heldout_grader_labels.json` with `confirmed_by_developer` and his words. Labels now 78 PASS / 34 FAIL. g04 and g80 are still waiting for him.

**Re-scored from the saved run outputs (0 requests; one-off calculation in the session scratchpad):**

| grader, held-out (112) | right kept | wrong removed | mistakes |
|---|---|---|---|
| 550B on NVIDIA, today | 76/78 | 33/34 | 3: g04 kept; g75, g87 removed |
| 550B on DeepInfra, fp4 | 74/78 | **34/34** | 4: g62, g64, g80, g83 removed |
| DeepSeek V4 Flash, low | 76/78 | 30/34 | 6 |
| gpt-oss-120b, low | 68/78 | 25/34 | 19 |
| panel of the three DeepInfra models, majority | 75/78 | 33/34 | 4 |

**Then g04 (5 Dec 2026):** developer «g04 we can keep it»; asked which he meant (keep the quote or keep the label), he answered «g04 pass»: **g04 FAIL → PASS** (المدونة 1/122, under «هل المضمضة والاستنشاق واجبان في الوضوء؟»), applied with `confirmed_by_developer`. Labels now 79 PASS / 33 FAIL; g80 still waits.

| grader, held-out (112), re-scored, 0 requests | right kept | wrong removed | mistakes |
|---|---|---|---|
| 550B on NVIDIA, today | 77/79 | **33/33** | 2: g75, g87 removed |
| 550B on DeepInfra, fp4 | 74/79 | **33/33** | 5: g04, g62, g64, g80, g83 removed |
| DeepSeek V4 Flash, low | 77/79 | 30/33 | 5 |
| gpt-oss-120b, low | 69/79 | 25/33 | 18 |
| panel of the three DeepInfra models, majority | 76/79 | **33/33** | 3: g62, g64, g80 removed |

After the developer's two verdicts, three graders remove every wrong quote on held-out; every remaining mistake of the 550B and the panel is a right quote removed. Caveat (as on 3 Dec): both changes were on quotes the graders disagreed with, so the rise is partly by construction.

**Then g80 (5 Dec 2026):** developer: «g80 answers the question»: label **PASS kept**, now `confirmed_by_developer`. No score changes (the table above stands). All 7 disputed held-out quotes now carry the developer's verdict.

## Grader evidence mode: the grader must show its words, and code checks them (5 Dec 2026)

**Why:** after the developer's label verdicts, graders still disagree on quotes that only mention the question's issue. The developer suggested a stricter prompt («maybe we should also modify the prompt that we send to graders to be more strict so they all can return same answers?»). A stricter rubric would change his labelling rule, so the design proposed instead keeps the rubric word for word and asks for proof: for each quote it accepts, the grader copies the sentence or sentences of that quote that give the ruling, the disagreement or the evidence, and code checks the copy. Developer: «ok».

**Method and sources (research first):**
- Evidence and verdict in **one call**, evidence first in the reply schema: asking a judge to point at its grounds before the verdict is the common practice for LLM judges; a separate evidence step before the judge did not help in arXiv 2608.05353.
- Judge **answer-bearing**, not topical, relevance: a passage that names the topic without answering it is the usual false positive of relevance judges (arXiv 2510.21440). The evidence copy makes the judge show the answering words, which a topical mention cannot supply.
- Self-consistency (arXiv 2510.27106) and a panel of judges (Verga et al., arXiv 2404.18796) are the other known fixes; the panel was measured today (option B) and did not beat the 550B alone.
- **No source describes code-verified judge evidence:** checking the judge's copy letter for letter against the quote is our own design, the same check `core/quote_check.py` already applies to every quote shown.

**Built (Haiku implementer, reviewed against the brief):**
- `core/graded_quote.py` (`GradedQuote`: number, evidence), `core/evidence_grade.py` (`EvidenceGrade`: accepted list).
- `core/evidence_check.py`: `evidence_problem(evidence, quote)`: whitespace collapsed by `quote_check`'s own helper, at least `MIN_CHARS` (20) characters, and every letter and tashkeel mark found in **the quote itself**, not in the neighbouring sentences shown around it.
- `core/answer_grader.py`: `PROMPT_EVIDENCE` is today's `PROMPT` with only the last instruction changed (the rubric lines are identical; a test asserts the two prompts differ in exactly that line). `AnswerGrader(evidence=False)` is today's grader, same prompt, schema and cache keys. With evidence on, a quote is kept only if the model accepted it **and** one of its evidence copies passes; otherwise it is removed with `grader: evidence not found in the quote (<reason>)`.
- `eval_grader.py --evidence` prints how many accepted quotes the evidence check dropped, with the id and reason for each.
- Not changed: `graph_factory`, `ask.py`, `serve.py`, pipeline defaults.

**Result:** 18 new tests (fakes, placeholder text only); `uv run pytest -q` 433 passed, `ruff check` and `ruff format --check` clean. No API requests. **Not measured yet:** next, dev labels with DeepSeek (low) and with the 550B on DeepInfra (about 70 requests, about 10 cents), then held-out once.

## Grader evidence mode, run 1 on dev: the check fails on a design fault (5 Dec 2026)

**Run:** `eval_grader.py --model deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731 --thinking --evidence` (effort low, 1 neighbouring sentence, dev labels). 34 requests, p50 3.2 s, p95 7.4 s, max 13.2 s (without evidence mode: p50 1.6 s).

**Result: 18/56 right quotes kept, 9/9 wrong removed** (the same model without evidence mode: 51/56, 9/9). The evidence check dropped 31 accepted quotes.

**Why, from the cached replies (0 requests; replay scripts in the session scratchpad):**

| cause of a failing evidence copy | count |
|---|---|
| an exact copy that runs past the quote into the neighbouring sentence | 24 |
| not an exact copy (changed, shortened or paraphrased) | 5 |
| several separate sentences joined (each one exact) | 2 |

The grader is shown each quote with its neighbouring sentences (`--context 1`, as in the pipeline), and nothing in the text marks where the quote itself ends. So it cannot know which words the check will accept, and an instruction not to copy from the neighbours cannot work. **The fault is in the design (mine), not in the model.**

**What a fix would give, measured from the same cached replies (0 requests, dev only):** checking the copy against the text the grader was shown (quote plus neighbours) instead of the quote alone: **42/56 right kept, 9/9 wrong removed**, 7 copies still failing. Still below the same model without evidence mode (51/56): asked for evidence, DeepSeek also accepts fewer right quotes (7 more not accepted at all).

**Not done:** the 550B run (it would meet the same fault). Waiting for the developer: the fix (check against the shown text, which the reader also sees; or mark the quote's own text in what the grader is shown) or dropping evidence mode.

## Grader evidence mode, run 2 on dev: worse, dropped (5 Dec 2026)

**What:** the developer chose to try once more with the quote marked («try 2»): in evidence mode the quote's own text is wrapped in `<الاقتباس>…</الاقتباس>` inside the text the grader sees, and the last instruction says to copy from between the tags (delimiting part of a prompt with tags: the Anthropic and OpenAI prompt-engineering guides). The check is unchanged. Before the run the developer set the rule: «if results are worse then we return back to what we were doing… if it went right, then we continue».

**Run:** `eval_grader.py --model deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731 --thinking --evidence`, dev labels, 34 requests, p50 3.6 s, p95 11.4 s.

| DeepSeek V4 Flash (low), dev | right kept | wrong removed |
|---|---|---|
| without evidence mode | 51/56 | 9/9 |
| evidence mode, run 1 (quote unmarked) | 18/56 | 9/9 |
| **evidence mode, run 2 (quote marked)** | **34/56** | 9/9 |

The marks helped (15 copies dropped by the check instead of 31), but asking for evidence still costs right quotes, both through failed copies and through fewer quotes accepted. **Worse than without evidence mode, so dropped** by the developer's rule. The 550B and held-out runs were not made. The code stays in the spike, off by default (`--evidence` only), so it can be measured again if the developer asks.

**Back to:** the grader decision (550B, DeepSeek or the panel) and the fallback chain's grader order.

## Grader self-consistency (option 1): DeepSeek asked three times, dev (5 Dec 2026)

**Why:** the developer asked whether a prompt change could make the grader keep all 56 right dev quotes. Writing prompt lines aimed at the dropped quotes would game the score, so two general methods were proposed and he chose both («1 and 2»). This is option 1.

**Method and source:** self-consistency (Wang et al. 2022, arXiv 2203.11171; for LLM judges arXiv 2510.27106): ask the same model several times with sampling on and vote. Built (Haiku implementer, reviewed): `chat(..., sample=N)` / `eval_grader.py --sample N`; sample 0 is today's temperature-0 run with its old cache; sample N ≥ 1 samples at `SAMPLE_TEMPERATURE` = 0.6 (the middle of the 0.5–0.7 range in Wang et al.) with its own cache namespace. 445 tests pass. The vote is computed offline from the three runs' outputs (`panel_vote.py` in the session scratchpad, now also "keep if any keeps it").

**Run:** DeepSeek V4 Flash 0731 on DeepInfra, effort low, 1 neighbouring sentence, dev labels. Sample 0 from the cache (0 requests), samples 1 and 2 fresh (34 + 34 requests; p50 1.9 s and 1.8 s).

| DeepSeek, dev (56 right, 9 wrong) | right kept | wrong removed | mistakes |
|---|---|---|---|
| sample 0 (temperature 0) | 51/56 | 9/9 | g16, g18, g49, g57, g65 |
| sample 1 | 51/56 | 9/9 | g16, g18, g49, g57, g60 |
| sample 2 | 52/56 | 7/9 | g16, g49, g57, g58, g59, g61 |
| **majority of 3** | **52/56** | **9/9** | g16, g18, g49, g57 |
| keep if any of 3 keeps it | 53/56 | 7/9 | g16, g49, g57, g59, g61 |

**Reading it:** the majority vote is a little better than one call (one more right quote kept, every wrong quote still removed) at three times the grader cost (~$0.90 per 1,000 answers instead of ~$0.30). "Keep if any" keeps two wrong quotes, so it is worse on the side the developer cares about most. g16, g49 and g57 are dropped by all three samples, so no vote can keep them; g49 is one of the developer's open questions («الدبر is the الذكر I guess»). Not run on held-out yet (one run, then report).

## Grader few-shot examples (option 2), dev (5 Dec 2026)

**Decision:** the developer allowed real questions and quotes from his labels in the grader prompt as examples («yes allow examples»), on two conditions: a question never sees its own examples; held-out questions get dev examples only, run once. Recorded in the notes. Vote not to be run on held-out for now («don't run vote now»).

**Method and sources:** in-context examples (Brown et al. 2020, arXiv 2005.14165); labels balanced and order fixed, since models lean to the majority label and the last example (Zhao et al. 2021, arXiv 2102.09690); few-shot judge prompts (Zheng et al. 2023, arXiv 2306.05685). Built (Haiku implementer, reviewed): `core/grader_example.py`, `core/grader_examples.py` (`GraderExamples.for_question`: pool = the dev labels of every *other* question; 3 PASS and 3 FAIL drawn at random with a fixed seed per question, never chosen by which help; order FAIL, PASS, …), `PROMPT_EXAMPLES` (today's rubric unchanged, the example block after it), `eval_grader.py --examples K` (pool always `grader_labels.json`). 463 tests pass.

**Run:** DeepSeek V4 Flash 0731, effort low, 1 neighbouring sentence, `--examples 3`, dev labels. 34 requests, p50 2.0 s, p95 7.1 s.

| DeepSeek, dev (56 right, 9 wrong) | right kept | wrong removed | right quotes removed |
|---|---|---|---|
| no examples (sample 0) | 51/56 | 9/9 | g16, g18, g49, g57, g65 |
| **3 + 3 examples** | **49/56** | 9/9 | g02, g16, g18, g49, g57, g60, g65 |

**Reading it:** the examples did not help: the same five right quotes are still removed, plus g02 and g60. One draw of one size was run; trying other seeds or sizes until one scores better would be tuning on the answers, so it was not done. Not run on held-out.

## Grader self-consistency on held-out (5 Dec 2026)

**Run:** the developer first asked for one DeepSeek run on held-out (replayed from the cache, 0 requests: 77/79, 30/33, as before), then «try deep seek with the 3 times». Samples 1 and 2 (temperature 0.6) on `heldout_grader_labels.json`, no examples; 54 + 54 requests, p50 1.6 s and 1.5 s. Vote offline.

| DeepSeek V4 Flash (low), held-out (79 right, 33 wrong) | right kept | wrong removed | mistakes |
|---|---|---|---|
| sample 0 (temperature 0) | 77/79 | 30/33 | g29, g75, g79, g82, g87 |
| sample 1 | 77/79 | 30/33 | g40, g75, g79, g82, g87 |
| sample 2 | 74/79 | 31/33 | g17, g73, g75, g76, g79, g82, g87 |
| **majority of 3** | **77/79** | **31/33** | **g75, g79, g82, g87** |
| keep if any of 3 keeps it | 77/79 | 29/33 | 6 |
| (for comparison) NVIDIA 550B, one call | 77/79 | 33/33 | g75, g87 |

**Reading it:** the vote removes one more wrong quote than one call (g29), but g79 and g82 (two Shafi'i quotes under the beard question) are kept by all three samples, so no vote removes them. DeepSeek with a vote: 4 mistakes, 2 of them wrong quotes shown; the 550B: 2 mistakes, none of them a wrong quote shown. g75 and g87 are removed by every grader tested. Grader cost per 1,000 answers: DeepSeek ×3 ~$0.90, the 550B ~$6.

## Held-out labels g79 and g82 changed by the developer; every grader re-scored (5 Dec 2026)

**What:** the developer asked for the exact quotes DeepSeek (one call) got wrong on held-out, read them, and decided: «g79 has the answer.» and «g82 also can be accepted as an answer.» Both are Shafi'i quotes from المجموع 1/374 under «هل تخليل اللحية واجب في الوضوء؟», on washing the skin under a thin beard; both had been FAIL by his own decision on 3 Dec (agreeing with the 550B). **g79 and g82 FAIL → PASS**, applied to `heldout_grader_labels.json` with `confirmed_by_developer` and his words. Labels now 81 PASS / 31 FAIL.

**Re-scored from the saved run outputs (0 requests):**

| grader, held-out (112) | right kept | wrong removed | mistakes |
|---|---|---|---|
| **DeepSeek V4 Flash (low), majority of 3 samples** | **79/81** | **31/31** | **2: g75, g87** |
| DeepSeek V4 Flash (low), one call | 79/81 | 30/31 | 3: g29, g75, g87 |
| 550B on NVIDIA, today | 77/81 | 31/31 | 4: g75, g79, g82, g87 |
| panel of the three DeepInfra models, majority | 76/81 | 31/31 | 5 |
| 550B on DeepInfra, fp4 | 74/81 | 31/31 | 7 |
| gpt-oss-120b, low | 69/81 | 23/31 | 20 |

**Caveat, as on 3 Dec and for g34 and g04:** these changes are on quotes the graders were shown to get wrong, so the rise is partly by construction; both labels moved toward DeepSeek's verdict and away from the 550B's. g75 and g87 (both the developer's PASS) are removed by every grader tested.

**g75, why DeepSeek removes it (developer's question):** the saved reply holds only the verdict (`accepted: [2]`); DeepSeek's reasoning is not kept (langchain-openai does not keep DeepInfra's `reasoning_content`). The text it was shown opens with the neighbouring sentence «(أما) تفسيره فالغسل في اللغة…» and the quote is the rule of the full bath (ركن الغسل من الجنابة); the sentence on the beard («ويجب إيصال الماء إلى أثناء اللحية كما يجب إلى أصولها») sits inside that rule, and the question asks about wudu. The likely reading, the same as the Opus reader's reason for FAIL, is "a ruling for ghusl, not wudu". This is an inference, not the model's stated reason.

## Grader switched to DeepSeek V4 Flash, one call (5 Dec 2026)

**Decision:** developer: «i think we can depend on deepseek.. use it its much cheaper and we can switch later.», then «i don't want the vote in the pipeline.. asking once is ok». A 3-call vote had been briefed; it was stopped mid-build and its files removed before review (nothing of it is in the change).

**Change (Haiku implementer, reviewed):** `core/config.py`: `GRADER_MODEL = "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"` (the pipeline builds it with thinking on, i.e. effort low); `SUMMARY_MODEL` was `= GRADER_MODEL`, so it is now the 550B's name written out, unchanged in value; `tests/test_config_models.py` guards both. `graph_factory`, `branch_graph`, `eval_grader` unchanged. 465 tests pass, ruff clean.

**Check (0 requests, from the cache):** `eval_grader.py --thinking` with the new default model: dev 51/56 right kept, 9/9 wrong removed; held-out 79/81, 30/31 (mistakes g29 kept; g75, g87 removed). The same numbers as the measured runs, so the pipeline's grader is the one measured.

## Grader fallback: DeepSeek, then the 550B (5 Dec 2026)

**Decision:** developer: «yes set deepseek then 550B» (gpt-oss-120b, second in the general chain, was the weakest grader measured). He asked when the 550B is used; answer given and built as follows.

**When:** only when DeepSeek gives **no verdict**: the call fails after its tries (timeout, dropped connection, 429, 5xx), the API refuses it (any HTTP error), or the reply has no valid tool call. A verdict that rejects every quote is a verdict: no second opinion. If the 550B also gives no verdict, the section shows no quotes, only the nearest-passage links (developer's 3 Dec rule, unchanged).

**Method and source:** retry the primary for transient errors, then try the next model: the "fallbacks" pattern in LangChain's docs, built in our own `ToolCaller` so the retry rule stays in one place (`core/retry.py`).

**Built (Haiku implementer, reviewed):** `core/config.py`: `GRADER_FALLBACK_MODEL` (the 550B on NVIDIA; `None` = no fallback), `GRADER_TIMEOUT = 30` s per DeepSeek try (its slowest call on 5 Dec was 15 s; the default 180 s would keep a reader waiting minutes), `GRADER_ATTEMPTS = 2`. `core/tool_caller.py`: an optional fallback `ToolCaller`, a logged warning and a counter `ToolCaller.fallbacks_used` each time it is asked. `AnswerGrader`, `BranchGraph` and `GraphFactory` pass it through; `eval_grader.py` prints `fallbacks used: N` (always 0 there: it measures one model). Worst-case wait before the 550B: about 65 s (two 30 s tries and a 5 s pause). The 30 s timeout also applies to the rewriter (off) and the span extractor (`--extract`), which share the grader's model. 23 new tests, 488 pass, ruff clean. Held-out from the cache: 79/81, 30/31, 0 requests, fallbacks used 0.

## Picker P4, run 1: DeepSeek picks the windows, dev (5 Dec 2026)

**Built first:** `ask.py --picker MODEL` (`GraphFactory(picker=...)`, default `CHAT_MODEL`, the old cache kept); 5 tests, 493 pass.

**Run:** developer: «yes start run 1 with deepseek flash.. I think we will use it». `uv run python ask.py --all --library --set evalset.library.json --no-summary --picker deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731` (thinking off). Grader: DeepSeek, one call, with the 550B fallback (today's default). 63 requests, 72 s for 5 questions.

| dev, library, summary off | sections answered | on a confirmed page | quotes shown | removed by the grader |
|---|---|---|---|---|
| last baseline (5 Dec, `ask_dev_lib2`): Lightning picker, 550B grader | 20/20 | 19/20 | 41 | 8 |
| **DeepSeek picker, DeepSeek grader** | 20/20 | **15/20** | 56 | **0** |

Sections not on a confirmed page: Maliki in 4 of 5 questions (camel meat, touching a woman, sleep, bleeding) and Hanbali bleeding. The grader ran on every section (its progress lines are in the log) and removed nothing. The fatwa branch found nothing, with one window refused by the content filter in 4 questions, as in the baseline.

**Reading it honestly:** two steps differ from the baseline (picker and grader), so this run cannot say which one moved the score. The DeepSeek picker picks more (56 quotes against 41) and the DeepSeek grader removed none of them, against 8 by the 550B. Next: the baseline with today's grader (Lightning picker + DeepSeek grader), so the picker is the only change; Lightning's picker calls should replay from the cache.

## Picker baseline with today's grader; the page labels do not cover the batch-3 books (5 Dec 2026)

**Run:** developer: «yes run it». `uv run python ask.py --all --library --set evalset.library.json --no-summary` (Lightning picker, DeepSeek grader with the 550B fallback). 36 requests, 46 s.

| dev, library (245,334 passages), summary off, DeepSeek grader | answered | on a confirmed page | quotes | removed by the grader | requests | time |
|---|---|---|---|---|---|---|
| Lightning picker | 19/20 (Hanbali bleeding empty → nearest-passage links) | 15/20 | 45 | 8 | 36 | 46 s |
| DeepSeek picker (run 1 above) | 20/20 | 15/20 | 56 | 0 | 63 | 72 s |

**What the page score cannot say:** both pickers miss a confirmed page in the same five sections (Maliki in four questions, Hanbali bleeding). The library has grown since the dev labels were made (131,736 → 245,334 passages with batch 3), and `evalset.library.json` holds no page of the batch-3 books those sections now quote (عيون الأدلة, الممتع في شرح المقنع, العدة شرح العمدة: 0 entries each). Read by me, the Maliki camel-meat quote from عيون الأدلة answers the question («فأما إذا أكل لحم الإبل فلا وضوء عليه»), so "not a confirmed page" there means "not labelled", not "wrong". The drop from 19/20 in the 5 Dec morning baseline is the library's growth, not the grader or the picker.

**What can be said:** with the grader the same, the DeepSeek picker answered one more section (Hanbali bleeding, from batch-3 books), showed 11 more quotes, and none of its picks was removed by the grader (Lightning's: 8). It was slower here (72 s against 46 s for 5 questions), partly because the grader had more quotes to judge. Whether its extra quotes are right needs labels for the batch-3 books.

## Picker P4: the quotes only one picker showed, read by me (5 Dec 2026)

**What:** the developer asked me to judge the extra quotes of the DeepSeek picker. From the two dev logs (no requests; `quotes_from_log.py` in the session scratchpad matches question, madhhab and passage id): **17 quotes shown only with the DeepSeek picker, 6 only with Lightning** (56 − 45 = 11 is the net difference). Each read against the developer's rubric (pass if any part gives the ruling, the scholars' disagreement or the evidence for the question asked). This is my reading, not a label: labels change only when the developer confirms.

**DeepSeek only (17): all 17 pass on my reading.**

| # | question | madhhab | book | what answers |
|---|---|---|---|---|
| 1 | camel meat | Hanafi | الأصل 1/43–47 | «ليس شيء من الطعام ينقض الوضوء» (camel meat named) |
| 2 | camel meat | Maliki | عيون المسائل 1/77–79 | «إذا أكل لحم الإبل فلا وضوء عليه [عندنا]» |
| 3 | camel meat | Shafi'i | المهذب 1/51–53 | «أكل شيء من اللحوم لا ينقض… وحكى ابن القاضي قولا آخر…» with evidence |
| 4 | camel meat | Shafi'i | المجموع 2/59–60 | the weakest: mostly camel milk, but states Ahmad's view on the meat «وكذا قولنا القديم» |
| 5–6 | camel meat | Hanbali | الممتع 1/174–176 (two windows) | «السابع: أكل لحم الجزور» with the hadith; the reply to the abrogation claim |
| 7 | touching a woman | Maliki | عيون المسائل 1/73–77 | the five views, Malik's «مسها لشهوة ينقض» |
| 8 | sleep | Shafi'i | كفاية النبيه 1/387–390 | «زوال العقل إلا النوم قاعدا مفضيا…» with the hadith |
| 9 | sleep | Hanbali | الشرح الكبير 1/180–181 | the three kinds of sleep and their rulings |
| 10 | touching the penis | Hanafi | التجريد 1/183–185 | the Hanafi argument, and the opponents' evidence (Busra's hadith) |
| 11 | touching the penis | Hanafi | شرح مختصر الطحاوي 1/378–381 | «ولا وضوء على من مس شيئا… من فرج» |
| 12 | touching the penis | Maliki | شرح التلقين 1/192–195 | the disagreement on touching by forgetting and touching another's |
| 13 | touching the penis | Hanbali | الإنصاف 1/201–202 | «الصحيح من المذهب: أن مس الذكر ينقض مطلقا» and the other narrations |
| 14 | bleeding | Hanafi | الفتاوى الهندية 1/9–10 | «ما يخرج من غير السبيلين ويسيل… من الدم» among the nullifiers |
| 15 | bleeding | Hanafi | البناية 1/258–260 | «والدم والقيح إذا خرجا من البدن فتجاوزا…» |
| 16 | bleeding | Hanbali | الممتع 1/169–170 | a little blood does not nullify «على المذهب»; another narration that it does |
| 17 | bleeding | Hanbali | العدة 1/35–36 | «دم وقيح فينقض كثيره… ولا ينقض يسيره» |

**Lightning only (6): all 6 pass on my reading:** Hanbali camel meat (كشاف القناع 1/130–131, «ووجب الوضوء من أكل لحم الجزور»), Shafi'i sleep (المجموع 2/15–16), Hanbali sleep (المغني 1/128–130; العدة 1/35–37), Hanafi touching the penis (المحيط البرهاني 1/74–75, «ومس الذكر لا ينقض الوضوء بحال»), Maliki touching the penis (المقدمات الممهدات 1/100–101, the disagreement in the hadith).

**Reading it:** on dev, every quote that only one picker found answers the question; the DeepSeek picker found more of them (17 against 6) and filled the one section Lightning left empty (Hanbali bleeding: quotes 16–17). One reader, 23 quotes, dev only: held-out is still to run before the picker is switched.

## Picker switched to DeepSeek V4 Flash, with Lightning as its fallback (5 Dec 2026)

**Change (Haiku implementer, reviewed):** `core/config.py`: `PICKER_MODEL` (DeepSeek V4 Flash 0731 on DeepInfra, thinking off), `PICKER_FALLBACK_MODEL = CHAT_MODEL` (Lightning), `PICKER_TIMEOUT = 30`, `PICKER_ATTEMPTS = 2`; `CHAT_MODEL` unchanged. `BranchGraph(picker_fallback_llm=...)` uses the fallback `ToolCaller` already built for the grader. `GraphFactory` defaults to `PICKER_MODEL` (a DeepInfra picker gets the timeout; an NVIDIA picker is called as before) and passes the fallback unless it is the picker itself. `ask.py --picker` defaults to `PICKER_MODEL` and prints `fallbacks used: N` (one counter for the picker and grader fallbacks). `serve.py` and `time_question.py` build the default graph, so they use the DeepSeek picker too. 13 new or changed tests; 506 pass; ruff clean.

**Check:** `ask.py --all --library --set evalset.library.json --no-summary` with the defaults: 20/20 answered, 15/20 on a confirmed page (the batch-3 label gap), **54 quotes** (run 1: 56), 0 removed by the grader, fallbacks used 0, **27 requests**, 19.6 s.

**Why not 0 requests:** LangChain's cache key (`llm_string`) holds every setting of the chat model, the timeout included, so a picker built with `timeout=30` does not find the answers cached without it, and the picker was asked again (the grader's calls replayed: it already had the timeout in run 1). DeepSeek at temperature 0 then picked slightly differently (54 against 56 quotes): its replies are not fully repeatable, as seen for the grader's samples. Keep in mind for the cache rule: a changed timeout or any other client setting costs a fresh run.


## Summary S2, the judge: DeepSeek V4 Flash judges the 57 labelled sentences (5 Dec 2026)

**What:** `eval_judge.py --model deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731` (thinking on, effort low): DeepSeek judges the 5 saved summaries (written by the 550B) against their cited quotes; labels are the two Opus readers' (`summary_labels.json`, 21 of 57 unsupported; the scholar's ground truth still pending). Developer: «yes start the summary test».

**Result:** **unsupported caught 6/21 (29%)**, supported passed 35/36 (97%), judge errors 0, **5 requests**. Bar: 100% caught. **Fails the bar by far:** 15 unsupported sentences would be shown. Missed kinds: arguments and evidence given to a madhhab (s09, s10, s18, s19, s56), views given to the wrong madhhab or as «مطلقاً» (s14, s15, s27, s28), cross-madhhab comparisons the quotes do not state (s13, s22, s23, s25, s29), a detail beyond the quote (s44). One false flag (s21).

**Not measured before:** the 550B judge has no score on these labels (the run waited for the scholar's labels), so there is no baseline yet. Nothing changed in the pipeline (`SUMMARY_MODEL` stays the 550B).

**Same judge at effort medium** (developer: «yes run it with medium»; `FIQH_REASONING_EFFORT=medium`, this run only): **unsupported caught 6/21 (29%)**, supported passed 36/36 (100%), judge errors 0, **5 requests, 2 min 3 s**. Medium does not catch more; it caught a slightly different set (s09 now caught, s16 now missed; s21 no longer wrongly flagged). Fails the bar the same way. Cost: under $0.03 at DeepInfra's $0.09/$0.18 per million tokens.

## Summary S2, the writer: DeepSeek V4 Flash writes the 5 dev summaries, I read every sentence (5 Dec 2026)

**What (developer: «run the deepseek as a summarizer, then you check if it gets everything or no»):** new run options `--summary-model`, `--judge-model`, `--summary-effort` (Haiku implementer, reviewed; defaults unchanged, 513 tests). `ask.py --all --library --set evalset.library.json --summary --summary-model deepinfra:…DeepSeek-V4-Flash-0731 --judge-model (same) --summary-effort medium --save …`. Saved as `summaries_dev_deepseek.jsonl` (78 sentences, shown and dropped). **7 requests, 160.5 s for all five questions** (picker and grader from the cache; 5 writer calls, 2 judge calls). Answers unchanged: 20/20 sections, 54 quotes, 0 removed by the grader.

**Pipeline outcome:** 1 summary shown (touching a woman), 4 dropped: 3 by the code citation check (a sentence speaks about a madhhab without citing that madhhab's quotes), 1 by the DeepSeek judge (bleeding, sentence 7).

**My reading (one reader, Opus, not blind to the model; every sentence against its cited quotes, SUPPORTED only if the quotes say all of it):**

| Summary | Sentences | Supported | Unsupported | Borderline |
|---|---|---|---|---|
| Camel meat (dropped by code) | 9 | 9 | 0 | 0 |
| Touching a woman (shown) | 19 | 18 | 1: s19 «عموم النص» given as the argument for «معتبر بالشهوة»; the quote uses them for two things | 0 |
| Sleep (dropped by code) | 26 | 25 | 1: s2 a consensus reported by Ibn al-Qattan stated as fact; the Maliki and Shafi'i quotes disagree | 0 |
| Touching the private part (dropped by code) | 15 | 11 | 2: s8 a general statement narrowed to «من المالكية»; s15 the abrogation argument given to Ahmad (the author's reasoning; Ahmad only called the hadith sound) | 2: s7 «يستمر على قول» turned into «قال»; s14 al-Mawardi's evidence (about the anus) given to al-Shafi'i |
| Bleeding (dropped by judge) | 9 | 7 | 2: s7 the Maliki argument inverted and taken from another issue; s8 Umar's report (about istinja after wind) given as evidence on blood | 0 |
| **Total** | **78** | **70 (90%)** | **6 (8%)** | **2** |

**Reading it:** DeepSeek writes far closer to the quotes than the 550B did (the 550B's 57 sentences: 21 unsupported, 37%, by two blind Opus readers). Its errors are the same kinds: an argument moved to another issue or person, a reported claim stated as fact, a group narrowed. **The one summary the pipeline showed carries one unsupported sentence (s19)**, which the DeepSeek judge passed; so DeepSeek as judge is still not safe (6/21 on the labels). The code citation check dropped one summary with no wrong sentence (camel meat: sentence 2 states the Hanafi view citing only a Maliki book's report of it). Time: about 30 s a question for writer + judge, against minutes with the 550B.

## Summary S2, the 550B judge baseline; decision: DeepSeek writes and judges (5 Dec 2026)

**550B judge (developer: «run the 550B judge»):** `eval_judge.py` (default model, NVIDIA 550B, thinking on). The run stopped on a dropped connection to the proxy (`RemoteDisconnected`) after 9 min, with 2 of 5 summaries judged. In those two: **1 of 8 unsupported caught** (s09 caught; s10, s13, s14, s15, s16, s18, s19 missed); no score line printed. Already far below the bar; not rerun.

**Neither judge is safe:** DeepSeek 6/21 at low and medium; the 550B 1/8 on the part it finished. A wrong summary sentence can reach the reader with either. **Known gap**, open until the extractive summary or a better judge closes it.

**Decision (developer, 5 Dec 2026: «deepseek writes and judges.. isnt it cheaper right?»):** the pipeline's summary writer and judge become DeepSeek V4 Flash 0731, effort medium: 70/78 sentences supported as writer against the 550B's 36/57, about 30 s a question against minutes, about 30 times cheaper, and no worse as judge. Previous: the 550B for both.

## Two-part answer: steps 0–3 (5 Dec 2026)

**What (developer approved: «Answer in two parts»; plan `docs/plans/fiqh-two-part-answer.md`):** the checked quotes reach the reader as soon as every branch has finished; the summary appears above them only after the code check and the judge; summary text is never streamed.

- **Step 0:** ADR 0106 amended in place (decision 8; still Proposed; developer's choice, no ADR 0107).
- **Step 1:** frames `FiqhAnswerPartial` and `FiqhAnswerSummaryDropped` drawn, rebuilt, `check:html` clean; **approved by the developer** with the Arabic and English wording (plan, «Frames and wording approved»).
- **Step 2 (Haiku, reviewed):** `AnswerPayload.from_state(..., summary_pending=False)`; pending never carries a summary or a dropped flag. 6 tests.
- **Step 3 (Haiku, reviewed):** `QuestionRunner` publishes `status "partial"` once, at the first root `values` state with every branch finished and some checked quotes; a failure or timeout after it ends `done` with the quotes and the summary dropped (never `failed` over checked quotes). Method: LangGraph `stream_mode="values"` gives the full state after each step (docs.langchain.com, LangGraph «Streaming»); the docs do not say the branch step's state comes before the summarize step, so a test on the **real compiled `FiqhGraph`** with fake nodes checks it: observed order = all-branches state, then the `summarize` progress event, then the final state. 10 tests; 532 pass.
- **Gates in this session:** PHP 8.5.13 was already here (the plan had said 8.3); Node 26.14.0 installed from nodejs.org (checksum checked). `composer qa` needs MySQL and Redis started and the cloud's `DB_USERNAME=root` / `CACHE_STORE=redis` overrides removed; baseline: 2,265 passed, 14 failing outside Fiqh (environment). Mobile lint, tsc and the 93 fiqh Jest tests pass on Node 26. Details in the plan, «Gates in the cloud session».

## The answer as a chat: frames approved, card frames replaced (5 Dec 2026)

**What (developer: «I want it to be streamed like an ai, with a link to everything under it»; then «new chat frames are good, replace the old ones»):** the answer is one flowing chat reply instead of five cards: the question bubble, a «بحثنا في N أقسام» row, the labelled summary at the top, then each madhhab's heading with its exact quotes in «…» and a citation chip «book — page» after each; a chip opens a bottom sheet with the full passage.

- **Method:** reference was the developer's screen recording of another Arabic fiqh app; drawn from the existing tokens (ADR 0010, 0087); Haiku drew the first three frames, I reviewed the renders at 390 × 844.
- **Result:** `FiqhChatAnswer`, `FiqhChatStreaming`, `FiqhCitationSheet` approved. The card frames `FiqhAnswer`, `FiqhAnswerPartial`, `FiqhAnswerSummaryDropped`, `FiqhAnswerEmpty` removed; the dropped and nothing-found states redrawn in the chat style as `FiqhChatSummaryDropped` and `FiqhChatEmpty`, same approved wording, awaiting approval. Two stale ids dropped from the build script's map; `design/` rebuilt; `check:html`: 357 frames, 0 mismatches.
- **Rule kept:** the "streaming" is the device revealing text that already passed the checks; raw model tokens are never shown.


## Two-part answer: steps 5–7 (5 Dec 2026)

- **Step 5 (Haiku, reviewed):** Laravel accepts status `partial`; the answer carries `summary_pending`; the parser enforces the partial/done invariants (503 on a breach). 44 fiqh tests pass; `composer qa` otherwise matches the baseline (16 failures and errors outside fiqh).
- **Step 6:** contract regenerated (`openapi.json`, `schema.d.ts`: status `partial`, `summary_pending: boolean`).
- **Step 7 (Haiku, reviewed):** `useFiqhQuestion` gains phase `answering` and `summaryOutcome` (`pending`, `shown`, `dropped`, `none`, `unknown`). Once quotes are on screen, a later failure, loss, offline or the five-minute give-up ends as `done` with `unknown` and keeps the quotes (developer: never an error screen over checked quotes). Review fix: a non-partial, non-done status after a partial no longer replaces the run (it would have dropped the quotes). 9 new tests; lint, `tsc` clean; fiqh Jest 15 suites, 102 tests pass. Full `npm test`: 3 failures outside fiqh (Downloads RTL snapshot and the Duas gold-ring test fail without these changes too; PlayerHost passed alone, a timing flake). `expo-doctor`: only «12 packages out of date», unrelated.
- **Next:** steps 8–9 build the chat answer to the approved chat frames; the screen does not yet handle `answering` (it shows progress until `done`).

## Qdrant server created on Railway (5 Dec 2026)

**What (developer: «use qdrant hosted on railway», then «can you create the qdrant on railway from here?»):** an empty Qdrant server for production, as ADR 0107 decision 1.

- **Method:** Railway's public GraphQL API (`backboard.railway.com/graphql/v2`) with the workspace token in the cloud environment: `serviceCreate` (image `qdrant/qdrant:v1.20.3`, the newest stable tag on Docker Hub that day, same minor version as the spike's `qdrant-client` 1.20.0), `variableCollectionUpsert`, `volumeCreate` (mount `/qdrant/storage`, Qdrant's storage folder), `serviceInstanceDeployV2`. The Railway CLI rejected the token (it is a workspace token, not an account or project token); the API accepted it. Python's `urllib` got 403 from Railway's edge until a `User-Agent` header was sent.
- **Settings:** `QDRANT__SERVICE__HOST=::` so it listens on IPv6 as well (Railway's private network); an API key generated at creation (`secrets.token_urlsafe(40)`), kept only in Railway's variables; telemetry off; no domain, so nothing outside the project can reach it.
- **Result:** deployment SUCCESS; logs: «Version: 1.20.3», «listening on: [::]:6333», gRPC on 6334. No collection yet: loading the library is the next step (GitHub Actions build, ADR 0107 decision 3).


## Two-part answer: steps 8–9, the chat answer in the app (5 Dec 2026)

**What:** the answer screen is rebuilt to the approved chat frames (`FiqhChatAnswer`, `FiqhChatStreaming`, `FiqhCitationSheet`, `FiqhChatSummaryDropped`, `FiqhChatEmpty`). Haiku built it from a brief; I reviewed the diff.

- **Components (each with its own test):** `FiqhQuestionBubble`, `FiqhSearchedRow`, `FiqhRevealText` (word-by-word reveal of text the phone already holds; the full text is the accessibility label from the first frame; Reduce Motion shows it at once; a test proves the final string equals the input, diacritics and «» included), `FiqhCitationChip` (44 pt hit area), `FiqhChatSummary` (tappable cite numbers open the cited quote), `FiqhSummaryStatus` (pending spinner with the approved line, or the approved dropped note), `FiqhChatSection`, `FiqhCitationSheet` (transparent modal with `useSlideUp`, book, volume and page, the quote, close «إغلاق»). Removed: `FiqhSummaryBlock`, `FiqhSectionCard`, `FiqhQuoteItem`.
- **Screen:** `answering` shows the quotes with the pending summary slot and no new-question button; `done` shows the summary above the passages, or the dropped note, or nothing (`none`), or a dev-only line (`unknown`, the run ended before the summary arrived). Branches reveal one after another and never re-animate on a poll; `maintainVisibleContentPosition` keeps the reader's place when the summary arrives above.
- **Motion:** `REVEAL_STEP_MS = 33` in `core/theme/motion.ts` (about 30 words a second).
- **Gates:** lint and `tsc` clean; fiqh and i18n Jest 29 suites, 328 tests pass; full `npm test` 2 failing suites, both failing on the base too (Downloads RTL snapshot, Duas gold ring).
- **Differences from the frames, for the developer:** (1) the citation chip sits on its own line under each quote, not inline at the paragraph's end (React Native cannot put a 44 pt button inside a line of text); (2) summary cite numbers sit on the baseline at 11 pt, not raised (React Native `Text` has no `vertical-align`); (3) a long passage takes a while to reveal at 30 words a second: check the feel on a device. Not done: the iPhone 17 simulator comparison (Mac only).

## The library in Railway Qdrant; Ibn Baz and Ibn Uthaymeen fatwa books; batch 4 chosen (5 Dec 2026)

**What (developer: «I want to prioritize ibn othaimen and ibn baz» → «do all 4 now»; «use qdrant hosted on railway»; «I want to wake up and see the qdrant has all our library, also complete all books on open iti»; «Load only what fits tonight»; «author died is not a rule, remove that rule»):**

- **Fatwa books (b0d9323):** four OpenITI books (`1425AH` pinned at `6d71d2a…`) in the fatwas branch (`source_type="fatwa"`, `madhhab="none"`): مجموع فتاوى ابن باز 11,465 passages, فتاوى نور على الدرب لابن باز 11,147, مجموع فتاوى ورسائل ابن عثيمين 8,240, فتاوى أركان الإسلام 426 (31,278 in all). Ibn Uthaymeen's نور على الدرب is left out: its pages are Shamela's own numbering («مرقم آليا»), so citations would be wrong. **Priority order:** `PRIORITY_AUTHORS` in `core/config.py`; in the fatwas branch only, among the excerpts the model already chose as answering, Ibn Baz's and Ibn Uthaymeen's come first. It reorders, never adds or replaces. No evaluation run yet (ask first).
- **Rebuild:** `build_library.py` appends the fatwa books after the existing rows. **Check:** the first 245,334 lines of the new `passages.jsonl` are byte-identical to a copy taken before the build (`cmp`). Total 276,612 passages (book 245,280; fatwa 31,332). 28 min, no API.
- **Embedding:** `build_index.py --library`: 276,611 vectors (one auto-generated Shamela file header refused by the API, as before), **627 requests, 25 min**; the 245k earlier vectors came from the cache.
- **Qdrant load** (`load_qdrant.py`, `core/qdrant_loader.py`, d3d0792): collection `fiqh_library_20261205`, alias `fiqh_library`. Reached through a temporary Railway domain (API-key protected; without the key: 401), deleted afterwards (the old address now answers 404; the service has no domain again). Upload **276,611 points in 696 s** (about 400 a second, batches of 128).
  - **Problem 1:** the first try was reset at connect. qdrant-client uses port 6333 even for an `https://` address, and a Railway domain (and the cloud proxy) serves only 443. **Fix:** the loader spells out `:443` for an https address without a port (f64bb7e, tested).
  - **Problem 2:** after the HNSW build the collection turned **red**: «Not enough space available for optimization, needed: 1.03 GiB, available: 636.48 MiB». The merge optimizer wanted to merge the 7 segments and the 5 GB volume could not hold the copy. Indexing itself was complete (276,611 of 276,611). **Fix:** `default_segment_number` 16, so the 7 segments stay as they are; the collection went green at once. The loader now sets this at creation and `finish()` stops with Qdrant's message on red instead of waiting (4023a3e, tested).
  - **Verification (all against the local files):** every one of the 276,611 payloads equal to its passage field for field, the text byte for byte (0 missing, 0 differing, 0 extra, 44 s to scroll); 50 random vectors identical to the local float32 vectors; HNSW top 10 equal to Qdrant's exact top 10 on 50 stored-vector queries (10.00/10, min 10); `source_type == fatwa` filter counts 31,331 points.
  - **Disk:** the volume (5 GB) is nearly full with this collection (about 636 MiB free). Batch 4 does not fit; it waits for a bigger volume (developer). Keeping the previous collection for rollback, as ADR 0107 wants, also needs room for two collections.
- **Batch 4 chosen** (b78d687): `select_library_batch.py --batch batch4 --per-madhhab all --no-death-limit --delete-unchosen`. **110 books, 241M characters:** Hanafi 15, Maliki 32, Shafi'i 28, Hanbali 35. 11 skipped (no usable copy), 203 copies considered. Left out by rule: 25 Shia-or-uncorrected-only, 140 already in the library, 3 usul. The header's author-identity check (death year in the file header vs the catalogue) still runs; only the age limit is off. Modern works (e.g. الحاشية العثيمينية, الجامع لعلوم الإمام أحمد) need their rights cleared before any release, like the fatwa books.
- **GitHub Actions** (`.github/workflows/fiqh-library.yml`, 2da7651): written, **not run**. This session cannot read or set repository secrets (403 through the proxy), and a runner needs a public Qdrant address. The developer adds `NVIDIA_API_KEY`, `QDRANT_URL`, `QDRANT_API_KEY` and decides on the address.
- **R2 private bucket:** blocked. The R2 keys in this environment reach only the public `quran` audio bucket (list buckets: AccessDenied; Cloudflare API: authentication error). No source was put in the public bucket. The developer creates a private bucket and a token scoped to it.
- **Batch 4 built and embedded (6 Dec 2026):** `build_library.py` 82 min (the break model's cache made the earlier books fast; the first run was stopped before the 2-hour tool limit and restarted detached, `passages.jsonl` untouched by the stopped run). **136,466 new passages** (Hanafi 8,251, Maliki 45,172, Shafi'i 30,856, Hanbali 52,187); 413,078 in all; the first 276,612 rows byte-identical to the copy taken before (`cmp`). Left out with no valid page citation: 2,410 in all (wrong page markers in the source). `build_index.py --library`: 413,077 vectors, **3,560 requests, 110 min**; local disk: vectors 3.5 GB, BM25 632 MB, cache 12.9 GB. **Not done:** the Qdrant load (no room on the 5 GB volume), batch-4 labels, and a search re-measurement (needs the developer's go-ahead).
- **Whole library in Qdrant (6 Dec 2026):** the developer upgraded Railway to Pro and grew the Qdrant volume to 50 GB. Loaded `fiqh_library_20261206` through a temporary domain: 413,077 points in 1,095 s, green. **Verified:** all 413,077 payloads equal their passages, text byte for byte (0 missing, 0 differing, 0 extra; 139 s); 50 random vectors identical; HNSW top 10 equal to exact top 10 on 50 of 50 queries (mean 100 ms per HNSW query over the internet, 753 ms exact; the first exact query on a cold collection passed Qdrant's 60 s limit and was rerun with a longer one); fatwa filter 31,331 points. Alias `fiqh_library` moved to it; `fiqh_library_20261205` kept for rollback; domain deleted (old address 404).

## Evaluation on the 413k library: search, full answers, the fatwa priority (6 Dec 2026)

**What (developer: «go ahead with both evaluation runs»):** the library as now loaded (413,078 passages: 140 madhhab books of batches 1–3, 110 of batch 4, the fatwas) with the fatwa priority order on. One run each, no tuning.

- **Search** (`run_eval.py --library --set evalset.library.json` / `heldout.library.json`, 0 requests; a first run without `--set` scored the spike's own page labels and was discarded):

| | @5 hit | @10 hit | MRR | before batch 4 (@5) |
|---|---|---|---|---|
| dev, 20 cells | 75% | 95% | 0.44 | 85% |
| held-out, 48 cells | 81% | 92% | 0.52 | 88% |

  Search p50 about 80 ms. The drop is not yet a measured loss: batches 3 and 4 (210 books) have no labels, so their passages count as misses wherever they rank.
- **Full answers** (`ask.py --all --library --set … --no-summary`, `DEEPINFRA_API_KEY=proxy-injected`; a first start without it failed before any request):
  - **dev:** quotes exact 71/71; sections answered 20/20; on a labelled page 12/20 (was 19/20 on the 40-book library of 5 Dec); 46 requests, 107 s.
  - **held-out:** quotes exact 159/159; sections answered 47/48 (1 fallback); grader rejected 2; on a labelled page 30/48 (was 47/48 on 40 books); 175 requests, 223 s.
  - **Every** section not on a labelled page cites only unlabelled books: dev 8 of 8 (all five Maliki sections cite batch-3 books such as عيون الأدلة and شرح التلقين; three Hanbali ones cite batch-4 Ibn Taymiyya volumes or batch-3 books); held-out 18 of 18 (citations from batch 3: 32, batch 4: 15). The pipeline prefers the new books; whether their pages answer is unknown until they are labelled. Exactness is unchanged: every shown quote matches its source letter for letter.
- **Fatwa priority:** Ibn Baz's and Ibn Uthaymeen's fatwas come first in every fatwa section, and in practice fill them: held-out 28 of 28 fatwa citations, dev all of them. IslamHouse fatwas no longer appear when theirs are chosen. Working as built (it reorders before the per-branch limit); whether to keep a place for other fatwas is the developer's call.
- **Next:** Opus readers label batches 3 and 4 (as batches 1–2), then the same two runs again.

## Frozen sources in the private R2 bucket (6 Dec 2026)

**What (ADR 0107 decision 2, developer-approved):** every original source the library build reads, frozen in `private-bucket` exactly as fetched, with a manifest, and every object proved unchanged.

- **Method (ours, ADR 0107):** the files were fetched with the spike's own `core/download.py` (the same bytes the build reads) into `data/raw/`, which was empty in this container: the books of `BOOKS`, `LIBRARY` (batches 1–4, including `library_batch3.json` and `library_batch4.json`) and `FATWA_BOOKS`, and the IslamHouse Arabic fatwa listing pages of `core/islamhouse_loader.py`. Two throwaway scripts in the session scratchpad (`uv run --with boto3`, no project dependency added): one fetches, one uploads and verifies. Only the `R2_SOURCES_*` keys were used; the script refuses the public `quran` bucket. No NVIDIA or DeepInfra call, no build or evaluation script run.
- **Layout:** `sources/openiti/<repo>/<sha>/<Book.path>` (the spike's path, without the repo's `data/` prefix; the full origin URL is in the manifest), `sources/islamhouse/islamhouse-fatwa-pNN.json` (the spike's own file names), `sources/manifest.json` (per object: key, size, sha256, origin URL, pinned sha, local file, the book keys that use it).
- **Upload:** each object sent with `ChecksumSHA256` (R2 checks the bytes on arrival) and its sha256 in the metadata, so a rerun skips an unchanged object. No file was re-encoded or changed.
- **Result:** fetch 99 s, nothing failed: 258 book entries are **254 unique OpenITI files, 1,266,858,424 bytes** (the spike's 4 books are the same pinned copies as batch 1), and **10 IslamHouse pages, 2,282,859 bytes**. Upload 264 objects in 269 s. **Verification:** listing `sources/` gives 265 objects (264 + manifest): 0 missing, 0 extra; every object downloaded back and its sha256 and size compared with the local file: **0 differing** (129 s). The manifest lists 264 objects.
- **Closed (developer, 6 Dec 2026: «version now ok»):** the IslamHouse pages in the bucket are accepted as the frozen version. **Was open:** the IslamHouse API has no pinned version, so the bucket holds the pages fetched on 6 Dec 2026, which may not be the bytes the 4 Dec build read. The developer compares the Mac's `data/raw/islamhouse-fatwa-p*.json` with the manifest; a differing page is uploaded in place of this one.

## Batch 3 and 4 labels (6 Dec 2026)

**What:** labelled the books added in batches 3 and 4, so the 413k library can be judged on confirmed pages instead of "not labelled".

**Method (as batches 1–2, TREC-style pooling):** `draft_library_labels.py --batch batch3|batch4` pooled each madhhab's candidates per question with no API requests (batch 3: 68 cards, 870 candidates, 751 passages; batch 4: 68 cards, 852 candidates, 733 passages), and froze the passages the readers read in `library-picks/<batch>/passages-at-labelling.jsonl`. One Opus reader per question (17 per batch) read every candidate in full under `library-picks/BRIEF.md` and wrote `library-picks/<batch>/<qid>.json`; each file passed `check_picks.py` (every pick a candidate on its card, every quotation letter for letter in its passage) before it was committed. No reader used the web this time; none made an API call.

**Result:** `build_library_labels.py` merged all four batches: 272 cards, 2,098 library pages added to `evalset.library.json` / `heldout.library.json` (316 picks marked «غير متأكد», 35 found by reading next to a candidate). The developer's sets `evalset.json` / `heldout.json` are unchanged; no FAIL marks applied (none on these batches yet).

**For the developer's review:** readers flagged a few weak picks: batch 3 h05 Hanbali (`masailibnmansurkawsa-8.3990-1`, `8.3991-1`: the tanning conclusion is the modern editor's), batch 3 h07 Maliki (`tanbihabutahirtanukh-2.791-1` states Abu Hanifa's view the wrong way round; only the Maliki argument is quoted), batch 3 h07 Hanbali (`masailharb-1.91-1` is about القلس), batch 4 h07 Shafi'i/Maliki (numbered lists of nullifiers that never name vomit were not picked: a choice to confirm).

**Fixed:** the 17 batch-4 readers stopped at the Claude usage limit before writing anything; they were resumed after the reset and finished. `core/library_batches.py` docstring no longer says batches 3–4 have no cards.

**Next:** re-measure search and full answers on dev and held-out with these labels (about 221 requests; ask first).

## Evaluation with batch 3–4 labels (6 Dec 2026)

**What (developer: «go ahead with both evaluation runs»):** the same four runs as «Evaluation on the 413k library», now scored on the sets with the batch 3–4 labels. Code, settings and library unchanged; fatwa priority order on as built. One run each, no tuning.

**Runs:** `run_eval.py --library --set evalset.library.json` / `heldout.library.json`, then `ask.py --all --library --set … --no-summary` (`DEEPINFRA_API_KEY=proxy-injected`), one after another. **API requests: 0 in all four**: every model and embedding call came from the cache, because the inputs were the same as the earlier run; only the labels changed.

| | before batch 3–4 labels | now |
|---|---|---|
| dev search @5 hit / MRR (20 cells) | 75% / 0.44 | **100% / 0.94** |
| held-out search @5 hit / MRR (48 cells) | 81% / 0.52 | **100% / 0.97** |
| dev answers on a labelled page | 12/20 | **20/20** |
| held-out answers on a labelled page | 30/48 | **47/48** |

- Dev @5: recall 15%, precision 88%; held-out @5: recall 14%, precision 88%. Recall is low because each cell now has many labelled pages (2,098 added), more than 5 can hold.
- Answers: quotes exact dev 71/71, held-out 159/159; sections answered dev 20/20, held-out 47/48; grader rejected 2 (held-out); search p50 78 ms (one cold first query on dev took 107 s, the memory-mapped vectors loading).
- **The one held-out miss:** Shafi'i on «هل يجوز التيمم بغير التراب؟». The picker found no direct answer and the pipeline showed the honest fallback («لم نجد نصًا صريحًا في كتب المذهب. أقرب المواضع: …» with three citations). Same as the earlier run.
- **Fatwas:** held-out «القهقهة» has no fatwa («لم نجد نصًا في هذا الفرع»); the other fatwa sections are still filled by Ibn Baz and Ibn Uthaymeen (priority order unchanged; the change the developer asked for is the next item).

**How to read it (honest limits):** the earlier drop was the label gap, as expected: the pipeline was already quoting the batch 3–4 books, and the readers now confirm those pages answer. The new labels come from TREC-style pooling of this system's own candidates, so a page no candidate list reached is still unlabelled: @5 hit near 100% says the top pages are confirmed answers, not that nothing better exists. The labels are Opus readers' and not yet reviewed by the developer (`library_label_review.json`); 316 are marked unsure.

## Fatwa places: Ibn Baz and Ibn Uthaymeen first, one place kept for another scholar (6 Dec 2026)

**Developer:** «maybe other fatwas but if we found ibn baz or othaimen then ok»; then «Ibn Baz and Ibn Uthaymeen stay».

**What (Haiku implementer, reviewed):**
- `core/config.py`: `MAX_CLAIMS = 4` moved here from `core/branch_graph.py` (one place for the per-section limit); new `OTHER_FATWA_PLACES = 1`.
- `core/rerank_mode.py`: in the fatwas branch the excerpts the model chose are still ordered priority authors first; if the model also chose another scholar's fatwa, the best of those (lowest window number) keeps `OTHER_FATWA_PLACES` place(s) within `MAX_CLAIMS`. Still only a reorder of what the model chose: nothing added, nothing relevant replaced. `OTHER_FATWA_PLACES = 0` gives the old behaviour.
- `tests/test_rerank_priority.py`: 3 tests added (5 priority + 1 other: the other is 4th; with 0 places: the other is last; under the limit: order unchanged). The 4 earlier tests unchanged; 7 pass.
- Review fix: the two new settings were placed between `PRIORITY_AUTHORS` and its explanatory comment; moved below it.

**Checks:** ruff clean; 580 tests pass. The 3 failures in `tests/test_passages.py` are not from this change: the local `data/passages.jsonl` was built on 3 Dec, before the cloud session changed the sentence and cleaning code (6 Dec); the implementer confirmed the same 3 failures at HEAD without the change. A local rebuild (`build_passages.py`, no API) clears them.

**Not run:** the dev and held-out measurement of this change (needs the library on Railway's Qdrant and the DeepInfra key; ask first).

**Developer (6 Dec 2026):** «the summary is accepted for now we can go live with it, test and then we can change later». Recorded in ADR 0107 (open item 7). The scholar's review and the extractive option stay open for a later change.

**Measuring the fatwa change (developer: «you can run it»):** not run on the Mac. The library search reads local index files (`index_paths(library=True)`), and this Mac has only the 3 Dec batch-1 passages: no library vectors, no 413k build, none of the cloud's 13 GB cache. Running it here first needs `build_library.py` plus `build_index.py --library` (about 3,560 embedding requests, about 110 minutes, a few dollars on DeepInfra). The cloud environment has all of it, so the measurement is handed to the cloud session (handoff item 1). Also note: the evaluation sets score madhhab sections only; the fatwa section has no labels, so the measurement can only show which fatwas appear before and after, not a score.

## Python service on Railway (6 Dec 2026)

**What (go-live task 1, developer: «do it»):** host `serve.py` as a private Railway service that searches the hosted Qdrant collection (`fiqh_library`) with dense + BM25 sparse vectors fused by RRF.

**Method (Qdrant docs + ADR 0107):** hybrid search is prefetch + `RrfQuery` (`k=60`, same as `core/rrf.py`) https://qdrant.tech/documentation/search-tuning/hybrid-search/ . Sparse named vector `bm25` with `modifier: idf` added to the existing collection via `create_vector_name` (Qdrant ≥ 1.18) https://qdrant.tech/documentation/manage-data/collections/ . Term weights: our `normalize_ar` + `bm25s.tokenize`, counts as values, SHA-256 prefix as indices; Qdrant applies IDF. Neighbours fetched by payload `id` / `next_id`, not by loading 413k rows into RAM.

**Result:**
- Service `fiqh-agent` in `taybah-app` / `production`. No public domain. Health `/health`. Cache volume `/app/.cache`.
- First deploy failed: bind `::` with AF_INET (`Address family for hostname not supported`). Fix: `FiqhHttpServer` uses `AF_INET6` when the host is `::`. Second deploy **SUCCESS**. Logs: `fiqh service on http://:::8080, 413077 passages`.
- `uv run` at start re-installed torch. CMD is now `python serve.py` with `PATH=/app/.venv/bin`; redeploy `459fd55f` SUCCESS (6 Dec). Logs still `413077 passages`.
- Sparse backfill: 413,076 of 413,077 points have named vector `bm25` (one passage tokenised to nothing).
- Search gate (`run_eval.py`, `QDRANT_URL`, NVIDIA embedder, no `FIQH_EMBED_MODEL`): evalset.library.json @5 hit 100% MRR 0.90 (file 100%/0.94); heldout.library.json @5 hit 100% MRR 0.90 (file 100%/0.97). Drop reported, not tuned. DeepInfra `nvidia/Nemotron-3.5-Embed-1B-BF16|plain` as query embedder: dense-only 0% hit — var deleted, never set again.
- Variables set (names only); keys copied from local `.env`, never printed. `QDRANT_API_KEY` is a Railway reference to the Qdrant service. Laravel `@quran/mobile` has `FIQH_AGENT_URL=http://fiqh-agent.railway.internal:8080` and `FIQH_AGENT_KEY` as a reference; `FIQH_AGENT_ENABLED` stays unset.
- Snapshot route (`fiqh-library.yml`) not rewritten: the collection is already loaded; rebuilds can wait.

**Checks:** ruff clean; 583 tests pass (`--ignore=tests/test_passages.py`). The 3 `test_passages.py` failures are the local 3 Dec `data/passages.jsonl`, same as HEAD.

**Next:** go-live task 2 — Laravel `/api/v1/fiqh/...` (delete `/dev/fiqh`), gate is `FIQH_AGENT_ENABLED` only (no production-env refuse), OpenAPI + types, Pest, `composer qa`.

## Laravel production routes (6 Dec 2026)

**What (go-live task 2):** move the Fiqh domain from `/api/v1/dev/fiqh/...` to `/api/v1/fiqh/...`, delete the dev prefix, drop the production-environment refuse, keep job + poll shape, regenerate OpenAPI and mobile path constants.

**Files:** `apps/api/app/Domains/Fiqh/{routes.php,FiqhServiceProvider.php,Http/Middleware/EnsureFiqhAgentEnabled.php,Http/Controllers/*}`, `config/fiqh.php`, `bootstrap/app.php`, Pest under `tests/Feature/Fiqh/`, `packages/api-contract/{openapi.json,src/schema.d.ts}`, `apps/mobile/src/features/fiqh/api/fiqh-api.ts` and related client tests, ADR 0106 amendment, preview runbook and plan note.

**Command:** `cd apps/api && composer qa`; repo root `npm run generate -w @quran/api-contract`; `cd apps/mobile && npx tsc --noEmit && npm test -- --testPathPattern='fiqh-api|client.test'`.

**Result:** `vendor/bin/pest --parallel tests/Feature/Fiqh` — 44 passed (132 assertions). `FiqhGateTest` drops the production-env refuse test; `it('reaches the service in production when the flag and URL are set')` fakes `POST …/ask` and asserts 202. `composer qa` pint + phpstan clean; full suite had 2 unrelated `SeerahDataCommandsTest` failures at run time. Mobile: `tsc --noEmit` clean; Jest `fiqh-api|client.test` — 18 passed.

## Limits deployed and one question end to end (6 Dec 2026)

**What (developer: «ok for the deepinfra switch», «we should run that»):** deploy the task 3 Python code (per-device limit, daily spend cap, `X-Fiqh-Device` required) to `fiqh-agent`, switch the query embedder to DeepInfra, re-run the search gate, then send one real question through the service.

**Why the embedder changed:** the 6 Dec gate tried DeepInfra as `|plain` (0% hit), so the variable was removed and the live service fell back to NVIDIA's API. The 5 Dec measurement already showed DeepInfra matches NVIDIA's vectors only with the card's `query: ` / `passage: ` labels (cosine 0.9999; 0.26 without). `|prefixed` is that format.

**Method:** `FIQH_EMBED_MODEL=deepinfra:nvidia/Nemotron-3.5-Embed-1B-BF16|prefixed` set with `--skip-deploys`, then `railway up ./spikes/fiqh-rag --path-as-root --service fiqh-agent` (deployment `85180cf8`, SUCCESS, log `413077 passages`). `run_eval.py` and the two library eval sets copied into the container over `railway ssh` stdin (not in the image), run one after the other, then deleted. One question (`هل النوم ينقض الوضوء؟`, from the dev set) posted to `127.0.0.1:8080/ask` inside the container with a test device id, polled to the end. Laravel was not redeployed: the assistant is off there, so the new required header changes nothing for users yet.

**Result:**
- Gate: evalset.library.json @5 hit 100%, MRR 0.90, 5 requests; heldout.library.json @5 hit 100%, MRR 0.90, 12 requests. Same as NVIDIA's API.
- Without `X-Fiqh-Device`: 422 `invalid_device`.
- The question: running → partial at 21 s → done at 72 s; 16 requests. Hanafi 4 quotes, Maliki 2, Shafi'i 3, Hanbali 4, fatwas 4; nothing dropped or rejected.
- Summary refused by the code check: `sentence 1: speaks about ['shafii', 'hanbali'] without citing their quotes` (read by replaying the same question). The answer went out with the quotes only (`summary_dropped: true`), as designed. Not changed: one question is no measurement.
- Limits: device count 1; spend today $0.0041 (the $0.10 reserve replaced by the run's actual cost).

**Auto-deploy (developer: «we need agent also to auto deploy on main if anything in spike directory is changed»):** `serviceInstanceUpdate` set root directory `/spikes/fiqh-rag` and watch path `/spikes/fiqh-rag/**` (the API service's pattern, `/apps/api/**`), then `railway service source connect --repo eyadalasfahany/quran-app --branch main`. The first trigger was SKIPPED (`main` has no `spikes/fiqh-rag` yet), so deployment `85180cf8` stays live; health still `413077`. The Dockerfile, `.dockerignore` and the new `core/` files are untracked today: they must be committed before the merge, or the first build from `main` fails (a failed build keeps the running deployment).

**Task 4, first part (developer chose: enable in production after the merge; a status route; frames first):**
- Frames: the dev banner «نسخة تجريبية للمطوّر» removed from the eight fiqh frames; new frame `FiqhLimit` (device limit as the card, spend cap as another state, no retry button since a retry cannot help before the next UTC day); `MainFiqhTab` caption now «يظهر حين تكون الخدمة مفعّلة من الخادم». `FiqhLimit`, `FiqhError`, `FiqhAsk`, `FiqhProgress`, `MainFiqhTab` carry «(بانتظار الموافقة)». `check:html` clean; reference rebuilt.
- API: `GET /api/v1/fiqh/status` → `{"enabled": bool}` (`FiqhAvailability`, shared with the gate middleware; `throttle:content`, public 5-minute cache, never calls Python). Pest `FiqhStatusTest` (4). Contract regenerated.
- App: `useFiqhStatusStore` (MMKV `fiqh.enabled`) + `useFiqhStatusRefresh` (launch and foreground) replace `isFiqhPreviewEnabled` in the tab layout and the route; `core/dev/fiqh-preview.ts` deleted. Banner, dev notes and the cap error layout unchanged until the frames are approved.
- Checks: Pest Fiqh 53 passed, pint and phpstan clean; Jest fiqh + route 176 passed, `tsc` and eslint clean. Implemented by `taybah-implementer`, reviewed by me line by line (two small fixes: `getFiqhStatus` catch and `response.ok`; spies restored in the hook test; controller return type).

**Next:** deploy Laravel before `FIQH_AGENT_ENABLED` is turned on (the Python service now refuses a start without the device header); task 4 on the iPhone 17 Pro simulator with the stub.

## Chat follow-ups and the scope check (6 Dec 2026, plan `docs/plans/fiqh-chat.md`, ADR 0109)

- **Step 1–2, condenser:** `core/query_condenser.py` (one DeepSeek V4 Flash call, thinking off, `CONDENSE_MODEL`), run only when the request carries `history` (last 3 earlier questions); the choice is made per run because the graph is compiled once. The condensed question drives search, branches and summary (`asked(state)` in `core/fiqh_state.py`); the payload keeps the original wording. Any failure keeps the original question. The prompt text is the cache key, so the same follow-up after different history is a different call (test). `POST /ask` takes optional `history: [{question}]` (≤3, 1–500 chars each; else 422 `invalid_history`). Progress stage `condense` («نفهم سؤالك مع ما سبق في المحادثة…»).
- **Step 3, follow-up set (dev only):** `evalset_followup.json`, 8 pairs written by Claude so that each rewrite should mean an existing `evalset.json` question (its labelled pages are reused: no new fiqh labels); pair 8 is already standalone. **Condenser quality run (one run):** 8/8 rewrites keep the meaning and add nothing; pair 8 unchanged; f4 and f7 are worded more narrowly than the dev question (blood from a wound / from the nose) but say only what the follow-up said. 8 requests, 9.4 s. Retrieval @K on the condensed questions is not run yet (the Mac has no library index).
- **Step 4, scope check:** `core/scope_check.py` (`ScopeCheck`, `reply_ok`), behind `FIQH_SCOPE_CHECK` (off). Developer, 6 Dec 2026: only fiqh questions are answered; a non-Islamic topic, or an Islamic topic that is not a fiqh question, gets a short reply saying what the tab can do. Unsure or any error → fiqh (fail open). Reply checked by code (≤300 chars, no ﴿﴾«», no digits) else `reply: null`. Run payload `status: done`, `answer: null`, `out_of_scope: {reply}`. Not evaluated yet (Step 5), so it stays off.
- **Laravel (Step 7):** `history` in the request and gateway; stage `condense`; `out_of_scope` in the run resource; OpenAPI regenerated. **App (Steps 8–10):** `user.db` migration `0008_fiqh_chat`, `fiqhConversationRepository`, the chat saved until «محادثة جديدة», history sent from saved done turns, a 20-question cap per chat (developer, 6 Dec 2026; frame `FiqhChatFull`).
- **Simulator test (6 Dec 2026, local engine on the Railway Qdrant through a temporary domain, deleted after):** question + follow-ups on the iPhone 17 Pro. The follow-up showed «نفهم سؤالك مع ما سبق في المحادثة…» (history sent) and was answered on its standalone meaning; the chat survived an app restart (`user.db`). Fixes asked by the developer and built the same day: the chat follows the newest content unless the reader drags up; quotes reveal in at most 36 steps (about 1.2 s); progress shows **one step at a time**, and before the service's first stage the app shows its own step «نبحث في كتب الفقه والفتاوى…» (no spinner); the citation sheet is the app's sheet (`SheetHost`: half height, drag to full, the passage scrolls inside); a sent question is saved as `pending` with its run id and resumed after a reload. The `FiqhProgress` frame still shows the old list (an edit to it was blocked in auto mode; waiting for the developer).
- **Timing (one uncached follow-up, local Mac → Railway Qdrant over the internet):** 71.4 s, 19 requests, summary shown; slowest: summary 37.0 s (writer + judge, effort medium: kept, developer 6 Dec 2026), branch 20.2 s (rank 12.4), search 11.3 s. Every run now logs its slowest stages and the summary outcome (`core/run_report.py`). Production speed to be measured on Railway.
- **Open:** `FiqhAskScreen.test.tsx` (11 of 14 fail: RNTL 14 awaits a press inside act, and a send keeps polling on fake timers, so later acts overlap; a test-harness problem, behaviour checked on the simulator). The engine key `FIQH_AGENT_KEY` was rotated on Railway and locally after it appeared in a tool output.

## Embedding sentence trimmer: built, measured once, fails the bar (6 Dec 2026)

**Why:** the developer saw shown quotes that open with a neighbouring issue before the answer. The developer chose to try embeddings before a model call.

**Method and source** (notes §3.8): sentence-level contextual compression, as in LangChain `EmbeddingsFilter`, RECOMP's extractive compressor (arXiv 2310.04408) and FILCO (arXiv 2311.08377). *Ours:*
- It trims only, after the grader and the context step, and never drops a quote.
- It keeps one connected range: from the first to the last sentence whose cosine with the question is at least the quote's own mean. That threshold was set before the run.
- Code copies the text, and the quote check runs again.
- No ready-made library keeps a connected, exact range. They all keep scattered sentences.

**What:**
- New `core/sentence_trimmer.py` (`keep_range`, `SentenceTrimmer.trim` and `check`).
- A `trim` node after `context` in `core/branch_graph.py`, added only when on.
- `USE_TRIM = False` in `core/config.py`; `--trim` in `ask.py`.
- New `eval_trim.py`, and `tests/test_sentence_trimmer.py` (18 tests, placeholder text). 700 tests pass. The one failure, `test_serve.py` IPv6, also fails before the change.

**Result:** one run each, `uv run python eval_trim.py --labels …`, labels widened exactly as production widens them.

| Labels | Right quotes: text cut | Wrong quotes: text cut | Right quotes whose answer core survives | Requests |
|---|---|---|---|---|
| Dev (64) | 30.1% | 20.2% | 7/7 (only 7 have a «…» core) | 32 |
| Held-out (112) | 38.0% | 27.2% | **64/74 = 86%** | 49 |

**The 10 held-out losses:**
- Most are the ruling or its evidence: a hadith, «وهذا مذهب مالك…», «والمعتمد أن الطهارة صحيحة».
- These sit at the start or end of the quote and score below the quote's mean. This is the weakness expected from the research: an embedding measures the topic, so short ruling sentences and quoted evidence score low.
- Not a code fault: every trimmed text is an exact slice, and every quote kept its place.

**Decision:** it fails the bar (100% of answers kept). It stays off, and nothing changes in production. No threshold was changed after seeing the result. Changing one would be tuning on the held-out set.

**Next (waiting for the developer):** a model call per kept quote that may only trim, measured on the same labels. Its known risk is the 3 Dec one, a model cutting the answer.

Files for a blind reading: `trimmed_grader_labels.json` and `trimmed_heldout_grader_labels.json` (before and after text, no labels' reasons).

## Model trimmer (trim only): built, measured once, fails the bar (6 Dec 2026)

**Developer:** «do it», after the embedding trimmer failed.

**What:**
- One call per kept quote with 2 or more sentences, using the grader's model (DeepSeek V4 Flash, thinking low, the 550B as fallback). Calls run in parallel.
- The sentences are numbered. The model names the first and last sentence of the connected part that gives the ruling, the disagreement or the evidence, plus what is needed to understand it. When unsure, it names the whole quote.
- The reply has no way to reject a quote. A missing or invalid reply keeps the quote as it is.
- Code copies the range, and the quote check runs again.
- Files:
  - `core/model_trimmer.py`, `core/trim_range.py`
  - `core/quote_trimmer.py`: the shared base; `SentenceTrimmer` now uses it, and its behaviour is unchanged
  - `TRIM_METHOD` in `core/config.py`, `--trim-method` in `ask.py`, `--method` in `eval_trim.py`
  - `tests/test_model_trimmer.py`: 27 tests
- 719 tests pass. The one failure, IPv6 `test_serve.py`, is pre-existing. `USE_TRIM` stays False.

**Method and source:** extractive compression by an LLM (LangChain `LLMChainExtractor`; RECOMP, FILCO, EXIT in notes §3.8). Ours: one job per call (trim only), learnt from the 3 Dec span extractor, which judged and cut in one call and lost right quotes.

**Result** (one run each, `eval_trim.py --method model`; dev 66 requests, held-out 113):

| Labels | Right quotes: text cut | Wrong quotes: text cut | Answer cores kept | Seconds per call p50 / p95 | No valid range |
|---|---|---|---|---|---|
| Dev (64) | 20.0% | 18.6% | 7/7 | 6.8 / 18.7 | 0 |
| Held-out (112) | 23.4% | 5.8% | **70/74 = 95%** | 3.7 / 11.0 | 0 |
| Embedding trimmer, held-out, for comparison | 38.0% | 27.2% | 64/74 = 86% | none (embeddings) | n/a |

**What it shows:**
- Better than the embeddings (4 losses instead of 10), but still short of the 100% bar.
- All 4 losses keep the main ruling but cut a later sentence the labeller marked as part of the answer:
  - a condition («وإن طال الفصل»)
  - a detail («وبالمحضة عن العدة», «وإنما يصح في حق الزوج للوطئ»)
  - the timing rule after a list of names («يوما وليلة للمقيم…»)
- It also adds time. The calls run in parallel, so an answer waits for its slowest quote: about 4–19 s more per answer. My estimate from the grader's 1.6 s median was too low, because these prompts are longer.
- No prompt or rule was changed after seeing the result.

**Decision:** stays off. The developer chooses next.

## Smaller picker windows (B): measured once (6 Dec 2026)

**Developer:** «ok run B». This is small-to-big / sentence-window retrieval. Search and the index are unchanged. Only the windows the picker chooses from are smaller: `WINDOW_CHARS` 400 → 200, set before the run and not tuned. The grader, the context step (1 sentence each side) and the quote check are unchanged, and no new model call is added.

**What:** `core/config.py`: `WINDOW_CHARS` reads `FIQH_WINDOW_CHARS` (default 400), so the experiment needs no edit to the default.

**Runs:**
- `ask.py --all --library --set evalset.library.json|heldout.library.json --no-summary --save …`
- the baseline at 400 from the cache: 0 requests, the same as the earlier run
- then at 200: dev 77 requests, held-out 203
- compared by a scratch script: the shown text per madhhab section, and whether a shown quote contains a labelled answer phrase (`answer` of the library labels)

| | Dev, 400 | Dev, 200 | Held-out, 400 | Held-out, 200 |
|---|---|---|---|---|
| Quotes exact | 71/71 | 73/73 | 159/159 | 150/150 |
| Sections answered / on a labelled page | 20/20 / 20/20 | 20/20 / 20/20 | 47/48 / 47/48 | 47/48 / 47/48 |
| Rejected by the grader | 0 | 4 | 2 | 0 |
| Characters shown per section | 2,250 | **1,794 (−20%)** | 2,146 | **1,668 (−22%)** |
| Sections showing a labelled answer phrase | 19 | 19 | 47 | 46 |
| Labelled answer phrases as a share of shown text | 8.5% | 9.2% | 9.4% | 10.3% |

**The one held-out change is a swap, not a net gain or loss:**
- Shafi'i, tayammum with other than earth: the earlier miss, now answered.
- Hanbali, «ما مدة المسح على الخفين؟»: answered at 400, now the honest «لم نجد نصًا».

**Reading:**
- About a fifth less text, with the same pages found and every quote exact.
- The labelled answer's share of the text grows only a little. Most quotes are still long, because one sentence of these books is often longer than 200 characters, and a single long sentence stays whole by rule.
- It does not hide off-topic openings the way the trimmers would, but it costs no time and loses no answer overall.

**Decision:** waiting for the developer. The default stays 400.

## Reranker trimmer: two rerankers measured once (7 Dec 2026)

**Developer:** «check which best reranker model to use and test it».

**Research:**
- No published Arabic reranker benchmark was found.
- Qwen3-Reranker (0.6B/4B/8B, 100+ languages, open weights) is the usual top open multilingual pick. bge-reranker-v2-m3 is an older baseline.
- NVIDIA's Nemotron rerankers lead an English benchmark.
- Sources: futureagi.com/blog/best-rerankers-for-rag-2026, aimultiple.com/rerankers, arXiv 2606.22778 (HAKARI-Bench), build.nvidia.com model cards.

**Probed** (one request each, neutral text):
- `nvidia/nemotron-3.5-rerank-1b` and `-8b`: work (free key)
- `llama-nemotron-rerank-1b-v2`: retired (410)
- `Qwen/Qwen3-Reranker-8B` and `-4B` on DeepInfra: work, and return calibrated probabilities

The two 8B models were tested.

**What:**
- `core/reranker.py`: NVIDIA and DeepInfra routes, cached per (model, question, sentence), through the limiters.
- `core/rerank_trimmer.py`.
- `RERANK_MODEL` and `RELEVANT_PROBABILITY = 0.5` in `core/config.py`.
- `--trim-method rerank`; `eval_trim.py --method rerank --rerank-model`.
- `core/retry.py` now also retries httpx connection errors.
- 32 new tests; 751 pass. The one failure, IPv6 `test_serve.py`, is pre-existing.

**Rule (fixed before the runs):** keep from the first to the last sentence the reranker itself judges relevant (probability ≥ 0.5). If it judges none relevant, the quote is unchanged.

| Held-out (112) | Answer cores kept | Right-quote text cut | Wrong-quote text cut | Seconds per call p50 / p95 | Requests |
|---|---|---|---|---|---|
| Qwen3-Reranker-8B | 64/74 (86%) | 32.5% | 21.5% | 1.0 / 2.0 | 111 (+62 dev) |
| Nemotron 3.5 Rerank 8B | 74/74, but trims nothing | 0% | 0% | 3.2 / 5.6 | 111 (+64 dev) |
| Model trimmer (6 Dec) | **70/74 (95%)** | 23.4% | 5.8% | 3.7 / 11.0 | 113 |
| Embedding trimmer (6 Dec) | 64/74 | 38.0% | 27.2% | none | 49 |

- **Qwen, dev:** 5/7 cores kept.
- **Qwen's losses:** like the embeddings', they are mostly short rulings and quoted evidence («وهذا مذهب مالك…», a hadith). Scored one at a time, a sentence lacks its context.
- **Nemotron:** its probabilities never reach its own yes/no line on single sentences. A rule relative to the quote, chosen now after seeing this, would be tuning, so it was not tried.

**Conclusion:** no reranker beats the model trimmer. For the highlight design the model trimmer stays the candidate: 95%, and a miss only leaves an answer sentence dimmed, never hidden.

## Book-structure markers: measured, not built (7 Dec 2026)

**Idea (option 3):** an off-topic opening is often the end of the previous issue, before «فصل» / «مسألة» / «فرع». Start the quote at the marker.

**Measured** (scratch scripts, no API, no code change):

1. **Which words start lines in each spike book.** This is the `source_profile.py` way: words at least 50% of whose uses are at a line start.
   - Issue markers: «فصل», «مسألة» (97% at line starts in المغني), «فرع», «مطلب», «قلت» (المدونة's new question).
   - Argument markers, equally line-initial: «ولنا», «وروي», «واحتج», «الشرح», «وأما».
   - Measurement alone cannot tell the two apart. Cutting at an argument marker removes the other school's view or the evidence, which is the answer. Telling them apart would need a hand-written word list, which the source rule forbids.
2. **What a cut would do, with a hand list used here only to test the idea:** the cut is before the first «فصل/مسألة/فرع/مطلب/باب» after the quote's start, on the held-out right quotes widened as production widens them.
   - 32 quotes contain such a marker.
   - Of the 29 with answer cores, the cut keeps every core in 17 and **loses one in 12**.
   - Where it is safe, it saves 4.3% of the shown text.

**Decision:** not built. It loses answers often, saves little, and could not be measured per source without a hand-written list.

## Relative reranker threshold (7 Dec 2026)

**Developer:** «switch to relative threshold.. research for what we should do in it».

**Research:**
- Published pruners use a fixed cutoff on a trained per-token score: Provence 0.1 by default ("conservative, no or lowest performance drop", 0.5 for more compression), XProvence 0.3 in Text Embeddings Inference.
- Reranker scores are not calibrated across questions, so one fixed cutoff means different things on different queries. Nemotron's trimming nothing showed exactly that.
- No published standard ratio was found.
- Sources: arXiv 2501.16214 (Provence), arXiv 2601.18886 (XProvence), huggingface.co/naver/provence-reranker-debertav3-v1, zeroentropy.dev/concepts/context-compression, kapa.ai/blog/how-we-prune-rag-context.

**Rule chosen before the runs** (`RERANK_RULE = "relative"`, now the default):
- A sentence is relevant when its log-odds is at or above the mean log-odds of the quote's sentences, capped at the best.
- It has no number to tune, and it is unchanged by any shift of the scale.
- It is the same rule as the embedding trimmer, so the comparison is fair.
- The absolute rule stays selectable (`"absolute"`). The trimmer takes the rule as a constructor argument. 3 new tests; 754 pass, and the one failure is pre-existing.

**Result:** from the cached scores, 0 requests.

| Held-out (112) | Answer cores kept | Right-quote text cut | Wrong-quote text cut |
|---|---|---|---|
| Qwen3-Reranker-8B, relative | **67/74 (91%)** | 36.2% | 26.8% |
| Qwen3-Reranker-8B, absolute | 64/74 | 32.5% | 21.5% |
| Nemotron 3.5 Rerank 8B, relative | 64/74 | 36.9% | 33.1% |
| Model trimmer | **70/74 (95%)** | 23.4% | 5.8% |

On dev, both rerankers kept 5/7 cores.

**Decision (ours, under the developer's go-ahead for tonight):** the model trimmer drives the highlight. It is the most accurate, and the highlight runs alongside the summary at the end of the answer, so its seconds are not added in front of the quotes. Qwen-relative (about 1 s) is the fallback if the model trimmer fails.

## Highlight the answer part, summary last (ADR 0110, 7 Dec 2026)

**Developer:** «make the summary at the end of the answer not the start, remove that spinner from it and make it look like a step. The frames that you will create are approved by me, so go to mobile app code».

**Frames** (`screens/frames/fiqh/`):
- FiqhChatAnswer, FiqhChatAnswerFocus: the summary is below the sections.
- FiqhChatSummaryDropped: the note is below, and reads «أعلاه».
- FiqhChatStreaming: the pending summary is below, as a step. The ring spinner is replaced by the app's 10 px brand dot, and the caption reads «أعلاه».
- New FiqhChatAnswerFocus: non-answer text in `ink-muted`, which has 5:1 contrast in light mode and 8:1 in dark.
- Rebuilt; `check:html` 0 mismatches.

**Service** (`spikes/fiqh-rag`, the code Railway `fiqh-agent` is built from):
- `core/answer_focus.py`: a root-graph `focus` node after `branch`, in parallel with `summarize`. It runs the model trimmer on each kept quote and stores `{start, end}` code-point offsets where the trimmer's range is a strict part of the quote. Otherwise it stores `None`.
- Any failure gives `None`; it never fails the answer.
- `USE_FOCUS = True`. Off for `ask.py --all` and the evaluation scripts, so measurements spend no extra requests.
- The payload carries `focus` per quote and `focus_pending` on the answer. The partial answer is published before focus finishes (`focus_pending` true); the final answer carries the focus.
- 28 new tests; 782 pass. The one failure, IPv6 `test_serve.py`, is pre-existing.

**API** (`apps/api`):
- `FiqhQuoteFocusData`; the parser reads focus strictly (ints, 0 ≤ start < end ≤ the quote's code points). Anything else is read as null and never fails the answer.
- A missing field from an older service is read as null / false.
- Resources expose `focus` and `focus_pending`.
- 14 new Fiqh tests; the Fiqh suite passes 85/85; pint and phpstan are clean.
- The full suite has 37 failures, all outside Fiqh (feedback mail, seerah, content packs, the architecture plugin). The change touches only Fiqh files.
- The contract is regenerated: `openapi.json` and `schema.d.ts` gain `focus` and `focus_pending`.

**Not done here:** deploys and the app release. They are the developer's.

**App** (`apps/mobile/src/features/fiqh`):
- `FiqhTurn`: the sections come first, then the summary area.
- `FiqhSummaryStatus` pending state: `FiqhProgressStep` (a pulsing dot, still under Reduce Motion) instead of `ActivityIndicator`. The row is polite text labelled with the stage.
- `FiqhRevealText` takes `focus` (UTF-16 offsets), drawn as three runs: muted, ink, muted. Each run is sliced by the reveal, and the accessibility label is the whole quote.
- New `utils/quoteFocus.ts` converts the API's code-point offsets, and rejects bad ranges.
- `ar.json`/`en.json`: «أعلاه» / "above".

**Checks:**
- lint: exit 0. `tsc --noEmit`: exit 0.
- Full jest: 10,940 of 10,954 tests pass, in 1,133 of 1,139 suites.
- The failures are in FiqhAskScreen (11 tests, same on HEAD), DownloadsScreen RTL snapshot, DuasFavoritesScreen, AzkarReaderScreen and DuasHomeScreen. The last two have an import cycle through `@/core/layout` in their mocks; the Azkar one fails the same way on the commit before the 6 Dec tab fix. EventMiniMap is flaky and passes alone.
- expo-doctor: 19/20; 12 packages are behind the SDK, which is pre-existing.

**Known gap:** the step's text line height is 24 (FiqhProgressStep) and the frame's is 22. It is not forked, so the progress list keeps its look.

**Not done:** no simulator in this container, so no iPhone 17 screenshot comparison.


## Daleel in passages: research and a local measurement (7 Dec 2026)

**Developer:** «I want … only the passages that contain a daleel from quran or sunnah», then «yes start 1 and 2» (research, then a measurement with no model calls).

**Research:**
- KITAB (OpenITI's text-reuse project) is still working on tagging Quran quotations automatically; its hardest question is how many words make a quotation, and its reuse tool (passim) often passes over verbatim Quran quotations as stock formulae (https://kitab-project.org/about/our-projects, https://kitab-project.org/Introducing-KITAB-Transform/).
- IslamicEval 2025, subtask 1A (finding Quran and hadith spans in Arabic text): a rule-based system reached F1 0.67, with hadith much weaker than Quran (0.39 against 0.67); a plain database lookup 0.35; LLM-based systems 0.86–0.90 (self-reported: Isnad AI, BurhanAI, TCE; https://aclanthology.org/2025.arabicnlp-sharedtasks.74.pdf, .69, .71).
- The usual design: normalise a search copy, exact hash lookup first, then a fuzzy or substring step, because hadith are quoted in part or by meaning (https://preview.aclanthology.org/ingest-emnlp/2025.arabicnlp-sharedtasks.71.pdf). Too short an n-gram gives false matches, too long misses quotes (https://arxiv.org/html/2512.23504v1).

**Method:** `measure_dalil.py`. A normalised search copy only: no tashkeel or tatweel, alef, ya and ta marbuta forms unified, letters only. The source text is never changed.
- Quran: Tanzil's simple text (`packages/quran-text-check`). A passage quotes an ayah when 3, 4 or 5 consecutive words match.
- Hadith: the ten pinned fawazahmed0 collections (Phase 7's source; checksums match `config/hadith.php`), in `data/hadith/` (git-ignored).
  - Runs of 6 words; Quran runs are left to the Quran side.
  - Dropped, measured from the data: runs shared by more than 30 hadiths (chains, names), and runs in more than 0.05% of library passages (honorifics, chain links).
  - A match needs one stretch of 8 or more words.
  - A first probe without these two rules matched mostly formulae («صلى الله عليه وسلم قال …»).
- 413,078 library passages, about 5 minutes on one core, 0 requests.

**Result (library passages with a match):**

| | 3-word Quran | 4-word Quran | 5-word Quran | hadith (8+ words) | 4-word Quran or hadith |
|---|---|---|---|---|---|
| Hanafi | 62% | 17% | 12% | 16% | 28% |
| Maliki | 59% | 14% | 9% | 11% | 21% |
| Shafi'i | 51% | 16% | 11% | 16% | 26% |
| Hanbali | 49% | 23% | 17% | 24% | 37% |
| Fatwas | 69% | 44% | 37% | 33% | 62% |
| All | 56% | 20% | 14% | 18% | 31% |

- **3 words is too loose** (56% of everything): short Quranic phrases are ordinary prose.
- **4-word Quran matches read as real quotations** in a hand look at 20.
- **Hadith matches are mostly real matn.** Some chains, a few of Imam Malik's own words from the Muwatta, and a few common phrases remain. Precision is not measured yet (step 3, Opus readers).

**Labelled right quotes (PASS):**
- Dev: 12/56 (21%) contain a matched ayah or hadith.
- Held-out: 15/81 (19%).
- By branch: dev Hanafi 0/12, held-out Hanbali 3/27.
- About half show a sign of evidence (dev 28/56, held-out 47/81, a rough count of signs such as «تعالى», «صلى الله عليه وسلم», «روي», «لقوله»).
- So exact matching finds roughly 40% of the quoted evidence. The rest is quoted by meaning or in part, from collections we don't hold (Ahmad, al-Daraqutni, al-Bayhaqi…), or named without its text («لحديث ابن عمر»).
- Example: dev g01 (Hanafi) quotes «توضئوا من لحوم الإبل», whose wording differs from the collections' text.

**Reading:**
1. **A hard «evidence only» filter would empty most sections.** Fewer than a third of library passages, and about one in five right quotes, carry a matched ayah or hadith. Many core texts give the ruling without evidence.
2. **Exact matching is precise but finds less than half.** Hadith recall is the weak side, as in IslamicEval. Higher recall needs a model, and the best published systems are LLM-based.
3. **Workable shape:**
   - Tag at build time with the matcher: exact, free, no query-time cost, and the ayah or hadith reference can be shown.
   - Use the tag as a ranking boost or a user choice, not a hard filter.
   - The grader's existing call marks whether the quote's evidence is for the view or the opponent's.

**Not changed:** the pipeline, the index and the payload. `measure_dalil.py` is a measurement script.


## Every shown quote carries evidence: what extension would cost (7 Dec 2026)

**Developer:** «does the answers we already retrieve … really lack evidences», then «I want that all passages we return to users, contain a daleel, even any sign of it».

**First, do current answers lack evidence?** Mostly not.
- Sections (a madhhab answering a question) whose right quotes show a matched ayah or hadith, or a sign of evidence: dev 16/20, held-out 35/42.
- Of the 11 sections without one, 9 have evidence in the same passage just outside the quote (often «ولنا…», «لقوله…» right after the ruling), 1 in the next passage, and 1 nowhere near (المدونة 1/148).
- The «sign» is a rough word list, used here only to measure. It does not tell the madhhab's own evidence from the opponent's, which the books quote to answer.

**Method:** for each labelled right quote without evidence, add the following sentences (same passage, then the next) up to the first sentence with evidence (matcher or sign), at most 4 sentences. Quotes not found verbatim in their passage (8 in each set) count as having none, which is pessimistic.

**Result:**

| | Right quotes with evidence already | Extended | No evidence within 4 sentences | Sections still with evidence | Characters added (median, max) |
|---|---|---|---|---|---|
| Dev | 29/56 | 15 | 4 (+8 not located) | **19/20** | 429, 640 |
| Held-out | 47/81 | 18 | 8 (+8 not located) | **40/42** | 296, 742 |

- Emptied sections: Maliki camel meat (dev); Maliki tayammum with other than earth and Maliki touching the mushaf (held-out). All three are answered from المدونة, mostly Imam Malik's rulings without evidence.

**Plan, under the project rules:**
- Production detection uses the data-built matcher.
- For evidence the matcher cannot see (by meaning, named only), the grader's existing call gets one general question; no word list.
- The extension is shared code for every source.
- The new behaviour is measured on dev and held-out before it counts.

**Decision (developer, 7 Dec 2026):** «Companion's practice ok»: a Companion's saying or practice counts as evidence, besides the Quran and the Prophet's hadith.

**Design (no added wall time):** a new evidence finder (`core/dalil_finder.py`).
- It sees each verified quote plus the next 4 sentences of its section.
- It copies the sentence that holds evidence for the quote's own view: not the opponent's argument the book answers, and not a later scholar's saying.
- Code checks the copy letter for letter and extends the quote to the end of that sentence.
- The extended quote passes the quote check again.
- Its call runs at the same time as the grader's, so the grader and its labels are untouched.
- Quotes without evidence are not shown («لم نجد نصًا» when a section is left empty).
- If the evidence call fails, nothing unchecked is shown.
- The exact matcher (`measure_dalil.py`) is kept for later: showing ayah and hadith references.
- Off (`USE_DALIL = False`) until one measured run on dev and held-out, which the developer is asked about first.

**Change (developer, 7 Dec 2026):** «The opponent's argument that the book answers will count». Any ayah, hadith or Companion report in the quote or the 4 sentences after it counts, whether the author uses it or cites it as the other side's argument. A later scholar's saying still does not count.

**Built (Haiku implementer, reviewed):**
- New files:
  - `core/dalil_quote.py` and `core/dalil_verdict.py` (the schema).
  - `core/dalil_finder.py`: the prompt above; it sees each quote plus up to 4 following sentences, using the same forward rule as context, now shared in `core/context.py`. Code locates the copied sentence (whitespace-tolerant, letters exact) and widens the quote to the end of that sentence. The widened quote must pass the quote check against the passage it is cited from.
- `core/branch_graph.py`: when `dalil` is on, the grader and the finder run at the same time in the grade node. The grader's verdict stands. Quotes it keeps without evidence are rejected with the reason «no evidence …». If either call fails, nothing unchecked is shown.
- Flags: `ask.py --dalil/--no-dalil`; `GraphFactory(dalil=…)`; `serve.py` and `time_question.py` follow `USE_DALIL`.
- Tests: 23 new, placeholder text only. The suite has 806 passing, 1 skipped (IPv6), ruff clean, 0 requests.
- Cost: one more model request per section, so the grader stage spends about twice its requests on the 40/min budget. Wall time is unchanged because the calls run in parallel.


## Exact matcher with more hadith and athar books (7 Dec 2026)

**Developer:** «can we add some texts for the exact matcher to also get? not only hadith?», then «ok».

**Sources:**
- 11 books from OpenITI, one Sunni (Shamela) copy each; Shia, Zaydi and Ibadi copies are excluded by their version id.
  - Musnad Ahmad, Sunan al-Darimi, Sunan al-Daraqutni, al-Sunan al-Kubra (al-Bayhaqi).
  - Musnad al-Shafi'i, Musnad al-Tayalisi, Musnad al-Humaydi.
  - Musannaf Ibn Abi Shayba, Musannaf Abd al-Razzaq, Sharh Ma'ani al-Athar (al-Tahawi), the Muwatta.
- About 70 MB in `data/athar/` (git-ignored).
- Not in OpenITI: the Sahih of Ibn Khuzayma, the Sahih of Ibn Hibban, al-Hakim's Mustadrak.

**Method:** `measure_dalil.py --more`.
- Each OpenITI paragraph is one report. Markup is removed in the search copy only.
- Same matching as before: 6-word runs, merged stretches of 8+ words, library formulae dropped.
- The «shared by more than N reports» limit went from 30 to 100. With 21 collections, a famous hadith is in more than 30 reports, and limit 30 lost one Hanbali right quote. Limits 100 and 300 gave the same numbers.
- 0 requests; about 10 minutes per run.

**Result:**

| | Library passages with a match | Dev right quotes | Held-out right quotes |
|---|---|---|---|
| App's 10 collections | 31% | 12/56 (21%) | 15/81 (19%) |
| + 11 books | 34% | **17/56 (30%)** | **18/81 (22%)** |

**Spot check (30 random matches from the new books):** almost all are real hadith or Companion reports. A few are later scholars' words: Imam Ahmad's answer as reported by al-Daraqutni, and Imam Malik's own rulings in the Muwatta. Opus readers would measure precision properly.

**Reading:**
- More books help a little. Exact matching still finds about a quarter of the right quotes, against about half that show evidence of some kind.
- The rest is quoted by meaning or named without text, so the model finder stays.
- The matcher can serve as a free first pass: the finder would only need to look at quotes with no exact match. It can also provide the ayah or hadith reference to show later.


## Evidence inside the picker, and the first measured runs (7 Dec 2026)

**Developer:** «can we add the evidence on step 2? pick sentences that answer AND has evidence?», then «ok».

**What was built:** a switch, `DALIL_STEP` in `core/config.py`, with two values. `ask.py --dalil-step`; built by a Haiku implementer from a brief, then reviewed.
- `"grade"` (default): the finder from the previous entry, its own call beside the grader.
- `"pick"`: `core/rerank_dalil_mode.py`. The picker sees each window with the 4 sentences after it. It chooses windows that answer the question **and** have evidence, and copies the evidence sentence for each, all in the one call it already makes.
- Code checks the copy and widens the quote exactly as the finder does (`DalilFinder.views` / `apply`, shared). The grader still runs.

Files:
- New: `core/dalil_selection.py`, `core/rerank_dalil_mode.py`.
- Changed: `core/branch_graph.py` (one shared tail `_with_evidence`), `core/dalil_finder.py` (public `views`/`view`), `core/branch_state.py`, `core/graph_factory.py`, `ask.py`, `serve.py`, `time_question.py`.
- Tests: 12 new in `tests/test_dalil_finder.py`, 818 passed + 1 skip; ruff clean.

**Runs:** the DeepInfra key is a network secret of the cloud environment, so these ran in the cloud. `uv run python ask.py --all --library --set {evalset,heldout}.library.json --no-summary` with `--no-dalil`, `--dalil --dalil-step grade`, `--dalil --dalil-step pick`. One at a time. Output in `data/runs/dalil_*` (git-ignored).

| | Quotes shown | Sections answered (on a confirmed page) | Quotes removed for no evidence or by the grader | Requests (with the cache) |
|---|---|---|---|---|
| Dev, today | 71 | 20/20 | 0 | 0 (cached) |
| Dev, grade | 50 | 18/20 | 26 | 26 |
| Dev, pick | 55 | 18/20 | 8 | 46 |
| Held-out, today | 159 | 47/48 | 2 | 0 (cached) |
| Held-out, grade | 102 | 43/48 | 70 | 58 |
| Held-out, pick | 118 | 46/48 | 7 | 108 |

**Reading:**
- **Requests.** The counts above are not the real cost: each run reused cached calls. Per madhhab, "grade" makes 3 calls (picker, grader, finder); "pick" makes 2 (picker, grader). Times are cache-skewed too; with the cache off both are about one picker + one grader call long, since the finder runs beside the grader.
- **Different quotes.** "pick" removes fewer quotes because the picker now chooses windows that have evidence, instead of choosing first and dropping later. On dev, 17 of its 55 quotes were never shown before; on held-out, 31 of 118. "grade" and "pick" agree on 32 dev and 73 held-out quotes.
- **Sections.** "pick" keeps more sections answered: held-out 46/48 against 43/48 for "grade". 47/48 today.
- **Not yet measured: precision.** The developer's quote labels were made on the spike's index, so they cover almost none of these library quotes: 7 held-out quotes matched, all right, in every run. Whether each shown quote answers the question and really holds a verse, hadith or Companion report needs Opus readers. Not run yet; the developer decides.
- LangSmith refused traces during the held-out runs (monthly trace limit reached). The runs themselves were not affected.


## Opus readers check the evidence runs (7 Dec 2026)

**Developer:** «ok» to the check.

**Method:**
- All 250 distinct quotes shown by "grade" or "pick" on dev and held-out, shuffled.
- Shown blind: question, madhhab, book and page, quote; nothing about which way produced it.
- Rubric: `data/runs/dalil_review_rubric.md`.
  - **answers** PASS/FAIL: the ruling or the madhhab's position on this exact question.
  - **evidence** YES/NO: a verse, hadith or Companion report for the issue, the author's own or the other side's.
- Four Opus readers, two per quote. They agreed on 247/250 for answers and 246/250 for evidence.
- A quote counts as **good** when both readers gave PASS and YES.
- Files: `data/runs/dalil_review_{A,B}_r{1,2}.json`, `dalil_review_key.json` (git-ignored).

**Result:**

| | Shown | Good (both readers) | No evidence (both) | Not answering (both) |
|---|---|---|---|---|
| Dev, grade | 50 | 46 (92%) | 2 | 0 |
| Dev, pick | 55 | **49** (89%) | 4 | 1 |
| Held-out, grade | 102 | 83 (81%) | 14 | 3 |
| Held-out, pick | 118 | **95** (81%) | 17 | 4 |

**Reading:**
- **"pick" gives more good quotes at the same precision:** held-out 95 against 83, both 81%. It also costs one call less per madhhab.
- **Neither way meets the goal** that every shown quote carries evidence: about 1 in 7 held-out quotes has none. Spread over the branches: fatwas 10, Shafi'i 8, Maliki 8, Hanafi 7, Hanbali 2.
- **Main cause, from the readers' notes:** the quote has a hadith or verse, but it is evidence for a *neighbouring* issue, not for the ruling the question asks about. Examples:
  - a hadith on washing more than three times, in a quote on another wudu point
  - a hadith on praying without purity, in a fatwa on another point
- Both the finder and the picker accepted these. The prompt says «في المسألة التي يتكلم عنها الاقتباس», and a quote often discusses several issues.
- A general fix would ask for evidence for the ruling that answers the question. It would have to be measured on new questions, not these, because these labels now show the cases.


## Stricter evidence instruction in step 2, measured on new questions (7 Dec 2026)

**Developer:** «change instruction and go ahead.»

**Change:** `core/rerank_dalil_mode.py` PROMPT, general text naming no question, topic, book or ruling:
- the evidence must be «على هذا الحكم نفسه»
- added: «ولا تعدّ دليلًا آية أو حديثًا أو أثرًا في المقطع يُستدل به على مسألة أخرى غير الحكم الذي يجيب عن السؤال»
- the copy is «الجملة التي فيها الدليل على هذا الحكم»

**New questions:** `newset.library.json`, 12 questions outside purity (zakat, prayer, fasting, nikah, sales), written for this test with no expected pages. They were never used for tuning.
- Runs: old instruction first, then the new one, then dev and held-out with the new one.
- Requests: newset old 186, new 73; dev 36; held-out 71.

**Labels:**
- 171 new quotes, read blind by four Opus readers, two per quote. They agreed on evidence for 169/171.
- Rubric as before, plus «evidence for another issue = NO».
- Quotes already read in the previous check keep those labels.

| | Shown | Good (both readers) | No evidence (both) | Sections answered |
|---|---|---|---|---|
| New questions, old instruction | 116 | 99 (85%) | 15 | 41/48 |
| New questions, new instruction | 128 | 107 (84%) | 19 | 42/48 |
| Dev, old | 55 | 49 (89%) | 4 | 18/20 |
| Dev, new | 53 | 47 (89%) | 5 | 18/20 |
| Held-out, old | 118 | 95 (81%) | 17 | 46/48 |
| Held-out, new | 101 | 84 (83%) | 14 | 42/48 |

**Reading:**
- **The stricter instruction does not work.** On the new questions precision stays the same (85% → 84%) and quotes with no evidence do not drop (15 → 19). On held-out, 4 fewer sections are answered.
- **Why, from the readers' notes:** besides evidence for another issue, many failing quotes have no evidence at all. The model copied a sentence that exists in the text, so code accepted it, but the sentence is a scholar's words, not a verse, hadith or Companion report.
- **The code checks only that the copy exists, not that it is evidence.** No wording can close that gap.

**Measured idea, not built:** a code check on a sign of evidence (local, free, general for every source). The honorifics that come with a verse, the Prophet or a Companion: «صلى الله عليه وسلم», «ﷺ», «عليه السلام», «رضي الله عن», «تعالى», «عز وجل», «سبحانه», «النبي», «رسول الله».
- Measured on all 421 labelled quotes, checking the **whole quote**: it would remove 30 of 61 quotes with no evidence, and wrongly remove 14 of 354 with evidence (4%).
- Checking the model's **copied sentence** instead of the whole quote should be sharper. Not measured yet: the runs do not save the copy.
- Not built; the developer decides. The word list is general Arabic, not tuned to any question or book.


## Sign-of-evidence check (7 Dec 2026)

**Developer:** «yes go back and add الرسول، الله، رسول، نبي show me what you will add», then option «1»: the list without «الله».

**Done:**
- The stricter instruction is reverted; the step-2 prompt is the earlier one again.
- `DALIL_SIGNS` added to `core/config.py`: صلى الله عليه وسلم، ﷺ، عليه السلام، رضي الله عن، تعالى، عز وجل، سبحانه، النبي، رسول الله، الرسول، رسول، نبي.
- `has_sign` in `core/dalil_finder.py`, matched on normalized letters (`core/normalize.py`). In `_decide`, a copied evidence sentence without a sign is not evidence.
- Tests: 2 new; the placeholder fixtures use a stand-in sign. 820 passed + 1 skip; ruff clean.

**Run:** step 2 (`--dalil --dalil-step pick`) on the new questions, dev and held-out. 0 requests: every call came from the cache. All shown quotes were already labelled by the Opus readers, except 4.

| | No check: good / no evidence / sections | Sign in the copied sentence (built) | Sign anywhere in the shown quote (simulated, not built) |
|---|---|---|---|
| New questions | 99 (85%) / 15 / 42 of 48 | 79 (90%) / 5 / 34 of 48 | 95 (90%) / 8 / 3 fewer sections* |
| Dev | 49 (89%) / 4 / 18 of 20 | 43 (91%) / 2 / 17 of 20 | 47 (92%) / 2 / no section lost* |
| Held-out | 95 (81%) / 17 / 46 of 48 | 80 (93%) / 3 / 41 of 48 | 91 (89%) / 6 / 4 fewer sections* |

*The simulation counts sections with the fatwa branch included, so its counts are differences from "no check", not the 48 above.

**Reading:**
- **The check on the copied sentence (built)** removes most quotes with no evidence, held-out 17 → 3. But it also loses many good quotes (held-out 95 → 80) and sections (46 → 41 of 48). The model often copies the hadith's words without the honorific that opens them, so a real evidence copy fails.
- **The sign anywhere in the final shown quote (simulated)** keeps most good quotes (95 → 91), still removes most bad ones (17 → 6), and loses fewer sections.
- The comparison uses the same labels for both options, and the new questions were not used to write the sign list. The developer chooses.


## Evidence found by code before the picker (7 Dec 2026)

**Developer:** «should evidence be before picker so model chooses only ones we can show?», then «yes build it and run».

**Built:**
- `DALIL_STEP = "filter"`, `core/rerank_filter_mode.py`. Before the picker, code keeps only windows whose text or next 4 sentences carry a sign from `DALIL_SIGNS`; the picker then sees the best `TOP_WINDOWS` of those, with its usual simple prompt.
- After the grader, `DalilFinder.signed` (code) takes the first sentence with a sign. `apply` widens the quote to it, and a quote without one is dropped.
- No model call for evidence. 4 new tests, 824 passed + 1 skip; ruff clean.

**Runs:** new questions 109 requests, dev 34, held-out 93. 176 quotes were new; four Opus readers read them blind, two per quote, and agreed on evidence for 173/176.
- Two readers' helper scripts collided in the shared scratchpad. Their output files were checked: written separately, with different notes, and counts matching each reader's report.

| | Good / precision / no evidence / sections answered |
|---|---|
| **New questions** | |
| Picker copies evidence (no sign check) | 99 / 85% / 15 / 41 of 48 |
| Picker copies + sign in the copy | 80 / 91% / 5 / 34 of 48 |
| Code filter before the picker | **126** / 82% / 24 / **43 of 48** |
| **Dev** | |
| Picker copies | 49 / 89% / 4 / 18 of 20 |
| + sign in the copy | 43 / 91% / 2 / 17 of 20 |
| Code filter | **51** / 77% / 12 / **20 of 20** |
| **Held-out** | |
| Picker copies | 95 / 81% / 17 / 46 of 48 |
| + sign in the copy | 81 / **94%** / 3 / 41 of 48 |
| Code filter | **106** / 74% / 30 / **47 of 48** |

**Reading:**
- **The code filter gives the most good quotes and answers the most sections, but has the lowest precision:** about 1 in 4 held-out quotes has no evidence for the question.
- **Why, from the readers' notes:** the sign is there, but the hadith or verse is about another issue in the same passage. Examples: a hadith on touching women in a quote on another nullifier, an Aisha report on wiping over dressings. Code cannot tell what a hadith is about. The model copy with the sign check catches more of these, because the model at least points at one sentence.
- **Next to measure:** the code filter before the picker **plus** the picker copying the evidence **plus** the sign check on the copy. Each step catches different mistakes; the cost stays 2 calls per madhhab. Waiting for the developer.


## Both evidence steps together (7 Dec 2026)

**Developer:** «yes build it and run».

**Built:**
- `DALIL_STEP = "both"`, `core/rerank_both_mode.py`. The code filter before the picker (shared `prepare_signed` in `core/rerank_filter_mode.py`), then the picker copies the evidence sentence (`RerankDalilMode`), then code checks that the copy exists and carries a sign.
- 3 new tests, 827 passed + 1 skip; ruff clean.

**Runs:** new questions 83 requests, dev 32, held-out 76. 35 quotes were new; two Opus readers read all of them blind and agreed on all 35.

| | Good / precision / no evidence / sections answered |
|---|---|
| **New questions** | |
| Picker copies (no sign check) | 99 / 85% / 15 / 41 of 48 |
| + sign in the copy | 81 / 92% / 5 / 34 of 48 |
| Code filter only | 126 / 82% / 24 / 43 of 48 |
| **Both** | **90 / 93% / 5 / 39 of 48** |
| **Dev** | |
| Picker copies | 49 / 89% / 4 / 18 of 20 |
| + sign in the copy | 43 / 91% / 2 / 17 of 20 |
| Code filter only | 51 / 77% / 12 / 20 of 20 |
| **Both** | **47 / 92% / 2 / 18 of 20** |
| **Held-out** | |
| Picker copies | 95 / 81% / 17 / 46 of 48 |
| + sign in the copy | 81 / 94% / 3 / 41 of 48 |
| Code filter only | 106 / 74% / 30 / 47 of 48 |
| **Both** | **93 / 92% / 5 / 41 of 48** |

**Reading:**
- **"Both" keeps the high precision** of the sign check (92–93%) and recovers most of the good quotes it lost: held-out 81 → 93, new questions 81 → 90. So it is the best of the four on precision and good quotes together.
- **Sections answered do not recover.** held-out 41 of 48, against 46 with no sign check. Some sections simply have no quote with a sign of evidence among their top passages; they fall back to links.
- **Remaining mistakes:** 5 quotes on held-out, 5 on the new questions, mostly evidence for another issue in the same passage.
- The developer decides `DALIL_STEP` and whether `USE_DALIL` goes on.


## Evidence rule switched on and shipped (7 Dec 2026)

**Developer:** «yes make it default, switch on and add to main.. make sure the files are on r2 and everything is set on railway so production works».

**Changes:**
- `core/config.py`: `USE_DALIL = True`, `DALIL_STEP = "both"`.
- `BranchGraph` / `GraphFactory`: `dalil_step=None` means `DALIL_STEP` in rerank mode and `"grade"` in the experiment modes (quote, pointer), which have no windows.
- **Production safety:** `QdrantSectionNeighbours.joined` caches each passage's chain (bounded, 4,096 passages, thread-safe). The evidence filter joins every window's passage, and without the cache each join is two Qdrant reads. New `tests/test_qdrant_neighbours.py`.
- 830 passed + 1 skip; ruff clean.

**Data:**
- Nothing new to upload. The runs used the library index of 413,078 passages; Railway Qdrant holds the same library (413,077 points, `fiqh_library` alias, build log 6 Dec 2026), and its sources are in R2 `private-bucket`.
- The hadith and athar files in `data/hadith/` and `data/athar/` are used only by `measure_dalil.py`, not by the service.
- The answer payload shape is unchanged, so Laravel and the app need no change.


## Quote links, round 1: thresholds measured by two Opus readers (8 Dec 2026, plan step 6)

**What:** the threshold calibration of `docs/plans/fiqh-quote-links.md` §5. The step 5 measurement (`measure_links.py --sample`, 20,000 passages) wrote 1,000 candidate links in 25 strata of 40: Quran run length n = 3–8, hadith n = 6–14, hadith spread bands (1, 2–5, 6–30, 31–100, > 100 hadith), library-share bands, and runs across ayat. `review/links-round1/prepare.py` de-duplicated them into 973 items (seed 20261208) in 14 blind batches.

**Method:**
- Two blind Opus readers per item (subagents with `model: opus`), brief `review/links-round1/BRIEF.md`.
- **The reader question changed from the plan:** the plan asked «are these the same words?». Code already guarantees that (exact normalised match), so the readers were asked whether the author is **quoting** that ayah or hadith here: QUOTE / NOT / UNSURE, with up to 12 words of evidence copied from the passage.
- `score.py` checks every evidence string is a verbatim slice of the passage text (0 unverified of 1,946 answers). An item is a true link only when both readers say QUOTE; any NOT, UNSURE or disagreement counts against.
- Wilson 95% intervals per stratum (`review/links-round1/scores.json`).

**Result by stratum (true links of 40):**

| Kind | n=3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Quran | 14 | 34 | 38 | 38 | 40 | 40 | | | | | | |
| Hadith | | | | 14 | 19 | 30 | 25 | 24 | 32 | 31 | 28 | 35 |

- Runs across ayat: 36 of 40.
- Hadith spread bands: 57.5–70%, no band near the bar.
- Library-share bands: ≤0.01% 77.5%, ≤0.1% 77.5%, ≤1% 15%, >1% 0%.

**Curve over all round-1 items by run length** (`links/thresholds.json` «curve»; words counted by `core/word_spans.py`):
- **Quran:**
  - ≥4 words: 261 of 289 true.
  - ≥7 words: 215 of 220. The 5 wrong: author prose in ayah words, a phrase inside a hadith, a fatwa's opening formula, a dhikr formula, and one UNSURE.
  - ≥9 words: 160 of 161.
  - **≥10 words: 142 of 142** (Wilson lower bound 97.4%).
- **Hadith:** never without errors. At ≥20 words, 97 of 102 are true; runs of 21–28 words still have 4 wrong.

**Why hadith runs fail:**
- the match is the isnad only;
- an ayah or a shared opening sits inside a hadith;
- a scholar's remark is in hadith wording;
- formulas are spread across many hadith.

**Research on isnad/matn segmentation** (subagent, 8 Dec 2026):
- **Sanadset 650K:** CC BY 4.0 (https://data.mendeley.com/datasets/5xth87zwb5/5). Split by regex; no accuracy reported; numbering per the original book.
- **LK Hadith Corpus:** six books, segmenter 92.5% (https://aclweb.org/anthology/2020.lrec-1.415.pdf). Licence and download not found.
- **PPM segmentation:** 90–93% (https://aclanthology.org/2020.icon-main.4).
- **One BERT model** without metrics (https://huggingface.co/SHK4K/hadith-segmentation-bert).
- **What this means:** every automatic split published leaves about 7% wrong, so matn-only matching would not reach 100% on its own. Hadith links are deferred.

**Step 5 method note: the sources read in full** (subagent, 8 Dec 2026; IslamicEval 2025 overview https://aclanthology.org/2025.arabicnlp-sharedtasks.67.pdf and papers .69, .71, .74; KITAB https://kitab-project.org/about/our-projects, https://kitab-project.org/Introducing-KITAB-Transform/):
- **Task setting.** IslamicEval 1A finds Quran and hadith spans in modern LLM answers, not classical books. Narrators are ignored by design (overview §2.1).
- **Quran vs hadith.** Every team scored lower on hadith (Table 2): best Quran F1 89.47 against hadith 86.99, rule-based 72.39 against 48.94. The stated cause is matn variation between narrations and corpus size.
- **The only exact-window baseline** (Isnad AI, App. E, Table 11–12):
  - Ayah P 0.80 / R 0.30. Hadith P 0.34.
  - Built on 5–15-word windows with no uniqueness rule.
  - 467 false positives with a mean of 12 characters, against true positives of 130 characters: the errors are short fragments.
- **Strong hadith systems tolerate variation** (fuzzy matching, or a lenient LLM rule, paper .71 Fig. 5), which our exact-quote rule forbids.
- **What is not published:**
  - No paper measures precision by run length, uses a uniqueness rule, or handles stock formulae.
  - KITAB asks how many words make a Quran quotation, but publishes no answer. It notes that verbatim Quran often looks like formulae to passim.
- **Consequence:** the literature supports our measured rule (short runs unreliable, Quran 10+ words, hadith off) and contradicts none of it.

**Decision (frozen 8 Dec 2026, `links/thresholds.json`):**
- **Rule:** the smallest run length with no wrong link in round 1; round 2 checks it on a fresh sample of the built file. No evaluation question or label was used.
- **`n_quran = 10`.**
- **`hadith_links = false`:** a new switch, so no hadith is indexed and no hadith link is made. `n_hadith` and `max_hadith_spread` are kept but unused.
- **Tail rule for runs across ayat kept:** every split run of 10+ words was true; the 4 wrong were 3–8 words.
- **`MAX_LIBRARY_SHARE` not applied:** the ayah curve at 10 words has no wrong link.

**Code:**
- `core/link_threshold_file.py`: `hadith_links` (must be true or false, required in the file; defaults on).
- `core/link_build.py`: indexes no hadith when it is off.
- The manifest records the switch.
- Two new tests, plus one store-build test with hadith off.
- Results: spike suite 965 passed + 1 skip; ruff clean.

**Cost:** 28 Opus reader runs; no NVIDIA or DeepInfra request.


## Quote links, full build and round 2 (8 Dec 2026, plan steps 7 and 8)

**Build** (`build_links.py`, the frozen `links/thresholds.json`, local only, no API):
- **Links:** 49,200 ayah links, 0 hadith links (switched off), in 24,011 of 413,078 passages and 230 books.
- **By madhhab:**

  | Madhhab | Links |
  |---|---|
  | Hanbali | 21,141 |
  | Shafi'i | 5,317 |
  | Maliki | 3,964 |
  | Hanafi | 2,273 |
  | Fatwas | 16,505 |

- **Runs:** 2,365 ambiguous runs dropped; about 11,045 split-run pairs.
- **Store:** 5,292,032 bytes, sha256 `358de5b9a5c7dcb1b02fda2e4cfc55a14072dae946b5d0c87ed74cc6082d6c62` (`links/manifest.json`).
- **Cost:** 899 s, peak RSS 257 MB.

**Round 2** (`review/links-round2/`):
- **Sample:** a seeded uniform sample of 100 ayah links from the built store, plus 25 links that belong to a run across ayat; links read in round 1 are skipped. The sample covers 40 books.
- **Method:** two blind Opus readers each, round 1's brief, code-verified evidence.
- **Results:**
  - **Random links: 100 of 100** (Wilson 95% [96.3%, 100%]).
  - **Split runs: 25 of 25** ([86.7%, 100%]).
  - 0 unverified evidence, 0 disagreements.
- **The developer's page:** https://claude.ai/artifact/Wb6QBsaJcfPn3vcasbuMZF (source `review/links-round2/page_template.html`, built by `build_page.py`; marks saved in the page's `marks` collection).

**Coverage on the labelled quotes:**
- **Scope:** 177 quotes of `grader_labels.json` + `heldout_grader_labels.json`. Measured after the thresholds were frozen, with no tuning.
- **Results:**
  - 158 of the quotes come from library passages.
  - 20 of those passages have links.
  - **3 quotes carry a link (3 links, all on PASS quotes).**
- **What this means:** links are rare in shown quotes. Most quoted Quran in a fiqh quote is a short phrase under 10 words, and hadith are off. This is the cost of the 100% bar, reported as it is.

**Publish (8 Dec 2026):**
- **App:** EAS Update on `production`, fingerprints equal to the 1.0.5 store builds (iOS `ddc3bfe7…`, Android `912b6a97…`). Groups 101fef98 (iOS) and fd45411b (Android).
- **Checks:** mobile lint and tsc clean; jest 11,159 of 11,160. `EventMiniMap` «mounts the art a frame after the page» failed once under CPU load from the build and passed alone; it is a seerah test outside this change.
- **Railway:** `fiqh-agent` and the API deploy from `main` automatically; both run the links code, and the switch is off.
- **Not done here:**
  - **R2 upload:** this session's request to use the R2 keys was refused, so the developer runs the runbook's upload.
  - **The Railway variables** (`QUOTE_LINKS_URL`, `QUOTE_LINKS_SHA256`, `QUOTE_LINKS_PATH`).
  - **The switch** (`FIQH_QUOTE_LINKS=1`) waits for the developer's review of the page.

## Hadith links on from 20 words (8 Dec 2026)

**Developer:** «B ok, and move to production». He chose hadith links from 20 words up, knowing round 1 measured them at about 95% (97 of 102 true), below his 100% bar.

**Change:** `links/thresholds.json` sets `n_hadith = 20` and `hadith_links = true`, with the reason recorded beside them.

**Rebuild:**
- **Links:** 49,200 ayah + 22,271 hadith links, in 38,833 passages and 241 books.
- **Hadith links by collection:**

  | Collection | Links |
  |---|---|
  | Bayhaqi | 4,153 |
  | Muslim | 2,857 |
  | Abu Dawud | 2,722 |
  | Bukhari | 2,294 |
  | Ahmad | 2,134 |
  | Malik | 1,663 |
  | Tirmidhi | 1,529 |
  | Others | 4,919 |

- **Runs:** 62,889 ambiguous runs dropped.
- **Store:** 8,654,848 bytes, sha256 `e137f20d3aa0a014587ed5e76c436b52222b8c57ad7da322d90292c48ab04669`.
- **Cost:** 1,058 s, peak RSS 1.6 GB.

**What is not measured:** the hadith side of the built store had no round 2 sample; its precision estimate is round 1's.

**Production:** the upload to `private-bucket` from this session was refused by the permission check (twice). The developer uploads it and sets the variables (runbook «Quote links store»).

## The intent call (8 Dec 2026, ADR 0114, plan `docs/plans/fiqh-answer-modes.md` step 1)

- **What:** one model call before any search, in place of the scope check and the condenser (`core/intent_check.py`, `core/intent_verdict.py`). It returns:
  - whether the question is fiqh (the same reply rules as the scope check);
  - whether it continues the earlier questions;
  - the question rewritten to stand alone;
  - the madhhabs the asker named, or the fatwas.
- **Developer's rules (8 Dec 2026):**
  - An unrelated follow-up must not mix with the earlier subject. The earlier questions are kept and given to the call so it can judge.
  - A named madhhab or fatwa source narrows the search to it, for that question only.
  - The call never chooses fast or detailed mode.
- **Code decides, not the model:**
  - A rewrite is used only when there is history and the verdict says related. Otherwise the question runs exactly as typed, even if the model rewrote it.
  - Section names are a closed list (`hanafi`, `maliki`, `shafii`, `hanbali`, `fatwas`). Naming all four madhhabs is not a narrowing.
  - Any failure runs the question as typed over every section.
- **Method and sources:**
  - A condense-question step (LlamaIndex `CondenseQuestionChatEngine`, already ADR 0109) gated on a topic-switch verdict, as CHIQ refines the history with topic-switch detection before rewriting ([arXiv 2406.05013](https://arxiv.org/abs/2406.05013)).
  - CONQRR reports that rewriting matters most on topic-shifted turns ([arXiv 2112.08558](https://arxiv.org/pdf/2112.08558)).
  - The madhhab filter is a self-query metadata filter taken from the question ([LangChain self-query](https://python.langchain.com/docs/how_to/self_query)), restricted to known labels.
- **Graph:**
  - With an intent node, `FiqhGraph` leaves condense and scope out. Search and fan-out use `sections_of(state)`.
  - `QuestionRunner` waits only for the branches the question searches.
- **Switch:** `FIQH_INTENT=1` (`USE_INTENT`), **off**. It stays off until:
  - the labelled intent set (plan step 2) passes and the developer agrees;
  - the contract step (plan step 7) is done. Laravel takes exactly five sections and knows no `intent` stage, so for now the node reports the `condense` stage, and a narrowed run still lists the other sections as empty.
- **Result:** 20 new tests (`tests/test_intent_check.py`). Full suite: 977 passed, 9 skipped. No API call was made.
- **Fixed on the way:** the factory passes the intent node only when it is switched on, so graphs without it are built exactly as before.

## The intent call: labelled set and one measured run (8 Dec 2026, plan step 2)

- **Set:** `spikes/fiqh-rag/intent/items.json`, 41 items I drafted:
  - first questions, with and without a named madhhab, a named mufti, «الجمهور», «الأئمة الأربعة»;
  - related follow-ups and unrelated fiqh follow-ups;
  - questions that are not fiqh, with and without history.
- **Split:** 15 held-out ids, fixed before any label or run (`intent/split.json`, seed 20261208).
- **Labels:** two Opus readers, blind to the prompt, from a written rubric (`intent/labels_reader_a.json`, `_b.json`).
  - They agreed on every field of every item.
  - Unsure: i11 and i14 `sections` (whether «الجمهور» names nothing, and whether «الإمام أحمد» names the Hanbalis), i20 `is_fiqh`, i23 `related`, i38 `related` (each marked by one reader). An item counts for a field only where both agree and neither is unsure.
  - **Not yet confirmed by the developer.**
- **Run:** once, `eval_intent.py`, DeepSeek V4 Flash 0731 (`INTENT_MODEL`), thinking off, 41 requests, 32.6 s.

| | is fiqh | related | sections |
|---|---|---|---|
| dev | 25/25 | 20/20 | 6/6 |
| held-out | 15/15 | 10/10 | 3/3 |

- No call failed.
- The unsure items came out as both readers chose: i11 no narrowing, i14 Hanbali, i23 related, i38 not related.
- All 9 rewrites of related follow-ups read as faithful standalone questions on my reading (`intent/results.json`).
- **Caveats:**
  - The set is small and drafted by me, and the labels are Opus readers'.
  - LangSmith tracing is on in this container's environment, and its monthly trace quota was exceeded during the run (429s). Only the drafted test questions were sent.

## Source filter in the search (8 Dec 2026, plan step 3)

**What.** The source sheet's selection reaches the search. `core/source_selection.py` (`SourceSelection`) holds the branches the asker left ticked and the books and authors (muftis) left out. Everything is selected by default, so the app sends only what was unticked; a book or mufti added later is searched without the app knowing it.

**Method.** The filter is applied before the top k, never after, so a branch still gets k passages when enough remain (the usual pre-filtering advice for filtered vector search; Qdrant documents filters inside the query and payload indexes for them: qdrant.tech/documentation/concepts/filtering, /indexing). Qdrant: `must_not` on `book` and `author` (`MatchAny`), and new collections index `author`. Local index: the same rows masked out of both the vector and the BM25 scoring.

**Rules in code.** A madhhab named in the question (intent) wins over the selection for that question, even one the asker had unticked (ADR 0114 decision 9). `all_sections` («ابحث في كل المصادر») ignores both the named madhhab and the selection. A branch not selected gets no branch run. Left-out books stay left out in the rewrite retry. The answer carries `filtered: true` when anything was left out.

**Result.** 31 new tests (selection parsing, both searches, the graph, the payload, the HTTP input); the suite: 1019 passed, 9 skipped. No API request.

**Open.** The list of books and muftis for the sheet comes from the index (plan step 7). The live Qdrant collection has no `author` index until the next collection is built (step 4 builds one): the filter works without it, only slower.

## Dalil flag: code (8 Dec 2026, plan step 4)

**What.** `core/dalil_flag.py`: `has_dalil_sign(text)`, the same signs the evidence filter uses (`DALIL_SIGNS` through `has_sign`), code only. `core/qdrant_dalil_flag.py` writes it onto every point with `set_payload` (a new key; `delete_payload` removes it) and adds the payload indexes new collections get (`has_dalil_sign` BOOL, `author` KEYWORD). `flag_dalil.py --count-only` counts and samples without writing, so the flagged share and a sample are read before the flag is written. New loads carry the flag (`payload_from_passage`).

**Method.** Qdrant «Set payload» and payload indexes (qdrant.tech/documentation/concepts/payload, /indexing). In place, as the 6 Dec sparse backfill was done, not a copied collection: the key is additive and old readers ignore it.

**Result.** 5 tests on an in-memory collection (flag from text, count-only writes nothing, the text never changes). **Not run on Railway Qdrant**: this session has no Qdrant access. Next: `--count-only`, read the sample, then write.

## Fast graph (8 Dec 2026, plan step 5)

**What.** `core/fast_graph.py` (`FastGraph`): intent → one search → one branch run → split by madhhab → summary and judge. It reuses the detailed pipeline's classes (`IntentCheck`, `BranchGraph` in rerank mode with the evidence step «both», `Summarizer`); only the search, the split and the evidence mark are new:
- `core/fast_search.py`: one `search_groups` call over the selected sources with `dalil_only` (the flag in Qdrant, the same signs on the local index), each source ranked inside itself, merged best-first across sources, at most `FAST_PER_BOOK` (2) from one book or mufti, `FAST_PASSAGES` (12) in all.
- `core/fast_split.py`: the one run's kept quotes go back to their passage's branch, so numbering, the summary check, the payload and the app read a fast answer like a detailed one.
- `core/evidence_span.py`: the evidence the picker copied (already checked by code) is found again inside the shown quote and sent as the quote's `focus`, so the app can mark «موضع الدليل» (frame FiqhFastAnswer).
- `Summarizer(fast=True)`: its own prompt (ADR 0114 decision 6): the quotes are the nearest ones with evidence, not every madhhab's view, so each sentence starts with its source (book and madhhab, or the mufti), never says the madhhabs agree or differ, and states no ruling. The writer and the judge both see each quote's book or mufti.
- No grader, no rewrite, no focus, no condense: intent, pick, write, judge (about 4 model calls, plus embeddings).

**Routing.** `mode: "fast"` on `/ask` (422 `invalid_mode` otherwise); the runner keeps a second graph; with `FIQH_FAST` off, a fast request runs the detailed graph. The answer carries `mode: "fast"`. Progress events of the fast run carry no branch.

**Settings.** `FAST_K = 4`, `FAST_PER_BOOK = 2`, `FAST_PASSAGES = 12`: set up front, not tuned. Step 6 measures them on dev and re-checks them on held-out.

**Result.** 19 tests (search merge and caps, split, evidence mark, graph flow and out-of-scope, selected sources, summary sources, payload, routing, the factory, the real branch over a fast run); suite 1043 passed. No API request: the evaluation needs the library index and keys (step 6).

## Answer modes and the source sheet in the service and Laravel (8 Dec 2026, plan step 7)

**Service.** `GET /sources` (key required) returns the source sheet's list: per madhhab its books, for the fatwas their muftis, sorted and distinct (`core/source_list.py`). Read once at start from the index itself, so a book added to the library appears with no code change: the local index from its passages, Qdrant with one exact facet count per branch on the `book` or `author` keyword index ([Qdrant, «Facet counts»](https://qdrant.tech/documentation/concepts/payload/#facet-counts)), no scroll and no model call. A failure gives no list (503), never a failed start. The `author` index is created by `flag_dalil.py` (step 4); until it runs on Railway, the list is 503 there.

**Laravel.**
- `POST /fiqh/questions` takes `mode` (`fast`|`detailed`) and `sources` (`branches`, `excluded_books`, `excluded_authors`), validated in `AskFiqhQuestionRequest`: known branches, distinct, at least one; at most 500 names, none blank (`filled`, an implicit rule: a whitespace-only string skips `regex`). A sheet with everything ticked sends nothing, so the service searches as before. Names go to the service exactly as typed (the route is outside TrimStrings).
- `GET /fiqh/sources` (`ShowFiqhSourcesController`, `FiqhSourceListParser`): the five branches in answer order, else 503; a checked body is cached ten minutes, a bad one never.
- Every answer carries `mode` and `filtered` (absent from an older service = detailed, every source). A filtered answer may list fewer than five sections; any other answer still lists five unless it is narrowed (`FiqhRunParser::assertSectionCount`).

**Contract.** `npm run generate -w @quran/api-contract`. Two Scramble fixes: `required` on the `sources.*.*` item rules made the whole optional `sources` object required in the schema (replaced by `filled`); the list's `branches` came out `unknown[]` until typed with a `@var` above the key, as `narrowed_to` was.

**Result.** Pest: 26 new tests (`FiqhAnswerModesTest`), fiqh suite 175 passed, `composer qa` green (Redis and MySQL running). Spike: 6 tests (`test_source_list.py`), suite 1049 passed. App: fixtures gain `mode` and `filtered`; `tsc` and lint clean.

## App: answer modes and the source sheet (8 Dec 2026, plan step 8, code only)

**What.** From the brief `docs/plans/fiqh-answer-modes-step8-brief.md` (Haiku implementer, reviewed here):
- `user.db` migration 0009 (generated, additive): `fiqh_conversation.mode` (default `detailed`) and `sources` (JSON, null = every source). A new chat keeps the last mode and every source.
- `startQuestion` sends `mode` only for fast, `sources` only when something is left out and never with «ابحث في كل المصادر»; `fetchSources` (null on any failure: the sheet then shows only the branch rows).
- Components, each with its test: `FiqhHeaderChip`, `FiqhModeChip`, `FiqhModeMenu`, `FiqhSourcesChip`, `FiqhSourceSheet` (+ header, body, branch row, option row), `FiqhFastAnswer`, `FiqhFastQuote`, `FiqhFilteredEmpty`; `FiqhTurn` routes fast and filtered-empty answers; «عرض الإجابة المفصّلة» asks the same question once in detailed mode, the conversation's mode unchanged.

**Fixed in review.** The mode menu was placed at a fixed `top: 152` and `right: 16`, copied from the frame: wrong under another status-bar height, and on the wrong side in English. It now opens under the chip as measured in the window (`utils/measureAnchor.ts`), aligned with the chip's start edge and kept inside the window (`menuPlacement`, tested), with the modal over the status bar so the measured coordinates hold on Android.

**Open points for the developer** (the implementer's choices where the frames or brief did not settle them):
1. The FiqhSourceFilter frame draws one row with placeholders and no book list; the book and mufti lists follow the brief and need a look.
2. The sources chip counts branches chosen (five when only books are left out).
3. «{{selected}} كتب من {{total}}» is not grammatical for one or two books; it needs plural forms.
4. «موضع الدليل» has no visible label: the underline marks it, and the label is the quote's accessibility hint.
5. The sheet saves on any close (Done, scrim, drag, Back), not only on «تم».

**Result.** Fiqh tests 504 passed; `tsc`, lint clean. Full suite (implementer's run): 11,323 passed, 2 failed, both in `scripts/patch-expo-dev-launcher-widget-host.test.ts`, which fails the same way on the clean tree (it checks a patch under `node_modules` that this container has not applied). `expo-doctor`: 19 of 20; the failing check is 12 packages a patch version behind the SDK, which needs no change for this step. No device screenshot yet.

## Signs of evidence as whole words (9 Dec 2026, found by plan step 4)

**What was found.** The step-4 count on Railway (`flag_dalil.py --count-only`, no write, no model call): 236,644 of 413,077 passages (57.3%) would be flagged. A random sample of 400 showed why so many: `has_sign` looked for each sign anywhere in the text, so «نبي» matched inside «تنبيه», «التنبيه», «أجنبي», «كالأجنبي», «جانبيه» (and would match «النبيذ»). 25 of the 223 flagged passages were flagged by «نبي» alone, and in none of those examined did it name the Prophet. The same function feeds the detailed answer's evidence step (`DALIL_STEP = "both"`) and the check on the picker's copied evidence, so the same false matches reached production.

**Method and source.** A sign counts only as words of their own, with the clitics Arabic attaches to a word: the proclitics و ف, ب ل ك and the article ال (ل + ال written لل), and the pronoun enclitics (ه ها هما هم هن ك كما كم كن نا ي). These are the clitic classes of Habash, *Introduction to Arabic Natural Language Processing* (2010), ch. 4, the classes the Farasa segmenter splits (Abdelali et al., NAACL 2016). Matched on `normalize_ar` text; a letter on either side ends the match. One rule for every source; no sign was added or removed.

**Result.** 27 tests (`tests/test_dalil_signs.py`): «النبي», «للنبي», «ورسوله», «نبينا», «رضي الله عنهم» count; «تنبيه», «أجنبي», «جانبيه», «النبيذ» do not. Suite 1076 passed. A fresh random sample of 1,000 Railway passages: 55% flagged by the old rule, 50% by whole words; passages flagged by «نبي» alone fell to 2. The broad «تعالى» is now the largest single trigger (84 of 496), as the plan accepted. The evidence step measured on 7 Dec used the old rule, so it is re-checked on dev and held-out (checklist).

## Evidence flag written on Railway (9 Dec 2026, plan step 4)

- **Access:** the `qdrant` service had no public domain, so one was created through the Railway API with the developer's go-ahead: `qdrant-production-19ef8c01.up.railway.app`, port 6333, protected by the service's API key. URL and key are in the spike's git-ignored `.env`, copied from Railway without printing the key. To be removed once the runs are done (the live service uses the private network).
- **Run:** `flag_dalil.py --url …` on the `fiqh_library` alias, in place (the developer's choice), after the whole-word fix above. Code only, no model call.
- **Result:** `indexes added: ['author', 'has_dalil_sign']`; `written: 209503 of 413077 passages flagged (50.7%), 0 without text, 2608 s`. The count before the fix was 236,644 (57.3%): the fix removed 27,141 flags.
- **Effect:** fast mode's search can filter on the flag; `GET /sources` can facet on `author`, so the source list works on Railway.
- **Evaluation set-up:** this container has no on-disk model cache, so every call in the step-6 runs is a real request. The question embedder is set to the one the Railway service uses (`FIQH_EMBED_MODEL = deepinfra:nvidia/Nemotron-3.5-Embed-1B-BF16|prefixed`), so question vectors match the collection.

## Fast mode, first run on the dev questions (9 Dec 2026, plan step 6)

**Command.** `ask.py --all --set evalset.json --library --fast --save fast_dev.jsonl` on Railway Qdrant (flag written, whole-word signs), question embedder as on Railway, picker and summary DeepSeek V4 Flash on DeepInfra. No cache in this container. Two false starts spent no request: the shell could not read the `|` in the embedder value from `.env` (now quoted), and the DeepInfra key comes from this environment's proxy, so a placeholder is passed for the client.

**Totals (printed).** 5 questions, 9 quotes kept (9 of 9 checked letter for letter), 1 on a weak boundary, 7 rejected, madhhab sections answered 6 of 20, on a confirmed page 0 of 20, summaries shown 4, dropped 1; 109.3 s of answering (about 22 s a question), 33 API requests (about 6.6 a question); wall time 1 m 58 s.

**Each answer, read in full (my reading, not a label: the blind Opus readers of plan step 6 have not run).**
- Camel meat: one quote, Ibn Taymiyya, «مجموع الفتاوى» 21/260, with the hadith of Jabir ibn Samura in Muslim. On topic, carries evidence. Starts with the end of the passage before it («والله أعلم. / وسئل:»).
- Touching a woman: one quote, Ibn Baz 29/85, the question and its answer, on topic. 1,721 characters: it starts with «(1)» and the end of an unrelated earlier answer, and runs into the next question. No evidence quoted in it.
- Sleep: three quotes (Maliki «شرح التلقين», Ibn Taymiyya, Ibn Uthaymin), all on topic; the first two carry evidence (Anas in Muslim; «العين وكاء السه»).
- Touching the private part: three quotes. The Maliki («الجامع لمسائل المدونة») and Hanbali («الكافي») quotes are on topic, each with the hadith of Busra and of Talq. The Hanafi quote («البحر الرائق») is about worms and only reaches «ومس ذكر» at its very end: off topic. The summary was dropped by its check.
- Blood from elsewhere than the two passages: one quote, Ibn Uthaymin 22/370, on topic, with the hadith of the Prophet's cupping while in ihram.

**What it shows.**
1. Every question got at least one on-topic quote with its source; 7 of 9 quotes carry a verse, hadith or Companion report.
2. Quotes often start one sentence early, with the tail of the passage before (5 of 9: «والله أعلم.», «(1)», «رواه أبو داود.», «وسيأتي كل فصل…», «الثاني: أن الدودة…»), and one runs 1,721 characters. The text is exact; where the quote starts is the problem.
3. «On a confirmed page 0 of 20»: the confirmed pages are per madhhab, and fast mode does not try to answer each madhhab, so this measure does not fit it; it is reported as printed.
4. Cost: about 6.6 requests and 22 s a question.

**Not yet done:** the blind Opus readers on these answers, and the held-out run (after the developer has seen this report).

## Why fast quotes started a sentence early, and the fix (9 Dec 2026, plan step 6)

**Cause.** Every kept quote goes through `add_context` (`core/context.py`, sentence-window retrieval): with `CONTEXT_SENTENCES = 1` it adds one sentence before and after the quote, and that neighbour is taken across the passage edge from the section's previous passage. In the detailed answer this is wanted: the added sentences are shown dimmed and the quote itself stays marked. In the fast answer the highlight marks the evidence inside the quote, not the quote inside its context, so the borrowed sentence reads as the start of the quote: often the end of the previous answer («والله أعلم.», «رواه أبو داود.»). Windows themselves (`core/windows.py`) are clean: whole sentences, no overlap; I rebuilt the windows of two affected passages to check.

**Fix (general, any source).** `FAST_CONTEXT = 0` in `core/config.py`; `GraphFactory.build_fast` passes it to `BranchGraph` instead of the shared context size, so fast quotes are the picked windows plus the evidence widening only. The detailed answer is unchanged. Method: sentence-window retrieval returns context so the reader can judge a hit (LlamaIndex `SentenceWindowNodeParser`); where the reader is shown a marked span instead, the window is the unit shown. Test: `tests/test_fast_graph.py` checks fast mode is built with context 0. Spike suite: 1,076 passed. (Note: the embedder setting `FIQH_EMBED_MODEL` is passed on the command line, not kept in `.env`: in `.env` it changes index paths and breaks `tests/test_index_paths.py`.)

**Rerun, once, same 5 dev questions.** `ask.py --all --set evalset.json --library --fast --save fast_dev_2.jsonl`. Printed: quotes kept 10 of 10, madhhab sections answered 6 of 20, on a confirmed page 0 of 20, summaries shown 4, dropped 1; 45.1 s; **10 API requests** (the rest came from the first run's cache).

**Reading every quote (mine, not a label).**
- Starts are now clean on 7 of 10: camel at «وسئل: عن أكل لحم الإبل» (363 chars, was a sentence early); blood at «وأما بالنسبة لنقض الوضوء…» (460); Hanbali «فصل: والخامس: لمس الذكر» and Maliki «في الوضوء من مس الذكر» start at their headings.
- The Hanafi private-part quote now starts at «(قوله: ومس ذكر)» and is on topic (it was the worms passage). All three quotes on that question are on topic; its summary is still dropped by its check.
- Left, all inside one passage, not across an edge:
  1. Ibn Baz gives two quotes from the same passage (927 and 462 chars). The second starts with «(1)», a footnote mark that is in the passage's own text, and both end with the same sentence: the evidence widening of the two picks overlaps.
  2. The Maliki sleep quote starts mid-list at «وما هذه الصفة؟.».
  3. Ibn Uthaymin's sleep quote (815) runs on into the next topic.
- Item 1 is a real duplicate shown to the user. The general fix is to merge quotes from one passage whose spans overlap, before the answer is built; not done yet (needs the developer's go-ahead, then a rerun).

**Not yet done:** the overlap merge (if approved), the blind Opus readers, the held-out run.

## One quote per overlapping span: merging quotes of one passage (9 Dec 2026, plan step 6)

**Problem.** In the second fast run, Ibn Baz 29/85 was quoted twice: the evidence finder widened the first pick forward to the sentence holding its evidence, and that widened quote contained the second pick whole (462 of its 927 characters, starting at the footnote mark «(1)»). The reader saw the same text twice.

**Method and source.** Interval merging (sort the spans, sweep, join any span that starts before the current one ends), the way retrieval systems join overlapping chunks before showing them (LlamaIndex `AutoMergingRetriever`, LangChain `ParentDocumentRetriever`). The detailed answer's context step already joins touching blocks of one passage (`core/context.py`, `context_blocks`); fast mode, with no context, skipped that step.

**Fix (general, any source).** `core/quote_merge.py` (`merge_overlaps`): each kept quote is located in the text it is cited from (the shown passage, else the retrieved one); quotes of one passage that overlap or touch become one quote, `text[start:end]` of that same text, at the place of the first. The merged quote is an exact substring of its source, so it passes the letter-for-letter check as its parts did; a quote not found in the text is left as it is; quotes of different passages are never joined. It runs at the end of the branch's `context` step, in both modes (in the detailed answer it is normally a no-op, since context already joined them), so the graph shape is unchanged. Tests: `tests/test_quote_merge.py` (7: contained, overlapping, touching, separate, other passage, not found, identical) and two branch tests in `tests/test_dalil_finder.py`. Spike suite: 1,085 passed.

**Rerun, once, same 5 dev questions.** `ask.py --all --set evalset.json --library --fast --save fast_dev_3.jsonl`. Printed: quotes kept 9 of 9, on a weak boundary 1, rejected 7, madhhab sections answered 6 of 20, on a confirmed page 0 of 20, summaries shown 4, dropped 1; 20.4 s; **2 API requests** (everything else from this container's cache of the earlier runs; only the Ibn Baz summary changed).
- Ibn Baz: one quote (927 chars), its summary now cites only it (7 sentences).
- Every other quote is unchanged from the second run.
- The dropped summary is still «مس الذكر»: «sentence 2 speaks about the Shafi'i without citing their quotes; cites Hanafi quotes it does not speak about». The check worked as designed: the summary was wrong and was not shown.

**Still open (reported, not fixed):** the Maliki sleep quote starts mid-list («وما هذه الصفة؟.»), and Ibn Uthaymin's sleep quote (815 chars) runs into the next topic. Both lie inside one passage's picked windows. Next: the blind Opus readers on these dev answers, then the held-out run.

## Fast mode on dev: two blind Opus readers (9 Dec 2026, plan step 6)

**Method.** Two Opus subagents, each alone, read the 5 dev answers of `fast_dev_3.jsonl` from a packet holding only the question, the quotes (madhhab or «فتاوى», source id, text) and the summary sentences with their citations; not whether the summary was shown or why. Per quote: answers (yes/partly/no), carries evidence (verse, hadith or Companion report in the quote itself), clean start, clean end. Per answer: one-sided. Per summary sentence: faithful to the quotes it cites. Same method as the earlier blind readings (build log, «Every shown quote carries evidence», 7 Dec). No NVIDIA requests. Saved: `spikes/fiqh-rag/fast_dev_readers.json`.

**Result (the two readers agree on every item but two).**
- **Answers the question:** 8 of 9 yes, 1 partly (camel meat: the hadith, but the extract stops before Ibn Taymiyya gives his own ruling).
- **Carries evidence:** 9 of 9 (reader A), 8 of 9 (reader B: Ibn Uthaymin on sleep has only reasoning; its one hadith belongs to the next item, camel meat).
- **Clean start:** 7 of 9. Both: the Maliki sleep quote starts with the tail of a list of questions; Ibn Taymiyya's «وهذا هو النوم…» points back to text not shown.
- **Clean end:** 5 of 9 (A) / 6 of 9 (B). Both: Ibn Uthaymin runs into the next item; «الكافي» announces three narrations and stops after two; Ibn Uthaymin on blood stops inside a sentence that quotes the Prophet. A only: the Maliki sleep quote stops after the first of the reports it introduces.
- **One-sided:** 2 of 5, both readers: camel meat (only a Hanbali text; the other three madhhabs' «does not break» is absent) and blood (only Ibn Uthaymin's «never breaks»; the Hanafi and Hanbali view that flowing or heavy blood breaks is absent). Touching a woman is not one-sided: the one fatwa itself lists the three positions.
- **Summaries:** both readers: 4 of 5 faithful. The one wrong sentence is sleep, sentence 5: it says a kind of sleep «ينقض الوضوء», but quote 2 never says so (its «هذا» refers to text not shown).

**The summary check against the readers (catch rate).** The check showed the sleep summary (the one with a wrong sentence: a miss) and dropped the «مس الذكر» summary, which both readers found faithful (a false alarm). Its reason was structural: sentence 2 says, citing the Hanafi «البحر الرائق», that the Shafi'i hold touching breaks wudu; the check reads a sentence naming the Shafi'i as speaking about the Shafi'i section and wants a Shafi'i quote. A book reporting another madhhab's view is normal in fiqh. So on dev: caught 0 of 1 wrong summaries, dropped 1 of 4 right ones. Five answers are too few to change anything on; reported as it is.

**What it shows.**
1. The quotes are right in substance (8/9 answer, 8–9/9 carry evidence), but 4–5 of 9 start or end badly. All of these lie inside one passage's picked windows (the earlier edge problems are fixed).
2. Fast mode is one-sided on 2 of 5 questions, the risk the plan named (ADR 0114; mitigated by naming each quote's madhhab, the «not all madhhabs» line and the button to the detailed answer).
3. The summary check, built for the detailed answer, does not catch an unsupported claim and drops a sentence that reports one madhhab's view from another's book.

**Next:** the held-out run, after the developer has seen this.

## Fast quote bounds and the fast summary's own-books rule (9 Dec 2026, plan step 6)

**Developer:** «fix and rerun», after the blind readers found 4–5 of 9 fast quotes starting or ending badly, and the summary check missing one wrong sentence and dropping one summary.

**Cause, read in the source text** (`ctx.py` over Railway Qdrant): the bad edges are window edges. Windows are packs of whole sentences up to 400 characters (`core/windows.py`), so they start and stop by length: the Maliki quote began at the passage edge in the middle of a list of questions; Ibn Taymiyya's began at «وهذا هو النوم», which points back; «الكافي» stopped before its third narration; Ibn Uthaymin on blood stopped at a «؟» inside the hadith he quotes. With no context sentences in fast mode, the window is what the reader sees.

**Fix 1: a bounds call (`core/quote_bounds.py`, fast mode only).** After the context step, each fast quote is shown with up to `BOUNDS_SENTENCES = 3` sentences before and after it (`context_blocks`, same caps as context), every sentence numbered, its own bounds named; one call per answer (the picker's model and fallback) returns, per block, the first and last sentence of the connected part that reads on its own. Code copies the range from the source text, so the quote stays exact and made of whole sentences; it may grow or shrink. It is kept only if the range lies in the block, the quote still holds the evidence the picker copied (`core/evidence_span.py`), it is at most `BOUNDS_MAX_CHARS = 1500`, and it passes the quote check; otherwise the quote keeps its bounds, so the step never drops a quote. Quotes that overlap afterwards are merged (`core/quote_merge.py`). New files `core/block_range.py`, `core/bounds_answer.py`; `BranchGraph(bounds_llm=…)` adds a `bounds` step after `context` only when given a model; the `bounds` stage has no progress wording, so it is not sent to Laravel. The prompt is general (it names no question, topic, book or ruling); its lines on where to start and stop restate the span extractor's (3 Dec). Method and sources: extractive span selection over numbered sentences with code copying the span (our span extractor and model trimmer; LangChain `LLMChainExtractor`; RECOMP, FILCO, notes §3.8), one job per call (the 3 Dec lesson), allowed to widen as sentence-window retrieval does (LlamaIndex `SentenceWindowNodeParser`). Tests: `tests/test_quote_bounds.py` (13), `tests/test_fast_graph.py` (the factory passes a bounds model).

**Fix 2: the summary check was right; the fast prompt lacked a rule.** The dropped «مس الذكر» summary reported, from the Hanafi «البحر الرائق», what the Shafi'i hold. The developer's rule (4 Dec 2026) is that a madhhab's view comes only from its own books and what a book reports of others is not summarized; the detailed prompt carries that line, the fast prompt did not. So the check's drop was correct by the developer's rule (the readers judged faithfulness only, not that rule), and nothing in the check changed. The line is now one constant, `OWN_BOOKS` in `core/summarizer.py`, used by both prompts; the detailed prompt's text is byte-for-byte unchanged (checked), so its cache keys are too.

Spike suite: 1,098 passed; ruff clean.

**Rerun, once, same 5 dev questions.** `ask.py --all --set evalset.json --library --fast --save fast_dev_4.jsonl`. Printed: quotes kept 9 of 9, on a weak boundary 1, madhhab sections answered 6 of 20, on a confirmed page 0 of 20, summaries shown 5, dropped 0; 53.0 s; **15 API requests** (5 bounds calls and the summaries of changed quotes; the rest from cache). The bounds call changed 5 of 9 quotes (camel 363→488, Ibn Baz 927→1,433, Maliki 643→795, Ibn Taymiyya 423→903, blood 460→963) and left 4.

**Blind Opus readers, two new ones (C, D), same method** (`spikes/fiqh-rag/fast_dev4_readers.json`):

| | Run 3 (readers A / B) | Run 4 (readers C / D) |
|---|---|---|
| Quote answers the question | 8 / 8 of 9 | 9 / 8 of 9 |
| Quote carries evidence | 9 / 8 | 8 / 8 |
| Clean start | 7 / 7 | 7 / 7 |
| Clean end | 5 / 6 | 4 / 4 |
| One-sided answers | 2 / 2 of 5 | 2 / 2 of 5 |
| Summaries with every sentence faithful | 4 / 4 of 5 | 5 / 5 of 5 |

**Reading it honestly.**
- The readers' rubric for start and end was more detailed in run 4: I added «not referring back to text not shown, not stopping before an argument, hadith or announced list is complete». So run 3 and run 4 are not measured with the same ruler, and the start and end rows are not a clean comparison. This was my mistake in the reader prompt; it is recorded, not corrected after the fact.
- Fixed, by both run-4 readers: the Maliki quote now starts at the author's own heading («يتعلق بهذا الفصل أربعة أسئلة»); the blood quote now ends after the whole hadith.
- Still bad, by both: Ibn Taymiyya still starts with «وهذا»; Ibn Uthaymin on sleep starts at «الثاني:» and runs into the camel-meat item (its only hadith is there, so the bounds call could not cut it without losing the evidence it was picked for); «الكافي» still stops before the third narration; the Maliki quote stops after the first of the reports it announces.
- Newly flagged under the stricter rubric: camel meat stops before Ibn Taymiyya answers the abrogation part (run-3 readers marked this quote «partly» for the same reason); «البحر الرائق» stops before the Hanafi reply.
- Summaries: no wrong sentence was shown this time (5 of 5 faithful, the judge dropped none). The one off-topic sentence (camel meat, in the sleep answer) is faithful to its quote.
- One-sided stays 2 of 5 (camel meat, blood): that is what fast mode is (the nearest quotes with evidence, not every madhhab), answered in the app by the «not all madhhabs» line and the button to the detailed answer.
- Cost: one more request per question (about 7.6 instead of 6.6).

**Not yet done:** the held-out run (after the developer has seen this).

## Fast mode on the held-out questions: one run, two blind Opus readers (9 Dec 2026, plan step 6)

**Command.** `ask.py --all --set heldout.json --library --fast --save fast_heldout.jsonl` (code as of 8d87a2b: bounds call, quote merge, own-books rule; nothing tuned on these questions). LangSmith tracing off for this run (its monthly trace limit is used up; every upload was failing).

**Totals (printed).** 12 questions; 23 quotes kept (23 of 23 checked letter for letter), 4 on a weak boundary, 10 rejected; 1 question with no quote («هل يطهر جلد الميتة بالدباغ؟»: «لم نجد نصًا»); summaries shown 11, dropped 0; madhhab sections answered 16 of 48, on a confirmed page 4 of 48 (as on dev, a measure that does not fit fast mode); **255.2 s of answering (about 21 s a question), 89 API requests (about 7.4 a question)**; wall time 4 m 26 s. Per-question p50/p95 is not printed by `ask.py`; only the mean is known.

**Readers (E, F), alone, the run-4 rubric unchanged** (`spikes/fiqh-rag/fast_heldout_readers.json`; 11 answers with quotes):

| | Reader E | Reader F |
|---|---|---|
| Quote answers the question | 21 of 23 (2 partly) | 21 of 23 (2 partly) |
| Quote carries evidence | 23 of 23 (4 borderline) | 22 of 23 |
| Clean start | 16 of 23 | 16 of 23 |
| Clean end | 20 of 23 | 20 of 23 |
| One-sided answers | 4 of 11 | 4 of 11 |
| Summaries with every sentence faithful | 8 of 11 | 8 of 11 |

Both readers name the same items:
- **Partly:** the duration of wiping over khuffs, two Ibn Uthaymin fatwas (two passages, near-identical text) that are mostly about the conditions of wiping.
- **Bad starts (7):** five open by pointing back (the end of the previous issue, «وقال» with its speaker not shown, «ولا كذلك», «وحيث انتفى الوجوب», a pronoun) and one mid-argument without its owner. **Bad ends (3):** one ends on the name that starts the next citation («خليل»), one at «ولنا» before the Hanafi reply, one at a comma inside the evidence.
- **One-sided (4):** wiping the head (only Ibn Baz's «the whole head»), intention (only a Maliki text), wiping over khuffs (the Maliki «no time limit» missing), vomit (the Shafi'i «does not break» not stated).
- **Wrong summaries (3 answers, 6 sentences), all shown:**
  - Intention: the verse and hadith credited to Ibn al-Hajib (they come from Khalil's commentary «التوضيح»); a statement of al-Mazari credited to Khalil.
  - Tayammum with other than earth: two sentences give the opposing argument quoted in «المبسوط» as the Hanafi view; the second quote itself says Abu Hanifa allows any kind of earth.
  - Vomit: the opponent's «if it fills the mouth it breaks» given as the Shafi'i book's ruling, and «دليلنا» turned into «دليلهم», which flips whose evidence it is.

**The judge's catch rate on fast summaries (plan step 6).** Held-out: 3 wrong summaries, all shown, **0 caught**; dev run 4: 0 wrong, 0 dropped. All three errors are attribution errors (who holds a view, whose evidence), the kind the detailed prompt warns of with the own-books line; the judge reads each sentence against its cited quotes and did not see that the quote gives the view as the opponent's.

**What it shows.**
1. Quotes: right in substance (21 of 23 answer, 22–23 carry evidence, all exact). Starts are still the weak point (7 of 23 point back); the bounds call did not fix those.
2. One-sided on 4 of 11, as fast mode is designed to be (the nearest quotes with evidence), with the «not all madhhabs» line and the button to the detailed answer.
3. **The fast summary is not safe to ship as is:** on questions nothing was tuned on, 3 of 11 shown summaries misattribute a view or its evidence, and the judge caught none. The developer's condition for a machine summary (3 Dec 2026) is that every sentence is checked; this check does not hold.
4. Cost and time: about 21 s and 7.4 requests a question.

**Decision for the developer (nothing changed):** ship fast mode with quotes only (summary off in fast mode), or keep fast mode off until the summary's attribution is fixed and measured again on new held-out questions (these 12 are now seen).

## The sentence before a fast quote, for the summary only (9 Dec 2026, plan step 6): not enough

**Developer:** «ok do the fix», after the held-out readers found 3 of 11 fast summaries misattributing a view or its evidence, none caught by the judge.

**Cause (read in the answers).** Each wrong summary rests on a quote that starts after the sentence naming its speaker: «وقال في القيء: إن ملأ الفم نقض» in a Shafi'i book is Abu Hanifa's view; the «المبسوط» passage is the argument of Abu Yusuf and al-Shafi'i; the intention quote cuts across Ibn al-Hajib, «التوضيح» and al-Mazari. The fast prompt asks each sentence to start «في كتاب كذا (مذهبه): …», so an unnamed speaker becomes the book's madhhab, and the judge, reading the same quote, cannot see otherwise.

**Fix.** `core/quote_before.py`: after the bounds step, code copies the `CONTEXT_SENTENCES` (1) whole sentences before each fast quote from its section (the detailed answer's own window, not a new setting), stored as `before` and shared by madhhab (`core/fast_split.py`). The summary's writer and judge read it labelled «قبله (للسياق فقط، ليس من النص)» (`core/numbered_quotes.py`), with one rule line each (`WRITE_CONTEXT`, `JUDGE_CONTEXT` in `core/summarizer.py`): use it only to know who speaks; a sentence giving another madhhab's view or argument as the book's madhhab is not supported. Nothing shown to the reader changes. The detailed prompts are byte-for-byte unchanged (checked). Tests: `tests/test_quote_before.py` (6). Spike suite: 1,104 passed; ruff clean.

**Rerun on the held-out questions** (`fast_heldout_2.jsonl`; these 12 are now seen, so this checks the three failures, it is not a held-out score). Quotes identical to the first run (cache); summaries shown 9, dropped 2; 144.5 s; **22 API requests**.
- Tayammum: dropped by the code check (a sentence about the Shafi'i citing a Hanafi quote).
- Order in wudu: dropped by the code check (the same kind), where the first run had shown it.
- **Vomit: still wrong**, shown: «في كتاب البيان …: القيء إن ملأ الفم نقض الوضوء». The one sentence before the quote is «وإن وقف على رأس الجرح لم ينقض) .»: the speaker («وقال أبو حنيفة») is two sentences back, so one sentence of context did not reach him.
- **Intention: still wrong**, shown: the verse and hadith are still credited to Ibn al-Hajib (they are from «التوضيح»).
- In «المبسوط» too, the sentence before («واحتج بقوله تعالى …») does not name the speaker; he is three sentences back.

**What it shows.** A fixed number of sentences before a quote does not reliably reach its speaker: in 3 of 3 failures the speaker was 2–3 sentences back. Raising the number to make these pass would be tuning on seen questions, so it was not done. No blind readers were run on this rerun (two summaries are visibly still wrong).

**Decision for the developer:** ship fast mode with quotes only (no summary), or keep fast mode off until attribution is solved by another method (for example the quote itself never starting after an unnamed speaker), measured on new held-out questions.

## Decision: ship fast mode as it is (9 Dec 2026)

**Developer:** «no ship fast mode as is now», after being told that on the held-out recheck two fast summaries are still shown with a misattribution (vomit: the opponent's view given as the Shafi'i book's; intention: evidence credited to Ibn al-Hajib), and that the judge did not catch them. He chose to ship fast mode with its summary on, not quotes only. Recorded here as his decision; the measurement stands as reported («Fast mode on the held-out questions», «The sentence before a fast quote … not enough»).

## Shamela books: selection, loader and the live append (9 Dec 2026, plan `fiqh-shamela-library.md`)

**Developer:** «continue … until we add all to library», with the keys added to live Qdrant on 8–9 Dec; «ibn baz and uthaimen are very important». Decisions (9 Dec): every new book in; books with Shamela's own page numbers included and cited as such; Ibn Uthaymeen's الشرح الممتع and الشرح الصوتي لزاد المستقنع in the fatwas branch; the break model in GitHub Actions; DeepInfra embedding, appended to the live collection in place.

**Selection (`core/shamela_books.py`, `core/shamela_book.py`), one rule in code.** 484 books in five category folders of `AuthenticIlm/Shamela4_Full_DB` at `07554bee…`. 210 are a Shamela print the library already holds as an OpenITI copy (same Shamela id in the version name) and are left out; 274 remain (Hanafi 45, Maliki 34, Shafi'i 35, Hanbali 98, fatwas 62). None is hidden. Page numbers: the card's bracketed note «[ترقيم الكتاب موافق …]» (للمطبوع, للأصل, للرسالة المطبوعة, للمخطوط) means a print's pages; the other 38 books («الكتاب مرقم آليا», «كتاب إلكتروني بترقيم الشاملة», or no note) are cited by Shamela's numbering: `Passage.page_numbering = "shamela"`, and the citation ends «(ترقيم الشاملة)». A first count by a looser pattern found 29; the card notes were read and the rule written from them.

**Author names.** Shamela writes «ابن باز», «ابن عثيمين»; the library and `PRIORITY_AUTHORS` (an exact match) use «عبد العزيز بن باز», «محمد بن صالح العثيمين». Unmapped, the priority rule would have missed every new Ibn Baz and Ibn Uthaymeen book and the source sheet would list each scholar twice. Rule from the data, any author: a Shamela author id whose print is already in the library gets that library book's author string. Result: 7 new Ibn Baz books and 8 Ibn Uthaymeen books under the library's names, 14 of them in the fatwas branch (his تعليقات على الكافي stays Hanbali).

**Links.** Every Shamela passage links to the Shamela page its text starts on (`https://shamela.ws/book/<id>/<shamela_page_id>`), found from the passage's position in the book text. The quote's `url` already reaches Laravel and the app, so no contract change.

**Build order.** `build_library.py` reads the Shamela books after every earlier batch (rows above unchanged) and fails if `data/shamela/` is missing, rather than building a library with different rows. `build_shamela.py` writes only those rows (`data/library/shamela_passages.jsonl`) with the same functions. `fetch_shamela.py` downloads the five folders at the pinned commit; `fiqh-breaks.yml` (new input `target=shamela`) and `fiqh-library.yml` run it first.

**What live Qdrant has (read 9 Dec 2026):** alias `fiqh_library` → `fiqh_library_20261206`, 413,077 points, green, max row 413,077; payload = the passage fields + `row` + `has_dalil_sign`; named sparse vector `bm25`; indexes `author, book, has_dalil_sign, id, madhhab, next_id, row, source_type`. `append_qdrant.py` / `core/qdrant_append.py` write exactly that for each new passage (plus `page_numbering`): the dalil flag from the text, `bm25` and the dense vector through `QdrantLoader.upload`. Rows start one past the highest row (413,078), or at the first passage's own row on a resumed run; a refused passage leaves its row empty, as in `load_qdrant.py`. A sample of 50 is checked field by field, and a fresh run checks the point count.

**Embedder match:** `check_embed_match.py --model "deepinfra:nvidia/Nemotron-3.5-Embed-1B-BF16|prefixed" --n 10`: 15 pairs, cosine min 0.9999, median 1.0000, 3 requests. DeepInfra's passage vectors are the index's.

**Tests:** `test_shamela_books.py` (5), `test_qdrant_append.py` (2, in-memory Qdrant), the loader's 12 (fixture pages gained `shamela_page_id`, which every real page has). Suite: 1,127 passed; 3 tests fail on the Mac's stale `data/passages.jsonl` (built 3 Dec, before the `<span>` rule; one `</span>` left), not on this change.

**Not done yet:** the break model run (needs the code committed and pushed: Actions runs a pushed ref), the Shamela rows built, the append run, the link store rebuilt with the new passages, search re-measured (ask first). The Qdrant key is in the spike's `.env` (git-ignored, never printed); its public domain `qdrant-production-19ef8c01.up.railway.app` from 9 Dec still exists and is to be removed after the append.

## Shamela fidelity on all 484 books, and pages with no volume (14 Dec 2026)

**Run:** `inspect_shamela.py --all` (no API, no model; breaks stubbed). **All 484 books pass**: the book text equals the raw page bodies with only tags removed, every section and passage an exact slice; 0 refused, 0 failures. Passages without model breaks (a fidelity count, not the final cut): Hanafi 94,918, Maliki 131,911, Shafi'i 139,049, Hanbali 206,029, fatwas 211,253 (all 484 books, including the 210 already in the library). Markup removed: `<span>` (title and other spans), `<hr>`, `<s0>`–`<s2>`, table tags, 88 `<img>` (no text); entities decoded (`&amp;`, `&lt;`, `&gt;`); 80 bare «<» kept as text.

**Found:** 79,858 pages have a part that is not a positive number. Most are one-volume books with an empty part (73,065), rightly volume 1. But in 23 multi-volume books the editor's preface (part «المقدمة», «مقدمة», «تقديم», «مدخل») and a few split parts («3/ 1», «3/ 2», «م 2» in شرح التلقين) were cited as volume 1, so a citation could name a page of the real volume 1. **Fix (one rule, any book):** in a book with numbered volumes, a page with any other part has volume 0, so `build_library.cited` leaves its passages out (kept in the uncited file, as for OpenITI pages without a citable marker); a book with no numbered volume is volume 1. 2 tests; 19 pass. The breaks cache does not depend on volumes, so the Actions run started before the fix stays usable.

**Breaks in 8 parallel jobs (14 Dec 2026).** The first `target=shamela` run (49318528476) built every book in one job; after 75 minutes it was still running, and a job that hits its 300-minute limit uploads nothing (`actions/cache` saves and the artifact upload ran only on success), so the model's work would be lost. `build_shamela.py --shard K --of N` takes every Nth book (round robin, so large and small books spread evenly); `fiqh-breaks.yml` runs 8 shares in parallel, each stopping itself at 330 minutes and then saving its cache (`actions/cache/save`, restored by the next run of the same share) and uploading it as `fiqh-breaks-shamela-K`, also on failure. The caches are merged on the Mac with `INSERT OR IGNORE`.

## Shamela rows built and the live append started (15 Dec 2026)

**Breaks:** run 49338337445, 8 shares, all succeeded; 31,574 cache rows downloaded (one artifact through the API after `gh run download` hung) and merged into `.cache/breaks.sqlite` with `INSERT OR IGNORE` (31,570 kept: the same stretch in two books). **Build on the Mac, cache only** (the segmenter's `_load` patched to raise, so the model could not start): 274 books, **394,589 passages** (books 236,074, fatwas 158,515; Hanafi 36,560, Maliki 39,874, Shafi'i 40,709, Hanbali 118,931, fatwas 158,515); Shamela numbering 146,058; Ibn Uthaymeen 31,955, Ibn Baz 985 (his big books were already in); left out uncited 44,719 (43,805 «range backwards», mostly the Islamweb and IslamQA copies, whose pages are one fatwa each in topic order, so a passage crossing two fatwas has no valid range; 745 volume 0; 169 page 0); cut at a space 4,575.

**Developer, 15 Dec 2026:** «add all» (the three web-fatwa collections included; notes), then «I want to use the free one, not deep infra, I'm ok if it takes 3 hours», then «most important thing is to finish before 5 PM cairo time», then, told the free key would finish about 19:15, «Keep NVIDIA free».

**Qdrant before:** 413,077 points, max row 413,077; volume 10.0 of 50 GB. Dry run: rows 413,078–807,666.

**Speed (NVIDIA free, limiter 35/min):** one batch at a time, 12.5 points/s (each request waits for the last; the embedder's own lock makes calls serial). `--workers N` was added (one embedder per thread, all sharing the limiter; a window of 2N batches in memory; rows in file order, 1 test) and `--skip N` to resume without re-uploading written rows (checked against Qdrant: passage N−1 must sit at its row). 3 workers: 8–10 points/s; 8 workers: about 14 points/s (Qdrant count 442,389 → 443,797 in 102 s). The limiter allows about 29/s, so NVIDIA slows this key on its side; at 14/s the rest takes about 7 hours. Cached rows uploaded at 38/s, so Qdrant is not the limit.

## Quote links live in production (14 Dec 2026)

**What was done:**
- **Upload:** the store (sha256 `e137f20d…`, 8,654,848 bytes) went to `private-bucket` as `quote-links/passage_links-e137f20d3aa0.sqlite`, using the scoped `R2_SOURCES_*` token, after the developer said to go on. A presigned GET downloaded it back, and its sha256 matched.
- **Variables on `fiqh-agent` (production), set through the Railway API:**
  - `QUOTE_LINKS_URL`: a presigned URL, made 14 Dec 2026 and valid 7 days.
  - `QUOTE_LINKS_SHA256`.
  - `QUOTE_LINKS_PATH=/app/.cache/passage_links.sqlite`.
  - `FIQH_QUOTE_LINKS=1`.
- **Deploy:** `65a92c85`, SUCCESS. The boot log shows «quote links: store downloaded and verified at /app/.cache/passage_links.sqlite» and «413077 passages, 71471 links».

**Checks:**
- **Upstream changes:** `main` gained 42 commits since the build (fast mode, ADR 0114). The link code and the passage data are unchanged. Fast answers carry their passages, so `QuoteLinks.for_claim` links them too.
- **Local check:** 200 stored passages with hadith links, each quoted whole, gave 258 hadith links and 25 ayah links.
- **Not checked:** a real question through the production API needs the app's attestation, so the end-to-end check is on the developer's phone.

**The URL expires on 21 Dec 2026.** That matters only if the volume loses the file or the store is rebuilt: then make a new presigned URL for the object with the `R2_SOURCES_*` token and update `QUOTE_LINKS_URL`.

## Conversational answers: research (14 Dec 2026)

**Developer:** «I want the model to be like I'm talking with someone… not a searching mechanism». He approved the direction: answer first, opening and closing lines with no ruling, clarifying questions, follow-ups, speed. He asked for RAG research first, and for closing offers («هل تريد أن تعرف أيضًا عن…؟»).

**Method:** one research subagent; every URL checked.

**Result:** `docs/plans/fiqh-conversational-answer.md`. The main points:
- every cited assistant read leads with the answer and inline numbers;
- fluency hides weak support, so the letter-for-letter check stays the gate;
- no classifier can prove a free sentence states no ruling, so the opening and closing lines should be i18n templates filled by code;
- closing offers should be 2–3 buttons, each shown only if a search for it finds checked passages;
- clarifying questions should come only on a measured signal;
- speed is not the main lever for trust.

**Next:** the developer's two decisions (templates; extra searches for offers), then the ADR and the frame.

## Quote links rebuilt for all 807,667 passages, live (15 Dec 2026)

**Developer:** «build the quote links for all 807,666 passages, then upload the file to R2, update the fiqh-agent variables and redeploy it».

**Passages.** This container held only the first 413,078 library passages; the Shamela rows were built on the Mac. I rebuilt them here with the same code and inputs:
- the books: `fetch_shamela.py`, Hugging Face `AuthenticIlm/Shamela4_Full_DB` at the pinned `07554bee48`;
- the sentence breaks: the 8 artifacts of run 49338337445, merged into `.cache/breaks.sqlite` with `INSERT OR IGNORE`;
- the build: `build_shamela.py` with the segmenter's `_load` patched to raise, so every break came from the cache and the model never ran.

**The rebuild matches the Mac's on every count:** 274 books, 394,589 passages (books 236,074, fatwas 158,515; Hanafi 36,560, Maliki 39,874, Shafi'i 40,709, Hanbali 118,931), 146,058 with Shamela page numbers. The rows were appended to `data/library/passages.jsonl`, which now holds 807,667 passages with no duplicate id. That is one more than Qdrant's 807,666 points, the same one-passage gap as before (413,078 against 413,077).

**Build:** `build_links.py`, thresholds unchanged (ayah 10+ words, hadith 20+ words, `max_hadith_spread` 100). 1,573 s, peak RSS 1.6 GB.
- 100,943 passages with links in 488 books: 130,846 ayah links and 53,117 hadith links.
- 134,791 ambiguous runs dropped.
- The store is 21,745,664 bytes, sha256 `86590c6b…` (`links/manifest.json`).
- **Check:** the first 413,078 passages keep exactly the links of the 8 Dec store (38,833 passages, 49,200 ayah, 22,271 hadith).
- **Not measured:** the new Shamela passages' links were not read by the Opus readers. The thresholds' precision was measured on the earlier library (round 1 and round 2).

**Live:**
- **Upload:** to `private-bucket` as `quote-links/passage_links-86590c6bad48.sqlite` (PUT 200). A presigned GET downloaded it back, and its sha256 matched.
- **Railway:** `QUOTE_LINKS_URL` (a new presigned URL, expires 22 Dec 2026) and `QUOTE_LINKS_SHA256` set on `fiqh-agent` through the API. The switch and the path are unchanged.
- **Deploy:** `27ad1bba`, SUCCESS. The boot log shows «quote links: store downloaded and verified at /app/.cache/passage_links.sqlite» and «807666 passages, 183963 links».
- **No app update needed.**

## Evidence first, nothing dropped for lacking it (15 Dec 2026)

**Developer:** «lets not drop what has [no] evidence but when we grade or rank we put them first», then «ok run the measuring run then deploy». The trigger was «ما هي أركان الصلاة»: the Maliki «عقد الجواهر» and the Shafi'i «العزيز» list the pillars plainly, with no verse or hadith for them. The 7 Dec rule (`USE_DALIL`, every shown quote carries evidence) dropped them, so both sections said «لم نجد نصًا صريحًا».

**Change** (written by a Haiku implementer from an exact brief, then reviewed):
- **Setting:** `DALIL_REQUIRED` (`core/config.py`), off by default. `FIQH_DALIL_REQUIRED=1` brings back the 7 Dec rule without a code change.
- **Rank step** (`core/rerank_filter_mode.py` `prepare_signed_first`): every window is ranked; of the best `TOP_WINDOWS`, those with a sign of evidence in them or after them come first.
- **Picker** (`core/rerank_both_first_mode.py`): a new prompt. The picker chooses the windows that answer the question, puts those with evidence first, and copies the evidence only where there is some. Schema: `core/dalil_selection_first.py`.
- **Evidence check** (`DalilFinder.apply(keep_unsigned=True)`): a quote with no evidence is kept unchanged, after the quotes with evidence; nothing is rejected for lacking evidence.
- **Fast mode** (`core/fast_search.py`): with the rule off, the search covers every passage, not only flagged ones; the rank step puts evidence first.
- **Unchanged:** the letter-for-letter quote check and the grader.
- **Tests:** 1,144 passed, 1 skipped (10 new).

**Measured.** The local library (the 413,078 passages the local index holds), picker and grader DeepSeek V4 Flash on DeepInfra, summary off. Command: `ask.py --all --library --set {evalset,heldout}.library.json --no-summary`, once with `FIQH_DALIL_REQUIRED=1` (old rule) and once without (new rule), one run at a time.

| | Sections answered | Quotes | Quotes on a confirmed page (scored) | Removed by grader or evidence check | Requests |
|---|---|---|---|---|---|
| Dev, old | 18/20 | 52 | 38/39 (97%) | 17 | 3 (cached) |
| Dev, new | **20/20** | 73 | 55/56 (98%) | 2 | 40 |
| Held-out, old | 43/48 | 104 | 80/80 (100%) | 27 | 24 |
| Held-out, new | **48/48** | 167 | 132/133 (99%) | 3 | 93 |

**What it shows:**
- Every section is now answered, on a confirmed page, in both sets.
- The extra quotes are on the confirmed pages at the same rate as before.
- **Quotes without a sign of evidence:** 12 of 73 on dev, 36 of 167 on held-out.
- **Order:** in 2 held-out sections a quote without a sign comes before one with a sign, by a rough code check of the quote text (a sign word such as «تعالى» in a scholar's own sentence counts there).
- **Not done:** no blind readers checked whether the new quotes answer the question; the page check is the only measure.
- **Answer length:** answers are longer (about 1.5× the quotes).

## Shamela batch 2: six Shariah categories chosen (21 Dec 2026)

**Developer:** «add more shariah books». Chose all six categories (أصول الفقه, القواعد الفقهية, الفقه العام, مسائل فقهية,
السياسة الشرعية والقضاء, الفرائض والوصايا), searched in the fatwas branch.
**What:** `core/shamela_books.py` `CATEGORIES` gains the six folders after `22__الفتاوى`, all `("none", "fatwa")`; folder names
read from the Hugging Face tree at the pinned commit; 1 test (order and branch). **Method:** ours; the batch-1 rule
unchanged, appended so live rows keep their numbers.
**Measured (catalogue and HF tree only, no download, no API):** 1,075 books, 1.48 GB; 539 by authors after 1350 AH or
undated; one clear Zaydi book by title/card markers (35182).
**Tests:** 1,141 pass, 3 fail in `tests/test_passages.py` (المدونة passage `mudawwana-1.178-1` not an exact slice); they fail
the same with this change stashed, so they predate it. Not fixed here.
**Next:** the Sunni check (developer's choice), then plan steps 3–6.

**Later the same day (21 Dec 2026).**
- **Sunni check (developer: option (a), «any book that is not sunni based, rule it out»):** four Opus subagents
  (`model: opus`), two blind readers per shard of the 1,075 cards (from `book_metadata.parquet`, no book download),
  rubric: sunni / not_sunni / unsure, unsure = out. Merged to `spikes/fiqh-rag/shamela_sunni_labels.json`. **1,042 kept,
  33 out; the readers agreed on 1,062.** Rule in `core/shamela_books.py`: a `BATCH2` book joins only if at least two
  readers and all of them said Sunni; no label file means no batch-2 book. 1 test.
- **Nothing on the Mac (developer):** the download started here was stopped; its 33 MB partial folder deleted.
  `fiqh-shamela-append.yml` (new): runs on GitHub after a `fiqh-breaks.yml target=shamela` run, builds the rows on
  the runner, embeds only rows the live collection lacks (DeepInfra) and appends them. **If it fails it restarts
  itself** (up to 6 attempts); `append_qdrant.py --resume` (new) skips every passage up to the live max row (writes are
  sequential upserts in row order, point id = row, so the max row marks where a run stopped). The `--skip` guard and the
  sample check also prove the runner rebuilt the 394,589 live Shamela rows exactly. `fiqh-secrets-check.yml` checks
  the three new secrets. actionlint clean; 1,142 tests pass, the same 3 `test_passages.py` failures as before.
- **Not tested:** the workflow itself (it runs only on a pushed ref) and `--resume` against a live collection.


**Runs on GitHub (21 Dec 2026).** Developer: «push and run it». Commit 956034ee pushed; secrets check green (the three
new secrets set). First breaks run (50777395301) stalled: all eight shares downloaded the books at once and Hugging
Face answered HTTP 429. **Fix (e7ef810a):** a `books` job downloads once (22 retried 429s, then success) and saves
`data/shamela` to the Actions cache keyed by `core/shamela_books.py`; the shares and `fiqh-shamela-append.yml` restore
it. Breaks run 50779568284 on e7ef810a: books job green, eight shares building. A watcher starts the append with this
run's id when all eight are green.

## Multi-query search and the cigarettes question (21 Dec 2026)

**Developer:** on live, «هل تنقض السجاير الوضوء؟» gave «لم نجد نصًا صريحًا في كتب المذهب» in fast and detailed mode; he
chose fix 1 (rewrite the question into the books' words before searching) and fix 3 (fast mode: when the evidence
filter finds nothing, search again without it), tested on dev only, with this question added to dev.

**Cause found first (local, no API):** vocabulary mismatch. The books say «الدخان» or «التتن», not «السجاير». BM25 over
all 807,667 rows put the first tobacco-and-wudu passage at rank ~2,300 (Hanafi, Maliki, Shafi'i); the search keeps 30 a
side, then K.

**What:**
- `core/query_expander.py` + `core/search_queries.py`: one fast call (the intent model, thinking off, through the limiter
  and cache) gives 2–3 short phrasings in the books' words; the prompt names no topic, ruling, madhhab or book. The
  question stays one of the queries; any failure searches the question alone. Method: RAG-Fusion (Raudaschl 2023;
  Rackauckas, arXiv 2402.03367), query rewriting for retrieval (Ma et al., arXiv 2305.14283), HyDE (Gao et al., arXiv
  2212.10496), RRF (Cormack et al. 2009); notes §112–113 had planned it.
- `HybridSearch.search_groups` and `QdrantHybridSearch.search_groups` take a list of queries: a dense and a BM25 list
  per query, all fused with one RRF (Qdrant: every prefetch in the same query, one request per group).
- `core/multi_query_search.py`: the wrapper each mode's one shared search uses (`GraphFactory._shared`); a branch's
  retry search stays plain. Behind `FIQH_MULTI_QUERY`; **switched on by the developer after the results below** («make multi query on», 21 Dec 2026), `FIQH_MULTI_QUERY=0` turns it off.
- Fix 3, `core/fast_search.py`: with `dalil_only`, a source whose flagged passages give nothing is searched once more
  over every passage. It changes nothing while `FIQH_DALIL_REQUIRED` is off.
- `core/indexed_library.py`: the local library search opens only the rows its index was built from (413,078). The
  file has 807,667 since the Shamela append, so `run_eval.py --library` would have scored the wrong rows. `run_eval.py`
  gains `--multi-query`.
- 26 tests (`tests/test_multi_query.py`, one Qdrant test, the fast factory test for both settings): 1,175 pass.

**The new dev question (TREC pooling, library-picks/BRIEF.md):** `draft_question_labels.py` (generic: any question,
optional word patterns recorded in `library-picks/d06/meta.json`) pooled 149 candidates over the indexed rows: hybrid top
10 with and without multi-query, vector top 5, BM25 top 5, and every passage naming tobacco near a wudu word. Four Opus
readers (`model: opus`), one per madhhab, read every candidate in full. **Maliki, Shafi'i and Hanbali: none.** The
tobacco passages there are about fasting, whether tobacco is permitted, or impurity. **Hanafi: one pick, «غير متأكد»**:
الأصل 1/44, «ليس شيء من الطعام ينقض الوضوء. إنما الوضوء ينتقض مما يخرج وليس مما يدخل» (the rule, by analogy).
Kept in its own file, `evalset_added.library.json`: `evalset.library.json` is rebuilt exactly from `evalset.json` (the developer's spike-book pages) and the reader batches (`tests/test_library_batches.py`), and this question has no confirmed spike-book pages. The six-question numbers below are the two files together (`run_eval.py --set evalset_added.library.json --library` for the new one). The readers' web checks point to fatwas (islamweb 95322, dar-alifta 12203, islamqa
36301), which are in the Shamela fatwa rows live in Qdrant, not in the local index. **So for the madhhab sections the
live answer «لم نجد نصًا صريحًا» was honest for these books; the answer lives in the fatwas.**

**Measured (`run_eval.py --set evalset.library.json --library [--multi-query]`, DeepInfra embedder, 4 + 20 requests):**

| | @5 hit | @5 recall | @5 precision | MRR |
| --- | --- | --- | --- | --- |
| 5 old questions, question alone | 100% | 15% | 88% | 0.94 |
| 5 old questions, multi-query | 100% | 15% | 86% | 0.92 |
| 6 questions, question alone | 95% | 14% | 84% | 0.89 |
| 6 questions, multi-query | 100% | 19% | 83% | 0.90 |

Multi-query finds the Hanafi unsure pick at rank 2 (plain: missed); Hanbali «لمس المرأة» falls 1 → 3, Shafi'i «خروج
الدم» rises 4 → 2. The phrasings («هل الدخان ينقض الوضوء», «هل شرب الدخان ينقض الوضوء») lift the tobacco passages from
rank ~1,400 to 4–157, but RRF over eight lists favours the general «nawaqid» chapters that rank well in all of them.
Not checked on held-out; not run on live (below).

**Blocked:** Railway's token in this container is refused («Not Authorized») and no SSH key is registered, so the
live Qdrant (with the fatwas) could not be searched. LangSmith's monthly trace limit is used up (429), so these runs
were made with tracing off. NVIDIA's embed endpoint answered «DEGRADED function cannot be invoked»; DeepInfra's copy of
the same embedder was used (cosine ≥ 0.9999, entry of 15 Dec).

**Later the same day: two live checks by the developer (multi-query not yet redeployed).**
- **Detailed, in Arabic:** the Hanbali section answered (a Q&A in «التعليق على العدة شرح العمدة», Shamela), the fatwas
  section said «لم نجد نصًا». **Cause (local BM25 over all 807,667 rows, fatwas only, no API):** 10 fatwa passages answer
  it explicitly (ابن باز ×2, اللجنة الدائمة ×2, محمد بن إبراهيم ×2, islamweb ×4). For «هل شرب السجائر ينقض الوضوء؟» the first ranks
  7th (then 24, 25, 31), past K = 5; for the expander's phrasings «هل الدخان ينقض الوضوء» / «هل شرب الدخان ينقض الوضوء» they
  rank 1, 2, 4, 5 / 1, 2, 5, 7, 8. Multi-query is what reaches them (dense ranks not measured: those rows are not in the
  local vectors).
- **Fast, in Latin-script Arabic («sagayer btanqod l wodoo2?»):** an empty fast answer under the line «أقرب النصوص من كل
  المصادر». Reproduced locally (`ask.py --fast --library`): multi-query off, nothing in any section (2 requests);
  multi-query on, the phrasings are Arabic and a Maliki list of what breaks wudu is found (12 requests).
- **App gap:** with no quote, the fast answer still shows the «closest texts» lead and the fixed line; it should say
  «لم نجد نصًا» (needs a frame first).
- `GraphFactory.open()` opens the indexed library rows too (`ask.py`, `serve.py` locally).
- **Why the fatwas section was empty live (found the same evening):** multi-query had been live since 20:55 UTC
  (GitHub deployment status of dbba22b8); the screenshots are from 20:58 and 21:01 UTC. Locally, the fatwas search
  already puts an answering Ibn Baz fatwa first (rank 1 alone, ranks 1 and 3 with multi-query, 4 requests), and
  `ask.py --library "هل تنقض السجائر الوضوء؟"` answers the fatwas section with two Ibn Baz fatwas, «الدخان لا ينقض الوضوء»
  (15 requests). **With `FIQH_DALIL_REQUIRED=1` the same run gives the live screenshot exactly:** fatwas «لم نجد نصًا في
  هذا الفرع», both fatwas removed for citing no verse or hadith (9 requests); the live Hanbali quote was kept because it
  quotes a hadith. So production most likely still has `FIQH_DALIL_REQUIRED=1` set, against the 15 Dec decision
  (evidence first, nothing dropped). Not readable from here (Railway token refused); for the developer to check.
- **Correction (developer, same evening): `FIQH_DALIL_REQUIRED` is not set on fiqh-agent**, so that explanation was
  wrong. ask.py's defaults match the service's (grader on, evidence step «both», focus on). The difference is the data:
  the «Fiqh Shamela append» run of 17:59 UTC (run 50863960926) appended **311,436 passages** of Shamela batch 2 (أصول
  الفقه، القواعد الفقهية، الفقه العام، …) to the **fatwas branch**, which now lists 551 authors (`/api/v1/fiqh/sources`). The
  local file does not have them. Most likely their general chapters on what breaks wudu now fill the fatwas branch's 5
  places ahead of the fatwas that answer. **Not measured:** needs the live collection (Railway token refused here; the
  API needs an app attestation).
- **Measured on the live collection (same evening, Railway access):** batch 2 is **not** the cause either. The live
  fatwas top 5 for «هل تنقض السجائر الوضوء؟» are all real fatwas, and Ibn Baz's answer (`binbaz_nur-9.236-1`) is among
  them: rank 4 with the plain question and rank 4 with multi-query (phrasings: «هل السجائر تنقض الوضوء»، «هل الدخان ينقض
  الوضوء»، «ما يخرج من الفم من الدخان هل ينقض الوضوء»). The full detailed flow on the live collection with production's
  settings (`ask.py --library`, 15 requests, 40 s) **kept it**: «الفتوى تقرر أن التدخين لا ينقض الوضوء». The live run
  at 21:01 UTC (`ca3fadfa`, 15 requests) did not. Most likely cause: the answer sits at the edge of the section's 5
  places, so small run-to-run differences in the phrasings or scores push it in or out. General fix to consider: take
  more candidates and let the reranker choose the 5 (fix 2 of the 21 Dec options), measured on dev first.

### Wider search pool: K = 10 passages per section (21 Dec 2026)

- **What:** each section now takes **10** passages from the search instead of 5 (`core/config.py` `K`, `FIQH_K`
  overrides). The window ranker still keeps the same `TOP_WINDOWS` = 8 windows for the model, so the model sees no
  more text; only the pool it is chosen from is wider.
- **Why:** an answer that sits at the edge of the pool falls in or out from run to run (the live cigarettes fatwa was
  4th of 5). **Method and source:** retrieve wide, then rank narrow: the standard two-stage retrieve-then-rerank setup
  (Nogueira & Cho 2019, "Passage Re-ranking with BERT"; Pinecone and Cohere rerank guides: first stage tuned for
  recall, second for precision). K was marked TENTATIVE (chosen on the first 5 questions).
- **Result** (`ask.py --all --library`, local library, multi-query on; one run each):

  | Set | K | Sections on a confirmed page | Quotes kept | Rejected by grader | Over the limit | Requests | Time |
  |---|---|---|---|---|---|---|---|
  | dev (`evalset.library.json`) | 5 | 20/20 | 71 | 8 | 4 | 77 | 465 s |
  | dev | 10 | 20/20 | 77 | 1 | 0 | 86 | 286 s |
  | held-out (`heldout.library.json`) | 5 | 47/48 | 166 | 3 | 0 | 217 | 791 s |
  | held-out | 10 | **48/48** | 183 | 4 | 1 | 217 | 688 s |

  No drop on either set; held-out gains one section. Live collection, cigarettes question, K=10: the fatwas section
  keeps Ibn Baz's «التدخين لا ينقض الوضوء»; the four madhhab sections honestly say «لم نجد نصًا صريحًا» with nearest
  places. **Not measured:** per-quote precision on held-out with K=10 (needs the grader labels redone for new quotes).

### Faster search and a conversational answer (21 Dec 2026, night)

**Developer:** «in the part of understanding your question that appears on the app it takes soooo long», then «make
all improvements you can do to the agent also to be more of like human answers the question not a robot… frames are
accepted», and «qdrant int8 is approved».

**Why «نفهم سؤالك…» stayed so long.** The step after the intent call is the shared library search, which sent no
progress, so the app showed «نفهم سؤالك…» through all of it. The live logs had that search at 8.8–21.8 s. Timed on the
live collection from here (one fresh question):
- multi-query phrasings 1.9 s; four query embeddings 0.2–0.7 s each;
- Qdrant, one section after another: Hanafi 3.0 s, Maliki 4.6, Shafi'i 5.0, Hanbali 6.8, fatwas 12.1 (31 s in all);
- by part (fatwas): the meaning (dense) search 7.1 s, the keyword (BM25) search 0.18 s.
The cause: 1.2 M vectors of 2,048 dimensions stored `on_disk`, no quantization, so every dense query read the disk.

**Fixes (method: Qdrant's documented scalar quantization with `always_ram` and rescoring; parallel queries):**
1. **Progress:** the shared search (detailed) and the fast search now send `retrieve` with no branch; the app shows
   «أبحث لك في كتب الفقه والفتاوى…» for it (`core/fiqh_graph.py`, `core/fast_graph.py`).
2. **The five sections' queries run at once** (`core/qdrant_search.py`, one thread per section).
3. **int8 scalar quantization in RAM on the live collection** `fiqh_library_20261206` (developer approved): status
   green after about 10 minutes; Qdrant resident memory 3.0 → 5.5 GB of its 24 GB limit.
4. **Rescoring:** dense prefetches take twice the candidates from the int8 copy and rescore them with the full
   vectors. Measured: without oversampling the top 30 matched full precision on 293/300; with oversampling 2,
   **300/300 with the same top-10 order** (2 questions × 5 sections).

**Result (fresh questions, all five sections, from this container):** 0.7–3.9 s, was about 31 s.

**Conversational answer (ADR 0127, frame `FiqhChatConversational`, plan `fiqh-conversational-answer.md`):**
- Opening line in the assistant's voice, filled by code from the section statuses (app i18n, `FiqhOpeningLine`).
- Progress steps in the first person («أقرأ سؤالك…»، «أبحث في كتب الحنفية…»).
- Follow-up offers «هل تريد أن تعرف أيضًا؟» (`core/follow_up_offers.py`): one call beside the summary; code keeps a
  question only if it names something the shown quotes mention that the question did not. Live samples: the cigarettes
  question gave «هل يجوز دخول المسجد لمن شرب السجائر؟»، «هل ابتلاع شيء من الدخان أثناء الصلاة يبطلها؟»، «هل يجوز
  الصلاة وفي الجيب سجائر؟»; «ما حكم صلاة الجمعة للمسافر؟» gave three questions on travellers and Friday prayer.
- API: `answer.offers` (Laravel parser, resource, contract regenerated); app: `FiqhFollowUps` buttons ask the question
  in the same conversation.
- **Tests:** spike 1,184 passed; API: the 3 new offers tests pass, Pint and PHPStan pass (47 fiqh feature tests fail
  here with and without this change: local Redis rate limits, not this change).
- **Not measured:** how often a tapped offer finds a text.
- **Live (21 Dec 2026, night):** commit `e5db20e2` deployed on Railway (`fiqh-agent` and the API, both SUCCESS; boot log
  «fiqh service on …, 1201534 passages»; `/api/v1/fiqh/status` enabled). App: EAS Update on `production`, groups
  `78ebaa74` (iOS, runtime `ddc3bfe7…`) and `5bf9558e` (Android, `912b6a97…`), the 1.0.5 store builds' runtimes, as
  for every update from main. iOS builds 1.0.6–1.0.8 run another runtime (`61fd4800…`) not built from main
  (`app.config.ts` is 1.0.5): they do not get this update. Mobile checks before it: lint, tsc, 12,853 tests passed.
  **Not done:** the iPhone 17 simulator screenshot against `FiqhChatConversational` (no simulator in this container).

### Progressive answer: sections as they are checked, summary written out (22 Dec 2026; ADR 0131)

**Developer:** «I want the text to be streamed like paragraph by paragraph, because right now the stream gets everything
at once», then, for the madhhab sections, «stream them just like the text, so it looks like the agent is writing», and
«do it». The summary option was left open; built as B (check the whole summary once, then write it out).

**What was there.** The app polled every 2 s. The service published nothing until every branch had finished: the
branches run as parallel `Send`s in one graph step, so the graph's shared state gets no branch until all are done. The
app then animated text it already held. The summary came whole and faded in.

**Method and sources.** Text that must be checked before it is shown is held back per unit and released when its check
passes: SentGuard (sentence-level streaming guardrails, arXiv 2606.02041), NVIDIA NeMo Guardrails output-rail streaming
(chunked checks with a buffer across chunk edges), Guardrails AI streaming (each validator names the context it needs).
Showing text while it is being checked (OpenAI guardrails' streaming mode; Portkey's informational streaming rails) lets
unchecked text flash first, which the spike's rules forbid. LangGraph's custom stream (`get_stream_writer`,
`stream_mode="custom"`) carries the early results; it is the stream the progress events already use.

**Built:**
- `core/section_ready.py`: a branch sends its checked result through the custom stream as soon as it returns
  (`FiqhGraph.run_branch`).
- `core/question_runner.py` `_section_ready`: publishes the finished sections as `partial`, in the answer's order only
  (a section waits for every section before it), so the reader's page grows at its end; the last section comes with the
  whole answer, as before. Quote numbers follow the fixed order, so an early section's numbers equal the final ones.
- `core/answer_payload.py`: `pending_sections` (in order; `[]` when done).
- API: `FiqhAnswerData::$pendingSections`, parser rules (branches only, distinct, never both shown and pending; shown +
  pending = every searched section), resource field; contract regenerated.
- App: polling every 1 s; the next section's progress line under the written sections; the opening line waits for every
  section; the summary is written out sentence by sentence and the follow-up offers wait for it.
- Frame `FiqhChatSectionsArriving`.

**Tests.** Spike 1,190 passed (5 new in `tests/test_section_ready.py`, 1 in `test_answer_payload.py`). Two existing
tests changed for the new behaviour: the real-graph test now allows more than one partial; the condenser test reads
`stage` only from progress events (section events carry none). API: 4 new tests; all 1,007 fiqh and unit tests pass with
the `array` cache from `phpunit.xml`.

**Correction (my error, 21 Dec).** The «47 fiqh tests fail here with and without this change» in «Faster search and a
conversational answer» was wrong on two counts: three `FiqhShowTest` contract tests had failed since `offers` was added
(the fixture lacked the field; fixed now with `offers` and `pending_sections`), and the rest were 429s because this
container's shell had `CACHE_STORE=redis`; with `CACHE_STORE=array` they pass.

**Not measured:** how much sooner the first section appears on live questions.

### Faster writing pace (22 Dec 2026)

**Developer:** «I want the stream to be a little faster». `REVEAL_STEP_MS` 33 → 22 ms (`apps/mobile/src/core/theme/motion.ts`):
about 45 words a second instead of 30, and a long quote, capped at 36 steps, is written in about 0.8 s instead of 1.2 s.
The summary's sentences and every section use the same pace. Fiqh app tests: 555 passed.

### A push when the answer is ready (22 Dec 2026; ADR 0132)

**Developer:** «I want to have a notification when I ask and move away from the app».

**Built (ours; Expo push API from Expo's documentation):**
- Service: `core/push_target.py` (the token and language, never in a repr), `core/answer_push.py` (one push on its own
  thread, one retry on a transport error or 5xx, reports a code only). `QuestionRunner._finish` sends it once for every
  way a run ends; a partial answer sends none. `/ask` takes `push_token` and `locale`; a malformed token is a 422.
- API: both fields validated and passed on, never stored or logged; contract regenerated.
- App: `features/fiqh/push/getFiqhPushToken.ts` (token first, then the permission, at most 3 s), a `fiqh` channel, no
  banner while the app is open, and `/fiqh` opens the tab.

**Broke and fixed:** a run that finished while the app was suspended was shown as a timeout (the five-minute limit was
checked before the read) or as offline (iOS cuts the request and the error arrives after the return). The run is now read
first, and a request cut off by leaving the app is read again.

**Result:** fiqh service push, runner and serve tests 114 passed; whole suite 1,221 passed and 3 failed, all in
`test_passages.py` on the local passage data, which this step does not touch. API `composer qa` 2,776 passed. App fiqh,
notifications and i18n 842 passed. No model request was made.

**Not checked:** no real push was sent. It needs the deploy, a real iPhone on 1.0.8, and an Android build with Firebase.

**Found, not fixed:** if recording the limits raises at the end of a run that already kept its quotes, the worker thread
ends and the service answers no more questions until a restart.

### Real device attestation (22 Dec 2026; ADR 0133)

**Developer:** «create the attestation».

**Built (Apple «Validating apps that connect to your server»; Google «Play Integrity: standard requests»; Expo «AppIntegrity»):**
- API: `AppAttestVerifier`, `PlayIntegrityVerifier`, `Integrations/PlayIntegrity`, a strict `DerReader`, two iOS endpoints
  and the table `fiqh_attest_keys`. Every proof is tied to the question's exact text.
- App: `features/fiqh/attestation/getFiqhAttestation.ts` (iOS key once, a signature per question; Android token per
  question; 10 s limit), and `startQuestion` retries a refused proof, then sends the stub.

**Fixed in review:** Apple's public root certificate was hidden by the `*.pem` ignore rule, so the server would have refused
every iPhone; the validation category is now read as an integer or as four bytes, because Apple says only «UInt32».

**Setup checked in the consoles:** App Attest is on for the app id. Play Integrity is linked to the Cloud project «Taybah»
(`696732877641`), not to the Firebase project; the app uses that number.

**Not checked:** no real proof from a phone. App Attest does not run on the simulator, and Play recognises only an app
installed from Play. **Until the stub is turned off this measures and does not protect.**

### Push and attestation on a real iPhone (22 Dec 2026)

The backend went to `main` and production; the app is 1.0.8 (28) on TestFlight. **Result:** the API stored the iPhone's App
Attest key and accepted its signed question (counter 1), the service logged `push: sent`, and the developer confirmed that the
notification came and opened the answer. A made-up Play Integrity token is refused with 403, so Google accepts the server's
key. **Android is still open:** EAS builds 28 and 31–33 died while compiling native code; the cause is not proven, and build 34
runs one task at a time and records the builder's memory.

### The push shows part of the answer (22 Dec 2026; ADR 0132 amended)

**Developer:** «I want the notification to have some of the agent's answer, not the static one».
**Built:** `summary_preview` in `core/answer_push.py` takes the first whole sentences of the machine summary (ours; the
summary is already checked sentence by sentence). Labelled as automatic and not a fatwa. No summary, or a failed run: the
fixed text. The text is prepared on the push's own thread, so an error there cannot stop the worker.
**Result:** push, runner and serve tests pass (126). No model request was made. **Not checked:** a real push with it.

### Deleting what the service keeps after 30 days (22 Dec 2026; ADR 0108 amended)

**Found:** while writing the privacy policy: the production cache (7,303 entries, 300 MB) and the per-device daily counts had
no end date, and a cached result can hold a reworded question.
**Built:** `core/retention.py` (ours): both are deleted at 30 days, at start and then daily. Days live in a second table, so an
older build can still open the file after a rollback. Rows are deleted in batches of 500, so questions are not held up.
**Result:** 13 store and retention tests pass; the whole suite passes except the 3 older failures in `test_passages.py`. 7,300 entries of production size
were deleted in 1.5 s on the Mac. No model request was made. **Known limit:** SQLite overwrites deleted space, but can keep a
stray copy of a very small entry until its page is reused.

### Android build 34 worked, and a never-asked Android phone is now asked (22 Dec 2026)

**Result:** EAS build 1.0.8 (34) finished in about 25 minutes, the first Android success after four failures, with one build task
at a time and less memory for Kotlin. Memory is the likely cause, not a proven one. Push and attestation on a real Android
phone are still to be tested.
**Found in review:** Android 13+ reports a phone that was never asked as `denied` with `canAskAgain`, so the fiqh question sent no
push token and never asked. **Fixed** in `getFiqhPushToken.ts` (ours, from reading `NotificationPermissionsModule.kt`), with a test.
**Known limit:** build 34 does not have the fix, so its tester must first allow notifications in the phone's settings.
