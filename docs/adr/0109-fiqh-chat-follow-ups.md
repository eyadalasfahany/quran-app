# ADR 0109 — Fiqh chat: follow-up conversations

| | |
|---|---|
| **Date** | 6 Dec 2026 |
| **Status** | Proposed (developer decisions recorded; open choices in the plan) |
| **Builds on** | ADR 0106 (dev preview), ADR 0107 (production), ADR 0108 (limits) |
| **Plan** | `docs/plans/fiqh-chat.md` |

## Context

The fiqh screen currently handles one question per session and clears on reload. The developer approved (6 Dec 2026) a persistent chat screen: turns stack top-to-bottom, the conversation is saved in `user.db`, and the user can ask follow-up questions. Every quote is still retrieved fresh and checked letter for letter. History must never become a source of quotes.

The chat screen exists in memory (`useFiqhChat.ts`, `FiqhTurn.tsx`, `FiqhComposer.tsx`, `FiqhEmptyChat.tsx`, `FiqhAskScreen.tsx`). What remains: the condenser and the scope check (spike engine), the Laravel `history` and `out_of_scope` fields, the user.db tables, and wiring history into the hook.

## Decision 1 — Query condensation (standalone-question rewriting)

**Accepted.** When a follow-up is submitted with prior turns, an LLM rewrites it into a standalone Arabic question before retrieval. Example: «وماذا لو كان مسافرًا؟» + prior «ما حكم الوضوء؟» → «ما حكم وضوء المسافر؟».

**Rationale:** The technique is established by CANARD ([doi.org/10.18653/v1/d19-1605](https://doi.org/10.18653/v1/d19-1605)), QReCC ([github.com/apple/ml-qrecc](https://github.com/apple/ml-qrecc)), and the LlamaIndex `CondenseQuestionChatEngine` implementation ([github.com/run-llama/llama_index — condense_question.py](https://github.com/run-llama/llama_index/blob/main/llama-index-core/llama_index/core/chat_engine/condense_question.py)). Without condensation, vector search for Arabic fragments with implicit pronouns (هو/هي/ذلك) fails because the embedding is computed without context. Condensation is also better than passing the full conversation to the retriever (which inflates embeddings and dilutes intent).

**What the condensed question does:** confirmed by the LlamaIndex source above — the condensed question is passed to the full query engine: `query_engine.query(condensed_question)`. It therefore drives **retrieval, picker, grader, and summary**. Sending the original fragment (e.g. «وماذا لو كان مسافرًا؟») to the picker would be wrong; the picker cannot judge relevance from a context-dependent fragment.

**Display and storage:** The user's original words appear in the question bubble and are stored in `fiqh_turns.question`. The condensed question is never shown to the user unless the developer approves a debug display (see open question in plan).

**Cost:** one extra LLM call per follow-up turn ≈ $0.000012 (DeepSeek Flash, thinking off) — negligible. Result is disk-cached.

**First turn:** history is empty → condense node is not added to the graph → zero extra API calls.

**References:** LangGraph multi-turn memory: [docs.langchain.com/oss/python/langgraph/add-memory](https://docs.langchain.com/oss/python/langgraph/add-memory). Prior work on query rewriting for CQA: Voskarides et al., WSDM 2021: [doi.org/10.1145/3437963.3441748](https://doi.org/10.1145/3437963.3441748).

## Decision 2 — History cap: last 3 prior questions, 500 chars each

**Accepted.** At most 3 prior turns are sent to the condenser.

| Constraint | Value | Rationale |
|---|---|---|
| Max history items | 3 | CANARD / QReCC data: Arabic pronoun chains rarely exceed 2–3 turns back |
| Max chars per item | **500** | Must equal `QUESTION_MAX = 500` in `useFiqhQuestion.ts` (confirmed: line 15) and `MAX_QUESTION = 500` in `fiqh_handler.py`; any question that was accepted must also be accepted as history |
| Max total history chars | 1,500 | 3 × 500; body estimate: 500 + 1,500 + overhead ≈ 2,500 bytes, well within `MAX_BODY = 16384` |

History items contain only `{question}` — no answer, no run id.

## Decision 3 — `POST /ask` body: additive optional `history` field

**Accepted.** The existing endpoint gains an optional `history` array. When absent, behaviour is unchanged (backward compatible).

Validation (Python and Laravel, independently):
- `history` is optional.
- If present: array, 1–3 items, each `{question: str}`, `1 ≤ len(trim) ≤ 500`.
- Fail `422 {"error": "invalid_history"}` on shape violation.

## Decision 4 — Persistent conversation in user.db; local-only; no sync

**Accepted.** Two new tables: `fiqh_conversation` (at most one row) and `fiqh_turns` (one row per turn). No sync columns, no outbox, local-only (ADR 0027). One conversation at a time; no list of past chats.

Migration: generated with `npm run db:generate:user` (the next after `0007_hadith_personal.sql`).

**On «محادثة جديدة»:** delete both tables' rows in one transaction.

Supersedes ADR 0106 comment in `useFiqhQuestion.ts` ("question text stays in memory only"); see the spec/ADR conflicts section of `docs/plans/fiqh-chat.md`.

## Decision 5 — Each turn counts as 1 question (unchanged)

**Accepted.** A follow-up is not exempt from the daily limit (ADR 0108). The condenser is paid by the API, not by the user's device quota.

## Decision 6 — History is never a source of quotes

**Accepted.** History reaches only the condenser LLM. It never reaches retrieval passages, the picker prompt, the grader, or the quote-verification step. This is enforced architecturally: the condenser outputs a `condensed_question` string; the branch subgraphs never receive the history array.

## Decision 7 — Failed and limited turns (pending developer choice)

**Open decision — developer must choose:**

**Proposal A (recommended):** Save failed and limited turns in `fiqh_turns` with `status = 'failed'` or `'limit'` and `answerPayload = null`. After a restart the conversation shows the error inline under its question, matching the approved frames. Never send these turns as history to the engine (the `getHistory(n)` repository function filters by `status = 'done'`).

**Proposal B:** Do not save failed or limited turns. The conversation restores only completed turns after a restart; errors are visible only until the app closes. Simpler schema (no `status` or `errorKind` column needed for failed turns).

Default schema above includes the `status` column to support Proposal A. If the developer chooses Proposal B, `status` becomes an enum with only `'done'` and the `errorKind` column is removed.

## Decision 8 — Scope check: an LLM decides, and replies to off-topic questions

**Developer decision (6 Dec 2026):** «we can hand it to an llm that quickly decides it's a fiqh or not and if not he replies.»

- **One guarded LLM call (`core/scope_check.py`).** It runs after the condenser (on the condensed question) and before search. It returns `is_fiqh` and a short `reply`.
- **When unsure, the question is treated as fiqh.** A model error also runs the pipeline.
- **Reply rules:** short; no ruling, no verse or hadith, no religious claim, no answer to the off-topic question itself.
- **Code check:** at most 300 characters, no ﴿ ﴾, no «», no digits. A failed check sends `reply: null`, and the app shows a fixed i18n line.
- **The app labels the reply «رد آلي».** It is not religious content. This guarded reply sits next to the non-negotiable #6 exception, under the same rule: no religious claim from a model without a checked quote.
- **What is out of scope (developer, 6 Dec 2026):** «if it's a non-Islamic topic … he replies with what he can only do, he doesn't answer any other type of question». The tab answers fiqh questions only: anything else, an Islamic topic that is not a fiqh question included, gets the reply saying what the tab can do, and nothing more.
- **Run payload (developer, 6 Dec 2026: open question 7, the plan's proposal):** `status: "done"`, `answer: null`, `out_of_scope: {"reply": string | null}`; `out_of_scope` is `null` on every other run.
- **Switch and gate:** behind `FIQH_SCOPE_CHECK` (default off). It turns on only when a developer-labelled set and the held-out set both show 100% of fiqh questions kept. Never tuned on the held-out set.
- **Why:** today an off-topic question runs the whole pipeline in four branches and ends with the nearest, misleading passages.

**Switched on (developer, 6 Dec 2026, after «who created you» ran the whole pipeline in production):** one scope run
(DeepSeek V4 Flash, thinking off): fiqh kept **17/17** (all `evalset.json` and `heldout.json` questions), off-topic caught
**12/12** (identity, greetings, general knowledge, gibberish, requests; Arabic and English), 29 requests. `FIQH_SCOPE_CHECK=true`
on `fiqh-agent`. The app shows the reply in a «رد آلي» card (frame `FiqhOutOfScope`), or the fixed line when the reply failed
its code check. Gap: a larger off-topic set (borderline Islamic non-fiqh topics) is still to be labelled.

## Decision 9 — An off-topic question counts against the daily limit

**Developer decision (6 Dec 2026).** An out-of-scope question uses one of the device's daily questions, like any question (ADR 0108). Laravel counts at submit, so nothing changes there.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| Pass full conversation (questions + answers) to retrieval prompt | Answers dilute embedding intent; size grows unboundedly; history must never become a source of quotes (non-negotiable) |
| Use LangGraph checkpointer for history | Checkpointer lives in the Python spike process (in-memory); app restarts lose state. History must be durable on the device (Decision 4). App owns the history slice it sends. |
| Pass only the latest question (no condensation) | Context-dependent Arabic fragments fail in vector search and in the picker. |
| `CondensePlusContextChatEngine` pattern | Builds context from retrieved nodes and generates a response directly, bypassing the picker and grader. We need the full picker → grader → verify → summarise pipeline unchanged. `CondenseQuestionChatEngine` pattern is correct. |
| Cap history at 300 chars per item | A question that passed the 500-char gate would be silently truncated as history. Caps must be equal. |

## Consequences

- `POST /ask` body changes (additive; backward compat).
- `openapi.json` and `src/schema.d.ts` regenerated in Step 7 (history in the body, `out_of_scope` in the run).
- `fiqh_conversation` and `fiqh_turns` added to `user.db`; no server-side change to the user data model.
- `useFiqhQuestion.ts` comment "question text stays in memory only" removed.
- `useFiqhChat.ts` gains persistence; `useFiqhQuestion.ts` gains optional `history` parameter. One new component for the out-of-scope reply (Step 11, after its frame is approved); no new screen, no second hook.
- One new condenser LLM call per follow-up turn (first turn: zero).
- Evaluation (Step 3) required before follow-up support ships publicly.
- One scope-check call per question when `FIQH_SCOPE_CHECK` is on; an off-topic question skips the whole search.
- Scope evaluation (Step 5) required before the switch is turned on.
