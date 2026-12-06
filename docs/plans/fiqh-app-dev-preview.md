# Plan: fiqh assistant, development-build-only preview (5 Dec 2026)

**Note (6 Dec 2026, ADR 0107):** Laravel production routes moved to `/api/v1/fiqh/...`; `/dev/fiqh` is deleted. This historical plan still describes the dev-build screen and tab gate.

Status: **plan, nothing built.** Decision of the developer, 5 Dec 2026: «Dev build only: draft ADR + design frame marked «(بانتظار الموافقة)», a flagged API endpoint and a screen visible only in development builds. No release, no OTA.» Goal: ask a fiqh question from the app on the iOS simulator and see the agent's answer.

## Rests on

- ADR 0106 (draft, `docs/adr/0106-fiqh-assistant-dev-preview.md`); ADR 0087 (design flow), 0075 (screens), 0010, 0066 (the suggestions pattern: endpoint, offline copy, `send-*` client), 0006 (resources), 0027 (local-only), 0008/0061 (what the app may call).
- Root `CLAUDE.md`: «Fiqh RAG spike» (exception to #6 only as written; never game a score; one API-using process at a time; Claude does not commit), non-negotiables #1, #2, #4, #6, #7, the frontend rule, the contract rule («never hand-write a payload type»).
- `apps/api/CLAUDE.md` (layering, problem details, Scramble), `apps/mobile/CLAUDE.md` (components, i18n, `useWindowClass`, tokens), `.claude/agent-rules.md` (no religious text in tests: placeholders only).
- Spec §2 (architecture: the app calls only our API), §3 (domains), §4 (app structure), §8 (conventions, rate limits), §9 (endpoints), §13 (environments).
- Spike: `spikes/fiqh-rag/ask.py` (`run()` collects `graph.stream(..., stream_mode=["custom","values"], subgraphs=True, version="v2")`; `show()` reads `state["branches"][branch]["kept" | "passages" | "fallback" | "dropped" | "rejected"]`, `state["summary"]`, `state["summary_error"]`), `core/fiqh_graph.py`, `core/fiqh_state.py`, `core/branch_state.py`, `core/passage.py` (`citation`), `core/claim.py`, `core/numbered_quotes.py` (`numbered_quotes`, `LABELS`), `core/summary.py` / `summary_sentence.py`, `core/progress.py` (`MESSAGES`, stages), `core/notice.py`, `core/config.py` (`USE_SUMMARY = True` since 5 Dec 2026, developer; `summary` is null only when a check drops it or time runs out).

## Shape, and what I would change in the proposed shape

Proposed by the developer's brief: Python service + Laravel proxy + dev-only screen. Kept, with these changes:

1. **Job + polling instead of one long request or streaming.** `php artisan serve` is single-threaded by default, so a proxied request of 30–90 s (several LLM calls at a 35-per-minute limiter) would freeze the API. SSE would also not type through Scramble/openapi-typescript. Start + poll is two short requests. If the developer wants true streaming, that is a later step with its own design.
2. **Routes always registered, 404 by middleware**, so `openapi.json` is identical on every machine and CI drift stays green. Alternative (routes only when the flag is on) makes `npm run generate -w @quran/api-contract` depend on the developer's `.env`.
3. **Service = stdlib `ThreadingHTTPServer`**: no new dependency (the spike's pins are in `spikes/fiqh-rag/pyproject.toml`; adding FastAPI would be a new pin to check against the 12-month rule and the content plan's table). One worker thread, because the spike's limiter is per process and the Qdrant local store is single-process.
4. **Shared graph construction.** `ask.py`'s `__main__` builds `HybridSearch`, `BranchGraph`, `Summarizer` and `FiqhGraph`. Move that into one class (`core/graph_factory.py`) used by both `ask.py` and `serve.py`. Behaviour of `ask.py` must not change (its tests and prints stay).

## Environment check (this container)

- `php --version`: **PHP 8.3.6**; `apps/api/composer.json` requires `^8.5`. `node --version`: **v22.23.5**; `.nvmrc` says 26. `apps/api/vendor` and root `node_modules` are **not installed**; no MySQL client; `uv` and Python 3.13.18 are present; `composer` and `redis-server` exist.
- So **cannot run here**: `composer qa` (PHP too old, no vendor, no MySQL), mobile `npm run lint/tsc/test/expo-doctor` (no install, wrong Node), `npm run generate -w @quran/api-contract` (needs PHP 8.5). **Can run here** (if the proxy lets `uv` fetch packages): the spike's Python gates, `cd spikes/fiqh-rag && uv run ruff check --fix . && uv run ruff format . && uv run pytest -q`, and `python3 design/screens/scripts/build.py && python3 design/scripts/build_reference.py`, `npm run check:html -w @quran/design-tokens` (only if node_modules can be installed; otherwise on the developer's Mac). Every PHP and mobile gate is run by the developer on the Mac before accepting a step; the step report says which gates ran where.
- The simulator check needs macOS (`xcrun simctl`): the developer's Mac only.

## Contract (request and response)

All under `/api/v1/dev/fiqh/` (OpenAPI tag `dev`). Errors are RFC 9457 problem details (`code` stable).

### POST `/dev/fiqh/questions` → 202

Request:

| field | type | rule |
| --- | --- | --- |
| `question` | string | required, trimmed length 3–500, no other normalisation (it is the user's text, not Quran text) |

Response `202`: `{ "id": string (uuid), "status": "queued" }`.
Errors: `404` `fiqh_agent_disabled` (flag off, URL unset, or production); `422` field errors; `429` `fiqh_agent_busy` (service queue full, or the per-IP limiter, with `Retry-After`); `503` `fiqh_agent_unavailable` (service unreachable or wrong key).

### GET `/dev/fiqh/questions/{id}` → 200 (`Cache-Control: no-store`)

```
FiqhRun {
  id: string (uuid)
  status: "queued" | "running" | "done" | "failed"
  progress: FiqhProgressEvent[]           // in order, events so far
  answer: FiqhAnswer | null               // only when status = "done"
  error_code: string | null               // only when status = "failed": "run_failed" | "timeout"
}
FiqhProgressEvent {
  stage: "retrieve"|"rank"|"generate"|"verify"|"grade"|"rewrite"|"fallback"|"summarize"|"judge"
  branch: "hanafi"|"maliki"|"shafii"|"hanbali"|"fatwas" | null
  at_ms: integer                          // ms since the run started
}
FiqhAnswer {
  question: string
  summary: FiqhSummary | null             // null unless the spike's checks passed (state["summary"])
  summary_dropped: boolean                // state["summary_error"] set: shown only as a dev note
  sections: FiqhSection[]                 // always 5, order hanafi, maliki, shafii, hanbali, fatwas (BRANCHES)
  elapsed_seconds: number
  api_requests: integer                   // CountingLimiter.requests, the budget stays visible
}
FiqhSummary  { sentences: { text: string, cites: integer[] }[] }   // cites = quote numbers
FiqhSection {
  branch: "hanafi"|"maliki"|"shafii"|"hanbali"|"fatwas"
  status: "answered"                      // result["kept"] not empty
        | "nearest"                       // kept empty, result["fallback"] not empty
        | "none"                          // nothing: the app shows «لم نجد نصًا في هذا الفرع»
  quotes: FiqhQuote[]                     // result["kept"], in order
  nearest: string[]                       // result["fallback"] (pointers only, never quotes)
  error: string | null                    // result["error"] if the branch failed, dev note only
  counts: { dropped: integer, rejected: integer }   // dev note only
}
FiqhQuote {
  number: integer                         // numbered_quotes() number, the one the summary cites
  quote: string                           // Claim.quote, exact, passes the spike's letter-for-letter check
  passage_id: string                      // Claim.passage_id
  citation: string                        // Passage.citation: «<book> <vol>/<page>» or «<source>: <title>»
  book: string                            // Passage.book ("" for fatwas)
  author: string                          // Passage.author
  volume: integer | null
  page_start: integer | null
  page_end: integer | null
  url: string                             // Passage.url ("" for books)
}
```

The fixed notice (`core/notice.py`) and the progress wording are **not** in the payload: the app owns them in `ar.json`/`en.json` (the spike's own comments say so). Section titles come from the app's i18n keyed by `branch`.

### Python service `serve.py` (internal, 127.0.0.1)

`POST /ask {"question"}` → `202 {"id"}`; `GET /ask/{id}` → the same `FiqhRun` JSON (so Laravel validates and re-shapes, never invents). Header `X-Fiqh-Key` required. `GET /health` → `{"ok": true, "passages": int}`. Queue limit 3 → `429`. Results kept 1 h. Unknown id → `404`. Question length is re-checked.

## Steps

Each step ends with a report: files, commands, real output, one thing to check. The developer commits. Order matters: 1–2 (paper), 3 (frames, approval), then 4–6 can run in parallel with approval, 7–10 depend on 4–6.

### Step 1: ADR accepted

- File: `docs/adr/0106-fiqh-assistant-dev-preview.md` (written, Proposed). Developer reads «Decisions that need the developer» and answers.
- On acceptance only: one-line mentions in spec §3 (Fiqh domain, dev-only), §9 (a dev-only row), §13 (the flag), and root `CLAUDE.md` «Fiqh RAG spike» (a line pointing to the preview). Not edited now.
- Test: none. Gate: developer approval.

### Step 2: Frames, section `fiqh` (ADR 0087)

Draw from existing tokens and components; copy a sibling frame (e.g. `screens/frames/salah/SuggestSheet.html` for the header, field and button; `screens/frames/states/Offline.html` for the offline state) and keep shared CSS/JS out of the file; never inline images as base64. New folder `screens/frames/fiqh/`. Five frames, captions each ending «(بانتظار الموافقة)» in their `gx-fig` block in `screens/index.html`:

| frame id | shows |
| --- | --- |
| `FiqhAsk` | full screen: dev banner «نسخة تجريبية للمطوّر», title, multiline question field with counter, «اسأل» button; no example questions (they would be religious content) |
| `FiqhProgress` | the question echoed, the fixed progress messages as a list (done steps ticked, current one animated, Reduce Motion note), one row per stage and branch group |
| `FiqhAnswer` | optional labelled machine-summary block with its citation numbers; five section cards (الحنفية، المالكية، الشافعية، الحنابلة، فتوى), each quote with its citation line («كتاب ج/ص»); the fixed notice at the bottom |
| `FiqhAnswerEmpty` | the same with one section «لم نجد نصًا في هذا الفرع» and one «لم نجد نصًا صريحًا في كتب المذهب. أقرب المواضع: …» (placeholder pointers) |
| `FiqhError` | offline (question kept, «أعد المحاولة»), service unavailable, busy (429), failed, in one frame with state variants or three small frames if the sibling pattern needs it |

> **Replaced 5 Dec 2026 (developer):** the card frames `FiqhAnswer` and `FiqhAnswerEmpty` gave way to the chat frames `FiqhChatAnswer`, `FiqhChatStreaming`, `FiqhCitationSheet`, `FiqhChatSummaryDropped` and `FiqhChatEmpty` (plan `docs/plans/fiqh-two-part-answer.md`, «The answer as a chat»).

Quote text in frames is the marked placeholder «نص تجريبي — ليس حكمًا» (`.claude/agent-rules.md`). Layouts: compact is drawn; medium and expanded follow the app's centred column (cap 720 pt) and need no separate frame unless the developer asks.
Then, from the repo root: `python3 design/screens/scripts/build.py && python3 design/scripts/build_reference.py`; `npm run check:html -w @quran/design-tokens`. Never hand-edit `design/`.
Hand over as review links, e.g. `design/<stack>/FiqhAnswer/index.html?theme=light&dir=rtl&sizes=compact%2Cmedium%2Cexpanded%2Clandscape` (the exact `<stack>` folder is printed by the build).
Tests: `check:html` passes; the frame renders in `frame-shot.py FiqhAnswer out.png`. Gate: **developer approves the frames** (or asks changes). The marker is removed only by the developer's approval.

### Step 3: Python service in the spike

Files in `spikes/fiqh-rag/` (one class per file under `core/`, DRY):

- `core/graph_factory.py` — class `GraphFactory`: the construction now inline in `ask.py` (`HybridSearch.open`, `BranchGraph(...)`, `Summarizer(...)` per `config.py` defaults, `FiqhGraph(...).compile()`); `ask.py` calls it with its flags. No change in behaviour.
- `core/answer_payload.py` — class `AnswerPayload.from_state(question, state, elapsed, requests)`: builds the `FiqhAnswer` dict from the final state using `numbered_quotes`, `BRANCHES`, `Passage.citation`; contains **no** wording of its own and never touches quote text.
- `core/progress_collector.py` — class `ProgressCollector`: turns the `custom` stream parts into `{stage, branch, at_ms}` (drops stages absent from `MESSAGES`, as `message()` does).
- `core/question_runner.py` — class `QuestionRunner`: one worker thread, queue max 3, in-memory runs for 1 h, stream loop copied from `ask.run()` (same `stream_mode`, `subgraphs=True`, `version="v2"`), 5-minute run timeout, any exception → `failed/run_failed` with no stack trace to the client.
- `serve.py` — `ThreadingHTTPServer` on `127.0.0.1:${FIQH_SERVE_PORT:-8765}`; routes above; checks `X-Fiqh-Key` against `.env` `FIQH_AGENT_KEY` (constant-time compare); prints each run's API requests and time (the budget stays visible).
- `tests/test_answer_payload.py`, `tests/test_progress_collector.py`, `tests/test_question_runner.py`, `tests/test_serve.py` — a fake graph (no API calls) with placeholder quotes; cases: kept→`answered`, fallback→`nearest`, empty→`none`, summary present/absent/dropped, numbering matches `numbered_quotes`, the quote string in = out byte for byte, queue full → 429, wrong key → 401, unknown id → 404, bad question → 422, failed run.
- `.env.example` gets `FIQH_AGENT_KEY` and `FIQH_SERVE_PORT` (no values). Docs, same day: build log entry, checklist item (`docs/plans/fiqh-agent-buildlog.md`), notes if the spike's own docs need a «serve» line.
- Gate: `cd spikes/fiqh-rag && uv run ruff check --fix . && uv run ruff format . && uv run pytest -q` (runs here). Not run: any real question (uses the NVIDIA budget; the developer's «one run, then report; ask before running again» rule applies; the first real run is Step 10).

### Step 4: Laravel gate and client (no controllers yet)

Follow `.claude/skills/laravel-standards` and `apps/api/.ai/rules/*`; use `php artisan make:` commands. Files under `apps/api/`:

- `config/fiqh.php` — `enabled` (`FIQH_AGENT_ENABLED`, default false), `url` (`FIQH_AGENT_URL`), `key` (`FIQH_AGENT_KEY`), `timeout` seconds (5, the calls are short), `limits.per_ip_minute` (6). Also add the three vars to `.env.example` (empty).
- `app/Integrations/FiqhAgent/FiqhAgentClient.php` (contract `FiqhAgentGateway`) + `HttpFiqhAgentGateway.php`: `start(string $question): string`, `fetch(string $id): array<...>` via Laravel `Http` with the key header, short timeout, no retry loops, User-Agent per API rules, exceptions `FiqhAgentUnavailableException`, `FiqhAgentBusyException`, `FiqhRunNotFoundException` (domain exceptions, not bare `\Exception`). Never logs the question.
- `app/Domains/Fiqh/Http/Middleware/EnsureFiqhAgentEnabled.php` — throws the not-found problem (`fiqh_agent_disabled`) when `config('fiqh.enabled')` is false, the URL is empty, or `app()->isProduction()`.
- `lang/{ar,en}/problems.php` — titles for the new codes.
- `app/Domains/Fiqh/FiqhServiceProvider.php` — registers the limiter `fiqh-dev`, binds the gateway, registers routes (`api/v1`, `v1.`); added to `bootstrap/providers.php`.
- Tests (Pest, `Http::fake`, placeholders): flag off → 404; flag on but URL empty → 404; `app()->detectEnvironment(fn () => 'production')` with flag on → 404; gateway sends the key header and the exact question; maps 429/401/timeouts to the three exceptions; arch test passes (`Integrations` imports nothing from `Domains`).
- Gates (developer's Mac): `composer qa`.

### Step 5: Laravel endpoints and contract

- `app/Domains/Fiqh/Http/Requests/AskFiqhQuestionRequest.php` (`question` rules above, `toData()`), `Data/AskFiqhQuestionData.php`, `Data/FiqhRunData.php` (+ nested data objects mirroring the schema), `Services/FiqhQuestionService.php` (`ask`, `status`; validates the service payload into Data objects, so a malformed service answer becomes `503`, never passes through), `Http/Controllers/StartFiqhQuestionController.php`, `ShowFiqhQuestionController.php` (thin, `#[Response(...)]` attributes for 202, 404, 422, 429, 503 as in `SuggestionController`), `Http/Resources/FiqhRunResource.php` (+ `FiqhAnswerResource`, `FiqhSectionResource`, `FiqhQuoteResource` with explicit `toArray()`, `$wrap = null`), `routes.php` (`dev/fiqh/questions`, middleware: the gate, `throttle:fiqh-dev`, `no-store`). No repository and no model: nothing is persisted (flag this to the reviewer; the layering arch test may need the Fiqh domain listed as repository-less).
- Contract: from the repo root `npm run generate -w @quran/api-contract` (needs `--fail-on-unknown` to pass: use enums/typed fields so Scramble can type every field); commit `packages/api-contract/openapi.json` and `src/schema.d.ts`.
- Tests: Pest feature tests for both endpoints with `Http::fake` of the service: 202 with id; 422 for short/long/missing question and no trimming of internal text; running/done/failed shapes exactly the schema; 404 when disabled; 429; 503 on a malformed service body; the response has no extra fields; `Cache-Control: no-store`.
- Gates (developer's Mac): `composer qa`, contract generate (CI fails on drift).

### Step 6: Mobile foundation (gate, i18n, API client)

Files under `apps/mobile/`:

- `app.config.ts`: add `extra.appVariant: variantKey` (JavaScript-visible only; check `npx expo-updates fingerprint:generate` is irrelevant because nothing ships).
- `src/core/dev/fiqh-preview.ts` (+ test): `isFiqhPreviewEnabled()` = `__DEV__ && Constants.expoConfig?.extra?.appVariant === 'development'`.
- `src/features/fiqh/api/fiqh-api.ts` (+ test): `startQuestion(question)` and `fetchRun(id)` using `apiPost` / `apiGet`, paths `satisfies keyof paths`, types from `@quran/api-contract` only; result unions like `send-suggestion.ts` (`started | invalid | busy | unavailable | disabled | offline | failed`).
- `src/features/fiqh/hooks/useFiqhQuestion.ts` (+ test): state machine `idle → asking → polling → done | error`, 2 s polling with TanStack Query, stops on `done`/`failed`, gives up after 5 minutes, keeps the question on error, a «new question» reset. Not a personal write: nothing goes to `user.db` or the outbox (stated in the file header, ADR 0106).
- `src/core/i18n/locales/{ar,en}.json`: `fiqh.*` keys: banner, title, field label/placeholder/counter, ask/retry/new, every progress stage (wording identical to `core/progress.py` `MESSAGES`, with `{{books}}` from the section names), section titles, «لم نجد نصًا في هذا الفرع», the nearest-places line, the summary label «ملخص آلي لما وجدناه», the notice (identical to `core/notice.py`), error and offline copy. English strings are translations of UI only; quotes stay Arabic.
- Tests: key parity between `ar.json` and `en.json` (existing i18n test pattern); hook with a mocked client: happy path, 429, 404 (disabled), offline keeps the text, timeout.
- Gates (Mac): `npm run lint && npx tsc --noEmit && npm test && npx expo-doctor`.

### Step 7: Mobile components (each its own file in `src/features/fiqh/components/`, each with a colocated `.test.tsx`)

Brief for a Haiku implementer; the orchestrator reviews against the frames. Every file starts with a comment: «Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).» Tokens from `useTheme()`, no raw hex, 44 pt targets, text uses `UiText`, Arabic content uses `arabicTextDirection`, Reduce Motion respected, accessibility labels.

| component | purpose | tests |
| --- | --- | --- |
| `FiqhDevBanner` | «نسخة تجريبية للمطوّر» strip | render, ar/en, role, no hex |
| `FiqhQuestionField` | multiline field, counter, disabled while running | render, change, max length, a11y label, RTL |
| `FiqhAskButton` | ask / retry / busy | press, busy, disabled, label |
| `FiqhProgressList` + `FiqhProgressStep` | stages from `progress` events as fixed wording; current row animated | order, current vs done, Reduce Motion, role `progressbar`/list |
| `FiqhSummaryBlock` | labelled summary sentences with `[n]` cites; hidden when `summary` null | render, hidden state, label |
| `FiqhSectionCard` | one section: title, quotes, or the nothing/nearest states | answered, nearest, none, error note |
| `FiqhQuoteItem` | quote (exactly as received, no truncation or ellipsis), its number, citation | text byte-equal to input, long text not truncated, a11y label |
| `FiqhNotice` | the fixed notice | text from i18n equals the approved wording |
| `FiqhErrorState` | offline / busy / unavailable / failed / disabled with retry | each variant, retry press |
| `FiqhDevNote` | dev-only counts (dropped, rejected, elapsed, API requests) | render |

### Step 8: Screen, route and entry point

- `src/features/fiqh/screens/FiqhAskScreen.tsx` (+ test): composes the components; layout follows `useWindowClass()` (centred column capped at 720 on medium/expanded, never device models); keyboard avoidance as in `SuggestScreen`; shows progress during `polling`, the answer when done, the error state otherwise; does not render at all when `isFiqhPreviewEnabled()` is false.
- `app/dev/fiqh.tsx` (thin route; `<Redirect>` when disabled) and `app/_layout.tsx` registration, as `settings/suggest`.
- Entry (developer, 5 Dec 2026: "a new separate item in the menu nav at the bottom, liquid glass"): a sixth tab `(fiqh)` in `app/(main)/_layout.tsx`, shown only when `isFiqhPreviewEnabled()`. iOS: `NativeTabs.Trigger` with `prominent` (iOS 27+: its own glass surface at the trailing end, stays visible when the bar minimizes); Android and the rail: a separate glass circle (`GlassSurface`) beside `FloatingTabBar` / at the rail's end. Frame `MainFiqhTab` (بانتظار الموافقة). Typed routes: confirm `experiments.typedRoutes` accepts the new route.
- Tests: screen renders enabled / redirects disabled; production variant renders nothing and the Settings row is absent; flows with the mocked client.
- Gates (Mac): lint, tsc, test, expo-doctor.
- Visual check (Mac, after the frames are approved): iPhone 17 simulator screenshot `xcrun simctl io booted screenshot` against `python3 packages/design-tokens/scripts/frame-shot.py FiqhAnswer out.png` (390 × 844), Arabic and English, compact and expanded. A mismatch fails the review.

### Step 9: Local run recipe (runbook, short)

Add to `docs/runbooks/` (or the plan, if the developer prefers no new file) the commands: `cd spikes/fiqh-rag && uv run python serve.py`; in `apps/api/.env` `FIQH_AGENT_ENABLED=true`, `FIQH_AGENT_URL=http://127.0.0.1:8765`, `FIQH_AGENT_KEY=<same value>`; `PHP_CLI_SERVER_WORKERS=4 php artisan serve`; `cd apps/mobile && npx expo start` with the simulator (`EXPO_PUBLIC_API_URL=http://localhost:8000`). Warn: stop `ask.py` and evaluation scripts while `serve.py` runs (one API-using process, one Qdrant owner).

### Step 10: First real run (developer's call)

One question from the simulator, one run, then report: elapsed time, `api_requests`, progress shown, which sections answered, the quotes shown equal the spike's (compare with `ask.py` on the same question only after the developer agrees: it costs requests and LangSmith traces). No tuning and no prompt edits come out of this step.

## Tests that must exist when done

Python: payload mapping, collector, runner, service. Laravel: gate (3 off-cases), both endpoints, malformed service body, arch. Mobile: every component, hook, API client, i18n parity, gate function, screen. Contract: regenerated and committed. Frames: `check:html` and built `design/` review links.

## Release blockers (this preview must never ship as is)

- No `eas update`, no store build, no tag `mobile-v*` while the route exists in a production-variant bundle's reachable code. Before any release the developer (or a reviewer) checks that `__DEV__`/variant gating strips the entry point, or removes the route from the branch.
- `FIQH_AGENT_ENABLED` must never be set on Railway; the middleware also refuses in `production`.
- Production fiqh needs its own ADR: paid hosted model, Qdrant server, scholar review, source licence review, privacy policy and store forms (questions go to a third party), cost and abuse limits, content wording approval.
- Frames carry «(بانتظار الموافقة)» until approved; code built before approval is dev-only.
- The spike's rule «generated fiqh answers only as code-checked quotes» is unchanged; the preview adds no text of its own except fixed i18n wording the developer approved (notice, progress, «لم نجد نصًا»).

## Decisions that need the developer (listed, not decided)

1. Accept ADR 0106, or choose another shape.
2. Polling (proposed) versus streaming.
3. Dev routes inside the committed `openapi.json` (proposed) or excluded.
4. Entry point: **decided 5 Dec 2026** (developer): a separate tab item in the bottom bar, Liquid Glass (frame `MainFiqhTab`, waiting for approval of the drawing). Open: on iOS 26 (no `prominent`) the sixth tab may go into a «More» tab on iPhone; check on the simulator.
5. Approve or change the five frames and their wording; whether medium/expanded frames are needed.
6. Summary: **on, decided 5 Dec 2026** (developer: "answers will have summaries AI model will write.. do it and then when scholar approves or disapproves we will adapt"). Labelled «ملخص آلي», every sentence cites checked quotes and is judged; any failed check drops it; if time runs out after every section is ready, the sections are returned without it (`summary_dropped`).
7. Adding a `Fiqh` domain folder under `app/Domains` and `Integrations/FiqhAgent` (new folders in the spec's §3 structure; `apps/api/CLAUDE.md` says no new base folders without approval, these are sub-folders of existing ones but the spec tree lists the domains).
8. Whether Laravel may log nothing about questions (proposed) or log a hash for debugging.
9. Who runs which gates: PHP 8.3 and Node 22 here cannot run `composer qa`, the mobile gates or the contract generator; the developer runs them on the Mac.
