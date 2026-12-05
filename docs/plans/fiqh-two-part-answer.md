# Plan: fiqh dev preview, the answer in two parts (5 Dec 2026)

Status: **plan, nothing built.** Approved by the developer, 5 Dec 2026: «Answer in two parts»: the checked quotes are shown as soon as they are ready; the machine summary appears **above** them only after the judge passes it (or a short note if it was dropped); the summary text is never streamed word by word, because nothing unchecked may ever reach the reader. Development builds only; the preview never ships.

## Rests on

- Root `CLAUDE.md` «Fiqh RAG spike» (exception to #6 only as written: a labelled summary only if every sentence cites verified quotes and is checked; never game a score; one API-using process at a time; Claude does not commit) and the frontend rule.
- `spikes/fiqh-rag/CLAUDE.md`, `.claude/agent-rules.md` (placeholders only: «نص تجريبي — ليس حكمًا»; no religious text in reports).
- ADR 0106 (`docs/adr/0106-fiqh-assistant-dev-preview.md`, Proposed): decision 2 (job + polling, answer only when done) and decision 7 (summary shown only when `summary` is not null) are what this plan changes; ADR 0087 (`docs/adr/0087-design-flow.md`); the preview plan `docs/plans/fiqh-app-dev-preview.md` (contract); the runbook `docs/runbooks/fiqh-dev-preview.md`.
- Code read: `spikes/fiqh-rag/serve.py`, `core/fiqh_graph.py`, `core/summarizer.py`, `core/question_runner.py`, `core/run_record.py`, `core/answer_payload.py`, `core/progress.py`, `core/progress_collector.py`, `core/fiqh_handler.py`, `core/fiqh_state.py`; `apps/api/app/Domains/Fiqh/` (`Services/FiqhRunParser.php`, `Data/FiqhRunData.php`, `Data/FiqhAnswerData.php`, `Enums/FiqhRunStatus.php`, `Http/Resources/FiqhRunResource.php`); `apps/mobile/src/features/fiqh/` (`api/fiqh-api.ts`, `hooks/useFiqhQuestion.ts`, `screens/FiqhAskScreen.tsx`, `components/FiqhSummaryBlock.tsx`, `FiqhProgressList.tsx`); `packages/api-contract/src/schema.d.ts` (`FiqhRunResource`).
- LangGraph streaming docs (Python): https://docs.langchain.com/oss/python/langgraph/streaming.md and https://docs.langchain.com/oss/python/langgraph/event-streaming.md. What I rely on: `stream_mode="values"` emits the full state after each step of the graph; `custom` carries writer events; `version="v2"` parts carry `type`, `ns`, `data`. **Verify on the first run** (a unit test with a real tiny compiled graph, no API): the official pages I found state «full state after each step»; I could not confirm from them alone that the superstep in which the parallel `Send` branches all finish emits its own `values` part before the `summarize` node starts. The test in step 3 proves it for our graph shape.

## What happens today (read from the code)

- `FiqhGraph.compile()` (`core/fiqh_graph.py`): `search` → fan-out `Send` of one `branch` node per branch (parallel, one superstep) → `add_edge("branch", "summarize")` → `END`. `FiqhState.branches` merges with `operator.or_`.
- `QuestionRunner._stream` (`core/question_runner.py`) already reads `stream_mode=["custom","values"], subgraphs=True, version="v2"` and already keeps the **last root `values` part** (`part["ns"] == ()`) as `final`. `_timed_out` already recognises «every branch finished, only the summary left» by `set(final["branches"]) == set(BRANCHES)`. So the quotes are **already in the stream** the moment the branch superstep ends; the runner just never publishes them before the stream ends.
- `AnswerPayload.from_state` builds the whole `FiqhAnswer` from the final state; `RunRecord.answer` is set only in `_finish(status="done")`.
- Laravel `FiqhRunParser` rejects any body where `(status === done) !== is_array(answer)` (503) and `FiqhRunStatus` has four values, so a new status or an early answer needs a Laravel change too (the service never reaches the app directly).
- App: `useFiqhQuestion.poll` sets `phase: 'done'` only for `status === 'done'`; any other status just stores `run` and keeps polling; `FiqhAskScreen` reads `state.run?.answer` only in phase `done`.

## Design of the change

### 1. Contract (additive; plan `fiqh-app-dev-preview.md` «Contract» updated in the same step)

`FiqhRun.status` gains one value: `"partial"` (the checked quotes are ready, the summary is still being written or judged).

```
FiqhRun {
  id, progress, error_code            // unchanged
  status: "queued" | "running" | "partial" | "done" | "failed"
  answer: FiqhAnswer | null           // non-null when status is "partial" or "done"
}
FiqhAnswer {                           // all existing fields unchanged, one new:
  summary_pending: boolean            // true only while status = "partial"; always false when "done"
}
```

Rules (checked by the Laravel parser and by Python tests):

| status | answer | `summary` | `summary_pending` | `summary_dropped` | `error_code` |
| --- | --- | --- | --- | --- | --- |
| queued, running | null | n/a | n/a | n/a | null |
| partial | non-null, all 5 sections | null | **true** | false | null |
| done, summary passed | non-null | non-null | false | false | null |
| done, summary dropped (judge, checks, writer failure, timeout, error after partial) | non-null | null | false | **true** | null |
| done, nothing to summarise or summary switched off | non-null | null | false | false | null |
| failed | null | n/a | n/a | n/a | `run_failed` or `timeout` |

- `partial` is published only when a summary is going to be attempted: a summarizer is wired (`USE_SUMMARY`) and `numbered_quotes(branches)` is not empty (this is exactly the condition under which `Summarizer._summarize` calls `progress("summarize")`). Otherwise the run goes straight to `done` as today (no flash of a pending state).
- `elapsed_seconds` and `api_requests` in a `partial` answer are the values so far; `done` carries the final totals. The quotes in `done` are the same objects as in `partial` (same numbers, same text), so the app can keep them on screen.
- **The summary is never in a `partial` answer and never partial text.** It exists only as a whole `FiqhSummary` in `done`, after `Summarizer` returned `{"summary": ...}`, i.e. after `summary_problems` and the judge. No token streaming, no `summary_draft` ever leaves the service (`AnswerPayload._summary` reads only `state["summary"]`).
- **Backward compatibility.** Old app against the new server: `poll` treats any status other than `done` or `failed` as «still polling», stores `run`, and `FiqhAskScreen` renders only the progress list until `done`, so it behaves as today, quotes arrive at `done`. New app against an old server: it never sees `partial` and `summary_pending` is absent; the app reads `summary_pending ?? false` only if the generated type allows it (it will not: the field is required in the contract), so the app and the API ship together on the developer's machine (dev only, no release, so there is no mixed-version population). **Deploy order locally:** Laravel (parser accepts `partial`) before `serve.py` emits it, because the old parser answers 503 to an unknown status.
- Chosen over alternatives: (a) a separate `quotes` field next to `answer` (two shapes for the same data, duplicates numbering); (b) keeping `status: "running"` and just filling `answer` early (breaks the invariant «answer only when done» that the parser and the old app rely on, and gives the app no explicit signal). A distinct status is the explicit, type-checked signal.

### 2. Getting the quotes out of the graph (spike)

Recommended (no graph change, `ask.py` unchanged): in `QuestionRunner._stream`, when a root `values` part (`part["ns"] == ()`) has `set(data["branches"]) == set(BRANCHES)` and no partial has been published for this run, build `AnswerPayload.from_state(question, data, elapsed_so_far, requests_so_far, summary_pending=True)` and store it on the run with `status="partial"`; publish once. If the summary is not going to be attempted (no summarizer, no quotes) do not publish; the stream ends next and `done` follows.

- Needs `QuestionRunner` to know whether a summarizer is wired: the constructor gets `summary_expected: bool` (from `serve.py`: `USE_SUMMARY`), and the runner reuses `numbered_quotes(state["branches"])` for the second condition (shared code, not a copy of the rule).
- `AnswerPayload.from_state(..., summary_pending: bool = False)` adds only the new field; with `pending=True` it ignores any `summary` in the state (defensive: a partial never carries one).
- A hard failure after the partial was published (stream raises, helper thread dies) ends as `done` with the same quotes and `summary_dropped: true`, not `failed`: the quotes are checked and valid, only the summary is lost, and the Laravel invariant (`failed` has no answer) holds. A timeout after the partial is already handled by `_timed_out` (done, `summary_error: "timeout"`).
- Alternatives considered and not chosen: a new graph node `quotes_ready` that writes the payload through `get_stream_writer()` (changes the graph used by `ask.py`, the evaluation scripts and LangSmith traces, for no gain); `stream_mode="updates"` (more parts to merge, no gain over the `values` part we already read); two graph invocations (the summary would need the state re-fed, doubling cache and trace noise). None of them changes a prompt, a threshold or a score: «never game a score» is untouched.
- One limiter, one disk cache, no new API call: the change only reads state the graph already produced.

### 3. App state machine and components

Hook `useFiqhQuestion`: `idle → asking → polling → answering → done | error`.

- `polling`: as today (progress only).
- `answering` (new): entered when a poll returns `status === 'partial'` with a non-null answer; `state.run` holds the partial answer, polling continues every 2 s until `done`. The 5-minute give-up applies to the whole run, as now. A `failed` run in this phase cannot happen from the server; if the connection drops or the 5 minutes pass while `answering`, the quotes stay on screen and the phase ends as `done`-like with a new `summaryOutcome: 'unknown'` shown as the same short note as «dropped» (no error screen that would hide checked quotes).
- `done`: `summaryOutcome` is derived: `'shown'` (summary non-null), `'dropped'` (`summary_dropped`), `'none'` (neither).
- `busy` stays true in `polling`/`asking` and in `answering`; the field is not shown in those phases anyway.

Components (each its own file with a colocated test; every file keeps the header «Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh)»):

| component | change |
| --- | --- |
| `FiqhSummaryStatus` (**new**) | the slot at the top of the answer: `pending` (a progress row using the current summarize or judge wording from the existing `fiqh.progress.*` keys, plus one line that the quotes below are already ready), `dropped` (short note, wording from the developer), `none` (renders nothing). Shown instead of `FiqhSummaryBlock` until the outcome is known. |
| `FiqhSummaryBlock` | unchanged (renders only a non-null summary). |
| `FiqhProgressList` | unchanged; in `answering` it is not shown (the pending row replaces it); only the **last** event stage is read by `FiqhSummaryStatus`. |
| `FiqhAskScreen` | composes: `polling` as today; `answering` and `done` share one answer layout: `FiqhSummaryStatus` or `FiqhSummaryBlock`, five `FiqhSectionCard`, `FiqhNotice`; `FiqhDevNote` and the «new question» button only in `done` (see open question 3). The ScrollView gets `maintainVisibleContentPosition` so that the summary arriving **above** the quotes does not push the passage the reader is on out of view (RN supports it on iOS, and on Android since 0.72; test only that the prop is set). |
| `FiqhSectionCard`, `FiqhQuoteItem`, `FiqhNotice`, `FiqhDevNote` | unchanged. |
| `fiqh-api.ts` | types follow the regenerated contract; `readRun` unchanged; no new result kind. |

Every UI string goes to `ar.json` and `en.json` (key parity test already exists). New keys: `fiqh.summaryPending.note` (the quotes below are ready), `fiqh.summaryDropped.note` (reader-facing note). **Wording is the developer's** (open question 1). Existing `fiqh.dev.summaryDropped` stays as the dev line.

### 4. Design (ADR 0087)

The existing frames (`screens/frames/fiqh/`: `FiqhAsk`, `FiqhProgress`, `FiqhAnswer`, `FiqhAnswerEmpty`, `FiqhError`, plus `MainFiqhTab`) are all still «(بانتظار الموافقة)» in `screens/index.html`. Two states are not drawn, so **new frames are needed and the developer must approve them before the UI steps (7 to 9) start**; the server and contract steps (2 to 6) have no UI and do not wait:

- `FiqhAnswerPartial`: the answer with the summary slot in its pending state at the top (progress row, «quotes below are ready»), five section cards below, the fixed notice. Placeholder quote text «نص تجريبي — ليس حكمًا».
- `FiqhAnswerSummaryDropped`: the same answer after the summary was dropped (short note at the top; same cards).
- `FiqhAnswer` (summary shown) is unchanged; it is the third state. Medium and expanded follow the centred 720 pt column; no extra frames unless asked.

Flow: draw in `screens/frames/fiqh/<FrameId>.html` (copy `FiqhAnswer.html`, shared CSS and images stay in `screens/screens.css`, `design-assets/`, no base64), add the `gx-fig` blocks to `screens/index.html` with captions «(بانتظار الموافقة)», then `python3 design/screens/scripts/build.py && python3 design/scripts/build_reference.py` and `npm run check:html -w @quran/design-tokens`. Hand over as review links `design/<stack>/FiqhAnswerPartial/index.html?theme=light&dir=rtl&sizes=compact%2Cmedium%2Cexpanded%2Clandscape` (the `<stack>` folder is printed by the build). Never hand-edit `design/`.

## Steps (each sized for one Haiku brief; the orchestrator reviews the diff; the developer commits)

Where each gate can run: the spike's Python gates run here (`cd spikes/fiqh-rag && uv run ruff check --fix . && uv run ruff format . && uv run pytest -q`); PHP 8.3 / Node 22 here cannot run `composer qa`, the mobile gates or the contract generator (preview plan «Environment check»), so those run on the developer's Mac. **No step makes an API call or runs `ask.py`, `serve.py` or an eval script.**

0. **ADR draft.** Write `docs/adr/0107-fiqh-answer-in-two-parts.md` (Proposed): context (slow summary model, minutes of waiting), decision (contract above, never stream summary text, summary above quotes after the judge), consequences (amends ADR 0106 decisions 2 and 7; add a status line to 0106 pointing at it), rules unchanged. Alternative: amend 0106 in place, since it is still Proposed (developer's choice, open question 6). Gate: developer.
1. **Frames.** Draw `FiqhAnswerPartial` and `FiqhAnswerSummaryDropped` as above; rebuild; `check:html`; `python3 packages/design-tokens/scripts/frame-shot.py FiqhAnswerPartial out.png` renders. Gate: **developer approves frames and wording** (steps 7 to 9 wait).
2. **Spike: payload and record.** `core/answer_payload.py`: `from_state(..., summary_pending=False)` adds `summary_pending`; pending ignores `summary`. `core/run_record.py`: the `status` comment lists `partial`; `view()` unchanged (answer is already there). Tests in `tests/test_answer_payload.py`: `summary_pending` false by default (done with summary, dropped, none); pending true gives `summary: null`, `summary_dropped: false` even if the state carries a summary; quote objects byte-identical between pending and done payloads for the same state (placeholder «نص تجريبي — ليس حكمًا»); the existing 14 tests stay green unchanged.
3. **Spike: runner publishes the partial.** `core/question_runner.py`: constructor `summary_expected: bool = True`; in `_stream`, publish once at the first root `values` part with all branches present and `numbered_quotes` non-empty and `summary_expected`; `_update(run_id, status="partial", answer=...)`; a later exception becomes `done` with `summary_dropped` (no `failed` after a partial); `serve.py` passes `summary_expected=USE_SUMMARY`. Tests (`tests/test_question_runner.py`, fake graph from `tests/fake_graph.py`, no API): (a) with a gate event holding the stream after the branch `values` part, `get()` returns `status: "partial"`, 5 sections, quotes present, `summary: null`, `summary_pending: true`, progress so far; releasing it gives `done` with the summary and `summary_pending: false`, the same quote objects; (b) summary dropped (`summary_error`) gives `done`, `summary: null`, `summary_dropped: true`; (c) `summary_expected=False` or no quotes: never `partial`, straight to `done`; (d) exception after the partial gives `done` + `summary_dropped`, never `failed`; exception before it still gives `failed/run_failed`; (e) timeout after the partial gives `done` with the quotes (existing test 86 stays); (f) exactly one partial per run (no duplicate when the final `values` part repeats the same branches); (g) a `values` part from a subgraph namespace never publishes. Add one test with a **real compiled `FiqhGraph`** whose branch and summarize nodes are fakes (the existing `tests/test_grouped_graph.py` pattern): the stream emits a root `values` part with all branches **before** the summarize node's custom event. This is the check on the LangGraph behaviour cited above.
4. **Spike: HTTP.** `tests/test_serve.py`: a run held in `partial` is served by `GET /ask/{id}` with the new shape (the handler is unchanged: it returns `runner.get`); key and 404 rules unchanged. Docs the same day: build log entry (what, method and source, result), tick the checklist item, notes line (`docs/plans/fiqh-agent-buildlog.md`). Gate: the spike's Python gates.
5. **Laravel contract.** `FiqhRunStatus` + `Partial`; `FiqhAnswerData` + `summaryPending`; `FiqhRunParser`: rules `answer` required iff `done` or `partial`, `summary_pending` boolean required, and the table's invariants (`partial` ⇒ pending true, `summary` null, not dropped; `done` ⇒ pending false; `failed` ⇒ no answer) else `FiqhAgentUnavailableException` (503); `FiqhAnswerResource` + `FiqhRunResource` docblock/`@enum` types; `tests/Support/FiqhFixture.php` fixture builders. Pest (`tests/Feature/Fiqh/FiqhShowTest.php`, `Http::fake`, placeholders): partial body passes through with exactly the contract fields; partial with a summary, partial with `summary_pending: false`, done with `summary_pending: true`, failed with an answer: each 503; running with an answer: 503 (keeps the old strictness); no extra fields leak. Gate (Mac): `composer qa`.
6. **Contract regenerate.** `npm run generate -w @quran/api-contract` (Mac, PHP 8.5); commit `packages/api-contract/openapi.json` and `src/schema.d.ts`; check the diff is only the new status value and `summary_pending`. Tests: none new (CI drift check).
7. **Mobile: hook and API types** (after step 6). `useFiqhQuestion.ts`: phase `answering`, `summaryOutcome`, polling continues through `partial`; `fiqh-api.ts` needs no new result kind. Update the header comment of the hook. Tests in `useFiqhQuestion.test.ts` (mocked client, fake timers, placeholders): partial → `answering` with the quotes available and polling continuing at 2 s; partial then done with summary → `done`, outcome `shown`, the same quote objects; partial then done dropped → outcome `dropped`; offline during `answering` keeps the quotes and ends with outcome `unknown` (not `error`); 5-minute give-up during `answering` same; reset during `answering` ignores a late result; the 10 existing tests stay green. Gate (Mac): lint, tsc, test, expo-doctor.
8. **Mobile: i18n and `FiqhSummaryStatus`** (after step 1 approval). Keys in `ar.json` and `en.json` with the developer's wording; component `FiqhSummaryStatus.tsx` + `.test.tsx`: pending shows the current stage wording and the «quotes are ready» line; dropped shows the note; none renders null; accessibility roles and labels (`progressbar` for pending, a plain text role for the note); RTL and English render; Reduce Motion respected (no custom animation beyond the existing spinner); no raw hex; i18n parity test.
9. **Mobile: screen** (after step 8). `FiqhAskScreen.tsx` + `FiqhAskScreen.test.tsx`: in `answering` the quotes, the pending slot and the notice are shown, no dev note, no «new question»; in `done` the summary block replaces the slot (above the cards), or the dropped note, or nothing; `maintainVisibleContentPosition` set; preview disabled renders null (existing test stays); the old flows stay green. Visual check on the Mac against `FiqhAnswerPartial` and `FiqhAnswerSummaryDropped` (`xcrun simctl io booted screenshot` against `frame-shot.py`, Arabic and English, compact and expanded) and on the review links. Gate (Mac): lint, tsc, test, expo-doctor.
10. **Docs.** `docs/runbooks/fiqh-dev-preview.md`: the quotes appear before the summary; deploy order (API before `serve.py`); the report after a run adds «seconds to quotes, seconds to summary». Update the preview plan's «Contract» and ADR 0106 status line (or ADR 0107 accepted). Root `CLAUDE.md` needs no change unless the developer asks.
11. **First real run (developer's call, one run, then report).** One question on the simulator with the slow summary model: seconds until the quotes show, seconds until the summary shows or the note, `api_requests`, and that the quotes are identical before and after the summary arrives. No tuning, no prompt edits come out of it; ask before running again.

## Tests that must exist when done

Python: payload (pending flag, no summary in a partial, byte-identical quotes), runner (partial published once, dropped, none, exception after partial, timeout, real-graph ordering), serve (partial served). Laravel: parser invariants (8 cases), resource shape, no leak. Mobile: hook (answering, outcomes, offline, give-up, reset), `FiqhSummaryStatus`, screen (answering, done with each outcome), i18n parity. Contract regenerated and committed. Frames: `check:html` and review links.

## Release blockers (unchanged, restated)

- The preview never ships: no `eas update`, no store build, no `mobile-v*` tag; `FIQH_AGENT_ENABLED` never set on Railway (the API also refuses in `production`); the screen exists only when `__DEV__` and `APP_VARIANT=development` (ADR 0106 decision 5). This change adds no native package, config plugin or `app.config.ts` field.
- New frames keep «(بانتظار الموافقة)» until the developer approves them; UI code for them waits for the approval.
- Nothing unchecked reaches the reader: no summary text before the judge passes it, no `summary_draft`, no streamed tokens; quotes are shown only after the spike's letter-for-letter check, as now.
- Production fiqh still needs its own ADR (paid hosted model, Qdrant server, scholar review, licences, privacy and store forms, limits).

## Open questions for the developer

1. Wording (religious-adjacent UI copy is the developer's): the reader-facing note when the summary was dropped (e.g. that the automatic summary did not pass the checks and only the passages are shown), and the one-line «the passages below are ready, the summary is being checked» note. Arabic and English.
2. The two new frames (`FiqhAnswerPartial`, `FiqhAnswerSummaryDropped`): approve or change, before UI code starts.
3. While the summary is pending, may the reader start a new question (the old run keeps occupying the single worker for up to 5 minutes and the 40-a-minute budget) or is «new question» hidden until `done` (proposed)?
4. When the summary arrives it is inserted **above** the quotes the reader may already be reading. Proposed: keep the visible passage in place (`maintainVisibleContentPosition`) and let the slot grow; alternative: reserve a fixed-height slot or show a «summary ready, tap to jump up» chip instead of moving content. Which?
5. A hard failure after the quotes were shown (connection lost, service crash): proposed to keep the quotes and show the dropped note (never an error screen over checked quotes). Agree?
6. ADR form: a new ADR 0107 (proposed) or an in-place amendment of ADR 0106 while it is still Proposed.
7. Add `partial` as a fifth status (proposed) or prefer a boolean `answer_ready` beside the four existing statuses.

## Developer's answers (5 Dec 2026: «plan 7 agreed», all seven as proposed)

1. Wording: Claude drafts the two notes in Arabic and English; the developer approves them with the frames.
2. Frames `FiqhAnswerPartial` and `FiqhAnswerSummaryDropped`: drawn first, «(بانتظار الموافقة)», approved before UI code.
3. «New question» is hidden until `done`.
4. The reader's place is kept (`maintainVisibleContentPosition`) when the summary lands above the quotes.
5. A failure after the quotes are shown keeps the quotes and shows the dropped note; never an error screen over checked quotes.
6. ADR 0106 is amended in place (it is still Proposed); no ADR 0107. Step 0 changes accordingly.
7. `partial` is a fifth run status.

## Frames and wording approved (developer, 5 Dec 2026: «yes they are approved»)

`FiqhAnswerPartial` and `FiqhAnswerSummaryDropped` are approved (captions no longer carry «(بانتظار الموافقة)»), with this wording:

| Key | Arabic | English |
|---|---|---|
| pending line | النصوص أدناه جاهزة وموثّقة. نُعِدّ ملخصًا آليًا لها ونتحقق منه قبل عرضه. | The passages below are ready and checked. We're preparing an automatic summary and checking it before showing it. |
| pending stage (existing `judge` stage) | نراجع كل جملة من الملخص مع نصوصها… | Checking each sentence of the summary against its passages… |
| dropped note | لم يجتز الملخص الآلي التحقق، فلم نعرضه. النصوص أدناه كما وردت في مصادرها. | The automatic summary didn't pass our checks, so it isn't shown. The passages below are exactly as they appear in their sources. |

The answer screen has no «سؤال جديد» control today, so answer 3 needs no hiding. Steps 8 and 9 (app UI) may start once step 7 is done.


## Gates in the cloud session (measured 5 Dec 2026; this corrects «Where each gate can run» above)

PHP here is 8.5.13 and Node 26.14.0 is installed in `/usr/local/bin` (the image's Node 22 comes first in `PATH`). All gates run here:
- API: start `service mysql start` and `service redis-server start`, then run `composer qa` with the cloud environment's overrides removed (it sets `DB_USERNAME=root` and `CACHE_STORE=redis`, which beat `phpunit.xml`): `env -u DB_USERNAME -u DB_PASSWORD -u DB_DATABASE -u DB_HOST -u DB_PORT -u DB_CONNECTION -u CACHE_STORE -u REDIS_PASSWORD -u REDIS_CLIENT -u REDIS_HOST -u REDIS_PORT -u APP_ENV COMPOSER_ALLOW_SUPERUSER=1 composer qa`. Baseline before any change: pint and phpstan pass; Pest 2,265 passed, 4 failed and 10 errors, none in `Fiqh` (PackBuilder, SeerahDataCommands ×2, ContentDelivery, ArchitectureTest ×8, SuggestionMailContent ×2: environment, not this plan).
- Mobile: `export PATH=/usr/local/bin:$PATH`, then lint, `npx tsc --noEmit`, Jest (fiqh: 15 suites, 93 tests pass).
- The iPhone 17 simulator comparison stays on the developer's Mac.

## The answer as a chat (developer, 5 Dec 2026)

**Developer:** «I don't like to have the screen designs for madhabs as squares, I want it to be streamed like an ai, with a link to everything under it, so it looks like text came from AI not a ready made search in books.» Reference: a screen recording of another Arabic fiqh app (chat layout: question bubble, «searched N sources», one flowing answer with headings and numbered points, quotes inline in «…» each followed by a citation chip «book — page» that opens a sheet with the exact passage). Confirmed: «yes, do it».

**What changes:** the five section cards give way to one flowing chat answer: question bubble; «searched N» row; the summary («ملخص آلي») at the top, then a heading per madhhab with its exact quotes inline in «…» and a citation chip after each; tapping a chip opens a bottom sheet with the book, volume, page and the full passage. New frames `FiqhChatAnswer`, `FiqhChatStreaming`, `FiqhCitationSheet` (awaiting approval); the approved card frames `FiqhAnswerPartial` and `FiqhAnswerSummaryDropped` stay until the chat frames are approved, then are replaced.

**What does not change (rules):** only checked text is ever shown: the "streaming" is the device revealing text that already passed the quote check (and, for the summary, the code check and the judge), never raw model tokens; quotes stay exact; the summary arrives after the quotes and sits above them; the dropped note and «لم نجد نصًا» stay. Steps 2–7 (server, Laravel, contract, hook) are unaffected; steps 8–9 wait for the chat frames.

**Chat frames approved; the card frames are replaced (developer, 5 Dec 2026: «new chat frames are good, replace the old ones»).** `FiqhChatAnswer`, `FiqhChatStreaming` and `FiqhCitationSheet` are approved. The four card frames `FiqhAnswer`, `FiqhAnswerPartial`, `FiqhAnswerSummaryDropped` and `FiqhAnswerEmpty` are removed from `screens/`; their two states that the chat set lacked are redrawn in the chat style with the same wording: `FiqhChatSummaryDropped` (the approved dropped note in the summary's place) and `FiqhChatEmpty` («لم نجد نصًا في هذا الفرع»; «أقرب المواضع» now as citation chips). Those two carry «(بانتظار الموافقة)» until the developer approves them. Steps 8–9 build to the chat frames: one flowing answer, citation chips (44 pt hit area), the citation sheet.
