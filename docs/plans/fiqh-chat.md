# Fiqh Chat — follow-up conversations plan

Date: 6 Dec 2026 (revised 6 Dec 2026) · ADR: `docs/adr/0109-fiqh-chat-follow-ups.md` · Status: **planning** ·
Builds on ADR 0106 (dev preview), ADR 0107 (production), ADR 0108 (limits).

## Goal

Turn the single-question fiqh screen into a persistent chat.
Every turn still retrieves quotes fresh from our own sources and checks them letter for letter.
History is never a source of quotes. The conversation is saved in `user.db` on the device; the user deletes it with «محادثة جديدة».
A question that is not about fiqh gets a short reply instead of a search (section C, «Scope check»).

---

## Start here (for the agent taking this over)

### Read first, in this order

1. `CLAUDE.md` at the repo root (non-negotiables, frontend rule, delegation rule) and the «Fiqh RAG spike» section in it.
2. `docs/plans/fiqh-agent-onboarding.md` and the «Status and next steps» top of `docs/plans/fiqh-agent-buildlog.md`.
3. `spikes/fiqh-rag/CLAUDE.md`, then `apps/mobile/CLAUDE.md` and `apps/api/CLAUDE.md`.
4. ADR 0106, 0107, 0108 and 0109 (`docs/adr/`), and `docs/plans/fiqh-go-live-tasks.md`.
5. This plan, end to end, before Step 1.

### Rules that bind every step

- **Work one step at a time.** Report each step with files, the command, its real output, and one thing for the developer to check. Then wait for the developer before starting the next.
- **Don't commit or push.** The developer commits on the branch they name (`git branch --show-current`). No `eas update`, no store build, no Railway change that costs money.
- **Delegation:** implementation goes to a `taybah-implementer` subagent with a precise brief. You review every diff yourself against this plan, the spec and the frames, and run the gates yourself. Don't trust a subagent's «gates pass»; paste the real output.
- **API budget (NVIDIA free tier, 40 requests a minute):**
  - Every LLM and embedding call goes through the spike's shared limiter and disk cache.
  - Never run two API-using scripts at the same time.
  - One evaluation run, then report; ask before running again.
- **Never game a score.** No prompt line, threshold, rule or label edit made to pass an evaluation question. Prompts never name a question, topic, book or ruling. Labels change only when the developer confirms.
- **Source text is never altered**, and history is never a source of quotes.
- **Tests:** placeholder strings only (never Quran, hadith or fiqh text in a test).
- **Secrets:** keys live only in `spikes/fiqh-rag/.env` and `apps/api/.env`. Never print them.
- **UI:**
  - Every new state needs an approved frame first (ADR 0087 flow, the «Design source» section of `CLAUDE.md`).
  - Every component gets its own file and a colocated test (render, variants, interaction, RTL, accessibility).
  - Screens only compose components.
  - Visual check: on the booted **iPhone 17 Pro** simulator only (never create a simulator), compared against `python3 packages/design-tokens/scripts/frame-shot.py <FrameId> ~/fiqh-shots/<name>.png`.

### Gates

| Area | Command |
|---|---|
| Spike | `cd spikes/fiqh-rag && uv run ruff check --fix . && uv run ruff format . && uv run pytest -q` |
| API | `cd apps/api && composer qa` |
| Contract | `npm run generate -w @quran/api-contract` (commit `openapi.json` and `src/schema.d.ts`) |
| Mobile | `cd apps/mobile && npm run lint && npx tsc --noEmit && npm test && npx expo-doctor` |
| Frames | `npm run check:html -w @quran/design-tokens`, then `python3 design/screens/scripts/build.py && python3 design/scripts/build_reference.py` |
| user.db migration | `cd apps/mobile && npm run db:generate:user` (drizzle-kit; never hand-write the SQL) |

### Where things stand (6 Dec 2026)

- **Live:**
  - The engine runs on Railway as the `fiqh-agent` service, with Qdrant hybrid search.
  - Laravel serves `/api/v1/fiqh/*` with per-device limits and the spend cap (ADR 0108).
  - `FIQH_AGENT_ENABLED` is **off** in production until the developer turns it on.
- **Approved:** the chat frames (table below).
- **The chat screen is built (in-memory only).** The developer must see it working before Step 9 of this plan starts; see section B, «What already exists».
- **Not built:** follow-ups (the condenser), the scope check, saving the chat in `user.db`, and history in the API.

### Done when

- A follow-up uses earlier questions, and quotes are still retrieved fresh and checked.
- Off-topic questions get a guarded short reply, and they count against the daily limit.
- The conversation survives an app restart until «محادثة جديدة».
- Both evaluations (Step 3 and Step 5) have reported, and the developer accepted them.
- Every gate passes, and every state matches its frame on the simulator.
- The build log, the notes and ADR 0109 are updated the same day as each step.

## Spec sections this plan rests on

| Section | Why |
|---|---|
| §6 (device SQLite) | new tables in `user.db`; local-only, no sync columns (ADR 0027) |
| §11 (user-data sync, v1 local-only) | confirmed: fiqh conversation is not synced |
| §8–9 (API conventions) | `POST /api/v1/fiqh/questions` body gains optional `history`; OpenAPI regenerated |
| §14 (testing) | Jest + Pest tests per step |

## Developer decisions (6 Dec 2026)

1. **Real follow-ups.** «وماذا لو كان مسافرًا؟» builds on the last answer. Every quote is still retrieved fresh and checked letter for letter; the summary rules are unchanged; history must never become a source of quotes.
2. **Saved on device.** The conversation (all completed turns) lives in `user.db` until the user taps «محادثة جديدة». One conversation at a time, no list of past chats.
3. **Notice is a fixed line above the composer.** (Confirmed — implemented in `FiqhComposer.tsx`.)
4. **Off-topic questions: an LLM decides, and replies.** A fast LLM call decides whether the question is about fiqh. If not, the LLM writes a short reply and no search runs (section C, «Scope check»).
5. **An off-topic question counts against the daily limit** like any other question (ADR 0108).

## Approved frames (6 Dec 2026)

All frames live in `screens/frames/fiqh/`. Captions are in `screens/index.html`.

| Frame | What it shows |
|---|---|
| `MainFiqhTab` | The tab bar with the separate fiqh circle (iOS 26.1+: the system bar with 4 tabs; older iOS and Android: the floating bar) |
| `FiqhAsk` | Empty chat: centred intro, composer at the bottom above the bar, notice fixed above the field |
| `FiqhProgress` | Search steps inside the chat; send disabled until the answer finishes |
| `FiqhError` | Error states inside the chat under the question |
| `FiqhLimit` | Daily limit (device card, or the whole-service state); no retry; field disabled until tomorrow |
| `FiqhChatAnswer` | Finished answer; the field below for a follow-up |
| `FiqhFollowUp` | A follow-up: understood with what came before; every quote searched again and checked |
| `FiqhNewChat` | Confirmation sheet before deleting the saved conversation |
| `FiqhChatStreaming` | Sections revealing; summary under review |
| `FiqhCitationSheet` | Quote source bottom sheet over the chat |
| `FiqhChatSummaryDropped` | Summary failed its check, so it is not shown |
| `FiqhChatEmpty` | «لم نجد نصًا» in some sections |
| `FiqhOutOfScope` | **Not drawn yet** (Step 6): the reply to an off-topic question |

---

## A. Research: conversational RAG and follow-up handling

### Primary sources (read and cited)

**LangChain / LangGraph:**
- LangChain `create_history_aware_retriever` (in `langchain-classic`): [reference.langchain.com/python/langchain-classic/chains/history_aware_retriever/create_history_aware_retriever](https://reference.langchain.com/python/langchain-classic/chains/history_aware_retriever/create_history_aware_retriever). Wraps a retriever so that with no history it searches directly; with history it uses a prompt + LLM to rewrite a standalone query, then retrieves. Note: `langchain-classic` reaches end-of-support December 2026; LangGraph is the recommended path.
- LangGraph short-term memory / multi-turn conversations: [docs.langchain.com/oss/python/langgraph/add-memory](https://docs.langchain.com/oss/python/langgraph/add-memory). Compile the graph with a checkpointer (`InMemorySaver`) and pass the same `thread_id`; the graph accumulates messages. For this spike the conversation is managed outside the graph (the app owns the history), so we do not use a checkpointer — we implement the condense node directly.
- LangGraph agentic RAG: [docs.langchain.com/oss/python/langgraph/agentic-rag](https://docs.langchain.com/oss/python/langgraph/agentic-rag). Shows how a rewrite node feeds a retriever tool; the agent decides when to retrieve.

**LlamaIndex:**
- `CondenseQuestionChatEngine` source: [github.com/run-llama/llama_index — condense_question.py](https://github.com/run-llama/llama_index/blob/main/llama-index-core/llama_index/core/chat_engine/condense_question.py). Confirmed: the engine first generates a `condensed_question` from chat history + latest message, then calls `query_engine.query(condensed_question)` — **the condensed question drives the entire pipeline** (retrieval and answer generation), not just retrieval. The original user message is stored in memory for the response log but is not sent to the query engine.
- Difference between `CondenseQuestionChatEngine` and `CondensePlusContextChatEngine`: [github.com/run-llama/llama_index/issues/16098](https://github.com/run-llama/llama_index/issues/16098). The former queries via the query engine with the condensed question; the latter generates a response directly from retrieved context.

**Academic datasets establishing the technique:**
- **CANARD** (Elgohary et al., EMNLP 2019) — 40,527 question-in-context rewrites from QuAC dialogs, designed to train and evaluate coreference and ellipsis resolution: [doi.org/10.18653/v1/d19-1605](https://doi.org/10.18653/v1/d19-1605) · dataset: [sites.google.com/view/qanta/projects/canard](https://sites.google.com/view/qanta/projects/canard).
- **QReCC** (Anantha et al., NAACL 2021) — 14K conversations, 81K Q-A pairs with human query rewrites, 54M-passage retrieval corpus: [github.com/apple/ml-qrecc](https://github.com/apple/ml-qrecc).
- **Question Rewriting for Conversational QA** (Voskarides et al., WSDM 2021) — trained on CANARD and TREC CAsT; decomposes CQA into rewriting + answering: [doi.org/10.1145/3437963.3441748](https://doi.org/10.1145/3437963.3441748).

### The standard technique: standalone-question rewriting (query condensation)

Established by CANARD / QReCC and implemented in LangChain / LlamaIndex: when a conversation has prior turns, an LLM rewrites the follow-up into a self-contained question before any retrieval. Example: «وماذا لو كان مسافرًا؟» + prior question «ما حكم الوضوء؟» → condensed: «ما حكم وضوء المسافر؟».

**The condensed question drives the entire pipeline — retrieval, picker, grader, and summary** — not just retrieval. This is what `CondenseQuestionChatEngine` does (source above): `query_engine.query(condensed_question)`. Sending the original follow-up («وماذا لو كان مسافرًا؟») to the picker would be wrong: the picker cannot judge relevance from a fragment that depends on context.

The original user wording is what the app shows in the question bubble and what is stored in `fiqh_turns.question`. It is never passed to the pipeline.

Key rules (confirmed by LangChain and LlamaIndex implementations):
- If history is empty (first turn), skip the condense step — zero extra API calls.
- The rewrite prompt must say «لا تجب على السؤال، فقط أعد صياغته» — the most common failure is the model answering instead of rewriting (confirmed in LlamaIndex issue #13051).
- Never send prior answers as history — only prior questions, since re-deriving from sources is the guarantee.

### How many turns to include

The CANARD and QReCC datasets show that coreference chains rarely exceed 3–4 turns in natural fiqh dialogue. The LlamaIndex `Memory` default is `token_limit = llm.metadata.context_window − 256`; practical guidance in the literature (Voskarides et al.) caps the context window to the last few turns to avoid topic confusion.

**Cap for this spike: last 3 prior questions.** Arabic fiqh follow-ups are short; 3 turns is enough to resolve pronouns (هو/هي/ذلك) two turns back without inflating the condenser prompt.

### Arabic-specific challenges

- Rich morphological agreement (هو/هي/هم/هذا/ذلك/ذاك) and implicit subjects (verb conjugations carry gender and number). The condenser prompt must be entirely in Arabic and must resolve every implicit reference to its explicit antecedent.
- Topic-switch detection: if the follow-up is semantically unrelated to the prior question, the condenser should return the follow-up unchanged. Instruction: «إذا كان السؤال لا علاقة له بما سبق، أعده كما هو».
- Failure mode — model injects invented details: catch in quality check by printing each condensed question next to the original.

### Caching key

The condenser's LLM call is cached by its model setup + the joined prior questions + the follow-up text. After condensation, `condensed_question` is set in `FiqhState`. All downstream nodes (`shared_search`, `fan_out`, each `BranchState.question`) receive the condensed question, so their existing embedding and LLM caches are automatically keyed on it.

### Evaluation approach

Standard (CANARD §4, QReCC §4): measure end-to-end retrieval (@K) on a small follow-up dev set.

- **Primary metric**: Hit Rate @5 and MRR — compare raw follow-up vs condensed follow-up on developer-labelled gold pages
- **Faithfulness check**: print every condensed question alongside the original; human spot-check that no details were invented
- **Failure-type breakdown**: standalone vs non-standalone turns; never collapse into one average
- **Budget**: ~1 condenser request per pair + ~5 embedding calls per condensed query = ~6 fresh requests per follow-up pair; 10 pairs ≈ 60 requests (within 35/min); never two scripts at once
- Never tune the condenser prompt on the held-out set

---

## B. Code paths that change

### What already exists (6 Dec 2026)

The chat UI exists (in memory, no persistence). Extend it; don't re-implement it. Before Step 9, check on the simulator that every approved frame state matches. If something doesn't, fix it first as its own reviewed step.

| File | Status | What it does |
|---|---|---|
| `hooks/useFiqhChat.ts` | ✅ exists | In-memory turns composing `useFiqhQuestion`; `send()`, `retry()`, `newChat()`, `limited` |
| `components/FiqhTurn.tsx` | ✅ exists | Renders one turn: question bubble + progress / error / answer |
| `components/FiqhComposer.tsx` | ✅ exists | Notice line + text field + send button |
| `components/FiqhEmptyChat.tsx` | ✅ exists | Empty-chat centred intro state |
| `screens/FiqhAskScreen.tsx` | ✅ exists | Full chat screen; header + scroll of turns + pinned composer; `ConfirmDialog` for new-chat |

What is **not yet** built:

| Layer | Missing |
|---|---|
| Spike engine | Query condenser (`core/query_condenser.py`), `history` field in handler/state/graph; scope check (`core/scope_check.py`) |
| Laravel | Optional `history` in `POST /ask` body; out-of-scope reply in the run resource; OpenAPI update |
| Mobile | `user.db` tables, repository, persistence in `useFiqhChat`, `history` in `startQuestion`; the out-of-scope turn (frame first) |

### Spike engine (`spikes/fiqh-rag/`)

| File | Change |
|---|---|
| `core/fiqh_state.py` | Add `condensed_question: NotRequired[str]`; add `history: NotRequired[list[HistoryTurn]]` (input) |
| `core/fiqh_handler.py` | Parse optional `history` from POST body; validate; pass to `runner.submit()`. When history is non-empty, emit first progress event «نفهم سؤالك مع ما سبق في المحادثة…» |
| `core/question_runner.py` | `submit(question, device_id, history=None)` → passes history into graph input |
| `core/fiqh_graph.py` | Add `condense` node at START when history non-empty. `shared_search` and `fan_out` both use `state.get("condensed_question") or state["question"]` as the retrieval key passed to branches |
| `core/query_condenser.py` | **New.** `QueryCondenser(llm)`: one `ToolCaller` call; Arabic prompt; returns `(condensed: str | None, error: str | None)`; falls back silently to original on model error; no call when history is empty |
| `tests/test_condenser.py` | **New.** ≥5 tests (see Step 1) |

**Critical:** `fan_out` constructs each `BranchState` with `question = state.get("condensed_question") or state["question"]`. The original question (`state["question"]`) is preserved for display and storage only; the condensed question drives every branch's retrieval and picker prompt.

`branch_graph.py` retrieval fallback also uses `state["question"]` — update to `state.get("condensed_question") or state["question"]`.

### Laravel (`apps/api/app/Domains/Fiqh/`)

| File | Change |
|---|---|
| `Data/AskFiqhQuestionData.php` | Add `public readonly ?array $history` (nullable; backward-compat) |
| `Http/Requests/AskFiqhQuestionRequest.php` | Add optional `history` rules: `array`, `max:3`, each item has `question: string`, trimmed length 1–500 |
| `Integrations/FiqhAgent/FiqhAgentGateway.php` | Interface: `start(string $question, string $deviceId, ?array $history = null): string` |
| `Integrations/FiqhAgent/HttpFiqhAgentGateway.php` | Pass `history` in the JSON body of POST `/ask` (omit key when null) |
| `packages/api-contract/openapi.json` + `src/schema.d.ts` | Regenerated |

### Mobile (`apps/mobile/src/features/fiqh/`)

| File | Change |
|---|---|
| `api/fiqh-api.ts` | `startQuestion(question, history?)` sends optional `history: [{question}]` |
| `hooks/useFiqhQuestion.ts` | `ask(optionalQuestion?, history?)` accepts and passes history to `startQuestion` |
| `hooks/useFiqhChat.ts` | **Extend existing hook:** on mount load turns from DB; on `done` save to DB; `newChat()` deletes DB conversation; `send()` reads last 3 questions from repository and passes as history |
| `data/fiqhConversationRepository.ts` | **New.** `saveTurn(turn)`, `loadTurns()`, `deleteConversation()`, `getHistory(n)` |
| `core/db/user/schema.ts` | Add `fiqhConversation` and `fiqhTurns` tables |
| New migration `0008_fiqh_chat.sql` | Creates the two tables |

**No new components, no second hook, no screen refactor, no re-export of `useFiqhQuestion`.**

---

## C. Design per layer

### Engine: condenser node

```python
# core/query_condenser.py

CONDENSE_PROMPT = """لديك محادثة فقهية ومتابعة لها.
أعد صياغة متابعة المستخدم كسؤال مكتفٍ بذاته يمكن فهمه بدون سياق المحادثة.
اِفهم الإشارات الضمنية (الضمائر، أسماء الإشارة) وحوّلها إلى مصطلحات صريحة.
إذا لم تكن المتابعة مرتبطة بما سبق فأعدها كما هي بالضبط.
لا تجب على السؤال. لا تضف أي معلومات لم ترد في السياق.
اكتب السؤال المُعاد صياغته فقط، بدون مقدمة.

المحادثة:
{prior}

المتابعة: {question}"""
```

Rules (must hold for any question, topic, source):
- Never name a madhhab, book, scholar, or ruling in the prompt text.
- «prior» is formatted as `س: {question}` per turn, oldest first.
- If `history` is empty, the condenser node is not added to the graph (zero API calls).
- On model error, set `condensed_question = state["question"]` (original) and log the error; run continues.
- Output validated: non-empty string ≤ 1,500 chars; otherwise fall back to original.

The condenser is distinct from `branch_graph`'s per-branch query rewriter (vocabulary expansion for a failed search). They are independent.

### Request shape: `POST /ask` body

```json
{
  "question": "وماذا لو كان مسافرًا؟",
  "history": [
    { "question": "ما حكم الوضوء من دم الجرح؟" }
  ]
}
```

Caps (enforced independently by Python and Laravel):

| Constraint | Value | Rationale |
|---|---|---|
| Max history items | 3 | Covers all practical Arabic pronoun-reference chains |
| Max chars per history question | **500** | Must equal `QUESTION_MAX` (confirmed: 500 in `useFiqhQuestion.ts` line 15 and `fiqh_handler.py` `MAX_QUESTION = 500`); any accepted question must be accepted as history |
| Max total history chars | 1,500 | Sum cap (3 × 500) |

History items are plain `{question}` objects — no answer, no run id, no timestamps.

`MAX_BODY` check: 500 (new question) + 3 × 500 (history) + JSON overhead ≈ 2,500 bytes, well within the existing `MAX_BODY = 16384`.

### Validation

**Python (`fiqh_handler.py`):**
- `history` is optional (omit → first-turn behaviour).
- If present: array, 1–3 items, each a dict with `question: str`, `1 ≤ len(trim(question)) ≤ 500`.
- Fail with `422 {"error": "invalid_history"}` on shape violation.

**Laravel (`AskFiqhQuestionRequest.php`):**
- `'history'` → `['sometimes', 'array', 'max:3']`
- `'history.*.question'` → `['required', 'string']` + closure measuring trimmed length 1–500.

### Cost and limit accounting (unchanged)

Each submitted question (follow-up included) counts as 1 device question (ADR 0108). The condenser adds ~1 extra LLM call (~200 input tokens, DeepSeek Flash, thinking off) ≈ $0.000012 per follow-up turn — negligible within the existing `FIQH_MAX_QUESTION_COST_USD = 0.10` reserve.

The condenser call goes through the `limiter` (35/min) and `disk_chat_cache` (keyed on model setup + joined prior questions + follow-up text). A re-ask with identical history and follow-up costs zero extra API calls.

### Engine: scope check (developer decisions 4 and 5)

**Today:** `core/branch_graph.py` has no scope check.
- Every question runs the full pipeline in all four branches: retrieve, rank, generate, verify, grade, context, one rewrite, then `fallback`.
- So «ما عاصمة فرنسا؟» spends a full run and ends with «لم نجد نصًا صريحًا… أقرب المواضع» and the nearest passages, which are misleading.
- The router planned in `docs/plans/fiqh-agent-learning.md` (around line 545) was never built.

**Design:**

```
START → condense (only with history) → scope → (fiqh) shared_search → fan_out → … (unchanged)
                                             ↘ (not fiqh) out_of_scope_reply → END
```

- **One LLM call, `core/scope_check.py`, class `ScopeCheck(llm)`.** It goes through `ToolCaller`, the shared limiter and the disk cache. It runs on the condensed question when there is history, otherwise on the question itself, so «وماذا عن المسافر؟» is judged with its context.
- **Tool output:** `{"is_fiqh": bool, "reply": str}`. `reply` is only used when `is_fiqh` is false. One call does both, so an off-topic question costs one request and an in-scope one costs one extra request.
- **The prompt (Arabic) defines the task, never a case.**
  - Fiqh means a question asking about a practical sharia ruling or a fiqh matter (worship, dealings, family, and the like).
  - **When unsure, answer `is_fiqh: true`.** A wrongly blocked fiqh question is worse than a wasted run.
  - The prompt never names a question, topic, book or ruling from any evaluation set.
- **Reply rules:**
  - Short and polite, in the question's language.
  - It says this tab answers fiqh questions from the fiqh books, and invites a fiqh question.
  - It never states a ruling, never quotes or paraphrases a verse or hadith, never makes any religious claim, and never answers the off-topic question itself.
- **Code check on the reply** (shared code in `core/scope_check.py`; the same rule for every reply, nothing tied to a case):
  - It must be non-empty and at most 300 characters.
  - It must contain no Quran ornate brackets ﴿ ﴾, no «» quotation, and no digits; any of these looks like a citation or a number claim.
  - On failure, or on any model error, the engine sends `reply: null` and the app shows the fixed i18n line `fiqh.outOfScope.fallback` instead.
  - On a model error in the check itself, treat the question as fiqh and run the pipeline (fail open to the safe side).
- **Label:** the app labels the reply as a machine reply (frame in Step 6). It is not religious content. It is allowed only under these guards, recorded in ADR 0109 next to the non-negotiable #6 exception.
- **Limit and cost:**
  - The question counts as one device question (decision 5). Laravel already counts at submit, so nothing changes there.
  - The spend reserve is unchanged; one Flash call is far below `FIQH_MAX_QUESTION_COST_USD`.
- **Switch:** env `FIQH_SCOPE_CHECK` (default off). It turns on only after Step 5's evaluation keeps 100% of fiqh questions and the developer agrees.
- **Progress:** no new stage. The check is short, and the existing first stage covers it.

**Run payload (proposal, open question 7):**
- `status: "done"`, `answer: null`, `out_of_scope: {"reply": string | null}`.
- For an in-scope run, `out_of_scope` is `null`.
- Laravel passes the field through `FiqhRunResource`, and the OpenAPI is regenerated.

**On the device:** an out-of-scope turn is saved like a done turn, with `status = 'out_of_scope'` and the reply text. It is **never sent as history**, so the condenser never builds on it.

### user.db schema

New tables in `apps/mobile/src/core/db/user/schema.ts`, migration `0008_fiqh_chat.sql`:

```ts
// One active conversation (at most one row).
export const fiqhConversation = sqliteTable('fiqh_conversation', {
  id: text('id').primaryKey(),           // client UUID
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const fiqhTurnStatuses = ['done', 'out_of_scope', 'failed', 'limit'] as const;

// One row per turn. See open question 3 for whether failed/limit turns are saved.
export const fiqhTurns = sqliteTable(
  'fiqh_turns',
  {
    id: text('id').primaryKey(),           // client UUID
    conversationId: text('conversation_id').notNull(),
    seq: integer('seq').notNull(),         // 0-based, ordered display
    question: text('question').notNull(),  // the original user question (UTF-8, never altered)
    // Null unless status = 'done'. Full FiqhRunResource.answer JSON (~10–50 KB).
    answerPayload: text('answer_payload'),
    // The out-of-scope reply; null unless status = 'out_of_scope' (null there too when the engine sent none).
    reply: text('reply'),
    errorKind: text('error_kind'),         // FiqhErrorKind; null when status = 'done'
    status: text('status', { enum: fiqhTurnStatuses }).notNull(),
    summaryOutcome: text('summary_outcome', {
      enum: ['shown', 'dropped', 'none', 'unknown'],
    }),                                    // null when status != 'done'
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('fiqh_turns_conversation_seq_idx').on(table.conversationId, table.seq)],
);
```

Indexes: composite on `(conversation_id, seq)`.
No sync columns; no outbox entries (ADR 0027).

**On «محادثة جديدة»:** delete all `fiqh_turns` and `fiqh_conversation` rows in one transaction.

**Failed / limited turns:** see open question 3. If saved, `answerPayload` and `summaryOutcome` are null; `errorKind` holds the kind. Never sent as history to the engine.

**What history sends:** `getHistory(n)` reads the last N `fiqh_turns` where `status = 'done'`, ordered by `seq` descending, returning `{question}` for each — only completed turns, oldest-first to the condenser.

### Mobile: extending `useFiqhChat`

The existing hook (`apps/mobile/src/features/fiqh/hooks/useFiqhChat.ts`) manages in-memory turns and composes `useFiqhQuestion`. Step 10 extends it with:

1. **On mount**: load turns from DB via `useLiveQuery(db.select().from(fiqhTurns).orderBy(asc(seq)))`. The initial `useState<FiqhTurn[]>([])` is replaced by DB state.
2. **In `send()`**: call `repository.getHistory(3)` before `fiqh.ask(text, history)`.
3. **On `done` in the polling loop** (`useFiqhQuestion` callback): call `repository.saveTurn(...)`.
4. **`newChat()`**: call `repository.deleteConversation()` before `fiqh.reset()`.

`useFiqhQuestion.ask(optionalQuestion?, history?)` adds the optional `history` parameter and passes it to `startQuestion(question, history)`.

`startQuestion(question, history?)` in `fiqh-api.ts` includes `history` in the POST body when non-empty.

### i18n (already defined)

All `fiqh.*` keys used by the new screen are already in `ar.json` and `en.json`:
- `fiqh.composer.placeholder`, `fiqh.composer.placeholderFollowUp`, `fiqh.composer.placeholderLimited`
- `fiqh.composer.notice`, `fiqh.composer.send`
- `fiqh.newChat.button`, `fiqh.newChat.title`, `fiqh.newChat.body`, `fiqh.newChat.confirm`, `fiqh.newChat.cancel`

One **new key** needed in the spike progress messages (Step 1): `fiqh.progress.condensing` = «نفهم سؤالك مع ما سبق في المحادثة…» (matches the frame; add to both locale files in Step 10).

---

## D. Evaluation plan for the condenser

Steps after the condenser is built (Step 3; **developer must label**):

1. **Developer writes the follow-up dev set.** ~8–10 follow-up question pairs from existing dev questions. Format: same as `evalset.json` with added `prior_question`. Developer labels gold pages.
2. **Quality check.** Run the condenser on the follow-up set. Print each condensed question alongside the original. Developer checks: no invented details, standalone questions unchanged.
3. **Measure retrieval.** `run_eval.py --followup`: Hit Rate @5 and MRR for raw vs condensed. Report as-is; never tune.
4. **Budget**: ~1 condenser call per pair + ~5 embedding calls = ~60 fresh requests for 10 pairs; one run then report; never two scripts at once.

---

## Risks

| Risk | Mitigation |
|---|---|
| Model answers instead of rewriting | Arabic instruction «لا تجب على السؤال»; output format check |
| Model adds invented details | Quality check: print condensed question; fallback to original on validation failure |
| Arabic coreference fails for pronoun two turns back | 3-turn cap ensures the antecedent is in the window |
| History inadvertently becomes a source of quotes | Architecture: history is consumed only by the condenser; it never reaches retrieval passages or picker prompts directly |
| Long answer payloads in DB (10–50 KB × N turns) | SQLite handles multi-KB blobs; `DELETE` on new chat frees space |
| Cache key collision (same follow-up, different history) | Condenser cache includes the joined prior questions as part of its input |
| App restart mid-run | In-flight runs are not persisted; pending run id is lost; user starts fresh |
| `fiqh_handler.py` MAX_BODY exceeded | Current 16,384; 3 × 500 + 500 + overhead ≈ 2,500 bytes, safely within |
| Condensed question worsens retrieval | Measured in Step 3; if hit rate drops, developer decides whether to adjust or disable |

---

## Step list

Each step is small enough to review. Gates are listed; a step is done only when all gates pass.

---

### Step 1 — Spike: query condenser (engine-only, no API or app change)

**Spec refs:** spike rules (`spikes/fiqh-rag/CLAUDE.md`), ADR 0109.
**Files:**
- `spikes/fiqh-rag/core/query_condenser.py` (new)
- `spikes/fiqh-rag/core/fiqh_state.py` (add `condensed_question`, `history`)
- `spikes/fiqh-rag/core/fiqh_graph.py` (condense node; `shared_search` and `fan_out` use condensed question; `BranchState.question` receives condensed question)
- `spikes/fiqh-rag/core/fiqh_handler.py` (parse optional `history`; validate; pass to runner; emit condensing progress event when history non-empty)
- `spikes/fiqh-rag/core/question_runner.py` (`submit()` signature + pass history)
- `spikes/fiqh-rag/tests/test_condenser.py` (new; ≥5 tests)

**Tests:**
- Empty history → `condensed_question` not set; no LLM call; graph runs as before.
- Non-empty history → LLM called once; `condensed_question` set; branches receive condensed question.
- Model error → fallback to original; run continues.
- Cache hit on second identical run → 0 extra requests.
- Arabic mock round-trip: «وماذا لو كان مسافرًا؟» + prior «ما حكم الوضوء؟» → condensed contains «مسافر» and «وضوء».
- Invalid history shape → `422 invalid_history`.
- Branch receives `condensed_question` as `BranchState.question`, not the original.

**Gates:** `uv run ruff check --fix . && uv run ruff format . && uv run pytest -q` (all tests pass, 0 extra API calls in this step).

---

### Step 2 — Spike: condenser cache-key audit

**Files:**
- `spikes/fiqh-rag/core/disk_chat_cache.py` — confirm condenser's LLM call is namespaced on model setup + joined history + follow-up (the existing `ToolCaller`-based cache should do this; verify by test).
- `spikes/fiqh-rag/tests/test_condenser.py` — add test: same follow-up, two different prior questions → two distinct LLM calls (different cache keys).

**Gates:** `uv run pytest -q` all pass.

---

### Step 3 — Spike: follow-up dev set and evaluation ⚠️ DEVELOPER

**Who:** agent drafts the tooling; **developer must write the follow-up questions and label gold pages.**

**Files:**
- `spikes/fiqh-rag/evalset_followup.json` (new; developer fills)
- `spikes/fiqh-rag/draft_followup_set.py` (new; scaffolds JSON from existing dev questions, leaving `prior_question` and `gold_pages` blank)
- `run_eval.py` gains `--followup` mode: reads `evalset_followup.json`, runs pipeline with condensation on, reports Hit Rate and MRR for raw vs condensed.

**Developer tasks:**
- Write 8–10 follow-up question pairs (at least 2 requiring Arabic pronoun resolution).
- Label gold pages.
- Approve or reject the condensed questions printed in the quality check.
- Run `uv run python run_eval.py --followup` once; then report.

**Budget:** ~60 requests (10 pairs × 6). One run then report.

**Gates:** hit rate on condensed ≥ hit rate on raw (or the developer decides the trade-off is acceptable and documents it in the build log).

---

### Step 4 — Spike: scope check (engine only)

**Spec refs:** section C, «Engine: scope check»; ADR 0109; spike rules.
**Files:**
- `spikes/fiqh-rag/core/scope_check.py` (new): `ScopeCheck(llm)` and the reply check, as a pure function `reply_ok(text) -> bool`.
- `spikes/fiqh-rag/core/fiqh_graph.py`: a `scope` node after `condense` (or after START with no history); a conditional edge to `out_of_scope_reply` → END; skipped entirely when `FIQH_SCOPE_CHECK` is off.
- `spikes/fiqh-rag/core/fiqh_state.py`: `out_of_scope: NotRequired[dict | None]`.
- `spikes/fiqh-rag/core/question_runner.py` / run serialisation: include `out_of_scope` in the run payload, with `answer: null`.
- `spikes/fiqh-rag/tests/test_scope_check.py` (new).

**Tests (mock LLM, placeholder text only):**
- Flag off: no call; graph unchanged.
- `is_fiqh: true` → the pipeline runs; `out_of_scope` is null.
- `is_fiqh: false` with a passing reply → no retrieval call at all; the run is done with `answer: null` and the reply.
- A reply over 300 characters, one with ﴿, one with «», one with a digit, or an empty one → `reply: null`.
- A model error in the check → treated as fiqh; the pipeline runs.
- With history, the check receives the condensed question, not the raw follow-up.
- Cache: the same question twice → one request.

**Gates:** spike gates; 0 real API calls in tests.

---

### Step 5 — Spike: scope evaluation ⚠️ DEVELOPER

**Who:** the agent builds the tooling; **the developer writes and labels the questions.**

**Files:**
- `spikes/fiqh-rag/scope_labels.json` (new; the developer fills it).
  - Every dev question from `evalset.json`, labelled fiqh (copied by a script, not by hand).
  - About 15 off-topic questions the developer writes: general knowledge, greetings, gibberish, and requests the tab must not serve.
  - Borderline questions the developer labels; see open question 8.
- `spikes/fiqh-rag/run_scope_eval.py` (new): runs only the scope check. It reports fiqh kept (must be 100%), off-topic caught, and every miss with its question, plus every reply and whether it passed the code check.

**Rules:**
- Tune only on `scope_labels.json`. Run the held-out questions (`heldout.json`) **once**, at the end, and report them as they come; they must also be 100% kept.
- If a real fiqh question is blocked, fix the prompt's definition in a general way. Never add a case.
- The developer reads every reply.

**Budget:** about 1 request per question (roughly 50 for the dev set, 12 for held-out). One run, then report.

**Gates:**
- 100% of fiqh questions kept, on both the dev set and the held-out set.
- Off-topic catch rate reported as is.
- The developer approves before `FIQH_SCOPE_CHECK` is turned on anywhere.

---

### Step 6 — Frame: the out-of-scope reply ⚠️ DEVELOPER APPROVAL

**Files:**
- `screens/frames/fiqh/FiqhOutOfScope.html`: copy `FiqhChatAnswer.html`.
- A `gx-fig` entry in `screens/index.html`, captioned «(بانتظار الموافقة)».

**Content:**
- The question bubble.
- A reply card with a small «رد آلي» label, the reply text, and the line inviting a fiqh question.
- The composer enabled below.
- The fallback version (fixed line, no model text) as a second state in the same frame.
- Draw from existing tokens only.

**Gates:** the HTML check plus the design rebuild. Hand over the review link `design/<stack>/FiqhOutOfScope/index.html?theme=both&dir=both&sizes=compact`. **No app code for this state until the developer approves.**

---

### Step 7 — Laravel: history in POST `/ask`, out-of-scope in the run

**Spec ref:** §8–9; ADR 0108.
**Files:**
- `apps/api/app/Domains/Fiqh/Data/AskFiqhQuestionData.php`
- `apps/api/app/Domains/Fiqh/Http/Requests/AskFiqhQuestionRequest.php`
- `apps/api/app/Integrations/FiqhAgent/FiqhAgentGateway.php`
- `apps/api/app/Integrations/FiqhAgent/HttpFiqhAgentGateway.php`
- The fiqh run resource (`FiqhRunResource` or its current name): pass `out_of_scope` through.
- `packages/api-contract/openapi.json` + `src/schema.d.ts` (regenerated)

**Tests (Pest):**
- `POST /fiqh/questions` with no `history` → 202 (backward compat).
- With `history: [{question: "..."}]` (1 item, valid) → 202; gateway body includes history.
- With `history: [...]` (4 items) → 422.
- With `history: [{question: "..."}]` where question is 501 chars → 422.
- With malformed history (not an array) → 422.
- A run with `out_of_scope: {reply}` → the resource returns it, with `answer: null`.
- An out-of-scope question uses one of the device's daily questions (the counter goes up at submit, as for any question).

**Gates:** `composer qa` clean; `npm run generate -w @quran/api-contract` changes only the `POST /fiqh/questions` body and the run resource.

---

### Step 8 — Mobile: user.db fiqh tables and migration

**Spec ref:** §6 (SQLite schema).
**Files:**
- `apps/mobile/src/core/db/user/schema.ts` (add `fiqhConversation`, `fiqhTurns`)
- The migration generated by `npm run db:generate:user`, next after `0007_hadith_personal.sql`. Rename its tag to `0008_fiqh_chat` the way the earlier files were named, or keep drizzle's name; follow what `meta/_journal.json` expects.
- `apps/mobile/src/core/db/user/migrations/migrations.js` (regenerated)

**Tests:**
- Migration runs cleanly on a fresh DB; both tables are present.
- `DELETE FROM fiqh_turns` succeeds on an empty table.
- Schema columns and types match the Drizzle definition.

**Gates:** `npm run lint && npx tsc --noEmit && npm test` all pass.

---

### Step 9 — Mobile: fiqh conversation repository

**Files:**
- `apps/mobile/src/features/fiqh/data/fiqhConversationRepository.ts` (new)
- `apps/mobile/src/features/fiqh/data/fiqhConversationRepository.test.ts` (new)

**Tests:**
- `saveTurn({status: 'done', ...})` inserts a row; `loadTurns()` returns it in seq order.
- `getHistory(3)` returns the last 3 `done` turns' questions, oldest first.
- `getHistory(3)` with 5 `done` turns → returns only the last 3.
- `getHistory(3)` skips `out_of_scope`, `failed` and `limit` turns entirely.
- `deleteConversation()` removes all turns and the conversation row in one transaction.
- Empty DB: `loadTurns()` returns `[]`; `getHistory(n)` returns `[]`.

**Gates:** `npm run lint && npx tsc --noEmit && npm test` all pass.

---

### Step 10 — Mobile: persistence and history in existing hook + API

**Files:**
- `apps/mobile/src/features/fiqh/hooks/useFiqhChat.ts` (extend existing: DB persistence, history from repository)
- `apps/mobile/src/features/fiqh/hooks/useFiqhChat.test.ts` (extend; currently only 2 tests)
- `apps/mobile/src/features/fiqh/hooks/useFiqhQuestion.ts` (extend `ask()` to accept `history?`)
- `apps/mobile/src/features/fiqh/api/fiqh-api.ts` (extend `startQuestion` to accept and send `history?`)
- `apps/mobile/src/core/i18n/locales/ar.json` (add `fiqh.progress.condensing`)
- `apps/mobile/src/core/i18n/locales/en.json` (add same key in English)

**What changes in `useFiqhChat.ts`:**
- Replace `useState<FiqhTurn[]>([])` with `useLiveQuery(db.select().from(fiqhTurns).orderBy(asc(seq)))`.
- `send()`: call `repository.getHistory(3)` before `fiqh.ask(text.trim(), history)`.
- On turn `done` (via a `useEffect` watching `state.phase`): call `repository.saveTurn(...)`.
- `newChat()`: call `repository.deleteConversation()` before `fiqh.reset()`.

**Tests:**
- On mount: `turns` loads from DB (mock DB with 2 rows → `turns.length === 2`).
- `send()` on first turn: `startQuestion` called with no `history` (empty DB).
- `send()` on second turn: `startQuestion` called with `history = [{question: firstQuestion}]`.
- `send()` with 4 prior turns in DB: `history` contains only the last 3 questions.
- Completed turn (`phase === 'done'`): `repository.saveTurn` called with `status = 'done'`.
- Failed turn: `repository.saveTurn` called with `status = 'failed'` (or not called if developer decides not to persist; see open question 3).
- `newChat()`: `repository.deleteConversation()` called; `fiqh.reset()` called.
- Existing tests in `useFiqhQuestion.test.ts` and `useFiqhChat.test.ts` still pass.

**Gates:** `npm run lint && npx tsc --noEmit && npm test` all pass; existing `useFiqhQuestion.test.ts` cases still pass (new cases for `history` added).

---

### Step 11 — Mobile: the out-of-scope turn (after Step 6 is approved)

**Files:**
- `apps/mobile/src/features/fiqh/components/FiqhOutOfScopeReply.tsx` + its colocated test (new; matches `FiqhOutOfScope`).
- `components/FiqhTurn.tsx`: renders it when the run has `out_of_scope`.
- `hooks/useFiqhChat.ts`: saves the turn with `status = 'out_of_scope'`.
- i18n `fiqh.outOfScope.label` («رد آلي»), `fiqh.outOfScope.fallback`, and the invite line, in ar and en (texts as approved in the frame).

**Tests:**
- The reply text is shown with its label.
- `reply: null` shows the fallback line.
- Accessibility label and role.
- RTL and LTR.
- The turn is saved and is never in `getHistory`.
- The composer stays enabled afterwards.

**Gates:** mobile gates, plus the simulator screenshot compared with `FiqhOutOfScope`.

---

### Step 12 — End-to-end review ⚠️ DEVELOPER

- The developer runs the simulator, screenshots every state, and checks them against the frames.
- The developer approves the condensed questions (Step 3) and the scope replies (Step 5).
- The developer turns on `FIQH_SCOPE_CHECK`, then `FIQH_AGENT_ENABLED`, when satisfied.

---

## Open questions for the developer

1. **Condensed question in the run payload.** Proposal: add `condensed_question: string | null` to `FiqhRunResource` (Python + Laravel + OpenAPI). Useful for debugging and potentially showing in the UI. If yes, add to Step 1 and Step 7. If no, omit.

2. **What the downstream steps receive.** Confirmed by LlamaIndex source: the condensed question drives retrieval, picker, grader, and summary (not just retrieval). The original follow-up wording is what appears in the user's bubble and in `fiqh_turns.question`. Confirm this is acceptable, or raise any concern before Step 1 ships.

3. **Failed / limited turns in DB.** Proposal: **save** failed and limited turns (`status = 'failed'` or `'limit'`, `answerPayload = null`) so the conversation looks the same after a restart (errors visible under their question). These turns are never sent as history to the engine. Alternative: not saved (simpler schema; errors visible only until restart). Developer chooses; affects the schema in Step 8 and repository in Step 9.

4. **In-flight turn after app restart.** If the app restarts while a turn is in flight, the run id is lost and the user starts fresh (in-flight turn not persisted). Confirm, or request a `pending` status row.

5. **Rewrite model.** Proposal: DeepSeek V4 Flash, thinking off (same as the picker and grader). Confirm, or choose a different model.

6. **Follow-up dev set (Step 3).** Developer must write the 8–10 follow-up question pairs and label gold pages. Blocking for Step 3.

7. **Out-of-scope run payload.** Proposal: `status: "done"`, `answer: null`, `out_of_scope: {reply: string | null}` (section C). Alternative: a new run status `out_of_scope`. The proposal keeps the app's polling unchanged. Decide before Step 4.

8. **What counts as off-topic.** Proposal: fiqh means asking about a practical sharia ruling or a fiqh matter. Everything else is off-topic: general knowledge, greetings, gibberish, and requests for a fatwa on a personal case written as a story with no question. Borderline questions (aqeedah, tafsir, hadith authenticity, seerah, a request for a du'a) are labelled by the developer in Step 5, and the prompt's definition follows those labels in general terms, never as a list of cases. Decide before Step 5.

9. **Scope model.** Proposal: the same DeepSeek V4 Flash, thinking off, as the condenser. Confirm.

---

## Release blockers

- `FIQH_AGENT_ENABLED` stays off until developer turns it on (unchanged from ADR 0107).
- Condenser evaluation (Step 3) must report before follow-up support ships publicly.
- `FIQH_SCOPE_CHECK` stays off until the scope evaluation (Step 5) keeps 100% of fiqh questions on the dev and held-out sets, and the developer agrees.
- Scholar / privacy items in ADR 0107 remain open (unchanged).

---

## Spec / ADR conflicts to resolve

| Conflict | Description |
|---|---|
| ADR 0106 comment in `useFiqhQuestion.ts`: «The question text stays in memory only. Nothing is stored here» | Superseded by developer decision (6 Dec 2026): question and answer are now saved to `user.db`. ADR 0109 records this change. Remove the comment in Step 10. |
| ADR 0108 `POST /ask` body: currently only `{question, attestation}` | Additive change: optional `history` field, plus `out_of_scope` in the run resource. OpenAPI regenerated in Step 7. |
| `HttpFiqhAgentGateway::start()` interface | Add optional `?array $history = null`. Backward compat maintained. |
