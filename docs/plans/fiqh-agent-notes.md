# Fiqh assistant: working notes (not approved)

Brainstorming notes from 2 Dec 2026. Nothing here is decided until the developer picks it; the spike is being built in `spikes/fiqh-rag/` (its `.env` holds the keys and is git-ignored). What was built, how, and what was fixed: [fiqh-agent-buildlog.md](fiqh-agent-buildlog.md). Moving to production needs an ADR and a spec update (CLAUDE.md, non-negotiable #6).

## 1. The idea

A fiqh assistant inside Taybah that works like NotebookLM: the user asks a fiqh question, and the answer comes only from fiqh books and fatwas we hold, with every statement cited to its source.

## 2. Decided by the developer

| Topic | Decision |
|---|---|
| Rule #6 (no generated religious content) | An exception is acceptable, **only if every answer cites its source 100%** |
| Summary of findings (3 Dec 2026) | **Allowed**, as an extension of the exception: written only from the verified quotes, in a fixed template (agreement → disagreement → each madhhab's view → evidence), **every sentence cites quote numbers**, every sentence is checked against what it cites, sentences that fail are rewritten once or removed, and if too many fail no summary is shown. Labelled «ملخص آلي من النصوص أدناه — قد يخطئ، والعبرة بالنصوص». Quotes stay guaranteed 100% by code; summary sentences are *checked*, not proven. Goes into the ADR. Built as step 5e, after 5d |
| Madhhabs | **Sunni only**. Every madhhab is shown for every question. **Never any Shia source** (developer, 5 Dec 2026): no Shia book, fatwa or madhhab, and no Shia-library digitisation of a Sunni book; a book with no other usable copy is left out |
| Summary | **On** (developer, 5 Dec 2026): labelled «ملخص آلي», every sentence cites checked quotes and is judged; any failure drops it; adapted when the scholar's verdicts arrive |
| Scholars' answers | If a scholar in a book gives his answer with his evidence, show it too |
| Fatwas | Include the fatwas available to us |
| Money | The app earns nothing. Use a cheap or free LLM (DeepSeek was named; an NVIDIA key with Nemotron is in hand) |
| Hosting | We host the RAG ourselves |
| Tools to learn | LangChain, LangGraph, evaluations |
| First step | A small test (spike) before anything else |
| More Shariah books (21 Dec 2026) | **Six more Shamela categories** (أصول الفقه, القواعد الفقهية, الفقه العام, مسائل فقهية, السياسة الشرعية والقضاء, الفرائض والوصايا; 1,075 books), searched in the **fatwas branch** (no single madhhab). Plan `fiqh-shamela-library.md` «Batch 2» |
| Push when the answer is ready (22 Dec 2026) | **Yes** (ADR 0132): the fiqh service sends one Expo push when a run ends, with the first whole sentences of the checked summary, labelled as automatic (fixed text when there is none), and never the question; the device token lives only in the run's memory |
| How long question data is kept (22 Dec 2026) | **30 days** (ADR 0108 amended): cached model results and device counts are deleted daily in production; a developer's cache is never deleted |
| Real device attestation (22 Dec 2026) | **Yes** (ADR 0133): App Attest on iOS, Play Integrity on Android, each proof tied to the question. The stub stays accepted until most readers have the new version |
| Notice under every answer (3 Dec 2026) | **Approved wording**, added by code from the i18n files, never generated, never left out. ar: «**تنبيه:** هذه ليست فتوى. نحن نبحث في كتب الفقه المعتمدة ونعرض نصوصها كما هي لنساعدك على الوصول إلى أقوال العلماء. لمعرفة الحكم في حالتك أنت، اسأل دار الإفتاء في بلدك أو أهل العلم الموثوقين.» en: «**Note:** This is not a fatwa. We search trusted fiqh books and show their text exactly, to help you find what scholars said. For a ruling on your own situation, ask the Dar al-Iftaa in your country or a trusted scholar.» |
| Production model (3 Dec 2026) | **A hosted model through a paid API is fine** (we need not run the model ourselves). Step 6 picks the provider and model by price and speed; the chosen model must pass the same grader labels (dev + held-out) before it counts |
| Progress messages (4 Dec 2026) | Fixed messages from code while the agent works («نبحث في كتب الحنفية…»), **Arabic only for now**. The model's own thinking text is never shown (unchecked generated fiqh text, rule #6) |
| Abuse and cost limits (3 Dec 2026) | **No accounts: per-device limits.** Apple App Attest / Google Play Integrity prove a request comes from our app on a real device; a daily limit per device plus a total daily spending cap on our side. Keeps ADR 0027 (local-only v1) and every «no accounts» text. Accounts (sign-in flows, text changes, per-user usage dashboard) only if real abuse shows up, as a new decision |
| Embedding model (4 Dec 2026) | **Keep the free NVIDIA `nvidia/nemotron-3.5-embed-1b` for now** (2,048 dims). Paid embedding candidates (notes §3.6.1) are not measured in step 6 for now. Its weights are open (OpenMDW-1.1), so production could self-host the same model |
| Sentence breaks in unpunctuated text (5 Dec 2026) | **AraSEG's no-punctuation model** (`MBZUAI/sentseg-camelbert-NoPnx-NP`, MIT, about 110M parameters, CPU) decides sentence breaks inside long unpunctuated stretches, for every source; punctuation still decides everywhere else. Chosen on a blind reading (mid-phrase cuts 6.3% vs 36.5% for line breaks). It runs in the build (also on the Mac); a manual GitHub Actions workflow can compute the breaks and upload only offsets keyed by a hash of the text (no source text). No fine-tuning unless a later blind check fails |
| Overnight scope (5 Dec 2026) | Developer away: Claude may run NVIDIA requests without asking each time (through the limiter, one script at a time, every count logged); add more books (library batch 2); the fiqh agent in the app **as a development build only** (draft ADR, frame marked «(بانتظار الموافقة)», flagged endpoint, dev-only screen; no release, no OTA) |
| Approved runs (5 Dec 2026, evening) | (1) one question with a timer and token count on every stage (~10–15 requests), after the grouped search; (2) a Qdrant **server** speed test in the cloud container with the official release binary (no API); (3) the developer will review the library labels, the scholar's summary verdicts and batch-3 labelling later. Step 6 choices sent to the developer (§3.6.1); nothing in step 6 runs until he picks |
| Step 6 grader candidate (5 Dec 2026) | **DeepSeek V4 Flash** (developer: «deepseek is good»). It replaces the 550B grader only if it keeps 100% of the right quotes and removes 100% of the wrong ones on `grader_labels.json` and `heldout_grader_labels.json`; a drop is reported as it is. Host: proposal DeepInfra (US, $0.072 / $0.144 per million, read 4 Dec via OpenRouter); DeepSeek's own API is allowed, its current Flash price could not be confirmed (third-party reports disagree; official page not read) |
| Step 6 picker candidate (5 Dec 2026) | **DeepSeek V4 Flash, thinking off, on DeepInfra** (P4, developer). It replaces Nemotron 3.5 Lightning only if whole answers on dev and held-out do not drop against the B0 baseline (today's models); if it drops, the fallback is Lightning itself on DeepInfra (same model, no accuracy risk) |
| Step 6 summary candidate and pinned model (5 Dec 2026) | **Summary writer and judge: DeepSeek V4 Flash, thinking on** (S2, developer); if it fails the bar (code citation check + judge, the summary labels, later the scholar's verdicts, and «never minutes»), S3 (DeepSeek V4.1 Flash) is next. **Every DeepSeek role uses the pinned snapshot `deepseek-ai/DeepSeek-V4-Flash-0731`** (developer: «yes pin it»), never the moving name, so a measured result cannot change under us; $0.06 / $0.18 per 1M tokens (read 5 Dec 2026). A new snapshot is adopted only by re-running the same measurements |
| Step 6 host (5 Dec 2026) | **DeepInfra for the grader and the embeddings** (developer: «DeepInfra for both is good for me»). Embedding order: (1) our Nemotron 3.5 Embed 1B on DeepInfra, checked to give the same vectors as NVIDIA's (no re-embedding if so); (2) Qwen3-Embedding-8B; (3) BGE-M3 (`BAAI/bge-m3`, 8k context; not `bge-m3-multi`, which cuts at 512 tokens). Each on the 1,650 spike passages first, scored on dev and held-out; a new model replaces Nemotron only if it does at least as well |
| Step 6 run 1 result (5 Dec 2026) | **Nemotron 3.5 Embed 1B on DeepInfra = NVIDIA's model** (cosine ≥ 0.9999 with `query:` / `passage:` labels; identical search ranks on dev and held-out). Production can use it with today's index, no re-embedding. Model string: `deepinfra:nvidia/Nemotron-3.5-Embed-1B-BF16\|prefixed` |
| Step 6 runs 2–3 result (5 Dec 2026) | **Neither Qwen3-Embedding-8B nor BGE-M3 does at least as well as Nemotron on held-out at @5** (Nemotron 98% / 77% / MRR 0.87; Qwen 98% / 76% / 0.87; BGE-M3 96% / 74% / 0.89). Proposed: keep Nemotron 3.5 Embed 1B on DeepInfra; waiting for the developer. Build log «Step 6, runs 2 and 3» |
| Embedding price cap (5 Dec 2026) | **No embedding model more expensive than today's** (developer: «i don't want any more expensive»): at most $0.015 per 1M tokens, Nemotron 3.5 Embed 1B's DeepInfra price. Out: Nemotron 3.5 Embed 8B and Nemotron 3 Embed 8B ($0.035), EmbeddingGemma 2 ($0.02), Qwen3-Embedding-4B ($0.02) |
| Step 6 run 4 result (5 Dec 2026) | **EmbeddingGemma 300M ($0.002/M) is slightly below Nemotron**: held-out @5 98% / 73% / MRR 0.85 vs 98% / 77% / 0.87. None of the four models tested beats Nemotron 1B on held-out; keeping it is proposed. Build log «Step 6, run 4» |
| Embedding model decided (5 Dec 2026) | **Keep Nemotron 3.5 Embed 1B** (developer: «keep Nemotron»), on DeepInfra in production (`nvidia/Nemotron-3.5-Embed-1B-BF16`, $0.015/M, with the card's `query: ` / `passage: ` labels; same vectors as NVIDIA's, so the library is not re-embedded) |
| Reasoning effort (5 Dec 2026) | **DeepInfra reasoning effort below high where it holds** (developer: «if we can make reasoning effort less than high then please do»): default `low`; thinking on always sends an explicit level (sending nothing left DeepSeek without reasoning on forced tool calls). Grader at low on dev: 51/56 right kept, 9/9 wrong removed (550B: 52/55, 9/9). Build log «Step 6, grader run 1» |
| Step 6 grader result (5 Dec 2026) | **DeepSeek V4 Flash fails the grader bar on held-out** (effort low: 75/77 right kept, 30/35 wrong removed; the 550B: 77/77, 35/35); dev at low and medium: 51/56, 9/9. The 550B stays the grader (proposed); its DeepInfra fp4 version still to be measured on held-out. Build log «Step 6, grader run 2» |
| 550B on DeepInfra (5 Dec 2026) | **DeepInfra's fp4 550B does not reproduce NVIDIA's held-out score**: 73/77 right kept, 34/35 wrong removed (NVIDIA, 3 Dec: 77/77, 35/35). Cause not yet separated (fp4 copy vs run-to-run variation); next: NVIDIA's 550B again on today's file. Build log «Step 6, grader run 3» |
| No BF16 550B (5 Dec 2026) | **DeepInfra's full-precision 550B is not tested or used** (developer: «the full precision is too expensive, no»; $1.00 / $5.00 per 1M, twice the fp4 copy) |
| NVIDIA 550B rerun (5 Dec 2026) | **NVIDIA's 550B on today's held-out inputs: 75/77, 33/35** (16 fresh calls, 38 from the 3 Dec cache). The DeepInfra fp4 copy (73/77, 34/35) is about as good; no grader meets 100% / 100% on today's inputs. Decision for the developer. Build log «Step 6, grader run 4» |
| Grader options researched (5 Dec 2026) | When no single grader meets the bar: (A) **majority of several verdicts from one model** (self-consistency): single verdicts of thinking judges are noisy and a majority beats a single run on average, with a known stability/accuracy trade-off (Haldar and Hockenmaier, «Rating Roulette», arXiv 2510.27106; arXiv 2512.03019); (B) **a panel of different models**, majority vote: correlates better with human labels than one large judge and is several times cheaper (Verga et al., «Replacing Judges with Juries», arXiv 2404.18796); (C) the 550B alone, accepting rare slips (relaxes the bar: the developer's call only). Every grader tested keeps g34, so no vote over them removes it |
| Grader option B result (5 Dec 2026) | **A panel (550B DeepInfra + DeepSeek + gpt-oss-120b, majority) makes 5 mistakes on held-out, the same as the 550B alone**; gpt-oss-120b alone 18. Developer's leaning: «if they are so close… most probably we will take the cheapest» (not yet a decision; the bar is his). Build log «Step 6, grader option B» |
| Held-out label g34 (5 Dec 2026) | **g34 FAIL → PASS** (developer: «g34 the grader was right»). Held-out labels now 78 PASS / 34 FAIL. Re-scored (0 requests): 550B NVIDIA today 3 mistakes, 550B DeepInfra 4 (removes every wrong quote), DeepSeek 6, gpt-oss-120b 19, panel 4. g04 and g80 wait for the developer |
| Held-out label g04 (5 Dec 2026) | **g04 FAIL → PASS** (developer: «g04 pass»). Labels 79 PASS / 33 FAIL. Re-scored: NVIDIA 550B 2 mistakes, DeepInfra 550B 5, DeepSeek 5, panel 3; the 550Bs and the panel remove every wrong quote. g80 waits |
| Held-out label g80 (5 Dec 2026) | **g80 stays PASS**, confirmed by the developer («g80 answers the question»). All 7 disputed held-out quotes now carry his verdict |
| Step 6 speed (5 Dec 2026) | **Every candidate is measured for speed as well as accuracy** (developer: «we should also measure speed… because we will use deepinfra in production»): per real call p50 / p95 / max for every role (grader, picker, embedding, summary), and per answer the time to the first section and to the whole answer, all on DeepInfra; cached calls never counted. Measured from the cloud container: Railway's region adds or removes network time, so production's region is chosen close to DeepInfra's servers and re-measured there |
| Step 6 fallbacks (5 Dec 2026) | **Chain: DeepSeek V4 Flash → gpt-oss-120b → Nemotron** (developer: «yes chain for the fallbacks»), all on DeepInfra; Nemotron is today's model for that step (550B for the grader and summary, 3.5 Lightning for the picker). The next model is used only when the one before it fails after its retries (`core/retry.py`), never to get a different answer. Each fallback is measured on the same labels and for speed before it is switched on; not built yet |
| Grader evidence mode (5 Dec 2026) | **The grader copies, for each quote it accepts, the sentence(s) of that quote that give the ruling, the disagreement or the evidence; code checks the copy letter for letter against the quote itself, and a quote whose evidence is missing or not found is removed** (developer: «ok», after asking for a stricter grader). The rubric stays the developer's, word for word; no stricter line was added. Built as `AnswerGrader(evidence=True)`, used only by `eval_grader.py --evidence` until measured and switched on. Research: build log, «Grader evidence mode». |
| Grader evidence mode dropped (5 Dec 2026) | **Dropped:** on dev, DeepSeek with evidence mode kept 34/56 right quotes with the quote marked (18/56 unmarked), against 51/56 without it; wrong removed 9/9 in every case. The developer's rule before the run: worse means go back. The code stays, off by default. |
| Grader examples allowed (5 Dec 2026) | **Real questions and quotes from the developer's labels may appear in the grader prompt as labelled examples** (developer: «yes allow examples»), an exception to «prompts never name a question, topic, book or ruling», on two conditions: a question is never shown its own examples, and held-out questions get examples only from dev, run once. Examples are drawn at random with a fixed seed, balanced keep/remove, never chosen by which ones help. The self-consistency vote is not run on held-out for now (developer: «don't run vote now»). |
| Grader model (5 Dec 2026) | **DeepSeek V4 Flash 0731 on DeepInfra, effort low, asked 3 times (sample 0 at temperature 0, samples 1–2 at 0.6), majority vote** (developer: «i think we can depend on deepseek.. use it its much cheaper and we can switch later.»). Held-out, after his label decisions (g34, g04, g79, g82 to PASS): 79/81 right kept, 31/31 wrong removed, 2 mistakes (g75, g87, removed by every grader); NVIDIA's 550B 4 mistakes; ~$0.90 per 1,000 answers against ~$6. Caveat: the four label changes were on quotes graders disagreed on. The 550B stays a one-line switch; the summary model is not changed by this. |
| Grader: one call, no vote (5 Dec 2026) | **Replaces the vote above:** the developer: «i don't want the vote in the pipeline.. asking once is ok». The grader is one DeepSeek V4 Flash call (effort low): held-out 79/81 right kept, 30/31 wrong removed (3 mistakes: g29 kept; g75, g87 removed); dev 51/56, 9/9; ~$0.30 per 1,000 answers. The sample option stays in the spike for measuring. |
| Grader fallback (5 Dec 2026) | **DeepSeek, then the 550B** (developer: «yes set deepseek then 550B»), not gpt-oss-120b. The 550B is asked only when DeepSeek gives no verdict (failed after 2 tries of 30 s, refused, or no valid tool call); if it also fails, the section shows no quotes, only nearest-passage links. |
| Picker model (5 Dec 2026) | **DeepSeek V4 Flash 0731 on DeepInfra, thinking off; Nemotron 3.5 Lightning as its fallback** (developer: «no, we can go with deepseek for this as well..»). Dev only (library, same grader): 20/20 sections answered, 56 quotes, 0 removed by the grader, against Lightning's 19/20, 45, 8; the 17 quotes only DeepSeek showed and the 6 only Lightning showed all answer on my reading. Held-out not run, by the developer's choice. Replaces the P4 condition above ("only if whole answers on dev and held-out do not drop"). The dev page labels lack the batch-3 books, so the page score could not compare the two. |

## 3. Proposals waiting for a decision

### 3.1 How "100% cited" is guaranteed

No model cites reliably on its own, so the server enforces it:

1. The model may only use passages it was given; each quote carries book, volume and page (or fatwa ID).
2. The server checks that **every quote exists word for word** in the source text.
3. If any check fails, the answer is rejected and retried once, then the plain passages are shown instead.
4. The model's own words are limited to headings and short links between quotes. A ruling with no quote is not allowed. **Exception (developer, 3 Dec 2026):** the labelled machine summary above the sections, under the rules in section 2 (every sentence cited and checked).
5. **Never web search.** Answers come only from our vetted library. When retrieval finds nothing relevant, the corrective step (CRAG lesson) retries inside the library, then says so.
6. Any connecting text is labelled as ours, never as the source's text (IslamHouse requires this too).

This makes the model swappable: the check, not the model, guarantees the citations.

### 3.2 Answer layout

- One section per madhhab, always shown: Hanafi, Maliki, Shafi'i, Hanbali.
- Optional fifth section, **Zahiri** (Sunni; Ibn Hazm's «المحلى»), shown when it has a passage. *Open: include it or not.*
- «ترجيحات العلماء»: a scholar's own answer with his evidence.
- Related fatwas.
- If a madhhab has no passage: «لم نجد نصًا في كتب المذهب», never a guess.
- The answer shows positions, never a personal ruling, and ends with a fixed line advising the user to ask a scholar about their own case.

### 3.3 Architecture (the one sensible option)

```
App ──► Laravel API (Railway, existing)
            │  /v1/fiqh/ask  (rate limit, OpenAPI contract, keys stay server-side)
            ▼  Railway private network, not public
        fiqh-agent  (new Railway service: Python, FastAPI + LangGraph)
            │
            ├──► vector DB (new Railway service: Qdrant or Postgres + pgvector, on a volume)
            └──► LLM provider (the only outside call: the question + the found passages)

Indexing books ──► GitHub Actions (heavy runs never on the Mac) ──► vector DB
```

LangGraph flow: understand the question (one structured call: scope, chapter, named sources, detail/overview) → search each madhhab in parallel, plus scholars and fatwas → grade the passages per madhhab and, if none is relevant, rewrite once and search wider (CRAG) → write the answer → verify every quote and madhhab label (code) → LLM graders: grounded? answers the question? (Adaptive RAG) → retry at most twice or fall back to plain passages. Full sketch: the learning log, «Routing in action».

Dropped options: everything in Laravel/PHP (no LangGraph, which defeats the learning goal); a hosted RAG product (little learning, data off-site, costs money).

**Decided (5 Dec 2026): Qdrant on Railway** (ADR 0107; developer: «use qdrant hosted on railway»), loaded the same night with the whole library (276,611 points, alias `fiqh_library`). Earlier: Qdrant or pgvector, to be decided by measuring Arabic search quality. Storing ColBERT multi-vectors in the index would favour Qdrant (native MaxSim); as a reranker only, either works.

### 3.4 Search

- Split books by باب / فصل / مسألة, not by fixed size. This is the "document-centric" middle path from the future-of-RAG lesson. Each مسألة passage is the **parent**: stored whole, word for word, and it is what the model reads and the quote check uses. Smaller **search keys** point to it by `doc_id`: the book's own headings, or LLM summaries/propositions made at indexing time (search only, never shown; see the indexing lesson).
- **Detail vs overview questions.** Overview questions («ما نواقض الوضوء عند الحنابلة؟») need more than the top 5. Use the book's own tree (باب → مسائل) and each madhhab's **matn** (concise, citable) with its **sharh** (detail and evidence) as the hierarchy; RAPTOR-style LLM summaries only as search keys (see the RAPTOR lesson).
- **Hybrid search**: BM25 (exact Arabic terms) + embeddings (meaning), then a reranker.
- Normalise only the search copy (tashkeel, alef forms), like the existing `text_search` column. Source text is never changed.
- **One vector DB, one collection.** Each passage is tagged with source type (book, fatwa, scholar), book, author, author death year, mufti, madhhab, volume, page, chapter (كتاب)/bab and fatwa ID, all indexed for filtering. Routing and query construction use these fields in the same store, not separate stores (see the routing and query construction lessons).
- **Query translation** (LLM rewrites the question for search only; rewrites are never shown or cited):
  - Multi-query: 3–5 rephrasings, especially modern Arabic → classical fiqh terms («أكل لحم الجمل» → «الوضوء من لحوم الإبل»). Merge results with reciprocal rank fusion (RAG-Fusion).
  - Step-back (Google DeepMind, "Take a Step Back", 2023): a specific case → its general مسألة or باب («لمست زوجتي بعد الوضوء» → «حكم نقض الوضوء بلمس المرأة»). Fits books organised by باب.
  - Decomposition: for compound questions only. The per-madhhab search is already a fixed decomposition done in code.
  - Keep each only if the evaluation shows a recall gain worth its extra LLM call.
- Embedding model: BGE-M3 (multilingual, good Arabic; about 2 GB, 2–3 GB RAM when serving) or an NVIDIA-hosted embedding model if one fits. RAM is the main hosting cost. BGE-M3 gives three outputs from one model: dense vector, sparse keyword weights, and ColBERT-style multi-vector (used as the reranker; see the ColBERT lesson).

### 3.5 Evaluations (five layers)

1. **Retrieval:** 30–50 test questions, each with the expected book and page per madhhab. Score recall@10 (Ragas, run under pytest).
2. **Citations:** automatic check that 100% of quotes exist in the source. Blocks CI on any failure.
3. **Answer quality:** Ragas faithfulness, plus a check that each quote is labelled with the right madhhab (from metadata).
4. **The graders themselves** (Adaptive RAG lesson): small labelled sets for the document, grounded and answer graders (about 20 cases each, including tricky ones), plus pytest unit tests for the exact quote and madhhab checks. A grader is trusted in the flow only when it keeps 100% of the right quotes and removes 100% of the wrong ones on the developer's labels (developer rule, 3 Dec 2026; replaces the earlier "e.g. 90%").

5. **Speed, context and scale** (the library may grow to tens of thousands of books):
   - **Time:** end-to-end p50/p95, time until the first madhhab section appears, and time per node (route, search, grading, generation, checks). LLM calls dominate; searches are milliseconds.
   - **Context:** input and output tokens per question, the largest prompt seen against the model's context limit, and how close the whole-باب option (row 13) gets to it.
   - **Scale:** recall measured as the library grows (the 4 spike books → about 100 books → the full library), because every new book adds look-alike distractors. Plus index size, RAM, search latency with filters, and indexing time and cost.
   - **Budgets to agree** (proposals): p95 under 15 s to the full answer, first section in under 5 s, at most about 10 LLM calls and about 30k input tokens per question. A technique that breaks a budget needs a clear recall gain to stay.

LangSmith is optional, for tracing while learning; it records time and tokens per node, which feeds layer 5.

**Blocker:** someone who knows fiqh must write the test questions and their expected sources. An LLM cannot, and the project has no content reviewer. *Open: who writes them.*

### 3.6 LLM

- Now: NVIDIA key (build.nvidia.com, OpenAI-compatible, `langchain-nvidia-ai-endpoints`). Free credits are for prototyping only.
- **Checked live on 2 Dec 2026 with the developer's free key** (30 models listed; no DeepSeek or Qwen on this key). Test: two short neutral Arabic passages with tashkeel, an "answer only with exact quotes" prompt, and a tool (function) schema for the claims:

  | Model | Tool call / JSON | Arabic quotes exact (tashkeel kept) | Time | Note |
  |---|---|---|---|---|
  | `nvidia/nemotron-3.5-super-vl-120b-a12b` | works | 2/2 | 4.2 s | ~420 reasoning tokens even for a tiny task |
  | `nvidia/nemotron-3.5-lightning-30b-a3b` | works | 2/2 | 4.1 s | smaller, same speed here |
  | `nvidia/nemotron-3-ultra-550b-a55b` | works | 2/2 | 12.7 s | 3× slower |
  | `moonshotai/kimi-k3.1-pro` (1M context, listed with structured output) | 503 overloaded | — | — | retry later |

  | Embedding model | Dimensions | Arabic test (right passage ranked first) | Time |
  |---|---|---|---|
  | `nvidia/nemotron-3.5-embed-8b` | 4,096 | yes (0.48 vs 0.07) | 4.6 s |
  | `nvidia/nemotron-3.5-embed-1b` | 2,048 | yes (0.39 vs 0.05) | 0.8 s |
  | `nvidia/llama-3.2-nv-embedqa-1b-v1` | — | 404, not available on this key | — |

- **Free-tier limits (2 Dec 2026):** the API sends no rate-limit headers. Community reports on NVIDIA's forum say about **40 requests per minute**, and older reports mention **1,000 credits** at sign-up; an NVIDIA staff reply says credits were replaced by per-model rate limits that aren't published, and the developer's own limit shows at the top right of build.nvidia.com. **Confirmed for the developer's account: up to 40 requests per minute** (no credit cap shown). Higher limits need a paid NIM deployment. **The free tier is for the spike only, never production.**
- **Not yet verified:** the ~200k context limit (the API doesn't publish it; the spike measures it, step 8), and real classical fiqh text (the test used neutral text).
- **Reasoning can be turned off** (spike step 0): `chat_template_kwargs: {enable_thinking: false}`. Same exact quote, 32 output tokens instead of ~470. Off by default in the spike; step 6 tests whether turning it on improves answers.
- **Dimensions matter at scale:** 4,096-dim vectors are 4× BGE-M3's 1,024, so ~96 GB raw for 6M passages (section 3.7). Prefer the 1b model, reduced dimensions or quantization, unless the 8b clearly wins on recall.
- DeepSeek's own API runs in China, so users' questions would go there. The same open model is sold by US/EU hosts at similar prices. **Developer, 5 Dec 2026: a provider hosted in China is acceptable** (told the trade-off: questions stored under Chinese law; the same model is also sold by US hosts). Each provider's retention terms are still read before production and named in the production ADR.
- Apple requires disclosure and consent when user data goes to a third-party AI.

### 3.6.1 Step 6 candidates: paid providers and prices (researched 4 Dec 2026, no API runs)

**Method.** Prices from OpenRouter's public model API (`/api/v1/models` and `/api/v1/models/<id>/endpoints`, per provider, read 4 Dec 2026) and the providers' own pricing pages; speed from Artificial Analysis provider pages (their summary lines; their figures are for *their* workloads at the model's **highest** reasoning setting, so they are upper bounds for our short calls, not our numbers); Arabic evidence from HELM Arabic Enterprise (May 2026) and the QIMMA leaderboard (Apr 2026). Three web-research agents gathered leads from search results; every number below was then re-read from the source named. Where a source gives nothing, the cell says so.

**What one answer costs us today (from the code, `core/branch_graph.py`, `core/answer_grader.py`):** 5 branches (4 madhhabs + fatwas) run in parallel; each makes **one picker call** (8 windows, ~1,500 input tokens, ~30 output, thinking off) and **one grader call** (all of the branch's kept quotes with one neighbouring sentence each, ~1,500 input, ~900 output with thinking on). Time for an answer ≈ the slowest branch: search + one picker call + one grader call. Embedding at question time: the question plus ~40 windows (~5,000 tokens). Token counts are estimates until step 6 measures them.

**Developer requirement:** an answer must never keep people waiting minutes. Today the 550B grader takes 10–60 s per call on the free tier.

#### Grader (today `nvidia/nemotron-3-ultra-550b-a55b`, thinking on; dev 52/55 + 9/9, held-out 77/77 + 35/35)

| Candidate | Reputable hosts (price in / out per 1M tokens) | Speed (Artificial Analysis, reasoning at its highest) | Est. grader cost per answer* | Tools | Arabic evidence |
|---|---|---|---|---|---|
| **Nemotron 3 Ultra 550B** (same model) | DeepInfra 0.40–0.50 / 1.76–2.20; CoreWeave 0.50 / 2.15; Fireworks, Baseten 0.60 / 2.40 | time to first answer token: Fireworks 2.70 s, CoreWeave 3.11 s, DeepInfra 3.84 s | ~$0.014 | yes | **our own labels** (passes the bar today) |
| **gpt-oss-120b** (OpenAI open weights) | Cerebras 0.35 / 0.75; Groq 0.33 / 0.71; SambaNova 0.14 / 0.95; DeepInfra 0.037 / 0.17; Together, Bedrock 0.15 / 0.60 | Cerebras 1.56 s to first answer token (fastest; 0.9 min per AA task vs 3.3 for Groq/SambaNova) | ~$0.006 (Cerebras), ~$0.001 (DeepInfra) | yes | none found for this model |
| **DeepSeek V4 Flash** | DeepInfra 0.072 / 0.144; Cohere 0.07 / 0.14; Azure 0.21 / 0.56 (DeepSeek's own API is in China: allowed by the developer, 5 Dec 2026; price not read yet) | DeepInfra 10.18 s at its maximum reasoning setting | ~$0.001 | yes | HELM Arabic lists DeepSeek v4 among models tested, no per-model figure read |
| **Claude Haiku 5.5** (`claude-haiku-5-5`) | Anthropic, Bedrock, Vertex, Azure: 0.10 / 0.50 (prompts up to 100K tokens) | only a max-effort figure is published (177 s, a long agentic task, not comparable); thinking can be off at effort `high` or below | ~$0.003 | yes, and forced tool calls are allowed on Haiku 5.5 (our `ToolCaller` forces one) | none found for Haiku 5.5 |
| **Gemini 3.5 Flash-Lite** | Google: 0.30 / 2.50 (0.15 / 1.25 in a cheaper tier) | 4.63 s to first answer token | ~$0.014 | yes | HELM tested Gemini 2.5 only |
| **GPT-5.4 nano** | OpenAI, Azure: 0.20 / 1.25 | only an xhigh figure (41.5 s) | ~$0.007 | yes | none found |
| Jev / TypeSafe "System One" (already on the checklist) | typesafe.ai: 0.042 in, output free | claimed 70–500 ms | ~$0.0003 | yes/no probabilities, not text | not stated |

\* 5 calls × (1,500 input + 900 output tokens), list prices; to be replaced by measured tokens. **Measured 5 Dec 2026 (one question, build log «One question, timed»):** grader 4 calls, 4,133 in / 1,874 out (550B on DeepInfra ~$0.005–0.006 per answer); picker 5 calls, 8,103 / 190; summary writer 3,233 / 5,311 (~$0.011–0.013 on a paid 550B host); whole answer ~$0.017–0.020 with today's models, plus the judge when the summary passes.

#### Window picker (today `nvidia/nemotron-3.5-lightning-30b-a3b`, thinking off, ~4 s per call on the free tier)

| Candidate | Reputable hosts (in / out per 1M) | Speed (AA) | Est. picker cost per answer** | Notes |
|---|---|---|---|---|
| **Nemotron 3.5 Lightning** (same model) | Fireworks 0.05 / 0.20; DeepInfra 0.06 / 0.16; CoreWeave 0.07 / 0.20 | time to first answer token: Modular 3.81 s, CoreWeave 7.69 s (with reasoning) | ~$0.0004 | thinking off is what we use; AA measured with it on |
| **Claude Haiku 5.5**, thinking off | as above, 0.10 / 0.50 | not published for thinking off | ~$0.0008 | forced tool call allowed |
| **gpt-oss-120b on Cerebras**, low reasoning | 0.35 / 0.75 | 1.56 s (high reasoning) | ~$0.003 | reasoning cannot be switched off completely |
| **Gemini 3.1 Flash-Lite**, thinking off | Google 0.25 / 1.50 (0.125 / 0.75 cheaper tier) | not published for thinking off | ~$0.002 | |
| gpt-oss-20b on Groq | 0.17 / 0.36 | 5.32 s (high) | ~$0.001 | small; reasoning cannot be switched off completely |
| Arabic-specialised (Jais, ALLaM, Fanar, SILMA) | no reputable hosted API with tool calling found | — | — | HELM Arabic: these older models were beaten by general multilingual models |

\*\* 5 calls × (1,500 input + 30 output tokens).

#### Embedding model (today `nvidia/nemotron-3.5-embed-1b`, 2,048 dims; used for search **and** window ranking)

The library batch is ~150M Arabic characters (59,248 passages; counted 4 Dec 2026), roughly 40–50M tokens; at question time ~5,000 tokens.

| Candidate | Host and price per 1M tokens | Library once (~45M tokens) | Dims | Licence | Arabic evidence |
|---|---|---|---|---|---|
| **Nemotron-3.5-Embed-1B** (same model) | open weights on Hugging Face since 2 Dec 2026 (`nvidia/Nemotron-3.5-Embed-1B-BF16`, also NVFP4); self-host, or NVIDIA paid NIM | self-host compute only | 2,048, can be cut to 1,024 / 512 (Matryoshka) | OpenMDW-1.1, commercial use allowed | Arabic among the 34 evaluated languages; the card publishes only image-retrieval scores. **Our own labels:** today's search numbers |
| **Qwen3-Embedding-8B / 4B / 0.6B** | DeepInfra $0.010 / $0.020 / $0.010 | ~$0.45 / $0.90 / $0.45 | not read | Apache-2.0 | no Arabic-only score found |
| **BGE-M3** | DeepInfra $0.010 | ~$0.45 | 1,024 (+ sparse) | not read | none found |
| **voyage-4 / voyage-4-lite / voyage-4-large** | Voyage $0.06 / $0.02 / $0.12, first 200M tokens free | free (inside 200M) | not read | closed | "multilingual", no Arabic score |
| **Gemini embedding-001** | Google $0.15 (paid tier not used to improve products) | ~$6.75 | not read | closed | none found |
| **OpenAI text-embedding-3-small** | $0.02 | ~$0.90 | not read | closed | none found |

**DeepInfra live prices (read 5 Dec 2026 from its model API `api.deepinfra.com/models/list`, $ per 1M tokens in / out):** `deepseek-ai/DeepSeek-V4-Flash` 0.09 / 0.18 (was 0.072 / 0.144 on 4 Dec via OpenRouter); `DeepSeek-V4-Flash-0731` (a dated snapshot) 0.06 / 0.18; `DeepSeek-V4.1-Flash` 0.20 / 0.60; `DeepSeek-V4-Pro` 1.30 / 2.60; `nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B` 0.50 / 2.20 (BF16 variant 1.00 / 5.00); `nvidia/NVIDIA-Nemotron-3.5-Lightning` 0.06 / 0.16; embeddings `nvidia/Nemotron-3.5-Embed-1B-BF16` 0.015, `Qwen/Qwen3-Embedding-8B` 0.010, `BAAI/bge-m3` 0.010.

**DeepInfra precision and retention (read 5 Dec 2026, same model API):** every step 6 candidate is marked zero data retention (`zdr: true`): DeepSeek-V4-Flash-0731 (fp8), gpt-oss-120b and -20b (bf16), Nemotron 3 Ultra 550B (**fp4**), Nemotron 3.5 Lightning, Nemotron 3 Super 120B (bf16), Qwen3-235B (fp8), Nemotron 3.5 Embed 1B (fp16). **Correction:** the 550B on DeepInfra is a 4-bit copy, not exactly the model that passed the labels on NVIDIA, so it is not "no accuracy risk": it would need the same label test. Cheaper fallbacks proposed to the developer (5 Dec 2026): gpt-oss-120b ($0.037 / $0.17) for the grader, picker and summary, tested only for a role DeepSeek fails; the Nemotron models last. Retention terms still read before production.

**DeepInfra's embedding catalogue (read 5 Dec 2026, https://deepinfra.com/models/embeddings and /2; prices per 1M tokens):** it hosts **our model, `nvidia/Nemotron-3.5-Embed-1B-BF16`, $0.015** (2,048 dims, 32k context; if its vectors match NVIDIA's, the library needs no re-embedding: to be checked with ~3 requests). Other multilingual long-context models: `Qwen/Qwen3-Embedding-8B` $0.010 (32k; the strongest open multilingual model in late-2026 MTEB comparisons, ~70.6, secondary sources), `Qwen/Qwen3-Embedding-4B` $0.020, `Qwen/Qwen3-Embedding-0.6B` $0.010, `BAAI/bge-m3` $0.010 (8k, 100+ languages), `nvidia/Nemotron-3-Embed-1B-NVFP4` $0.010 (an older, 4-bit model: different vectors), `nvidia/Nemotron-3.5-Embed-8B-BF16` $0.035 (4,096 dims). The $0.005 models are English-only or cut at 512 tokens (our rule: over-long text must fail, never be cut), so they are out. No card mentions Arabic. Cost at our measured size (one answer embeds ~38,700 Arabic characters; tokens not reported, roughly 10–15k): ~$0.0002 per answer at $0.015, ~$0.00013 at $0.010, i.e. about 7 cents per 1,000 answers apart; embedding is about 1% of an answer's cost.

**Research: other embedding models to test (5 Dec 2026, after runs 2–3; developer: «search for another embed model for us to test, to get better results»).**
- **The closest study to ours:** Eltanbouly et al., "What Makes a Good Fiqh Retriever?" (arXiv 2608.20246, v2 31 Oct 2026; ArabicNLP 2026). 100 classical fiqh books (~356k chunks), human-labelled answer-bearing passages, MRR@5 (Table 1): BM25 0.414; base models: Muffakir V1 0.524, mE5-large 0.482, Arctic 0.464, Nomic 0.444, BGE-M3 0.443, ATM2 0.441, Qwen3-Embedding-0.6B 0.396 (below BM25), Muffakir V2 0.351. Fine-tuning on fiqh triplets (Gemini-generated from 5 books, hard negatives from the same section): Muffakir 0.553, ATM2 0.538, BGE-M3 0.501. Hybrid (+BM25, RRF k=60, as ours) helps weak models a lot and strong fine-tuned ones little (not significant). Madhhab filtering more than doubles MRR@5 on school-specific questions (we already search each madhhab inside its own labels). Main error: topically similar passages without the ruling (a reranking problem more than an embedding one). Not tested there: Nemotron, Qwen3-8B, EmbeddingGemma.
- **Their best model is not usable now:** `somayaeltanbouly/Badr_embedding_v0` (fine-tuned Muffakir, released 14 Sep 2026) is gated and states no licence; its base `mohamed2811/Muffakir_Embedding` states no licence either; only the grandparent `Omartificial-Intelligence-Space/Arabic-Triplet-Matryoshka-V2` is Apache-2.0. All are 12-layer BERT models with a **512-token limit**: measured with ATM2's own tokenizer (truncation off), **1,160 of our 1,637 spike passages are longer** (median 626, p90 1,035, max 1,968 tokens). Our rule is that over-long text fails, never is cut, so these models would need passages split into ≤512-token windows with the passage scored by its best window (MaxP, Dai and Callan 2019): a build change, not a model swap. DeepInfra's `multilingual-e5-large(-instruct)` and `bge-m3-multi` have the same 512 limit.
- **Untested long-context multilingual models on DeepInfra** (its model API, read 5 Dec 2026): `nvidia/Nemotron-3.5-Embed-8B-BF16` ($0.035/M, 32k, 4,096 dims; the 8B sibling of our model), `nvidia/Nemotron-3-Embed-8B` ($0.035/M, 32k), `google/embeddinggemma-2` ($0.02/M, 8k, 740M; one 2026 blog test found it weaker than EmbeddingGemma-300m on English→Arabic), `google/embeddinggemma-300m` ($0.002/M, **2k** context: our longest passages may exceed it), `Qwen/Qwen3-Embedding-4B` (between two tested sizes; not worth a run).
- **Sources:** https://arxiv.org/abs/2608.20246 (PDF read in full); https://huggingface.co/somayaeltanbouly/Badr_embedding_v0, https://huggingface.co/mohamed2811/Muffakir_Embedding, https://huggingface.co/Omartificial-Intelligence-Space/Arabic-Triplet-Matryoshka-V2 (model API: licence, gating, config); https://api.deepinfra.com/models/list; Swan and ArabicMTEB https://arxiv.org/pdf/2411.01192; Arabic RAG components https://arxiv.org/pdf/2506.06339; blog comparisons https://hosn.om/blog/bilingual-rag-embeddings-arabic-english.html, https://via6ai.com/blog/best-embedding-model-multilingual-rag-english-arabic-test, https://github.com/RawiaAhmed/arabic-embed-bench (small self-run tests, directional only).

**Arabic evidence, honestly:** a 2026 Arabic tool-calling benchmark (Kubrak et al., arXiv 2601.05101) finds tool-call accuracy drops 5–10% on average when users write in Arabic, for every model it tested, which is why each candidate must be run through our forced tool call. No public benchmark covers classical fiqh text, and the Arabic leaderboards (HELM Arabic Enterprise, QIMMA) test few of these exact models. Our own labels are the only real test: `grader_labels.json` + `heldout_grader_labels.json` for graders, `evalset.json` + `heldout.json` for embeddings.

#### Proposal: what to measure first (the developer decides)

- **Grader:** (1) Nemotron 3 Ultra 550B on a paid host (Fireworks, CoreWeave or DeepInfra): the same model already meets the bar, so only time and cost change; lowest risk. (2) gpt-oss-120b on Cerebras: the fastest. (3) Claude Haiku 5.5: cheap, reliable tool calls. (4) DeepSeek V4 Flash on a US host: the cheapest. Each scored on both label files (100% / 100% to count).
- **Picker:** (1) Nemotron 3.5 Lightning on a paid host (same model, time only). (2) Claude Haiku 5.5 with thinking off. (3) Gemini 3.1 Flash-Lite with thinking off.
- **Embedding (decided 4 Dec 2026: keep the free NVIDIA model for now; the rest of this line is kept for later):** (1) Nemotron-3.5-Embed-1B self-hosted: same model, so search accuracy is already known; measure only speed on a small CPU/GPU box (asked first: no heavy local model on the Mac). (2) Qwen3-Embedding-8B on DeepInfra. (3) BGE-M3 on DeepInfra. (4) voyage-4 (free within 200M tokens). Each re-indexes the 1,650 spike passages only (not the library) and is scored with `run_eval.py`.
- **Keys:** one OpenRouter key reaches every LLM above and can pin a provider per request, which keeps the spike to one new key; production can call the chosen provider directly. Any new key goes into `.env` / the cloud environment, never into git.
- **Before production:** read each chosen provider's data-retention terms and region (not checked here); ~~users' questions must not go to China-hosted APIs~~ (replaced 5 Dec 2026: the developer accepts a China-hosted provider; the ADR records where users' questions go).

**Sources (all read 4 Dec 2026):** OpenRouter model API https://openrouter.ai/api/v1/models and per-model endpoints (e.g. https://openrouter.ai/api/v1/models/nvidia/nemotron-3-ultra-550b-a55b/endpoints); Artificial Analysis provider pages https://artificialanalysis.ai/models/nemotron-3-ultra-550b-a55b/providers, …/gpt-oss-120b/providers, …/gpt-oss-20b/providers, …/nemotron-3-5-lightning/providers, …/deepseek-v4-flash/providers, …/claude-haiku-5-5/providers, …/gemini-3-5-flash-lite/providers, …/gpt-5-4-nano/providers; DeepInfra https://deepinfra.com/Qwen/Qwen3-Embedding-8B, https://deepinfra.com/Qwen/Qwen3-Embedding-4B, https://deepinfra.com/Qwen/Qwen3-Embedding-0.6B, https://deepinfra.com/BAAI/bge-m3; Voyage https://docs.voyageai.com/docs/pricing; Google https://ai.google.dev/gemini-api/docs/pricing; OpenAI https://developers.openai.com/api/docs/models/text-embedding-3-small; NVIDIA model card https://huggingface.co/nvidia/Nemotron-3.5-Embed-1B-BF16 (licence https://openmdw.ai/license/1-1/); Anthropic model table (Claude API reference, cached 3 Nov 2026, matches OpenRouter); HELM Arabic Enterprise https://crfm.stanford.edu/2026/05/26/helm-arabic-enterprise.html; QIMMA https://huggingface.co/blog/tiiuae/qimma-arabic-leaderboard; Arabic tool-calling paper https://arxiv.org/pdf/2601.05101.

### 3.6.2 Step 6 measuring plan (written 4 Dec 2026; nothing runs until the developer approves each run)

**Ground truth (never edited to make a candidate pass):**

| Role | Scored on | Script | Passes when |
|---|---|---|---|
| Grader | `grader_labels.json` (dev, developer's labels) **and** `heldout_grader_labels.json` (112 held-out quotes; never tuned on) | `eval_grader.py --model … [--thinking] --labels …` | keeps **100%** of right quotes and removes **100%** of wrong ones on both files (the bar the 550B met: dev 52/55 and 9/9 was accepted only after the developer read the 3 misses; held-out 77/77 and 35/35). Anything less is reported as it is |
| Window picker | whole answers on `evalset.json` and `heldout.json` (sections answered; sections quoting a confirmed page, plain and `--strict`) | `ask.py --all [--set heldout.json]`, grader fixed to today's | no drop against a **baseline run with today's models under the current ruler** (the last answer-level numbers, dev 18/20 and held-out 44/48, predate the answer-word ruler; build log, 3 Dec). Quotes the new picker shows that no label covers are counted and listed; labelling them would need blind Opus readers, decided by the developer |
| Embedding model | search on `evalset.json` and `heldout.json` (Hit Rate, Recall, Precision, MRR at 5 and 10, plain and `--strict`), then whole answers as for the picker (the embedding also ranks windows) | `build_index.py` into a separate index per model, then `run_eval.py --set …` and `ask.py --all` | no drop against today's (dev @5 95 / 81 / 41 / 0.77; held-out 98 / 78 / 43 / 0.87) |

**How time is measured (developer: never minutes):**
- The disk cache answers a repeated input in about 0 s, so **only real API calls are timed**: each call records its own wall time (request to full reply) and whether it came from the cache; cached calls are left out of every time figure.
- **Per call:** p50 and p95 per candidate, from the evaluation runs above (each run is dozens of calls).
- **Per answer:** wall time of a whole `ask.py` answer with the grader on, from question to the last section, plus **time to the first section shown** (sections stream as they pass). Reported as p50 / p95 over the 17 questions (5 dev + 12 held-out). Measured once, for the chosen combination, after accuracy is settled.
- The shared limiter (35 a minute) is the NVIDIA free-tier limit; a paid provider gets its own limit from its documentation, so the limiter's waiting is never counted as model time.

**Code needed first (small, asked before building):** today `nv.chat()` talks only to NVIDIA. One provider adapter (`core/`, one class) would reach an OpenAI-compatible endpoint (OpenRouter, pinned to one host per run, or the host directly), through the same limiter (its own per-provider limit) and the same disk cache (namespace = provider + model + settings, so results never mix), and record per-call time. `eval_grader.py`, `ask.py` and `build_index.py` would take `--provider`. Tests for the namespace and the timing record. No prompt changes: every candidate gets today's prompts and forced tool call.

**Order (one run, then report, then ask):**
0. **B0:** baseline answers with today's free-tier models under the current ruler (`ask.py --all`, dev then held-out; requests counted, mostly cached) so picker and embedding candidates have numbers to beat.
1. **G1:** Nemotron 3 Ultra 550B on a paid host, dev labels (~30 requests) → report → held-out labels (~60) → report. Same model as today: expected to pass, so this run is mainly time and cost.
2. **G2–G4:** gpt-oss-120b on Cerebras, Claude Haiku 5.5, DeepSeek V4 Flash (US host), each dev then held-out. Reasoning: each candidate at most two settings (low and its default), chosen on dev, then confirmed once on held-out (project rule: settings tuned on dev are re-checked on held-out).
3. **P1–P3:** picker candidates with the grader fixed: dev answers, then held-out.
4. **E1–E3 (not run for now; developer kept the free embedding model, 4 Dec 2026):** embedding candidates on the 1,650 spike passages only (about 35 requests each to index); the library waits for the choice (checklist).
5. **T:** time per answer for the chosen combination (17 questions, grader on).

**Spend:** at list prices every grader run above costs cents (about 90 calls × under $0.003); indexing the spike passages costs under $0.10 per hosted embedding model. Each run prints its requests, tokens and time.

**Decisions for the developer before any run:** (1) which candidates to measure (proposal in §3.6.1); (2) which key to buy (proposal: one OpenRouter key for all LLM candidates; embedding hosts separately); (3) approval to build the provider adapter above.

### 3.8 Trimming off-topic sentences from shown quotes (researched 6 Dec 2026)

**Problem (developer, 6 Dec 2026):** some shown quotes open with a neighbouring issue, and the answer comes later in the same quote. The opening comes from the 400-char rerank window plus the one fixed context sentence on each side.

**Proven technique: sentence-level context pruning (extractive contextual compression).** Each sentence of a retrieved text is scored against the question, and only the answering sentences are kept.
- FILCO (Wang et al. 2023, arXiv 2311.08377): sentence filtering by lexical, STRINC or CXMI measures; prompt length cut 44–64%.
- RECOMP (Xu, Shi, Choi, ICLR 2024, arXiv 2310.04408): an extractive compressor (a dual-encoder embedding model) keeps the top sentences, and can return nothing.
- Provence (Chirkova et al., ICLR 2025, arXiv 2501.16214) and XProvence: a pruner joined to a cross-encoder reranker.
- EXIT (Hwang et al., arXiv 2412.12559): context-aware sentence selection.
- In tools: LangChain `EmbeddingsFilter` / `LLMChainExtractor` (`ContextualCompressionRetriever`), LlamaIndex `SentenceEmbeddingOptimizer`.

**Already tried here:** an LLM picking the sentence range while also judging each passage (span extractor, 3 Dec) lost 29% of right quotes. The developer then chose fixed context by code.

**Chosen to try first (developer, 6 Dec 2026): embedding scoring, trim only.**
- It runs after the yes/no grader and the context step.
- Each sentence of a shown quote is scored by cosine similarity with the question (the index's embedder).
- It keeps the range from the first to the last sentence scoring at least the quote's own mean. That threshold is set before any run and is not tuned.
- It never drops a quote. Code copies the text and the quote check runs again. It is off by default (`USE_TRIM`).
- **Known weakness:** an embedding measures the topic, not whether the text answers. A neighbouring issue in the same chapter may score high, and a short ruling sentence («والصحيح الأول») may score low.
- **Pass bar:** every right quote keeps its answer core (held-out labels' «…» phrases), and a blind reading of the dev quotes finds no lost answer. If it fails, the next candidate is an LLM call per quote that may only trim.

## 4. Content sources

| Source | What | Format | Rights | Use |
|---|---|---|---|---|
| **OpenITI** | Classical fiqh books (many taken from Shamela) | Text with volume/page markers (`PageV01P023`) | CC BY-NC-SA (already used for the Seerah book) | **Main source for madhhab books** |
| **IslamHouse API v3** | 482 Arabic fatwas (only 28 with text, rest audio), 5,135 Arabic books, 1,673 articles | Fatwas and articles: full text (HTML) with IDs. Books: **PDF only** | Published policy allows RAG and AI assistants: text unchanged, source cited, AI text never presented as theirs. No written permission needed | **Fatwas now**; books once text versions exist |
| Shamela (scraping) | Everything | Scraped HTML | ToS and copyright risk; modern editions under copyright (RB21 open) | Avoid; use OpenITI instead |
| Islamweb (islamweb.net, Qatar Ministry of Awqaf) | Fatwas (large archive; often sets out the madhhabs' positions) | Web only, no API | Checked 2 Dec 2026: terms (updated 28 Apr 2026) forbid automated collection without explicit permission (§3.6) and copying or republishing for public use without prior written consent (§4.3); personal, non-commercial reading only | **Only with written permission**; draft request in the appendix (not sent) |
| Other fatwa sites (islamqa, alifta, Dar al-Ifta) | Fatwas | Web | Modern, copyrighted; each needs written permission | Only with permission |
| Recent scholars' books (Ibn Baz, Ibn Uthaymeen …) | Fatwas, sharh | Various | Copyrighted; check each | Only with permission |

### IslamHouse API details (checked live, 2 Dec 2026)

- Base: `https://api3.islamhouse.com/v3/<key>/…`. The docs' sample key `paV29H2gm56kvLPy` works; it is probably a shared demo key (request our own).
- Docs: Postman collection `https://documenter.getpostman.com/view/7929737/TzkyMfPc`. Hub and policy: `https://github.com/IslamHouse-API/multilingual-quran-hadith-islamic-content-database-api-hub`.
- Lists: `main/<type>/ar/ar/<page>/<per_page>/json`, types `fatwa`, `books`, `articles`. By category: `main/get-category-items/<id>/showall/ar/ar/<page>/<per_page>/json`. Item: `main/get-item/<id>/ar/json`. Paginated with `links.next`, `pages_number`, `total_items`.
- Fatwa item: `id`, `title`, `full_description` (HTML with «س:» question and «ج:» answer), `prepared_by` (authors).
- Book item: `id`, `title`, `prepared_by`, `attachments[]` (PDF URLs). No text.
- Fiqh categories: فقه 199946 · المذاهب الفقهية 729045 · متون الفقه 729179 · كتب فقهية 706 · القواعد الفقهية 398192 · أصول الفقه 206212 · فقه النوازل 398197.
- Fatwa categories: الفتاوى 816379 · فتاوى عامة 199947 · فتاوي الطهارة 774 · فتاوي الصلاة 773 · فتاوي الصيام 775 · فتاوي الزكاة 778 · فتاوي الحج والعمرة 776 · فتاوي الحيض والنفاس 777.
- **Checked in spike step 1 (2 Dec 2026):** of the 482 Arabic fatwas, **only 28 have text**; the other 454 are audio (MP3) only. Category 774 (فتاوي الطهارة): all 23 are audio only. `prepared_by` does name the mufti (e.g. عبد العزيز بن باز). So IslamHouse alone gives very few text fatwas; production needs other text sources (with permission) or the audio route below.
- **Audio fatwas through speech-to-text (idea, not decided):** a transcript is machine-made text, so it can't be quoted as the mufti's words. It can still be used **as a search key only** (like HyDE or multi-representation): the transcript finds the fatwa, and the citation is **the mufti's own audio clip** (with start time), never the transcript text. Needs an Arabic speech-to-text model (none on the current NVIDIA key's list; Whisper-class models run elsewhere), runs once at indexing time (not on the Mac), and the clip's timestamps come from the transcript.
- **Developer decision (2 Dec 2026): a second exception.** Transcripts of audio fatwas **may be shown** as answer text, always labelled as a machine transcription that can contain mistakes, with the mufti's audio clip next to it to listen to. Conditions (all five confirmed by the developer on 2 Dec 2026):
  1. Label wording (to agree), e.g. «نصٌّ مفرَّغ آليًا من التسجيل الصوتي وقد يحتوي على أخطاء — استمع إلى الأصل», shown on every transcript quote, not only once per answer.
  2. The quote check still runs, against the stored transcript; the audio clip (with start time) is the primary citation.
  3. **Quran inside a transcript is never shown as machine text** (non-negotiable #1): detected ayat are shown from Taybah's own Quran text with their reference, or hidden behind the audio, never as transcribed words. Hadith quoted inside are shown as part of the transcript, under the same label.
  4. IslamHouse's rule: the transcript is labelled as Taybah's transcription, never presented as IslamHouse text.
  5. Recorded in the ADR with the rule #6 exception before production.
- **Speech-to-text options (checked 2 Dec 2026, to test on 3 real fatwas before choosing):**
  1. **NVIDIA `whisper-large-v3` on build.nvidia.com**, same key we already have. Whisper handles Arabic. Caveats: it's a gRPC (Riva) API with a function ID rather than the OpenAI-style endpoint, it shares the 40 RPM limit, NVIDIA describes it as for short audio (long fatwas need splitting), and word timestamps must be confirmed.
  2. **Groq `whisper-large-v3`** (new free key, no card): reported free limits 20 requests/min, 2,000/day, 7,200 audio seconds per hour, 25 MB per file. The 454 fatwas (tens of hours of audio) would take a day or two of background runs.
  3. **ElevenLabs Scribe**: claims strong Arabic accuracy and word timestamps; free quota small; a quality check only.
  Decide on accuracy for classical Arabic with Quran recitation inside, not on headline numbers.

## 5. Proposed spike (waiting for "go")

### Steps (nothing starts until the developer approves)

| # | Step | How | Done when | Size | Who |
|---|---|---|---|---|---|
| 0 | Setup | `uv` project in `spikes/fiqh-rag/`; pinned LangGraph, LangChain core, `langchain-nvidia-ai-endpoints`, `qdrant-client` (local mode, no server; replaced on 5 Dec 2026 by an exact search over a memory-mapped file, same results, because local mode could not open the full library: build log), BM25, pytest | `uv run python -c "import langgraph"` works; key loads | ½ h | Claude |
| 1 | Data | Download the 4 OpenITI books at a pinned commit; parse headings (كتاب › باب › مسألة) and page markers into passages with metadata; fetch IslamHouse category 774 fatwas | `passages.jsonl`; counts per book; 10 random passages compared byte-for-byte with the source | 1–2 h | Claude |
| 2 | Index | Embed with `nemotron-3.5-embed-1b` (and 8b for comparison); BM25 on the normalised search copy; Qdrant on disk | Index built; time, size and dimensions recorded | 1 h | Claude |
| 3 | Evaluation set | Claude drafts 5 questions and candidate pages per madhhab from the books; **the developer confirms each page in the book** | 5 confirmed questions with expected book/page per madhhab | 1–2 h | **Developer** confirms |
| 4 | Baseline search | Hybrid search per madhhab (row 0) | Recall@10 and search time recorded | 1 h | Claude |
| 5 | LangGraph flow | The sketch made real: query construction → fan-out → grade → generate (tool call) → verify → graders; time and tokens per node | Full answers for the 5 questions, quote check 100% | 2–3 h | Claude |
| 6 | Model choice | Same flow on super-120b, lightning-30b, ultra-550b (and kimi if it comes back); reasoning on/off if possible | Table: recall, quote pass rate, tokens, p95 time | 1 h | Claude, developer picks |
| 7 | Experiments | Rows 1–13, one at a time, each against row 0 | Table filled; keep/drop per row | ongoing | Claude runs, developer decides |
| 8 | Context and speed test | Whole باب prompts at ~50k/100k/150k/200k tokens; facts placed at start/middle/end (Lance's multi-needle test on our text) | Real context limit and recall by position recorded | ½ h | Claude |
| 9 | Report | Findings into these notes; production proposal → ADR draft | Developer approves the direction | 1 h | Both |

**Order and checkpoints:** steps 0–2 in one session, then **stop for review** of the data (are passages and pages right?). Step 3 needs the developer. Steps 4–6 in a second session, then **stop** to pick the model. Steps 7–8 run lesson by lesson. Step 9 closes the spike.

**Rules during the spike:** the key stays in `.env` (git-ignored); nothing is committed; the source text is never changed.

**Staying inside the free tier:**

- **Cache every API response on disk** (key = model + exact input). Re-running a step or an experiment with unchanged inputs costs nothing. This is the biggest saving.
- **Throttle to ~35 requests per minute**, with retry and back-off on 429 errors.
- **Embed in batches** (many passages per request). The 4 spike books are a few thousand passages: tens to a few hundred requests, once, then cached.
- **Keep what can run locally, local:** BM25, the quote check, the reranker-score grader. If the embedding limit bites, switch indexing to BGE-M3 on the Mac (small for 4 books).
- **Small evaluation:** 5 questions; one experiment row at a time.
- **Turn reasoning down** if the model allows it (about 400 hidden tokens per call otherwise).
- **Every run logs** requests and time (`ask.py`, `run_eval.py`); tokens per call are in LangSmith traces and in the cached replies, so the budget is visible.

Rough spike budget: 5 questions × ~8 LLM calls × ~15 runs ≈ 600 calls before caching, much less with it. Fine at 40 per minute. The account shows a 40 RPM limit and no credit cap, so the spike fits; caching still keeps reruns fast. At 40 RPM and ~8 calls per question, the live flow handles about 5 questions a minute, enough for the spike, far too little for production.

- **Topic:** نواقض الوضوء. Good test because the madhhabs differ (camel meat breaks wudu only for the Hanbalis; touching a woman differs by school).
- **Books (OpenITI):** بدائع الصنائع (Hanafi), المدونة (Maliki), المجموع (Shafi'i), المغني (Hanbali). If one is missing, another classical book from the same madhhab.
- **Fatwas:** IslamHouse category 774 (فتاوي الطهارة).
- **Steps:** split → search per madhhab → LLM writes from passages only → verify every quote → print sections with book, volume, page.
- **Evaluation:** 5 questions with expected pages; recall@k; quote-check result; Nemotron vs one other model.
- **Where:** `spikes/fiqh-rag/`, Python 3.13 with `uv`, runs on the Mac (small), not committed.

### Experiments: every lesson gets tried

Every technique in the [learning log](fiqh-agent-learning.md) becomes an on/off switch in the spike and is run on the same evaluation questions. One row per run; keep a technique only if it beats the baseline enough to pay for its extra LLM calls.

| Run | Technique | Recall@10 | Quote check | LLM calls per question | Input tokens per question | p95 time to answer | Keep? |
|---|---|---|---|---|---|---|---|
| 0 | Baseline: hybrid search (vectors + BM25, RRF), per madhhab, no query translation | 19/20 = 95% (miss: Shafi'i bleeding; see note) | Step 5b: **every shown quote exact (100%)**; model copied exactly 47/65 = 72% (the rest dropped by the check); 14/20 madhhab sections have ≥1 verified quote; 2/25 branch outputs malformed | 5 LLM (one per branch) + 1 embedding | ~4k–6k per branch (5 passages); exact counts in LangSmith | search 26 ms p50; 5 questions in 36 s (free tier, parallel branches) | baseline |
| 1a | Multi-query: LLM writes rephrasings with fiqh synonyms (1 LLM call per question) | 21 Dec 2026, library dev (6 q): @5 hit 95→100%, recall 14→19%, precision 84→83%, MRR 0.89→0.90; 5 old q: precision 88→86%, MRR 0.94→0.92 | | | | | On (developer, 21 Dec 2026), `FIQH_MULTI_QUERY=0` turns it off; held-out not run (build log 21 Dec) |
| 1b | Synonym glossary: fixed, human-checked list (e.g. camel = إبل، جزور، بعير، ناقة، بدنة) expands the keyword search; no LLM call at question time |   |   |   |   |   |   |
| 2 | RAG-Fusion | | | | | | |
| 3 | Step-back | | | | | | |
| 4 | Decomposition (compound questions only) | | | | | | |
| 5 | HyDE, one passage per madhhab | | | | | | |
| 6a | Chapter routing as a hard filter (fallback to all chapters when empty) | | | | | | |
| 6b | Chapter routing as a boost: in-chapter + everywhere, merged and reranked | | | | | | |
| 7 | Query construction: named book / author / mufti filters (validated against the catalogue), plus madhhab focus | | | | | | |
| 8a | Multi-representation: book headings + opening line as the search key (no LLM) | | | | | | |
| 8b | Multi-representation: LLM summary per passage as the search key | | | | | | |
| 8c | Multi-representation: LLM propositions per passage as search keys | | | | | | |
| 9a | Hierarchy from the book tree: overview question → باب heading → its مسائل | | | | | | |
| 9b | Hierarchy from matn + sharh (e.g. زاد المستقنع → الروض المربع) | | | | | | |
| 9c | RAPTOR LLM cluster summaries as search keys, expanded to leaf passages | | | | | | |
| 10a | ColBERT (BGE-M3 multi-vector) as reranker on the top 50, vs cross-encoder | | | | | | |
| 10b | ColBERT multi-vector index in Qdrant (measure storage and speed) | | | | | | |
| 11a | CRAG grading by reranker score threshold, one corrective retry per madhhab | | | | | | |
| 11b | CRAG grading by LLM, one corrective retry per madhhab | | | | | | |
| 11c | No grading (baseline for 11a/11b); also count right passages wrongly dropped | | | | | | |
| 12a | Answer checks: code only (exact quotes + madhhab labels) | | | | | | |
| 12b | Answer checks: code + LLM grounded grader | | | | | | |
| 12c | Answer checks: code + grounded + answer-addresses-question grader | | | | | | |
| 13 | Document-centric: whole باب per madhhab in context vs top-5 مسائل (future of RAG lesson) | | | | | | |
| 14 | Pointer extraction (ours, from step 5b): sentences numbered once across all shown passages (1..N); the model says first whether anything answers (`found`), then gives sentence ranges; code copies the text. The quote check still runs | 95% (same search) | every shown quote exact; **0 altered** (quote mode 7); **0 invented or out-of-range numbers** (first try, numbering restarting per passage: 34); 71/82 pointers usable; **20/20 madhhab sections answered** (quote mode 14/20); 0 malformed; 55 extra pointers cut by the 4-quote limit | 5 LLM + 1 embedding | slightly more (numbered sentences) | 5 questions in 58 s (free tier) | **kept: now the default** |
| 15+16 | Window rank + yes/no selection (built as step 5c, `--mode rerank`): the retrieved passages (10 when built; K=5 since the one-to-two-page passages, K=10 again since 21 Dec 2026: build log «Wider search pool») are cut into windows of whole sentences (≤400 chars); windows are scored by embedding similarity and BM25, merged with RRF (course: hybrid search, RAG-Fusion's RRF; a reranker was planned but NVIDIA's free tier retired all rerank models); the model sees only the top 8 windows and says `found` + which numbers answer (course: CRAG grading) | 95% (same search); right window in the top 8 for 19/20 (embedding alone 18/20) | **49/49 quotes usable (100%)**, 0 invented, 0 altered; **20/20 madhhab sections answered**; fatwas: "nothing found" for all 5 questions, which is correct (none of the 28 text fatwas is on wudu); 4 over the limit; 1 window refused by NVIDIA's content filter (left out, counted) | 5 LLM + window embeddings (cached after first run) | about 8 short windows per branch (smaller than 5 passages) | 5 questions in 53 s (first run, free tier) | **kept: the default** (3 Dec 2026). Confirmed-page score: 16/20 after the developer added المجموع 2/23–24; **17/20** after one-to-two-page passages and K=5 (3 wrong on «من غير السبيلين»; 1 off-topic fatwa). K=5 was tuned on these 5 questions: tentative until re-checked on held-out questions (project rule) |
| 17 | Span extractor (option c, `--extract`): the grader returns first/last sentence numbers around each kept quote (±2 sentences offered), code copies the text. Measured on the developer's 64 quote labels, thinking on | not affected (same search) | right quotes kept 36/51 = 71%, wrong removed 10/13 = 77% (whole-quote grader: 94% / 69%); ranges long (median 834 chars); all 35 returned ranges valid, so the loss is the model's judgement | 1 extra per madhhab section, thinking on | not measured | 5–110 s per call with thinking | **No** as built; developer to decide on fixed neighbours (option a) |

New lessons add rows here.

Row 0 note (2 Dec 2026): the Shafi'i *sleep* "miss" was a gap in the evaluation set: the search returned المجموع vol 2 pp 14–21; the developer confirmed `majmu-00408` (pp 15–16) and it was added (90% → 95%). The Shafi'i *bleeding* miss is real: results were the general intro (pp 2–10) and the مُتحيِّرة chapter, not p 53. Lesson: keyword-drafted evaluation sets are incomplete; misses must be read before they count.

## 6. Learning path

Order: concepts → hands-on RAG → chunking → better search → LangGraph → evaluation → (later) knowledge graphs.

1. Embeddings and vector databases
   - [Vector Databases simply explained! (Embeddings & Indexes)](https://www.youtube.com/watch?v=dN0lsF2cvm4)
   - [How Vector Embeddings Work (with 3D Visualization)](https://m.youtube.com/watch?v=vr0MHUMZPv8)
2. Core RAG: [Learn RAG From Scratch, Lance Martin (freeCodeCamp)](https://www.youtube.com/watch?v=sVcwVQRHIc8). Code: `langchain-ai/rag-from-scratch` on GitHub.
3. Chunking: [The 5 Levels Of Text Splitting For Retrieval, Greg Kamradt](https://www.youtube.com/watch?v=8OJC21T2SL4); chunkviz.com.
4. Hybrid search and reranking: [Hybrid Search in RAG Explained](https://www.youtube.com/watch?v=D8LmsEOJvPI); Anthropic's blog post "Contextual Retrieval".
5. LangGraph
   - [Corrective RAG (CRAG) with LangGraph](https://www.youtube.com/watch?v=cAdu8mO01Bo)
   - [Self-Corrective RAG with LangGraph](https://www.youtube.com/watch?v=uZoz3T3Z6-w)
   - LangChain Academy, "Introduction to LangGraph" (free, academy.langchain.com)
6. Evaluation
   - [RAGAS: Evaluate your LangChain RAG Pipelines](https://www.youtube.com/watch?v=aeae-sITqEA)
   - [How to Evaluate Your RAG Pipeline with RAGAS](https://www.youtube.com/watch?v=SjwTae-dLrw)
   - Check the current Ragas docs; videos may use an older API.
7. Later: "GraphRAG explained". Knowledge graphs only after plain RAG works; a light version is tagging passages by madhhab and مسألة.

The videos were found by search and not watched; titles and channels are confirmed, quality is not.

### Learning log

Lessons and how each fits this project: [fiqh-agent-learning.md](fiqh-agent-learning.md).

### 3.7 Scale: tens of thousands of books

Rough estimates, to be replaced by measurements:

| Item | Assumption | Estimate |
|---|---|---|
| Passages | 20,000 books × ~300 pages, ~1 مسألة passage per page | ~6 million passages |
| Dense vectors (BGE-M3, 1,024 dims, float32) | 4 KB each | ~24 GB; ~6 GB with int8 quantization; less with binary quantization |
| Extra search keys (propositions, row 8c) | ~3 per passage | ~3× more vectors |
| Stored text | ~1,500 Arabic characters per page, UTF-8 | ~15–20 GB |
| ColBERT multi-vector index | ~2 MB per passage | ~12 TB: **not possible; reranker only** (row 10a) |
| LLM summaries or propositions (rows 8b/8c) | one LLM call per passage | ~6 million calls: **not feasible on a free tier**; book headings (row 8a) scale for free |
| Embedding the library | CPU in GitHub Actions is slow | Days on CPU; needs a rented GPU or an embeddings API for the full library |

What this means:

- **Use vector quantization and keep vectors on disk** (Qdrant supports both), with only the compressed copy in RAM. Railway RAM is the main cost.
- **Search speed stays fine at this size** with HNSW indexes and payload indexes on `madhhab`, `chapter`, `book_id`; about 20 searches per question (5 branches × in-chapter + everywhere) are still well under a second.
- **LLM calls are the bottleneck.** Proposal: **generate each madhhab's section inside its own parallel branch**, verify it there, and show each section as soon as it passes. The user sees the first verified section quickly; unverified text is never shown.
- **Context:** cap the passages per madhhab and the tokens per question; when trimming, drop whole passages, never cut inside a passage (a cut quote would fail the exact-match check anyway).
- **Grow in stages and re-measure at each stage** (4 books → 100 → full), so a recall drop is caught before the library is huge.

## 7. Risks

- **Fatwa risk:** cited answers to "is X allowed for me?" still act as fatwas. Mitigated by showing positions only and the fixed "ask a scholar" line.
- **Rights:** Shamela upstream (RB21) is still open; modern books and most fatwa sites need permission.
- **PDF extraction:** Arabic PDFs extract badly, and that would count as changing the text. Prefer text sources.
- **Cost:** LLM calls and embedding RAM on Railway. LLM summaries or propositions over a whole library are a one-off indexing cost that may exceed the free tier. The free NVIDIA key is for prototypes only.
- **Provider content filters:** in spike step 2, NVIDIA's embedding API refused one legitimate fatwa («فتوى في تحريم التعليم المختلط», ash-Shinqiti) with `422 input rejected by content safety screening`. Fiqh texts on women, purity, marriage or jihad may trip a provider's filter. The production provider must be tested on the whole library, and anything refused must be reported, never silently dropped (the spike logs it).
- **Privacy:** user questions go to the LLM provider; choose its location deliberately and disclose it in the app.
- **Provider churn:** NVIDIA retired every free rerank model (end of life between May and Nov 2026; checked 2 Dec 2026), and the SDK's model list still offers them. Any production model must be checked live, with a fallback.
- **Content filter on chat and embeddings:** in step 5c NVIDIA's filter refused one sentence window and, earlier, a chat call on «مس الذكر» (`422 input rejected by content safety screening`). Refusals are contained to one window or branch, counted and shown, never silent. A production provider without such a filter, or with it configurable, is needed for fiqh text.
- **Tracing service (LangSmith):** the spike sends every prompt and answer (book passages, fatwas, eval questions) to LangSmith for traces and experiments. Spike traces go to the LangSmith agent `fiqh-agent`, environment `local` (set in `.env`; no project variable, since the SDK refuses both). No user data is in the spike. Production must not send real users' questions there without a decision (self-hosted tracing, or tracing off).
- **Scale:** at tens of thousands of books, RAM for vectors, indexing time, and recall drop from look-alike passages are the main risks (section 3.7).
- **Speed:** many LLM calls per question on a free or slow provider can mean answers take tens of seconds; budgets in section 3.5, layer 5.
- **Scope:** five madhhabs plus all fatwas is large. Build in stages: two books per madhhab → scholars' answers → fatwas.

## 8. Decisions to choose next

1. Run the spike as proposed (section 5)?
2. Include the Zahiri madhhab as a fifth section?
3. Who writes the 30–50 evaluation questions with their expected sources?
4. Send the IslamHouse reply (appendix)? English or Arabic?
5. Production LLM provider and where it runs (after the spike's comparison).
6. ~~Qdrant or pgvector~~ Decided: Qdrant on Railway (ADR 0107, 5 Dec 2026).
7. When a user asks about one madhhab («عند الحنابلة»), show it first and still show the others? (Proposed: yes.)

## Appendix: draft reply to IslamHouse (not sent)

> **Subject:** Re: Taybah: partnership and fiqh content
>
> Wa alaikum assalam wa rahmatullahi wa barakatuh,
>
> Dear brother Abdullah,
>
> Jazakum Allahu khayran for your message and for making this knowledge freely available. We would be glad to be counted among the IslamHouse partners.
>
> **Project:** Taybah (طيبة), a free, Arabic-first Quran app for iOS and Android (taybah-app.com). It has no ads, no paid tier and earns no money. We already use HadeethEnc content, with credit.
>
> **What we are building:** a fiqh search assistant. A user asks a question, and the app shows the position of each of the four Sunni madhhabs, plus related fatwas, each **quoted word for word with its source** (book, volume and page, or fatwa ID, with a link). An automatic check rejects any quote that does not match the original text exactly. Any connecting text written by the AI is clearly labelled as ours and never presented as IslamHouse text.
>
> **Our requests:**
> 1. **Written confirmation** that Taybah may use IslamHouse content in this way, following your published policy, for our records and for app store review.
> 2. **Text versions of the Arabic fiqh books** (Word, EPUB or plain text) with printed page numbers. The API offers PDFs only, and extracting Arabic text from PDF can introduce errors, which we must avoid to keep the text unchanged.
> 3. **Fatwas:** are there larger fatwa collections than the 482 Arabic items in the API, as structured data (question, answer, mufti, source)?
> 4. **Bulk access:** is there a full export or data dump, a dedicated API key, and any rate limits we should respect?
> 5. **Credit wording:** your preferred wording for the credit on our Sources screen.
>
> If we find any scholarly or linguistic issue, we will send it to you rather than change the text.
>
> Barak Allahu fikum,
> [Your name]
> Taybah

## Appendix: draft permission request to Islamweb (not sent)

Send through their contact form (https://www.islamweb.net/ar/index.php?page=contactus). Fill in the name before sending.

> السلام عليكم ورحمة الله وبركاته،
>
> إلى إدارة شبكة إسلام ويب، وزارة الأوقاف والشؤون الإسلامية بدولة قطر، حفظكم الله.
>
> أنا مطوّر تطبيق «طيبة»، تطبيق مجاني للقرآن الكريم والحديث والأذكار، لا يحتوي على إعلانات ولا اشتراكات ولا يحقق أي دخل.
>
> نعمل على ميزة للأسئلة الفقهية تعرض للمستخدم أقوال المذاهب الأربعة من كتبها المعتمدة، مع الفتاوى، ولا تعرض إلا نصوصًا منقولة حرفيًا مع مصدرها. لا يكتب النظام فتوى من عنده، وكل اقتباس يُتحقق آليًا من مطابقته للنص الأصلي حرفًا بحرف، ويُعرض معه رابط الفتوى على موقعكم ورقمها.
>
> وفق اتفاقية الخدمة لديكم (البند الثالث/6 والبند الرابع/3)، نطلب إذنكم الكتابي في:
> 1. جمع نصوص فتاوى مركز الفتوى آليًا، بمعدل منخفض لا يثقل على الموقع، أو الحصول عليها بطريقة تفضلونها (ملف أو واجهة برمجية).
> 2. حفظها في فهرس بحث خاص بالتطبيق، وعرض مقاطع منها حرفيًا داخل الإجابة، منسوبة إلى «إسلام ويب – مركز الفتوى» مع رقم الفتوى ورابطها.
>
> نلتزم بعدم تعديل أي نص، وبإظهار اسم الموقع ورابط الفتوى مع كل اقتباس، وبحذف أي محتوى تطلبون حذفه، وبإرسال أي ملاحظة علمية إليكم بدل تغيير النص.
>
> جزاكم الله خيرًا، ونسأل الله أن يجعل عملكم في ميزان حسناتكم.
>
> [الاسم]
> تطبيق طيبة

**Decision (developer, 7 Dec 2026):** «the shamela full db is authorized for us to use.. use it». The source is the
Hugging Face dataset `AuthenticIlm/Shamela4_Full_DB` (Shamela 4, 8,589 books; card licence tag MIT, card text «research
and personal use»; uploader not affiliated with Shamela). Books are taken from it like OpenITI books: Sunni only, never a
Shia copy, exact text, cited with Shamela's book id, volume and page. Books the dataset flags `is_hidden` are not used.

**Decisions (developer, 9 Dec 2026; plan `fiqh-shamela-library.md`):** every Shamela fiqh and fatwa book not already in
the library joins it (274 of 484); books with Shamela's own page numbers (38) are cited by them, marked «(ترقيم الشاملة)»
and linked to the Shamela page; Ibn Uthaymeen's الشرح الممتع and الشرح الصوتي لزاد المستقنع go to the fatwas branch, so
the Ibn Baz / Ibn Uthaymeen priority covers them («ibn baz and uthaimen are very important»); the break model runs in
GitHub Actions; the rows are embedded with DeepInfra and appended to the live collection in place.

**Decision (developer, 15 Dec 2026): «add all».** The Shamela copies of three website fatwa collections are included:
فتاوى الشبكة الإسلامية (Islamweb, 52,736 passages), موقع الإسلام سؤال وجواب (IslamQA, 13,277), فتاوى واستشارات الإسلام
اليوم (8,089), after being told that the notes' sources table (2 Dec) says Islamweb's terms forbid automated collection
without written permission and IslamQA and other fatwa sites need permission, that Islamweb would be a third of the
fatwas branch, and that their page numbers are Shamela's file positions, not fatwa numbers.

## Appendix: permission request to al-Maktaba al-Shamela (sent 4 Dec 2026)

Send through their support/contact form (https://shamela.ws/page/support). Sent by the developer through the contact form on 4 Dec 2026; waiting for a reply. Until Shamela answers, its downloaded library is used for research only, never shipped.

> **الموضوع:** طلب إذن باستعمال نصوص المكتبة الشاملة في تطبيق «طيبة» المجاني
>
> السلام عليكم ورحمة الله وبركاته،
>
> إلى القائمين على المكتبة الشاملة، حفظكم الله ونفع بعملكم.
>
> أنا مطوّر تطبيق «طيبة»، تطبيق مجاني للقرآن الكريم والحديث والأذكار على أجهزة آيفون وأندرويد، لا يحتوي على إعلانات ولا اشتراكات ولا يحقق أي دخل. موقع التطبيق: taybah-app.com
>
> نعمل على ميزة للأسئلة الفقهية: يسأل المستخدم سؤالًا، فيعرض التطبيق قول كل مذهب من المذاهب الأربعة من كتبه المعتمدة، مع الفتاوى، ولا يعرض إلا نصوصًا منقولة حرفيًا مع مصدرها (الكتاب والجزء والصفحة ورابط الصفحة). كل اقتباس يُتحقق آليًا من مطابقته للنص الأصلي حرفًا بحرف قبل عرضه، ولا يكتب النظام فتوى من عنده. وقد يُعرض في أعلى الإجابة ملخص قصير موسوم بأنه ملخص آلي، كل جملة فيه مستندة إلى النصوص المعروضة تحته، ويُختم كل جواب بتنبيه أنه ليس فتوى وأن السائل يرجع إلى دار الإفتاء في بلده أو أهل العلم.
>
> نطلب إذنكم الكتابي في الآتي:
> أولًا: استعمال نصوص الكتب من ملف المكتبة الذي تتيحونه للتنزيل، في فهرس بحث خاص بالتطبيق، وعرض مقاطع منها حرفيًا داخل الإجابة، منسوبة إلى الكتاب ومؤلفه مع الجزء والصفحة ورابط الصفحة على موقع الشاملة.
> ثانيًا: إن كان لبعض الكتب حقوق لأصحابها لا تأذنون فيها، فنرجو إرشادنا إلى الكتب المأذون فيها أو إلى طريقة معرفتها.
> ثالثًا: توثيقًا لصيغة مجلد البيانات في برنامج الشاملة أو طريقة تصدير تفضلونها، أو مفتاحًا لواجهتكم البرمجية إن كانت متاحة، حتى نأخذ النصوص بدقة دون تعديل.
> رابعًا: استعمال خدمة ربط الشاملة بالمساعدات الذكية من جهة الخادم للتحقق من الاقتباسات وأرقام الصفحات المطبوعة، بمعدل منخفض وفي حدود الطلبات المعلنة، دون إعادة بناء الفهرس منها.
> خامسًا: الصيغة التي تفضلونها لذكر المكتبة الشاملة في صفحة المصادر داخل التطبيق.
>
> نلتزم بعدم تعديل أي نص، وبذكر الكتاب والمصدر ورابط الصفحة مع كل اقتباس، وبحذف أي محتوى تطلبون حذفه، وبإرسال أي ملاحظة علمية أو خطأ نجده إليكم بدل تغيير النص.
>
> جزاكم الله خيرًا، وجعل عملكم في ميزان حسناتكم.
>
> إياد محمد الأصفهاني
> تطبيق طيبة
