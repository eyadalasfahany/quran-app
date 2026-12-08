# ADR 0114 — Fiqh answers: fast and detailed modes, a source filter, and one intent call

| | |
|---|---|
| **Date** | 8 Dec 2026 |
| **Status** | **Proposed**. Every decision below was given by the developer on 8 Dec 2026, one at a time. The frames are drawn and wait for his approval |
| **Builds on** | ADR 0106 (dev preview), ADR 0107 (production), ADR 0109 (follow-ups), ADR 0110 (focus, summary last), ADR 0113 (quote links), ADR 0087 (design flow) |
| **Plan** | `docs/plans/fiqh-answer-modes.md` |

## Context

A detailed answer searches all four madhhabs and the fatwas, picks, grades and finds the dalil in every branch, then writes and judges the summary. The run on 6 Dec 2026 took 71 s and 16 requests. The developer wants a fast path for people who want a quick answer, and the detailed path for people who want every madhhab. He also wants the user to choose which sources are searched.

Today the scope check and the condenser are two calls one after the other (ADR 0109). The condenser is told to leave an unrelated follow-up unchanged, but nothing in code makes sure of it, so an earlier subject can be mixed into a new one.

## Decision (proposed)

1. **Two modes, chosen per conversation.** A menu button at the top of a new chat, like Claude's model picker and not a tab bar, offers «سريع» and «مفصّل». The mode is saved on the conversation in `user.db`. The last mode used is the default for the next new chat.
2. **«عرض الإجابة المفصّلة» under every fast answer.** It runs the same question in detailed mode. The search and embeddings are cached, so the second run does not search twice.
3. **Detailed mode is today's pipeline, plus a source filter.**
   - A sheet lists the sources by madhhab, then the books of each madhhab, then the fatwa sources by mufti. It has a search field.
   - **All four madhhabs and every source are selected by default.** The user may untick some.
   - This is a recorded exception to the spike's rule of 2 Dec 2026 «always all four». The answer says when the search was limited («بحثنا في المصادر التي اخترتها …»).
   - When nothing is found, the answer says so («لم نجد نصًا في المصادر التي اخترتها») with «ابحث في كل المصادر».
   - In code the filter is a Qdrant payload filter on fields the passages already carry (`madhhab`, `source_type`, `book`, `author`). A madhhab that is not selected gets no branch.
4. **Fast mode is a subset of the same graph, not a copy.**
   - `core/graph_factory.py` builds the graph for the request's `mode` from the existing node classes: intent → search → rerank → pick → quote and dalil check → summary and judge.
   - There is no branch per madhhab and no condense or focus node. It makes about 4 model calls instead of 16.
   - Only two pieces are new: a search across all sources filtered on the dalil flag, and the picker taking that one passage list.
5. **Fast mode shows only passages that carry a dalil.**
   - At build time code marks each passage that has a sign of a dalil (`DALIL_SIGNS`, the same signs the dalil filter uses today) with a payload flag. No model pass runs over the library, and no dalil sentence is stored ahead of time (developer, 8 Dec 2026).
   - At question time the picker confirms the dalil and copies it, and code checks the copy letter for letter, as it does today.
   - The dalil always comes from inside a scholar's passage. The agent never searches the Quran or the hadith collections itself (developer, 8 Dec 2026).
6. **Fast mode's summary is written by the model.** Every sentence cites checked quotes and code checks the citations. The judge then checks it. The summary judge gap stays open: no judge has yet caught every unsupported sentence. It must be measured on the fast pipeline, where the judge sees far fewer passages, before it is closed. Each sentence names its source («في كتاب كذا (حنبلي): …») and never states a ruling on its own. A fixed line says «هذه أقرب النصوص إلى سؤالك، وليست عرضًا لأقوال المذاهب كلها».
7. **One intent call on every question, in both modes.** It replaces the scope check and the condenser, so it is one call where there were two. With the question and the user's earlier questions it returns:
   - `is_fiqh`: as the scope check does today. A question that is not fiqh ends with the out-of-scope reply.
   - `related`: whether the question continues the earlier questions.
   - `standalone_question`: rewritten from the earlier questions **only when `related` is true**. Otherwise code uses the question exactly as typed.
   - `madhhabs` and `sources`: the madhhab(s), or the fatwa source or mufti, the user names.
8. **Unrelated follow-ups do not mix.** The user's earlier questions stay in the conversation and are still given to the intent call, so it can judge whether a question is related. When it is not related, nothing from the earlier turns is used for that question. Earlier answers and passages are never sent, as before (ADR 0109).
9. **A named madhhab or fatwa source narrows the search to it, for that question.**
   - The filter for that question is set to what the user named, and the others are not searched. In detailed mode only that branch runs.
   - The answer says why («حسب المذهب الذي سألت عنه: …»).
   - The user's own filter selection returns for the next question (developer, 8 Dec 2026).
10. **The intent call never chooses the mode** (developer, 8 Dec 2026).

## Open decisions (developer)

1. **Answered (developer, 8 Dec 2026):** a narrowed filter applies to that one question; the user's own selection returns for the next.
2. **Answered (developer, 8 Dec 2026):** frames `FiqhModePicker`, `FiqhSourceFilter`, `FiqhFastAnswer` and `FiqhFilteredEmpty` approved. The narrowed-answer frame is still to approve.
3. Preferred sources in fast mode («مصادر مفضّلة»): a ranking boost that is never a filter. Proposed, not yet decided.
4. Time budget for fast mode, measured p50 and p95 (proposal: under 15 s for the whole answer).

## Conflicts to list, not resolve

- `CLAUDE.md` (spike) says «always all four». Decisions 3 and 9 are exceptions the developer approved on 8 Dec 2026. `CLAUDE.md` should name this ADR when it is accepted.
- ADR 0109 has two calls, scope then condense. Decision 7 merges them. ADR 0109 stays the record of history handling (questions only, at most 3).

## Consequences

- Spike: an intent node and its verdict class, `mode` and `sources` in `FiqhState`, a graph built per mode, a dalil flag in the Qdrant payload (a payload update, no re-embedding), a fast search, and tests for each.
- Laravel: `mode` and `sources` on `POST /fiqh/ask`, validated. Then the OpenAPI export and `schema.d.ts`.
- App: the mode menu, the source sheet, the escalation button, the narrowed-answer note and the empty state. Each component is its own file with its own test. The source list comes from the API. The release is OTA only if no package is added.
- Evaluation before release: the intent call on a labelled set of related and unrelated follow-ups and of named madhhabs. Fast answers on held-out, with blind Opus readers checking whether each quote answers, whether it carries a dalil, and whether the answer is one-sided. Time at p50 and p95. No tuning on held-out.
