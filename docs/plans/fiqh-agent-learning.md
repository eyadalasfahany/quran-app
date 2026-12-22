# Fiqh assistant: learning log

What the developer learned, lesson by lesson, and how each idea fits the fiqh assistant. Plan and decisions: [fiqh-agent-notes.md](fiqh-agent-notes.md). What was built with each lesson: [fiqh-agent-buildlog.md](fiqh-agent-buildlog.md).

## Course → spike map (updated as the spike moves)

| Course chapter | In the spike | Status (3 Dec 2026) |
|---|---|---|
| 2. Indexing: load, split, embed, store | `core/openiti_loader.py`, `core/islamhouse_loader.py` (adapters → `core/section.py`), `core/chunker.py` (one chunker for every source: one to two pages, never mid-sentence, ids from the citation), `core/cached_embeddings.py`, `core/vector_index.py`, `build_index.py` | **Done** (steps 1–2): 3,150 passages, 3,149 vectors |
| Hybrid search (extra video): BM25 + vectors | `core/keyword_index.py`, `core/normalize.py` | **Done**: RRF merge in `core/rrf.py` |
| 3. Retrieval | `core/hybrid_search.py`, `core/rrf.py`, `run_eval.py` | **Done** (step 4); metrics now Hit Rate, Recall, Precision and MRR at K=5 and 10 (`core/ranking_metrics.py`): dev @5 hit 95%, recall 81%; held-out @5 hit 98%, recall 83% |
| 4. Generation (answer from passages) | `core/branch_graph.py` (generate: forced tool call, exact quotes only), `core/quote_check.py`, `tests/test_verify.py` | **Done** (step 5b): every shown quote exact; model copied 72% exactly |
| 5–9. Query translation (multi-query, RAG-Fusion, decomposition, step-back, HyDE) | experiment switches in `run_eval.py` | Step 7, rows 1–5 |
| 10–11. Routing, query construction | labels stored and filterable (madhhab, source type, source, book, chapter); `core/fiqh_graph.py` fans out one search per madhhab + fatwas with `Send` | Labels and fan-out **done** (step 5a); query-construction node in step 5c |
| 12. Multi-representation | passages are one to two pages (the parent); sentence windows are the small units searched inside them (`core/windows.py`, step 5c); headings stored as anchors and `title` | Small-to-big in use (5c); rows 8a–8c in step 7 |
| 13. RAPTOR | book tree stored (كتاب › heading) | Prepared; rows 9a–9c |
| 14. ColBERT | — | Row 10 |
| 15. CRAG (grading) | `core/rerank_mode.py` (`found` + choice among the top 8 windows), `core/window_ranker.py` | **Done** (step 5c): 20/20 sections answered, fatwas correctly "nothing found" |
| 16. Adaptive RAG (checks in the flow, graders, tests) | `tests/test_passages.py` (text never changed); evaluation set | Tests **done**; dev and held-out sets **done**; answer grader and rewriter built in step 5d but **off** (best: 94% right kept / 69% wrong removed; target 100% / 100%) |
| 17. Future of RAG (context limits) | — | Step 8 |

## Query translation (RAG From Scratch, 2 Dec 2026)

Rewrite the user's question before searching, so it matches how the books phrase things.

| Technique | What it does | Fiqh example | Fit for us |
|---|---|---|---|
| **Multi-query** | LLM writes about 5 rephrasings of the *same* question; search with each; merge the unique results. **RAG-Fusion** ranks the merged results with reciprocal rank fusion | Modern «هل أكل لحم الجمل ينقض الوضوء؟» vs the books' «الوضوء من لحوم الإبل» | **Strong.** Bridges modern wording and classical terms, the biggest search problem in fiqh |
| **Decomposition** | LLM splits a compound question into *different* sub-questions, answered one by one (or in sequence) and combined | «هل ينقض اللمس الوضوء؟ وهل يختلف بشهوة؟» → 2 sub-questions | **Only for compound questions.** The per-madhhab search already splits every question 4 ways, in code |
| **Step-back** (Google DeepMind, "Take a Step Back", 2023) | LLM writes a more general question; search with both the original and the general one | «لمست زوجتي بعد الوضوء، هل أعيد؟» → «حكم نقض الوضوء بلمس المرأة» | **Strong.** Books are organised by باب and مسألة, so the general question matches their headings |
| **HyDE** (full lesson below) | LLM writes a fake answer passage and searches with it, since it looks more like the book text than the question does | A made-up paragraph in classical fiqh style about camel meat and wudu | Worth testing; the fake passage is for search only |

Found in practice (spike step 3, 2 Dec 2026): the Maliki answer on camel meat (المدونة 1/114) never says «لحم الإبل»; it says «لا يتوضأ من شيء من الطعام… واللحم». A keyword search for camel words misses it. Two ways to close the gap:

- **Multi-query (LLM):** the model writes rephrasings with synonyms and a step-back form («ما حكم الوضوء من أكل الطعام؟»). Flexible, one LLM call per question.
- **Synonym glossary (no LLM at question time):** a fixed list of fiqh synonyms (camel: إبل، جزور، بعير، ناقة، بدنة…), drafted once and checked by a human, used to expand the keyword search. Cheap, predictable, auditable. It can't produce the step-back form, so it complements multi-query rather than replacing it.

Also seen: without tashkeel, «القِبلة» (direction of prayer) and «القُبلة» (kiss) become the same word, and «قعود» (sitting) matches a camel word. Synonym lists need context, which is why both are tested against the evaluation set (Experiments rows 1a and 1b).

Rules for us:

1. Rewritten questions and HyDE passages are **for search only**: never shown, never cited. The answer still quotes only the source text, so the 100% citation guarantee is untouched.
2. Each technique adds an LLM call (time and credits). Keep it only if the evaluation shows recall@10 going up.

## HyDE: Hypothetical Document Embeddings (2 Dec 2026)

Paper: Gao et al., "Precise Zero-Shot Dense Retrieval without Relevance Labels" (2022).

**Idea:** a question and a book passage look very different, but two passages on the same topic look alike. So the LLM writes a *fake* passage that answers the question, and we search with that passage's embedding instead of (or alongside) the question's.

**Important detail:** the fake passage is only the **search key**. It is embedded and then thrown away. It is never added to the passages the answer is written from.

**Why that matters for us:** if the fake passage reached the answer step, the model could quote invented text as if it came from a book. The quote check would reject it, but the safe design is that it never gets there.

**Tuning the generation prompt (yes, this is the main lever):**

- Ask for the **style of the classical books**, not a modern answer. Example instruction: «اكتب فقرة قصيرة بأسلوب كتب الفقه المتقدمة، في باب الطهارة، تذكر المسألة والأقوال فيها» ("write a short paragraph in the style of the early fiqh books, in the chapter of purification, giving the issue and the opinions on it").
- **One fake passage per madhhab**, in that school's style, to match the per-madhhab search. For example, the Hanbali one in the style of المغني: «مسألة: قال: … وجملته أن …».
- Use the books' vocabulary (نواقض، ينقض، لحوم الإبل، مس الذكر), not modern wording.
- Keep it short (about 80–150 words), close to the length of our passages.

**Limits:**

- The fake passage may state the wrong ruling. That hurts search less than you'd think, because the embedding mostly captures topic and vocabulary. But it can pull in a passage on the wrong side, so the evaluation must check it.
- It costs one LLM call per question, or four if done per madhhab.

**Fit:** strong for fiqh, because the gap between modern questions and classical book text is large. Test it against multi-query and step-back on the same evaluation questions, and keep the cheapest one that reaches the recall target.

## Routing (2 Dec 2026)

**Idea:** before searching, decide *where* the question should go: which data source, which prompt, which store.

| Kind | How it decides | Good for |
|---|---|---|
| **Logical routing** | The LLM reads the question and returns a choice from a fixed list (structured output, e.g. `{"chapter": "الطهارة"}`) | Clear categories: question type, chapter, in scope or not |
| **Semantic routing** | Embed the question, compare it with the embeddings of a few prepared prompts or topics, pick the closest. No LLM call | Choosing a prompt style; cheap and fast |

### One vector DB or separate stores?

**One vector DB, one collection, with metadata on every passage**, not a store per source:

```
passage: text, embedding,
         source_type (book | fatwa | scholar),
         madhhab (hanafi | maliki | shafii | hanbali | none),
         book_id, author_id, author_death_year, mufti_id,
         volume, page, kitab/bab (e.g. الطهارة › نواقض الوضوء),
         fatwa_id, source_url
```

"Routing" then becomes a **metadata filter** inside the same store (`madhhab = hanbali AND chapter = الطهارة`), which is exact and costs nothing.

Why not separate stores:

- Same embedding model and same language everywhere, so nothing forces a split.
- One service to host, back up and index on Railway.
- Qdrant and pgvector both filter by metadata quickly.
- Separate stores only make sense if a source needs a different embedding model or a very different shape (e.g. a real graph DB later).

### Where routing helps us

1. **Scope check (logical):** is this a fiqh question? If it's about عقيدة, a hadith lookup, or chit-chat, don't run the fiqh pipeline. Point to the right part of the app (Hadith, Quran), or decline.
2. **Chapter (logical):** طهارة, صلاة, صيام, زكاة, حج, معاملات, نكاح … → filter by `chapter` (the كتاب), and pick the matching IslamHouse fatwa category (طهارة 774, صلاة 773, صيام 775 …). Narrower search, better precision.
3. **Answer prompt (semantic):** a ruling question («هل يجوز…»), an evidence question («ما دليل…»), or a definition («ما معنى…») → a slightly different answer prompt.

### What is never routed

**Madhhab.** All four are always searched, in code (a fixed fan-out). An LLM router must never be able to drop one.

### Risk and fallback

A wrong chapter route hides the right passages. If the router is unsure, or the filtered search finds nothing good, search all chapters. The evaluation should include questions that sit between chapters (e.g. حيض touches both طهارة and صلاة).

### Routing in action: LangGraph nodes

Each step is a node. Routing is a **conditional edge** (a function that returns the next node's name). The per-madhhab search is a **fan-out with `Send`**: one parallel `retrieve` run per madhhab plus one for fatwas, and their results are merged by a reducer on `passages`.

```
START → route ──(not fiqh)──► out_of_scope → END
          │
          ▼ (fiqh, chapter = الطهارة)
       translate  (multi-query / step-back / HyDE: the experiment switches)
          │
          ├─ Send → retrieve {madhhab: hanafi,  chapter}
          ├─ Send → retrieve {madhhab: maliki,  chapter}     ← run in parallel
          ├─ Send → retrieve {madhhab: shafii,  chapter}
          ├─ Send → retrieve {madhhab: hanbali, chapter}
          └─ Send → retrieve {source_type: fatwa, chapter}
          │        (each: search in the chapter AND everywhere, merge, rerank,
          │         grade; if nothing relevant: rewrite once and search wider)
          ▼  (waits for all five)
       generate  (structured output: claims, each with passage_id + exact quote)
          │
          ▼
       verify  (plain Python, no LLM: every quote inside its passage, word for word?
                and every claim labelled with its passage's madhhab?)
          ├─ fail, attempts < 2 ─────► generate
          ├─ fail again ─────────────► fallback (show the plain passages) → END
          ▼ all pass
       check_answer  (LLM graders: connecting text grounded? answer addresses the question?)
          ├─ yes ────────────────────► END
          ├─ not grounded, attempts < 2 ► generate
          └─ otherwise ──────────────► fallback (show the plain passages) → END
```

Sketch (illustrative, not run yet; `hybrid_search` and the prompts are placeholders. `hybrid_search` returns **parent passages**: it searches the small representations and maps each hit to its full مسألة passage by `doc_id`, see the indexing lesson):

```python
import operator
from typing import Annotated, Literal, TypedDict

from langchain_nvidia_ai_endpoints import ChatNVIDIA
from langgraph.graph import END, START, StateGraph
from langgraph.types import Send
from pydantic import BaseModel

MADHHABS = ["hanafi", "maliki", "shafii", "hanbali"]
llm = ChatNVIDIA(model="<model id from build.nvidia.com>")


class Route(BaseModel):  # the SearchPlan from the query construction lesson
    in_scope: bool
    chapter: Literal["الطهارة", "الصلاة", "الصيام", "الزكاة", "الحج", "المعاملات", "النكاح", "غير محدد"]
    search_text: str              # the question without the filter words
    book: str | None = None       # «في المغني» → checked against the catalogue
    author: str | None = None     # «قول النووي»
    mufti: str | None = None      # «فتوى ابن باز»
    madhhab_focus: str | None = None  # «عند الحنابلة»: shown first, others still shown
    level: Literal["detail", "overview"] = "detail"  # overview → expand to a whole باب (RAPTOR lesson)


class Claim(BaseModel):
    madhhab: str
    text: str          # short heading or link text, ours
    passage_id: str
    quote: str         # must appear word for word in that passage


class Answer(BaseModel):
    claims: list[Claim]


class State(TypedDict):
    question: str
    route: Route
    queries: list[str]
    passages: Annotated[list[dict], operator.add]  # parallel retrieve runs append here
    answer: Answer
    attempts: int
    failed: list[Claim]
    grounded: str
    useful: str


def route(state: State):
    return {"route": llm.with_structured_output(Route).invoke(ROUTER_PROMPT.format(q=state["question"]))}


def after_route(state: State):
    return "translate" if state["route"].in_scope else "out_of_scope"


def translate(state: State):
    rewrites = []  # experiment switches: multi-query, step-back, HyDE
    return {"queries": [state["question"], *rewrites], "attempts": 0}


def fan_out(state: State):
    plan = state["route"]
    base = {} if plan.chapter == "غير محدد" else {"chapter": plan.chapter}
    sends = [Send("retrieve", {"queries": state["queries"], "filter": {**base, "madhhab": m}}) for m in MADHHABS]
    sends.append(Send("retrieve", {"queries": state["queries"], "filter": {**base, "source_type": "fatwa"}}))
    named = to_filter(plan)  # book / author / mufti, validated against the catalogue; {} if none
    if named:
        sends.append(Send("retrieve", {"queries": state["queries"], "filter": named}))
    return sends


def retrieve(task: dict):
    # Chapter is a boost, not a wall: fiqh books mention issues in other chapters too.
    f = task["filter"]
    wide = {k: v for k, v in f.items() if k != "chapter"}
    in_chapter = hybrid_search(task["queries"], f, k=10) if "chapter" in f else []
    everywhere = hybrid_search(task["queries"], wide, k=10)
    hits = rerank(task["queries"][0], rrf_merge(in_chapter, everywhere))[:5]  # cross-encoder or ColBERT MaxSim (ColBERT lesson)
    hits = [h for h in hits if grade(task["queries"][0], h) == "relevant"]  # CRAG lesson
    if not hits:  # all irrelevant or ambiguous: one corrective retry, in our library only (never the web)
        retry = rewrite(task["queries"][0])  # step-back / multi-query / HyDE
        hits = [h for h in rerank(retry[0], hybrid_search(retry, wide, k=10))[:5] if grade(task["queries"][0], h) == "relevant"]
    return {"passages": hits}  # empty → this madhhab shows «لم نجد نصًا في كتب المذهب»


def generate(state: State):
    answer = llm.with_structured_output(Answer).invoke(ANSWER_PROMPT.format(q=state["question"], passages=state["passages"]))
    return {"answer": answer, "attempts": state["attempts"] + 1}


def verify(state: State):
    by_id = {p["id"]: p for p in state["passages"]}
    failed = [
        c for c in state["answer"].claims
        if c.passage_id not in by_id
        or c.quote not in by_id[c.passage_id]["text"]          # exact quote
        or c.madhhab != by_id[c.passage_id]["madhhab"]          # right madhhab label
    ]
    return {"failed": failed}


def after_verify(state: State):
    if not state["failed"]:
        return "check_answer"
    return "generate" if state["attempts"] < 2 else "fallback"


class Grade(BaseModel):
    binary_score: Literal["yes", "no"]


def check_answer(state: State):  # Adaptive RAG lesson: the two LLM graders
    grounded = llm.with_structured_output(Grade).invoke(GROUNDED_PROMPT.format(answer=state["answer"], passages=state["passages"]))
    useful = llm.with_structured_output(Grade).invoke(USEFUL_PROMPT.format(answer=state["answer"], q=state["question"]))
    return {"grounded": grounded.binary_score, "useful": useful.binary_score}


def after_check(state: State):
    if state["grounded"] == "yes" and state["useful"] == "yes":
        return END
    if state["grounded"] == "no" and state["attempts"] < 2:
        return "generate"
    return "fallback"


g = StateGraph(State)
for name, fn in [("route", route), ("translate", translate), ("retrieve", retrieve),
                 ("generate", generate), ("verify", verify), ("check_answer", check_answer),
                 ("out_of_scope", out_of_scope), ("fallback", fallback)]:
    g.add_node(name, fn)
g.add_edge(START, "route")
g.add_conditional_edges("route", after_route, ["translate", "out_of_scope"])
g.add_conditional_edges("translate", fan_out, ["retrieve"])
g.add_edge("retrieve", "generate")   # runs once all parallel retrieve runs finish
g.add_edge("generate", "verify")
g.add_conditional_edges("verify", after_verify, ["check_answer", "generate", "fallback"])
g.add_conditional_edges("check_answer", after_check, ["generate", "fallback", END])
g.add_edge("out_of_scope", END)
g.add_edge("fallback", END)
app = g.compile()

result = app.invoke({"question": "هل أكل لحم الجمل ينقض الوضوء؟"})
```

Notes:

- `route`, `generate` and `check_answer` are LLM calls; `verify` and the madhhab fan-out are plain code, so the model can't skip a madhhab or a check.
- Quote matching in `verify` must compare the source text exactly as stored (no normalising), in line with the "text never altered" rule.
- Structured output (`with_structured_output`) depends on the chosen NVIDIA model supporting tool calling or JSON mode; check per model.
- **Speed option (notes, section 3.7):** move `generate` + `verify` inside each madhhab branch, so each section is written and checked in parallel and shown as soon as it passes. The sketch keeps one central `generate` for clarity.
- A semantic router for the question type (ruling / evidence / definition) would be one more node between `route` and `translate`.

### Correction: chapter routing is a boost, not a filter

Fiqh books often discuss an issue **outside its own chapter**, in passing (استطرادًا) or because another ruling depends on it. Examples:

- Camel meat and wudu can come up in كتاب الأطعمة, not only in نواقض الوضوء.
- Touching a woman can come up in النكاح.
- حيض affects الطهارة, الصلاة, الصيام and الحج.

So a hard chapter filter can hide the best passage, even when the filtered search finds *something* (a weaker passage), and the "retry only if nothing is found" fallback would not catch that.

**Design:** for each madhhab, run two searches (no extra LLM call; vector searches are cheap):

1. inside the routed chapter (top 10)
2. across the whole madhhab (top 10)

Merge them with reciprocal rank fusion, rerank, keep the top 5. The chapter route raises in-chapter passages, but a strong passage from another chapter still wins.

Every citation shows its full location (كتاب › باب › volume › page), so a passage from another chapter is cited just as precisely.

**Evaluation:** include questions whose best passage sits outside the obvious chapter, and compare "filter" against "boost" (Experiments row 6).

## Query construction (2 Dec 2026)

**Idea:** turn the user's natural-language question into a **structured query**: search text plus filters on the metadata. It's the same family as text-to-SQL (relational DBs) and text-to-Cypher (graph DBs); for a vector DB it's "text to metadata filter". LangChain's self-query retriever does this.

**Example:**

«ما قول ابن قدامة في المغني في الوضوء من لحم الإبل؟»

```json
{
  "search_text": "الوضوء من لحم الإبل",
  "chapter": "الطهارة",
  "book": "المغني",
  "author": "ابن قدامة",
  "madhhab_focus": "hanbali"
}
```

### Metadata to index (filterable fields)

| Field | Example values | Lets the user ask |
|---|---|---|
| `source_type` | book, fatwa, scholar | «فتوى في…», «ما قال العلماء…» |
| `madhhab` | hanafi, maliki, shafii, hanbali | «عند المالكية…» |
| `book_id` | المغني, المجموع, بدائع الصنائع, المدونة | «في المجموع…» |
| `author_id` | ابن قدامة, النووي, الكاساني | «قول النووي…» |
| `author_death_year` | 620, 676, 587 | «عند المتقدمين / المتأخرين» |
| `mufti_id` | from IslamHouse `prepared_by` | «فتوى ابن باز…» |
| `chapter` (كتاب), `bab` | الطهارة › نواقض الوضوء | the chapter boost (routing lesson) |
| `volume`, `page`, `fatwa_id` | 1, 234 | citations; «في الجزء الأول» |

In Qdrant these are payload indexes; in pgvector, ordinary indexed columns.

### How it fits what we have

- **It replaces the separate chapter router.** One structured LLM call returns the whole search plan: in scope or not, chapter, search text, and any named book, author or mufti. In the LangGraph sketch, the `Route` model now carries these fields and `fan_out` adds one extra search when a source is named.
- **The madhhab fan-out does not change.** «عند الحنابلة» sets `madhhab_focus`: the Hanbali section is shown **first**, and the other madhhabs are still shown (developer rule: every madhhab, always). *Open decision: confirm this.*
- **Named sources are added, not swapped in.** «في المغني» adds a search filtered to المغني on top of the normal fan-out, so the other madhhabs still appear.

### Safety rules

1. **Validate every filter against our own catalogue.** The LLM may write «ابن قدامه» or invent a book. Match it to a known `book_id` / `author_id` (exact, then close spelling); if there's no match, drop that filter instead of searching for nothing.
2. **Build filters as typed objects**, never as strings pasted into a query, so user text can't inject filter syntax.
3. **A named source is a hard filter only for its own extra search.** Everything else stays soft (chapter boost), for the reason in the routing correction.
4. If the named book isn't in our library, say so plainly («المغني غير متوفر حاليًا في مكتبتنا») and still show what we have.

**Fit:** strong, and cheap: it reuses the router's LLM call. Experiments row 7 tests it with questions that name a book, an author or a mufti.

## Indexing: multi-representation indexing (2 Dec 2026)

(In the course this opens the **indexing** section, after query construction.)

Based on the proposition indexing paper: Chen et al., "Dense X Retrieval: What Retrieval Granularity Should We Use?" (2023). LangChain's `MultiVectorRetriever` implements it.

**Idea:** what you *search* and what you *give the model* don't have to be the same text.

1. Take a document and distil it into a short form optimised for search: a summary, or a list of **propositions** (small, self-contained statements).
2. Embed and search **only the short forms**, in the vector store.
3. Store the **full document separately** (a document store), linked by a `doc_id`.
4. When a short form matches, return the full document it points to.

```
vector store:  "الحنابلة: أكل لحم الإبل ينقض الوضوء"  ── doc_id: mughni-1-234 ──┐
               "الجمهور: لا ينقض"                      ── doc_id: mughni-1-234 ──┤
                                                                               ▼
document store: mughni-1-234 = the full مسألة passage, word for word, with volume and page
```

### Fit for fiqh

**We do use the "full document" part, just not at book size.** The full document is one **مسألة passage** (a few hundred words), not a whole book. We search the small forms, but the model reads, and the quote check runs against, the full passage. About 20 passages per question (4 madhhabs × 5) is roughly 15–25k tokens, which current models handle easily. So no huge long-context model is needed, but full passages beat fragments: the opinion *and* its evidence stay together.

**Propositions suit fiqh well.** One مسألة in المغني often holds several opinions and their evidence. Splitting it into propositions («عند الحنابلة: ينقض»، «عند الجمهور: لا ينقض»، «دليلهم: حديث جابر بن سمرة») lets a question match the exact opinion, then returns the whole مسألة.

### Our rules

1. **LLM-written summaries and propositions are search keys only**, like HyDE: never shown, never cited. The answer quotes only the stored full passage.
2. **They are made once, at indexing time** (GitHub Actions), not per question, so they cost nothing at answer time. But running an LLM over thousands of pages costs credits; the free NVIDIA tier may not cover a large library.
3. **A wrong proposition misroutes search** (e.g. it attributes a view to the wrong madhhab). Because they're generated offline, they can be spot-checked, and the evaluation catches the damage.

### A free option with no generated text

Classical books already carry their own short forms: **the book's headings** (كتاب › باب › فصل › مسألة, marked in OpenITI) and the مسألة's opening line («مسألة: قال: …»). Indexing these as the search key costs no LLM call and adds no generated text. Test it first.

**Experiments:** row 8a book headings as the search key, 8b LLM summaries, 8c LLM propositions. All three return the same full parent passage.

## Indexing: RAPTOR, hierarchical indexing (2 Dec 2026)

Paper: Sarthi et al., "RAPTOR: Recursive Abstractive Processing for Tree-Organized Retrieval" (2024). Course chapter 13.

**Problem:** normal retrieval returns the top *k* chunks (say 3). A **detail question** («هل ينقض أكل لحم الإبل الوضوء؟») fits in one chunk. An **overview question** («ما نواقض الوضوء عند الحنابلة؟») needs information spread over many chunks, more than *k*.

**RAPTOR's answer:**

1. Embed all chunks (the leaves).
2. Cluster similar chunks.
3. Have an LLM summarise each cluster.
4. Repeat on the summaries (cluster, summarise) until one top summary or a level limit.
5. Index **every level together** in one vector store ("collapsed tree").

Detail questions then match leaf chunks; overview questions match the higher summaries. The search covers every level of abstraction.

### Fit for fiqh

**The books are already a tree, written by their authors.** كتاب › باب › فصل › مسألة is a hierarchy made by the scholar, not by clustering. So we can get RAPTOR's benefit without generated summaries:

- **Overview question → whole باب.** If the question matches a باب heading (e.g. «باب ما ينقض الوضوء»), return the مسائل under it, ranked by similarity, instead of only the top *k*.
- **The opening of a باب** often lists its مسائل already (e.g. «ونواقض الوضوء ثمانية…»). That is a real, citable, scholar-written summary.

**Matn and sharh are a human-written summary layer.** Each madhhab has a concise **متن** that states the rulings briefly, and a **شرح** that gives detail and evidence. For example, Hanbali: زاد المستقنع (matn) → الروض المربع (sharh). The matn answers overview questions with quotable text, and the sharh answers detail questions. IslamHouse has a category for these (متون الفقه 729179), and OpenITI has many.

**If we ever use RAPTOR's LLM summaries,** same rule as HyDE and multi-representation: they are **search keys only**. A matched summary is expanded to its leaf passages, and only those are shown and quoted. A high-level summary can have dozens of leaves, so take the best few by similarity.

### How it plugs in

- Query construction gets a `level` field: `detail` or `overview`.
- `detail` → current flow (top 5 per madhhab).
- `overview` → match the باب heading or the matn first, then return more passages from that باب (for example up to 10 per madhhab), still per madhhab and still quote-checked.

**Experiments:** row 9a book tree (باب heading → its مسائل), 9b matn + sharh layers, 9c RAPTOR LLM summaries as search keys expanded to leaves. Test with overview questions, not just detail ones.

## Indexing: ColBERT, one embedding per token (2 Dec 2026)

Papers: Khattab & Zaharia, "ColBERT" (2020); "ColBERTv2" (2022). The course uses the RAGatouille library.

**Normal embeddings** squeeze a whole passage into **one vector**. A long passage with several مسائل gets averaged, and details blur.

**ColBERT ("late interaction")** keeps **one vector per token**, for the question and for the passage. Scoring:

1. For **each question token**, find its **maximum** similarity with any passage token (MaxSim).
2. **Sum** those maxima over all question tokens. That sum is the passage's score.

So it's MAX per question token, then SUM. A passage scores high when every part of the question finds a strong match somewhere in it.

```
question: [أكل] [لحم] [الإبل] [ينقض] [الوضوء]
             │     │      │       │       │
           max   max    max     max     max     ← each against all passage tokens
             └─────┴──────┴───────┴───────┘
                         sum = score
```

### Fit for fiqh

- **Good match for our passages.** A مسألة in المغني mixes several opinions and evidence; per-token matching finds the part that answers the question instead of a blurred average.
- **Arabic:** the original ColBERT models are English only. But **BGE-M3, our planned embedding model, has a ColBERT-style multi-vector output built in**, along with its normal dense vector and a sparse (keyword-weight) output. One model gives all three.
- **Normalisation:** as always, only the search copy is normalised (tashkeel, alef forms) before embedding; the stored passage is untouched.

### The cost: storage

One vector per token is large. A 500-token passage at 1,024 dimensions is about 2 MB as float32, against about 4 KB for one dense vector, roughly 500 times more. Across a big library that's expensive on Railway.

**Recommendation: use ColBERT as the reranker, not the index.** Search with dense + BM25 as planned, take the top ~50 candidates per madhhab, and compute BGE-M3 multi-vector MaxSim only for those, on the fly. That gets most of the precision with no extra storage.

### Effect on the Qdrant vs pgvector decision

Qdrant supports multi-vector fields with MaxSim scoring natively; pgvector does not. If we ever store ColBERT vectors in the index, that favours Qdrant. As a reranker only, either store works.

**Experiments:** row 10a BGE-M3 multi-vector as reranker on the top 50; 10b full multi-vector index in Qdrant (measure storage and speed). Compare both with the cross-encoder reranker.

## CRAG: Corrective RAG (2 Dec 2026)

Paper: Yan et al., "Corrective Retrieval Augmented Generation" (2024).

**Idea:** don't trust retrieval blindly. A **grader** checks the retrieved documents *before* generating, and the result picks one of three actions:

| Grade | Paper's action | Note |
|---|---|---|
| **Correct**: at least one document is relevant | Use the relevant ones. "Knowledge refinement": keep only the relevant parts | Generate |
| **Incorrect**: all documents irrelevant | Throw them away and **search elsewhere** (the paper uses web search) | It *does* retrieve again, just from another source |
| **Ambiguous**: unclear | Do both: keep the refined documents *and* add the extra search | Generate from both |

So the answer to "if they're not relevant we won't retrieve?" is the opposite: when everything is irrelevant, CRAG retrieves **again**, from another source. The course's LangGraph version simplifies this: if any document is graded irrelevant, rewrite the query and run a web search.

### Our version

**Never the web.** Every answer must come from our vetted library with exact citations, so web search is out. Our "corrective" step stays inside the library:

| Grade (per madhhab) | Our action |
|---|---|
| Correct | Keep only the relevant passages, then generate |
| Ambiguous or incorrect | **One corrective retry**: rewrite the question (step-back, multi-query or HyDE), search the whole madhhab with no chapter boost, grade again |
| Still nothing | That madhhab shows «لم نجد نصًا في كتب المذهب». Never filled from elsewhere |

**Grade per madhhab, inside each parallel branch.** If the Hanbali search is fine but the Maliki one finds nothing, only the Maliki branch retries. One weak madhhab never holds up or contaminates the others.

**Knowledge refinement is allowed if it stays verbatim.** Choosing the relevant sentences of a passage to quote is fine, as long as each quote is an exact span of the source; the quote check still enforces that. Rewording a passage is not allowed.

### Grading cost

An LLM grading 25 passages per question is 25 small calls, or one call per madhhab with a list. Cheaper first try: use the **reranker score as the grader** (above a threshold = relevant, no LLM call), and call the LLM only for borderline scores. The evaluation sets the threshold.

### Where it sits in the graph

Inside `retrieve`: search → rerank → **grade** → if nothing relevant, **rewrite once and search wider** → return passages (possibly none). Grading happens before generation; the quote check (`verify`) still runs after. In the sketch, `grade` and `rewrite` are placeholders.

**Experiments:** row 11a grading by reranker threshold; 11b LLM grader; 11c no grading (baseline). Measure how often each wrongly drops the right passage, not only how often it removes noise.

## Adaptive RAG: tests inside the flow (2 Dec 2026)

Course chapter 16. Paper: Jeong et al., "Adaptive-RAG: Learning to Adapt Retrieval-Augmented Large Language Models through Question Complexity" (2024). The paper picks a strategy by how complex the question is: no retrieval, one retrieval, or several steps. Our `level: detail | overview` field is the same idea.

### What the course says

Lance ties two ideas together:

1. **Query analysis** at the front: rewrite the question and **route** it (vector store, web search, or "LLM fallback", which answers from the model's own knowledge).
2. **Flow engineering: unit tests inside the inference flow.** He quotes Hamel Husain's blog post on evals: put assertions in places beyond normal unit tests, including **automatic retries during model inference**. If retrieval is bad, correct it; if the generation hallucinates, correct it.

His flow: route → retrieve → **grade documents** (none relevant → web search) → generate → **hallucination grader** (not grounded in the documents → regenerate) → **answer grader** (doesn't address the question → web search) → end.

### How he built the tests

- **Every check is an LLM call with structured output**: a Pydantic model with one field, `binary_score: "yes" | "no"`, passed to `with_structured_output`. That forces a clean yes/no the graph can branch on, with no preamble to parse.
- **Three graders, same shape, different prompt**: document relevance ("is this document relevant to the question?"), hallucination ("is the answer grounded in the documents?"), answer ("does the answer address the question?").
- **He tested each piece alone before wiring the graph**: ran the router on three sample questions (one for web search, one for the vector store, a greeting that should call neither), ran each grader on a sample document and answer, and checked the yes/no came back as expected. Only then did he connect them as nodes and conditional edges.
- **He drew the diagram first**, then made each circle a node function and each diamond a conditional edge.
- **LangSmith tracing** showed every step (which route, each grade) so he could see why a run went where it did.
- He used a small, fast model (Cohere Command R) for routing and grading, since these calls are many and simple.

### Our version

| Course | Ours | Why |
|---|---|---|
| Route: vector store / web search / LLM fallback | Route: fiqh pipeline / out of scope (decline or point to Hadith/Quran) | **No web search and no "answer from the model's knowledge"**: rule #6 exception only with our sources |
| Document grader | CRAG grading per madhhab (previous lesson) | Same |
| Hallucination grader (LLM) | **Two layers.** (1) `verify` in plain code: every quote exact, every claim's madhhab matches its passage's madhhab. (2) LLM grader for the connecting text: does it say only what the quotes say (e.g. not calling a minority رواية "the Hanbali position")? | The code check is exact and free; the LLM covers what code can't judge |
| Answer grader (LLM) | Same: does the answer address the question? If not, show the plain passages | — |
| Retry by web search | Retry by regenerating (max 2 attempts), then show the plain passages | Keeps cost bounded and never leaves the library |

**Always cap the loops** (our `attempts < 2`, plus LangGraph's `recursion_limit`) so a bad question can't spin up endless LLM calls.

### Testing the graders themselves (offline)

The online graders can be wrong too, so each one gets its own small test set, the way Lance tested each piece before wiring it:

- **Document grader:** about 20 (question, passage, expected yes/no) pairs per madhhab, including tricky ones: a passage from the other side of the issue, a passage from a neighbouring chapter.
- **Grounded grader:** answers with a deliberately wrong heading (e.g. claims «ينقض» where the quote says «لا ينقض»); it must say "no".
- **Answer grader:** answers that quote correctly but miss the question.
- **`verify`:** plain pytest unit tests: a quote changed by one letter, a quote with tashkeel removed, a claim with the wrong madhhab label: all must fail.

Run under pytest; each LLM grader must reach an agreed accuracy (for example 90%) before it's trusted in the flow. These sit beside the retrieval evaluation as a fourth layer.

**Experiments:** row 12a code checks only (`verify`); 12b `verify` + LLM grounded grader; 12c + answer grader. Measure how many bad answers each catches and how many good ones it wrongly rejects.

## The future of RAG: "Is RAG really dead?" (2 Dec 2026)

Course chapter 17: a talk by Lance Martin from 2024, when 1M-token context windows were new. The question: if a model can read thousands of pages at once, why retrieve at all?

### His test: multi-needle in a haystack (with Greg Kamradt)

He hid several facts ("needles", e.g. three secret pizza ingredients) at spread-out places in a long context (up to 120k tokens on GPT-4), then asked the model to find them all.

1. **More needles, worse results.** One fact is easy; ten facts were found about 60% of the time.
2. **Reasoning on top is harder** than plain retrieval (e.g. "return the first letter of each").
3. **Facts near the start of a long context get forgotten** more than those near the end, probably from **recency bias**: the model attends more to recent tokens.
4. **Vendor needle tests are too easy:** one fact, no reasoning, and a needle that looks nothing like the background text. **Subtle needles that resemble the background are found less often.**

His conclusion: **"be wary of context stuffing; there are no retrieval guarantees."**

### Neither extreme is best

| | Precise chunk RAG (today) | Stuff everything into context |
|---|---|---|
| Problems | Over-engineering; sensitive to chunk size and *k*; can miss things (lower recall) | Slow; expensive (about $1 per 100k-token GPT-4 call then); **can't audit what was used**; can't control access per user |

**His middle path: document-centric RAG.**

- Retrieve **whole documents**, not tiny chunks, and give the model the full document.
- Use **multi-representation indexing** (search a summary, return the full document) or the **parent document retriever** (search small chunks, return the parent).
- Use **RAPTOR** for questions that span many documents; long-context embedding models help embed full documents.
- **Still needed with long context:** query analysis, routing, query construction. You still don't dump a whole database into the prompt.
- **From single-shot to cyclic flows:** grade documents, check hallucinations, check the answer, retry (Self-RAG, CRAG), using **fast, cheap models for the grading** and **capping the loops** to control latency.
- "Reasoning before retrieval and after retrieval."

### What it means for the fiqh assistant

- **Our design is already the middle path he recommends.** The parent مسألة passage is our "document"; headings or propositions are the search keys (multi-representation); the book tree and matn/sharh cover RAPTOR's role; the graph has grading and checks with capped retries.
- **Context stuffing can't meet our rule.** Our exception to rule #6 requires every claim to be cited to an exact passage, which needs to know exactly which passages the model saw. "Can't audit retrieval" rules out stuffing whole books.
- **Fiqh is the hard case from his test.** Our "needles" (one madhhab's opinion on one issue) look almost exactly like the "haystack" (other opinions on the same issue, in the same style). That's the subtle-needle case where long context does worst. Also, forgetting the start of the context could silently drop the first madhhab: another reason for the per-madhhab fan-out in code.
- **Cost:** with a free or cheap model, smaller contexts are also faster and cheaper.
- **Still worth testing, because contexts are much bigger and cheaper now than in 2024:** retrieve a whole **باب** per madhhab (roughly 10–30k tokens each) instead of top-5 مسائل, then quote-check as usual. If it reaches the same recall with simpler code, it's a valid middle option.

**Experiments:** row 13, باب-level documents in context (whole باب per madhhab) vs مسألة passages (row 0), with the same quote check and graders.

## Applying the course: stopping the model inventing (2 Dec 2026)

In step 5b the model was asked to point at sentences, and it got some numbers wrong. Two causes, checked on real cases: (1) sentence numbers restarted at <1> in each passage, and the model ran past the end of one passage into the next (its numbers 13–15 for a 12-sentence passage were exactly the right sentences of the next one); (2) it invented numbers that exist nowhere (271 when there were 189 sentences). The model is small (30B, about 3B active), and long numbered lists are hard for it. Fix 1 (one numbering across all passages) removed every wrong number.

What the course offers against the rest:

| Course idea | How it stops inventing | Fit |
|---|---|---|
| **Re-ranking** (the retrieval lessons; RAG-Fusion's merge is the simple version) | A reranker reads question + text and returns a score. It generates nothing, so it cannot invent. Use it to pick the best sentence windows before the model sees anything | Built in step 5c, but NVIDIA's free tier retired every rerank model, so windows are scored with the same hybrid method as passages (embedding + BM25, merged with RRF): right window in the top 8 for 19/20 |
| **Multi-representation / small chunks** (chapter 12) | Search small units (sentences or propositions), show the parent for context. Fewer, shorter items to choose from | Same idea as row 15, done at index time instead |
| **ColBERT** (chapter 14) | Token-level matching shows *which part* of a passage matched, so sentences can be picked by code | Heavy storage; a reranker gives most of the gain more cheaply |
| **CRAG grading** (chapter 15) | Ask the model yes/no per candidate instead of asking it for numbers. A yes/no cannot be invented | Row 16; it is also the grader of step 5c |
| **Adaptive RAG checks** (chapter 16) | Check the output in the flow and retry or fall back | Already done: the quote check drops every invalid pointer |

Not from the course: constrained decoding (a schema that only allows the valid numbers). NVIDIA rejects the field LangChain uses for it (`guided_json`), so it is not available on this model.

## Evaluating graders and judges: best practices (3 Dec 2026)

Found while making the 5d grader meet the developer's rule (keep every right quote, remove every wrong one):

- **Ground truth from one domain expert**, binary PASS/FAIL plus a short critique ("critique shadowing", Hamel Husain). One expert keeps labels consistent; 30 expert labels beat 300 non-expert ones. A proxy label (e.g. "on a confirmed page") misleads in both directions.
- **A judge is a classifier**: report precision and recall per class and the confusion matrix, never plain accuracy (a judge that always says PASS scores 95% when errors are 5%). Pick the trade-off by the cost of each error. Check it gives the same answer when run again.
- **What improves a judge**: reasoning (measured on the developer's 64 labels with a general prompt: thinking on keeps 94% of right quotes and removes 69% of wrong ones, against 75% / 54% with thinking off; a bigger model without thinking does worse at removing wrong quotes, 46%); self-consistency voting (best-supported for relevance); few-shot examples from the expert's critiques (mainly consistency). Always re-measure on the labelled set: judges share mistakes.
- **A weak grader is worse than none** (CRAG reproductions; our first run: 17/20 → 3/20).
- **Contextual compression**: keep only the sentences of a retrieved text that answer, instead of keeping or dropping the whole text.
- **Query rewriting**: keep the original question as the anchor, add rewrites beside it and merge with RRF; rewrites drive retrieval only; freeze key terms; watch for drift.

## Lesson: a cache can hide a judge's (or pipeline's) instability (3 Dec 2026)

The judge best practice says to check that it gives the same answer when run again. A disk cache defeats that check: a rerun with the same prompt returns the stored reply, so it always "agrees". Seen today: the first held-out run kept 107 quotes; every cached run since keeps 112 (five sections differ), and the prompts differed between two back-to-back runs of the same code (cause not found). So: **a cached rerun proves nothing about repeatability.** To measure stability, run with the cache bypassed (a fresh namespace) and compare, and report which run a number comes from.

## Showing a quote that stands on its own: sentence-window and parent context (3 Dec 2026)

- **Small-to-big** has two halves: match on a small unit, then *show* it with enough context. We had the first half (windows inside passages) but not the second, so about a third of shown quotes could not be read alone (held-out: 38 of 112).
- **Sentence-window retrieval:** show the matched unit with its neighbouring sentences (±1 to ±3), clipped at section boundaries. **Parent-document retrieval:** show the structural parent (section) of the match. Rule of thumb from practitioners: sentence-window for dense prose, parent-document where the text has natural sections; the published evidence is thin, so measure on your own corpus.
- **Decontextualization and propositions** fix the same problem by rewriting the sentence. That is not available to us for shown text (the source is never altered); it can only make a search copy.
- **Two different causes look the same to a reader:** a boundary rule that is wrong for the source (a line break in the middle of a sentence) and a correct boundary whose sentence leans on its neighbour (a reply, a pronoun, «رواه البخاري»). The first is fixed in the sentence rule per source; the second needs context.

## Lesson: anchor ground truth on the answer's text, not on chunk ids or pages (3 Dec 2026)

After re-cutting passages, held-out recall "dropped" from 83% to 81%. It had not: the expected answers were stored as the start page of the old passages, and 12 of 143 passages had moved. Scored by the words the labellers quoted as the answer, old and new were identical (78%). A chunk-level label is only valid for the chunking it was made on; a text-level label (the answering span) survives any re-chunking, and is also stricter and more honest.

## Lesson: one job per model call; read the raw replies before blaming the code (3 Dec 2026)

- The span extractor asked one call to judge several passages **and** choose where each quote starts and ends. On the same 64 labelled quotes it kept 71% of the right ones; the plain yes/no grader kept 94%.
- Before changing anything, the saved replies were read from the cache (no API): every range the model returned was valid, so the code had thrown nothing away. The loss was the model's judgement.
- What to take from it: split a hard step into simple ones (yes/no for "is this right", code for "how much to show"), and keep what code can do out of the model.

## Lesson: reviewing only the disagreements flatters the model (3 Dec 2026)

- After the developer judged the 12 quotes where the 550B grader and the Opus readers disagreed (siding with 550B every time), the held-out score became 100% / 100%. Part of that is by construction: quotes where both were wrong together were never looked at.
- A fair check needs labels made without seeing the model's answer: a random sample of the agreements, or fresh questions labelled before the run.
- Also: a review button must say what it judges («the quote answers» vs «the grader is right»); an ambiguous button cost a round of confusion.

## Checking a cited summary: best practice (3 Dec 2026)

- **Write from quotes, not from memory:** attribute first, then generate (https://arxiv.org/abs/2403.17104); extract quotes, then write (FRONT, https://arxiv.org/abs/2408.04568); Anthropic: pull quotes first, back each claim with one, delete claims without one (https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations).
- **Cite per sentence:** ALCE (https://arxiv.org/abs/2305.14627), LongCite (https://arxiv.org/abs/2409.02897), Anthropic Citations API.
- **Check per sentence:** AIS, "attributable to identified sources" (https://arxiv.org/abs/2112.12870); ALCE recall (cited quotes together support the sentence) and precision (each citation needed). Partial support is the classic false pass (https://arxiv.org/abs/2406.15264). AttributionBench: even fine-tuned checkers about 80% F1 (https://arxiv.org/abs/2402.15089).
- **Arabic:** no checker tested on classical Arabic; multilingual NLI exists (mDeBERTa XNLI) but is MSA; Arabic hallucination detection is "challenging" (best AUC about 0.77). Measure on our own labels.
- **Calibrate the checker like the grader:** binary labels with reasons, about 100 per failure mode, train/dev/test, true-pass and true-fail rates separately, test once (https://hamel.dev/blog/posts/llm-judge/).
- **What a per-sentence check misses:** an omitted view (GPT-4 covered under 40% of diverging viewpoints, https://arxiv.org/abs/2309.09369); code must check coverage.

## Prior art: NotebookLM vs our design (2 Dec 2026)

Google hasn't published how NotebookLM works inside. Known from the product: it runs on Gemini (a very long-context model), answers only from the sources the user adds to a notebook (tens of sources per notebook), and shows inline citations that jump to the source passage. Whether it retrieves chunks, puts whole sources into the context, or mixes both is not public; with notebook-sized inputs and a long-context model, much of it can fit in context.

| | NotebookLM | Our fiqh assistant |
|---|---|---|
| Sources | A few dozen files the user uploads | A fixed, vetted library that may reach tens of thousands of books |
| Fits in context? | Often, mostly | Never: retrieval is required (future-of-RAG lesson) |
| Citations | Model-produced pointers to passages; usually right, not guaranteed | Enforced: every quote checked word for word against the passage before it's shown |
| Structure of the answer | Free-form | Fixed: every madhhab always, in code; fatwas; scholars' views |
| Who pays | Google | Us, so calls and tokens are budgeted |

Same idea ("answer only from these sources, and show where"), different scale and a much stricter citation rule. Our design is closer to a document-centric RAG system with checks than to "put everything in the context".

## Embedding models: what must match and what is free to choose (4 Dec 2026)

**The developer's question:** when we embed the books with one model, must the grader and the ranker in later steps use the same embedding model, or can they use another?

**Rule:** only things that are **compared as vectors** must come from the same embedding model. A vector is a list of numbers (2,048 for `nemotron-3.5-embed-1b`) in that model's own "space"; vectors from two models cannot be compared, and often do not even have the same length (BGE-M3: 1,024).

| Part of the pipeline | Uses vectors? | Must match the library's embedding model? |
|---|---|---|
| Search: the question vs the passages in Qdrant | yes | **yes**: the question is embedded with the same model as the passages |
| Window ranking (rerank mode): the question vs each sentence window | yes | **yes**, and it does automatically: both are embedded at question time with the configured model |
| BM25 keyword search | no (words) | no |
| Window picker (chat model reads the 8 numbered windows as text) | no | **no**: any chat model |
| Grader (chat model reads the question and the quote as text) | no | **no**: any chat model |
| A reranker / cross-encoder, if added (reads question + passage text together) | no | **no** |

**What it means for us:**
- Step 6 can swap the grader and the picker freely (paid Nemotron 550B, gpt-oss, Haiku 5.5…); the library vectors built with the free NVIDIA model stay valid for all of them.
- Changing the **embedding** model later means embedding the whole library again with the new one (one batch job; about $0.45–$7 for the library on the hosted options in notes §3.6.1, free when self-hosted). Questions and windows switch with it, since they are embedded at question time.
- Production can keep the same vectors by self-hosting the same model: `nemotron-3.5-embed-1b`'s weights are open (OpenMDW-1.1, commercial use allowed).

**Measured the same day:** how passages are grouped into requests does not change their vectors. Two passages embedded inside a batch and again alone gave identical vectors, bit for bit (build log, "Embedding: split a refused batch in halves"). So splitting refused batches, or any batch size, is safe.

## When the library grows, the labels must grow with it (4 Dec 2026)

Retrieval metrics count only labelled passages as relevant. Our labels were made on one book per madhhab; the library has five. Searched across all five, two thirds of the top 5 came from books nobody had labelled, so hit rate fell from 95% to 65% on dev without the search getting much worse: limited to the labelled book, it was 90%. This is the known "unjudged documents" problem of test collections: a measure built on incomplete judgements treats every unjudged result as wrong, and the bias grows as the collection grows (Buckley and Voorhees, "Retrieval evaluation with incomplete information", SIGIR 2004). Two habits follow: when the corpus changes, measure like for like (the old scope inside the new index) next to the whole, so the two causes stay apart; and label the new sources before trusting the whole-corpus number.

Measured the same day: once the 16 books were labelled (pooled, Opus readers), the same library search scored 100% hit rate @5 on dev and held-out, against 65% and 79% with the old labels. One more effect to know: when each question has many right passages (here about 10 per madhhab), recall@5 cannot pass about half, so recall is only comparable between label sets with similar numbers of answers; hit rate, precision and MRR stay comparable.

## A window should not stop at an artificial edge (5 Dec 2026)

We cut books into passages for search, but a passage edge is ours, not the author's. Sentence-window context that stops at that edge left over half our quotes with no context sentence on one side. The community's answer (Elastic's surrounding chunks, LlamaIndex prev/next, dsRAG's segment extraction) is to expand by position into the neighbouring chunk, but only inside the author's own unit (chapter or section), once per chunk, with a cap. The general lesson: a chunk is a search convenience; what you show should follow the source's structure, not the chunker's.

## A line break is not always a paragraph (5 Dec 2026)

Digitised books carry their printed layout: in some editions a new line is a new paragraph, in others it is just where the printed line ended, and in commentaries a page holds the base text on top and the commentary below. Reading every line break the same way cut sentences in the middle. Providers handle this either by ignoring sentences (fixed chunks with overlap, OpenAI) or by following the layout (Google's layout parser); Anthropic's citations leave the unit to you. For exact quotes, the layout must be read per source and measured, not assumed.

## Measure a source's conventions with code, not by hand (5 Dec 2026)

A setting typed by hand for one book is only as good as the sample it was measured on: المجموع's «:» rule was measured on two chapters (colons 13 to 1) and then reused for the whole book (0.7 to 1), silently wrong for 90% of it. The fix is not a better number but a different place for it: shared code measures every source's conventions from its own text whenever it is built, so a new book, PDF or transcript is handled by the same code, and a wrong guess cannot survive a rebuild. Thresholds for such measurements come from the spread of real sources (here a clear gap between structural marks, 86–94% at line starts, and ordinary punctuation, at most 76%), never from evaluation scores.


## A cheap proxy can undercount; judge the real target blind (5 Dec 2026)

To test a sentence-boundary model without labels, we hid the punctuation of well-punctuated books and scored the model against the hidden full stops: precision 32%. That looked weak, but the ruler was wrong in two ways: the model's notion of a sentence is shorter than ours (it also ends at clause pauses), and the books themselves leave out full stops, so every correct cut there counted as an error. The decisive test was blind reading of the real use: cuts from both systems, on the text that actually needs them, shown without saying which system made each, and the rule for "better" written down before any verdict was read. There the model cut mid-phrase 6% of the time against 37% for the old line-break rule. Lesson: a label-free proxy is a quick screen, not a verdict; when it disagrees with intuition, judge the real target, blind, with agreement measured.

## Look at the odd number before trusting a distribution (5 Dec 2026)

When the library's unit lengths were measured to set the context cap, one book's median unit was 1 character. It was not a bug in the cutting: the print uses rows of dots as separator lines, and each dot is a unit. A percentile over "units" quietly mixed sentences with punctuation-only fragments. The fix is a definition, applied to every source (a unit needs a letter to be a sentence), not a filter for that book. And the measurement changed the plan's premise: the cap was meant for 1,000+ character weak units, but once the model breaks long stretches those barely exist, so the cap now only trims the longest ordinary sentences. Re-check a rule's reason after the data it was written for changes.

## Measure the text, not the file; re-check old gates when a new tool arrives (5 Dec 2026)

- **What happened:** choosing batch 3, a copy-quality rule counted full stops in the whole OpenITI file. The file's metadata header has its own punctuation (names, publishers, years), so books with no punctuation at all in their text passed (خبايا الزوايا: 36 full stops in the header, 0 in the book). Then the punctuation floor itself turned out to be a leftover: it was set in batch 1, before the sentence-break model existed, and it left out important books (مختصر القدوري, الوسيط) that the model can now cut.
- **Lesson 1:** measure exactly the text the pipeline will use (the same body start the loader uses), never the raw file.
- **Lesson 2:** when the pipeline gains a capability, list the gates that existed because it was missing and re-check each one. A gate kept by habit quietly drops good sources.
- **Lesson 3:** a catalogue's labels are data to check, not facts: one OpenITI entry named Nawawi's منهاج held Shirbini's مغني المحتاج (a book already in the library). Checking each file's own header (author, death year, print number) catches this for every source.

## Metadata, not separate searches: score once, group after (5 Dec 2026)

- **What happened:** every answer searched five times, once per madhhab and once for fatwas, each pass scoring the whole library. The developer asked why the madhhab couldn't just be metadata.
- **The technique:** "search once, group by a field" (Qdrant's group-by, Elasticsearch's collapse, Vespa's grouping). Score every item once, then rank inside each group. With an exact search, the grouped result can be made identical to the filtered one if each group's ranks are counted inside the group before they are merged (RRF uses ranks, so ranks taken over the whole library would change the merge).
- **Lesson 1:** when two code paths must agree, make one call the other (here `search` is `search_groups` with one group), then prove it against a faithful copy of the old code on real data: 170/170 identical, 580 ms → 47 ms.
- **Lesson 2:** a library's tie order is an unstated rule. bm25s orders exact ties its own way; our code now states its own rule (lower row first) and tests it.

## Time one real request before optimising (5 Dec 2026)

- **What happened:** the first timed answer showed where the time goes: summary 160 s, grader 17–21 s per call, and 27 s of window embedding. Part of that 27 s was our own cache lock making five parallel branches wait for each other; each request alone took 2–13 s.
- **Lesson 1:** record per-stage time and tokens with the framework's callbacks (LangChain/LangGraph `BaseCallbackHandler`), on a question that is not in the cache. A cached call shows near-zero time and must not be counted as model time.
- **Lesson 2:** a lock that keeps a cache file safe can quietly turn parallel work into a queue. Lock only the write, not the network call.
- **Lesson 3:** the measured cost (~$0.02 per answer) was half the estimate. Estimates are for choosing what to measure, not for decisions.

## A bigger embedding model is not a better search here (5 Dec 2026)

Qwen3-Embedding-8B (4,096 dims, top of late-2026 multilingual MTEB tables) and BGE-M3 (1,024 dims) were compared with our Nemotron 1B on the same passages and questions. On the held-out set the three are within a few points of each other, and Nemotron is not beaten at the depth the pipeline uses. Two lessons: (1) a public leaderboard score is not our score; only our own labelled questions decide (the same lesson as for the grader). (2) In hybrid search the word search (BM25) finds many of the same pages under every embedding model, so changing the embedding moves the result less than its leaderboard gap suggests. With 47 held-out cells one cell is about 2 points, so small gaps are noise: a real choice between close models needs more labelled questions.

## Make the judge show its words, then check them in code (5 Dec 2026)

When an LLM judge keeps a passage that only names the topic, a stricter instruction is the obvious fix, but it changes the rubric, and here the rubric is the developer's labelling rule. The other fix keeps the rubric and asks for proof: the judge copies the exact words that answer the question, and plain code checks that those words are really in the passage. A topical mention cannot produce answering words, and a copy that is paraphrased or taken from the surrounding text fails the check. Lesson: when a model's judgement can be tied to a span of the source, ask for the span and verify it, as we already do for every quote shown to the reader.

**Outcome (same day):** on dev the idea lost right quotes (18/56, then 34/56 with the quote marked, against 51/56 without it), so it was dropped. Two further lessons: (1) when a check compares a model's copy with one part of what the model was shown, mark that part in the input, or the model cannot know what the check accepts; (2) asking a cheap model for proof makes it more cautious, and here the extra caution cost right answers rather than wrong ones, so a design that sounds stricter still has to be measured on both sides of the bar.


## Loading a vector store: prove every byte, and leave room for the database's own housekeeping (5 Dec 2026)

- **What happened:** the library (276,611 passages) went into a Qdrant server on Railway. The upload itself was quick (about 400 points a second). Two things went wrong. The client silently used port 6333 for an `https://` address, which the host does not serve. After the index build, Qdrant's segment-merge optimizer wanted 1.03 GiB of spare disk on a nearly full 5 GB volume, and the collection turned red while our script kept waiting for green.
- **Best practice followed (Qdrant's bulk-upload guide):** turn HNSW indexing off during the upload (`indexing_threshold: 0`) and build it once at the end; keep vectors, graph and payload on disk when memory is small; load into a new collection and switch with an alias, so the old one stays for rollback.
- **Lesson 1:** a database needs disk for its own maintenance, not only for the data. A merge writes the new segment before the old ones are deleted. Size the volume for data plus the largest merge plus any rollback copy, or tell the optimizer not to merge (`default_segment_number` above the segment count).
- **Lesson 2:** a wait-until-ready loop must stop on the failure state too. Waiting only for success turned a clear error message into three silent hours.
- **Lesson 3:** after a load, compare everything the user will read (each payload's text, byte for byte) with the source files, not just a count. Here: 276,611 of 276,611 equal. Then compare the approximate search with exact search on the server itself (50 of 50 top-10 lists equal).
- **Lesson 4:** before appending rows to a file that other files point into by row number, copy it and `cmp` the old part afterwards: the 245,334 earlier rows were byte-identical, so every cached vector and label still points at the right passage.

## Lesson: a score drop after adding documents can be a label gap, not a loss (6 Dec 2026)

When the library grew from 140 to 250 books, search @5 hit fell from 85–88% to 75–81% and answers on a labelled page from 19/20 to 12/20. Every "miss" cited only the new, unlabelled books. After Opus readers labelled the pooled candidates of batches 3 and 4 (TREC-style pooling, as before), the same runs, from the cache with 0 requests, scored 100% @5 and 20/20 and 47/48. Rule we keep: grow the labels with the collection before reading a drop as a regression, and say plainly that pooled labels only cover what some candidate list reached, so a near-perfect score is an upper bound, not proof nothing better exists.

## Lesson: embedding similarity finds the topic, not the answer (6 Dec 2026)

We trimmed shown quotes by keeping the sentences closest to the question in embedding space. It cut 38% of the text, but lost part of the answer in 14% of right quotes. The lost sentences were short rulings («والمعتمد أن …», «وهذا مذهب مالك …») and quoted evidence (a hadith). Their words are not the question's words, yet they are the answer. Rule we keep: embedding filters are fine for removing clearly different topics. Deciding which sentence answers a question needs a reader: a model or a cross-encoder trained for it. Measure that on labelled answer phrases, never on how much text is cut.

## Lesson: a reranker scoring one sentence at a time misses the same answers as embeddings (7 Dec 2026)

Cross-encoder rerankers read the question and the text together, so we expected them to beat embeddings at picking the answer sentences. Scored one sentence at a time, Qwen3-Reranker-8B kept the whole answer in 64 of 74 held-out quotes, the same as embeddings. Nemotron's probabilities never reached its own yes/no line. A short ruling or a quoted hadith means little out of its context. The chat model, reading the whole numbered quote, did best (70 of 74), at several seconds per call. Rule we keep: judge a sentence inside its passage, not alone. When no method reaches 100%, prefer a design where a miss costs emphasis, not text (highlight instead of cut).

## Lesson: a second source names the same author differently (9 Dec 2026)

The priority rule matched authors by exact string, which was fine while every book came from OpenITI. Shamela calls the same men «ابن باز» and «ابن عثيمين», so their new books would have lost the priority without any error, and the source sheet would have listed each scholar twice. Entity resolution is a known step when merging sources: match on a stable id, not on the display name. Here the id is Shamela's author id, and the library's books that are copies of Shamela prints already pair that id with our name. So the mapping comes from the data, for every author, and nothing is typed by hand.

## Lesson: a source's category is a filter only where it promises one (21 Dec 2026)

The four madhhab folders of Shamela are Sunni by their names, so batch 1 needed no Sunni check. General categories like
أصول الفقه make no such promise: a quick scan of their cards found a Zaydi usul book. When a pipeline widens its intake, each
guarantee the old intake gave for free has to be checked again and, if lost, written as a rule in code.

## Lesson: «no answer» can be the right answer, so label before fixing search (21 Dec 2026)

A live question came back «لم نجد نصًا صريحًا» and looked like a search failure: the books call cigarettes «الدخان»,
not «السجاير». The search was rebuilt to search the books' words too (multi-query, RAG-Fusion). Only when four
readers judged every candidate did it show that the madhhab books here never rule on smoking and wudu; the explicit
answer is in the fatwas. Two lessons:
- **Pool and label first** (TREC pooling, with a word-pattern run so the labels don't depend on the system under test),
  then judge a fix against the labels.
- **RRF rewards consensus.** Fusing eight lists lifts passages that rank well in all of them (the general chapter),
  not one that ranks 4th in a single list (the specific case). Multi-query widens what is found; picking the specific
  passage out of it is a reranker's job.

### An answer on the edge of the pool comes and goes (21 Dec 2026)

When the right passage is 4th of 5, any small change (the model's search phrasings, a new batch of books) can push
it out, so the same question answers one evening and not the next. Retrieve wide and let the ranker choose narrow:
the search pool (K) is for recall, the window ranker and the grader are for precision. Widening K from 5 to 10 kept
every dev section and gained one held-out section, at the same number of requests, because the model still sees
only the best 8 windows.

### The vectors were on disk: search waited on the disk, not the model (21 Dec 2026)

On the live collection (1.2 M passages, 2,048-dimension vectors stored `on_disk`, no quantization), one section's
meaning search took 5–12 s on a fresh question while its keyword search took 0.2 s, and the five sections ran one
after another (31 s in all from here). Two standard fixes: run the sections' queries at once (threads; they wait on the
server), and keep a compact int8 copy of the vectors in memory (Qdrant scalar quantization, `always_ram`), rescoring
the best candidates with the full vectors. Time each part before guessing: the model calls were never the slow part.

### Parallel branches publish nothing until the last one ends (22 Dec 2026)

LangGraph runs the `Send` branches in one step: the graph's shared state gets every branch's result at once, when the
slowest finishes. To show a branch earlier, the branch itself sends its result through the custom stream
(`get_stream_writer`), the same stream as the progress events. Publish the results in a fixed order (a prefix), not in
the order they finish, or the reader's page jumps as earlier sections arrive late.

### A suspended app cannot tell when an answer is ready (22 Dec 2026)

A long run outlives the reader's attention, and a phone suspends an app within seconds of leaving it, so polling stops.
Only the service knows the moment, so it sends the push, once, from the single place where every run ends. Two traps: an
error that arrives after a suspension says nothing about the connection, so read again before showing it; and a time limit
must be checked after reading the result, or a finished answer is thrown away for being read late.

### Proving that a request comes from the real app (22 Dec 2026)

An id the app makes up proves nothing: anyone can make another. App Attest and Play Integrity have Apple or Google vouch for
the app. Tie the proof to the request (sign the question's exact text), or a captured proof works for any question, and make
it single-use (a growing counter on iOS; Google clears a token decoded twice). Roll out in order: accept both, ship the new
app, then refuse the old id. Security starts only at the last step.

### A preview of a ruling must be a whole sentence (22 Dec 2026)

Cutting a text to fit a notification is harmless for a chat message and not for a ruling: the cut part may hold «إلا» or the
condition. So the push adds whole checked sentences until the space is used, labels them, and falls back to fixed text.

### A cache is also stored user data (22 Dec 2026)

A cache is built to save money, so nobody thinks of it as personal data. But a cached model result can repeat what the reader
asked. Give every store an end date when it is created, and write the privacy policy from what the code keeps, not from memory.
