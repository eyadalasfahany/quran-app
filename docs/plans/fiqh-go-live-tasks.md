# Fiqh assistant: go-live tasks (developer, 6 Dec 2026)

Hand this file to the next agent. Read first: `docs/plans/fiqh-agent-handoff.md`, `docs/adr/0106-fiqh-assistant-dev-preview.md`, `docs/adr/0107-fiqh-assistant-production.md`, root `CLAUDE.md`, `apps/api/CLAUDE.md`, `apps/mobile/CLAUDE.md`, `spikes/fiqh-rag/CLAUDE.md`. Branch `spike/fiqh-rag`.

**Decided already:** go live with the summary as it is (shown only when the code check and judge pass), change later. Speed on production models is already measured (build log). Ibn Baz / Ibn Uthaymeen first among fatwas, one place kept for another scholar (`OTHER_FATWA_PLACES`, built 6 Dec). Per-device limits, no accounts. «ليست فتوى» notice wording approved (notes §2). Progress messages in fixed Arabic.

## Tasks, in order

1. **Python service on Railway** (project `taybah-app`, environment `production`):
   - A new service from `spikes/fiqh-rag` (`serve.py`, ADR 0106), Dockerfile with uv, pinned deps; health endpoint; private network only (no public domain), shared secret `FIQH_AGENT_KEY` with Laravel.
   - Search reads the **Railway Qdrant** collection behind alias `fiqh_library` (today the spike searches local files): add a Qdrant-backed search (dense + BM25 as Qdrant sparse vectors per ADR 0107 "Keyword search", or keep the BM25 file in the image until the gate passes). Gate: dev and held-out search scores must match the file search (report, never tune).
   - Variables: `DEEPINFRA_API_KEY` (paid; the developer's paid key is in `spikes/fiqh-rag/.env`: copy it into Railway's variables without printing it), Qdrant URL and key (`qdrant.railway.internal`), `FIQH_AGENT_KEY`; LangSmith tracing **off** for real users.
   - The developer creates nothing by hand except entering keys; ask before any Railway change that costs money.
2. **Laravel endpoints for production** (`apps/api`, follow `laravel-standards`, ADR 0106 shape: job + polling, two-part answer):
   - Move the `Fiqh` domain from `/api/v1/dev/fiqh/...` to production routes behind `FIQH_AGENT_ENABLED` (still off until the developer turns it on).
   - OpenAPI regenerated and app types (`npm run generate -w @quran/api-contract`) in the same change; Pest tests; `composer qa`.
3. **Per-device limits and the spending cap** (no accounts):
   - App Attest (iOS) / Play Integrity (Android) to prove requests come from the real app; a daily question limit per device (Redis) plus a per-address limit; a global daily spending cap (MySQL counter of model cost; when reached, the tab says so honestly).
   - Native module ⇒ needs a **store build**, not OTA; check with `npx eas-cli fingerprint:compare`. Add packages with `npx expo install`.
   - Write an ADR (next free number) for the limits; update ADR 0107; **both numbers are environment variables of the Python service** (developer, 6 Dec 2026): `FIQH_DAILY_SPEND_CAP_USD=1` (all users together) and `FIQH_DEVICE_DAILY_LIMIT=50` (questions per device per day). Laravel verifies App Attest / Play Integrity and forwards an opaque device id; the Python service counts questions per device and model cost per day against these two variables, and refuses with a clear reason when either is reached (the tab shows it honestly). Changing a number is a variable change on Railway, no deploy of code. The developer also set both in `spikes/fiqh-rag/.env` (6 Dec 2026): copy them to Railway with the other variables; the code reads them from the environment with these names.
4. **App: production fiqh tab on the simulator for the developer's review**:
   - Replace the dev-only gate with a production flag from the API (`FIQH_AGENT_ENABLED`); approved frames in `screens/frames/fiqh/`; frontend rule (own components and tests, apple-design, compare with frames).
   - Run on the **booted iPhone 17 Pro simulator only** (never create simulators; no Android emulator), point the app at the Railway API, screenshot every state, compare with the frames (`frame-shot.py`), then shut the simulator down. Do not run `eas update` or a store build: the developer releases.

## Still the developer's (not tasks for the agent)

- Accept ADR 0107. Scholar sign-off on layout and notice. Privacy policy + store privacy forms (questions go to DeepInfra). Limits decided: $1 a day for all, 50 questions per device per day, both as Python-service variables (the paid DeepInfra key is in `spikes/fiqh-rag/.env`, 6 Dec 2026). Whether to email Ibn Uthaymeen's foundation.
- Measuring the fatwa change on dev/held-out: in a session that has the library index and cache (the cloud).

## Rules

Plan before code that touches the API contract (taybah-planner), small steps, Haiku implementers (`taybah-implementer`) then review against the frames, docs and build log the same day, never two API-using scripts at once, the developer commits.
