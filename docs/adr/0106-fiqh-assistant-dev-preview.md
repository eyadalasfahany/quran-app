# 0106 — Fiqh assistant: a development-build-only preview in the app

Date: 5 Dec 2026 · Status: **Proposed** (nothing here is decided until the developer accepts it; the open choices are listed under «Decisions that need the developer») · Does not amend ADR 0027 (local-only) or ADR 0008/0061 (what the app may call) for any release build. Plan: `docs/plans/fiqh-app-dev-preview.md`.

Numbering: the highest ADR file is 0105 (`docs/adr/0105-duas-v2-reviewed-allow-list.md`). This file takes **0106**.

## Context

- The fiqh RAG spike (`spikes/fiqh-rag/`, branch `spike/fiqh-rag`, root `CLAUDE.md` «Fiqh RAG spike») answers a fiqh question with the four Sunni madhhabs plus fatwas. Every claim is an exact quote, checked letter for letter by code against its source, with a citation. An optional machine summary is shown only when every sentence cites verified quotes and passes its checks. When nothing is found the answer says «لم نجد نصًا». The developer's exception to non-negotiable #6 (2–3 Dec 2026) covers exactly this and nothing wider.
- The spike is Python (uv, LangGraph, Qdrant in local mode, the NVIDIA free tier at 40 requests a minute). Nothing from it ships; production needs its own ADR (root `CLAUDE.md`).
- Developer decision, 5 Dec 2026: «Dev build only: draft ADR + design frame marked «(بانتظار الموافقة)», a flagged API endpoint and a screen visible only in development builds. No release, no OTA.» The aim is to ask a question from the app on the iOS simulator and see the agent's answer.
- Constraints that already exist:
  - Non-negotiable #2: the app calls only our API (plus the hosts ADR 0008, 0011, 0061 and 0074 name). So the app cannot call the Python service directly; Laravel must sit in between (`docs/technical-spec.md` §2, §8).
  - Non-negotiable #4: offline-first applies to personal writes. Asking a question is not a personal write: nothing is saved to `user.db` or the outbox, and the answer needs the network by nature (the same reasoning as the suggestions form, ADR 0066 decision 7). The screen shows an honest offline state and keeps the typed question.
  - Non-negotiable #7: every UI string is in `ar.json` and `en.json`. The wording of the fixed notice (`core/notice.py`, approved 3 Dec 2026) and of the progress messages (`core/progress.py`) is reproduced in the i18n files, as the spike's own comments say it should be. Quotes, citations and the summary are source or checked text and are shown as received.
  - Non-negotiable #1 is untouched: the quotes are book text, not Quran text from `content.db`, and are rendered as received, never trimmed or normalised by the app.
  - `php artisan serve` handles one request at a time unless `PHP_CLI_SERVER_WORKERS` is set (PHP built-in server). A request that waits a minute for an answer would freeze the whole local API. This shapes the decision below.

## Decision (proposed)

1. **Three pieces, one direction of calls.** App → Laravel (`/api/v1/dev/fiqh/...`) → a small local Python service in `spikes/fiqh-rag/` (`serve.py`) → the existing graph. The app never learns the service's address.
2. **A job, not a long request.** `POST /api/v1/dev/fiqh/questions` starts a run and returns `202` with an id at once. `GET /api/v1/dev/fiqh/questions/{id}` returns the run's status, the progress events so far, and the answer when done. The app polls every 2 seconds. This is chosen over streaming (SSE) because (a) a long proxied request blocks `php artisan serve`, (b) Scramble and `openapi-typescript` type plain JSON, not event streams, and (c) polling needs no new mobile dependency. The graph's custom-stream events (`core/progress.py`) are collected by the service and returned as the progress list.
3. **The Python service stays Python and stays in the spike.** Standard library `http.server` (`ThreadingHTTPServer`), no new dependency, bound to `127.0.0.1`, guarded by a shared secret header read from `spikes/fiqh-rag/.env`. One worker thread runs one question at a time (the spike's limiter allows 35 requests a minute per process, and the Qdrant local store allows one process), a small queue, results kept in memory for one hour. It reuses the same graph built the same way as `ask.py` (the construction moves into one shared class so the two entry points cannot drift). It adds no prompt, rule or threshold (the «never game a score» rule is untouched). No LLM or embedding call goes around the shared limiter and the disk cache.
4. **Laravel is a gated proxy.** A new `Fiqh` domain (routes, request, service, resources) and an `Integrations/FiqhAgent` client. Config `config/fiqh.php`: `FIQH_AGENT_ENABLED` (default `false`), `FIQH_AGENT_URL`, `FIQH_AGENT_KEY`. Every route runs a middleware that answers `404` (a problem-details not-found) unless the flag is `true`, the URL is set and the app is **not** in the `production` environment. The routes are always registered, so `openapi.json` is generated the same on every machine and CI drift checks stay green (a flag-dependent route list would make the generated file differ between the developer's machine and CI). The endpoint is tagged `dev` in the OpenAPI file. A per-IP limiter (6 questions a minute) protects the 40-a-minute NVIDIA budget. No question text is logged or stored by Laravel.
5. **The screen exists only in development builds.** `isFiqhPreviewEnabled()` is true only when `__DEV__` is true **and** `APP_VARIANT` is `development` (exposed through `extra.appVariant` in `app.config.ts`). In a production bundle `__DEV__` is false, so the route's entry point is removed by the bundler's dead-code elimination, and the route itself renders nothing and redirects. No `eas update`, no store build, no release notes. The screen carries a visible «نسخة تجريبية للمطوّر» banner.
6. **Design first (ADR 0087).** Five frames are drawn in a new section `screens/frames/fiqh/` from the existing tokens, their captions carry «(بانتظار الموافقة)», and `design/` is rebuilt, never hand-edited. The screen code may be built in the dev build before approval, because it is invisible outside it, but the files carry a pending-design-approval note and the visual review waits for approval. If the developer changes the frames, the screen follows them.
7. **Content rules.** The app shows an answer exactly as the service returns it: quotes unchanged with their citation; the machine summary only when `summary` is not null, with a «ملخص آلي» label and its sentence citations; the fixed notice «تنبيه: هذه ليست فتوى…» under every answer; «لم نجد نصًا في هذا الفرع» for an empty section. Sunni only; no web search; nothing the app composes itself. Tests and fixtures use placeholders («نص تجريبي — ليس حكمًا»), never real religious text (`.claude/agent-rules.md`).

8. **The answer in two parts (amendment, developer, 5 Dec 2026; plan `docs/plans/fiqh-two-part-answer.md`).** Amends 2 and 7. A run gains a fifth status, `partial`: the checked quotes are ready and returned as the answer while the machine summary is still being written or judged (`summary_pending: true`, `summary: null`). `done` then carries the summary, or `summary: null` with `summary_dropped: true`. The summary text is never streamed: it reaches the app only as a whole, after the code citation check and the judge. In the app the summary appears above the quotes, the reader's place is kept, «new question» stays hidden until `done`, and a failure after `partial` keeps the quotes and shows the dropped note (never an error screen over checked quotes). Laravel's parser and the contract gain the new status and field. Amended in place because this ADR is still Proposed (developer's choice; no ADR 0107).

## What production would need (not decided here, not planned here)

- A hosted model with a paid plan and limits that cover real traffic. The free tier (40 requests a minute for the whole key, a few questions a minute) is for the spike only.
- A Qdrant server (or another hosted vector store) instead of the local-mode folder, and a hosted service with health checks, instead of a process on the developer's Mac.
- Scholar review of the corpus, of the books' madhhab attribution, of the fixed wording, and of the evaluation labels. There is no content reviewer today (root `CLAUDE.md`, Phase 7).
- Licensing review of every source used (the sources and licences table is in `docs/plans/fiqh-agent-onboarding.md`).
- A new ADR that replaces the dev flag with a real feature decision; the end-user wording, privacy policy and store forms (questions sent to a third-party model are user content sent to NVIDIA and must be disclosed); abuse and cost limits per user; a decision whether answers may be cached or saved; and a decision on Apple and Google review of religious-advice features.
- A real release path: app version, store review, and the OTA rule (a new screen and a new endpoint call are JavaScript-only, but the release is still the developer's decision, not part of this ADR).

## Consequences

- One more set of routes in the OpenAPI file, tagged `dev`, answering 404 everywhere but a developer's machine. Spec §3 (a `Fiqh` domain), §9 (a «dev-only» row) and §13 (environments: the flag) need a one-line mention each when this ADR is accepted; they are not edited while it is only proposed.
- A shared secret `FIQH_AGENT_KEY` appears in two git-ignored env files (`apps/api/.env`, `spikes/fiqh-rag/.env`). No secret enters the repo.
- The spike gains one entry point (`serve.py`) and two small classes. The spike's tests, scores and prompts do not change.
- Two processes cannot use the Qdrant local store or the NVIDIA budget at once: while `serve.py` runs, `ask.py` and the evaluation scripts must not (root `CLAUDE.md`, «never run two API-using scripts at the same time»).
- Questions typed in the preview go to NVIDIA's API. Only the developer uses it, in development.
- If the developer rejects this ADR, nothing is lost: the three pieces are additive and each can be deleted on its own (frames, the `Fiqh` domain plus `Integrations/FiqhAgent`, the `features/fiqh` folder plus its route).

## Decisions that need the developer

1. Accept this ADR, or choose another shape (see the plan's list).
2. Polling (proposed) or streaming for progress.
3. Whether `openapi.json` may contain the dev routes (proposed), or they must be left out of it (then the mobile types for them would have to be generated by a separate non-committed step, which breaks «never hand-write a payload type»).
4. Where the screen is entered from: **decided 5 Dec 2026** (developer): a separate Liquid Glass item in the bottom tab bar (iOS 27 `prominent` tab; Android and rail: a separate glass circle), development builds only. Frame `MainFiqhTab`, waiting for approval.
5. Approval of the five frames, and of the wording of the labels and states in them.
6. The machine summary: **on, decided 5 Dec 2026** (developer): shown labelled at the top when every check passes; adapted when the scholar's verdicts arrive.
