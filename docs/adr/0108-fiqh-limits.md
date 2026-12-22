# 0108 — Fiqh assistant: per-device limits and daily spend cap

Date: 6 Dec 2026 · Status: **Proposed** (nothing ships until the developer accepts it) · Builds on ADR 0106 (preview shape, job + polling), ADR 0107 (production service on Railway). Plan: `docs/plans/fiqh-limits.md`, go-live task 3 in `docs/plans/fiqh-go-live-tasks.md`.

Numbering: the highest ADR file is 0107. This file takes **0108**.

> §2's stub is completed by ADR 0133 (22 Dec 2026): real App Attest and Play Integrity proofs.

## Context

- The fiqh assistant has no accounts (ADR 0027, `docs/plans/fiqh-agent-notes.md` §2, 3 Dec 2026). Abuse and cost are controlled without sign-in: Apple App Attest (iOS) and Google Play Integrity (Android) show that a request comes from the real Taybah app; Laravel turns that into an **opaque device id** the Python service never links to a user.
- Production routes are `POST /api/v1/fiqh/questions` and `GET /api/v1/fiqh/questions/{id}` (ADR 0106 amendment, ADR 0107). Laravel already rate-limits **per IP** at six questions per minute (`config/fiqh.php`, `FiqhServiceProvider`). That limit stays; it protects burst traffic and is independent of the daily caps below.
- The developer decided **6 Dec 2026** (go-live tasks, ADR 0107): both cap numbers are **environment variables on the Python service** (`fiqh-agent` on Railway), not Laravel or MySQL. Changing a number is a Railway variable change, no code deploy. Today Railway already sets `FIQH_DAILY_SPEND_CAP_USD=1` (all users together) and `FIQH_DEVICE_DAILY_LIMIT=50` (questions per device per UTC day). The spike documents the same names in `spikes/fiqh-rag/.env.example`; the code does not read them yet.
- Task 4 (production tab on the iPhone 17 Pro simulator) must work **without a store build**. App Attest on the simulator is a **stub** until a release build wires the native module (developer, 6 Dec 2026). Play Integrity follows the same pattern on Android.

## Decision (proposed)

### 1. Two caps, owned by Python

| Variable | Default (Railway) | Meaning |
| --- | ---: | --- |
| `FIQH_DEVICE_DAILY_LIMIT` | 50 | Maximum **started** questions per opaque device id per **UTC calendar day**. |
| `FIQH_DAILY_SPEND_CAP_USD` | 1 | Maximum **model** spend in USD for all users together per UTC day. |

- **Device limit:** increment when a question is **accepted** into the run queue (HTTP 202), not when the answer finishes. A failed or timed-out run still counts toward the device limit (honest abuse control).
- **Spend cap:** count only **billable model usage** (DeepInfra / NVIDIA API calls that were not served from the on-disk LLM or embedding cache). After each run finishes, add the run's actual cost from token counts. **Before** accepting a new question, refuse if either (a) the device is at its daily limit, or (b) `spent_today + reserve > cap`, where `reserve` is a conservative upper bound for one question (see §4).
- Counters survive restarts on the Railway cache volume `/app/.cache` (ADR 0107), in a **dedicated SQLite file** `limits.sqlite`, reusing the same pattern as `core/store.py` (`nv.sqlite`, `breaks.sqlite`). Do **not** use Redis or MySQL for these counters.
- UTC date keys: `YYYY-MM-DD`. Rows roll forward automatically; old days may be pruned after 48 hours.

### 2. Attestation at Laravel; opaque id to Python

1. The app sends an attestation payload on every `POST /api/v1/fiqh/questions` (OpenAPI + `@quran/api-contract` updated in the same change).
2. **Laravel** verifies App Attest / Play Integrity (or the documented **stub** on simulator / dev). It **never** forwards attestation tokens or raw assertions to Python.
3. Laravel derives a stable **opaque device id**: lowercase hex SHA-256 of `pepper ‖ bundle_id ‖ ‖ verified_device_key`, where `pepper` is `FIQH_DEVICE_ID_PEPPER` in `apps/api/.env` (git-ignored), `bundle_id` is `com.taybahapp.taybah` (or the variant's bundle id from config), and `verified_device_key` is the key material extracted after verification (see stub below). The id is 64 hex characters.
4. Laravel forwards the opaque id to Python on **every** `POST /ask` as header **`X-Fiqh-Device`** (same style as `X-Fiqh-Key`; avoids putting identifiers in the JSON body that might be logged; keeps `GET /ask/{id}` unchanged). Python requires the header on `POST /ask`; missing or malformed → 422 with code `invalid_device`.
5. **Stub (simulator and local dev, 6 Dec 2026):** the app sends JSON attestation:

```json
{
  "attestation": {
    "platform": "ios",
    "assertion": "stub:v1:<base64url-stable-install-id>"
  }
}
```

- `<stable-install-id>` is generated once per install, stored in MMKV (not `user.db`), at least 16 bytes of randomness, base64url-encoded. The same install always sends the same assertion until reinstall.
- Laravel accepts `stub:v1:` only when `FIQH_ATTESTATION_ALLOW_STUB=true` (developer machines and simulator against local API). Production Railway API sets this **false**; until the store build ships real attestation, the assistant stays behind `FIQH_AGENT_ENABLED=false` anyway (developer rule, 6 Dec 2026).
- **Real attestation (later store build):** replace the stub module with App Attest / Play Integrity; assertion format becomes platform-specific binary, base64-encoded, without the `stub:` prefix. Failed verification → **403** `fiqh_device_untrusted`. Native module ⇒ **store build**, not OTA (`eas-cli fingerprint:compare`).

### 3. Error codes and honest UI

Python refuses with JSON `{"error": "<code>"}` and HTTP **429** for both cap types (distinct codes). Laravel maps them to RFC 9457 problem details; titles in `lang/{ar,en}/problems.php`. The mobile tab maps them to dedicated `StartResult` kinds and i18n strings (no religious wording).

| Layer | HTTP | Stable `code` | When |
| --- | ---: | --- | --- |
| Python | 429 | `device_limit` | Device count ≥ `FIQH_DEVICE_DAILY_LIMIT` |
| Python | 429 | `spend_cap` | Daily model spend cannot reserve another question |
| Laravel | 429 | `fiqh_device_limit_reached` | Python `device_limit` |
| Laravel | 429 | `fiqh_daily_spend_cap_reached` | Python `spend_cap` |
| Laravel | 403 | `fiqh_device_untrusted` | Attestation verification failed |
| Laravel | 422 | `fiqh_device_attestation_required` | Missing or malformed attestation payload |
| Laravel | 422 | `validation_failed` | Existing question validation |

Existing codes stay: `fiqh_agent_busy` (IP throttle or Python queue full), `fiqh_agent_unavailable`, `fiqh_agent_disabled`, `fiqh_run_not_found`.

**Logging:** never log question text, attestation assertions, `X-Fiqh-Key`, or `X-Fiqh-Device` values. Request logs may record opaque ids only as a one-way hash if needed for ops.

### 4. Model spend accounting

- **Source of token counts:** `core/stage_timer.py` / `CallTiming` after each run (`input_tokens`, `output_tokens`, `reasoning` where reported).
- **Prices:** a single table in `spikes/fiqh-rag/core/model_pricing.py` (or equivalent), USD per 1M input / output tokens, taken from `docs/plans/fiqh-agent-notes.md` §3.6.1 «DeepInfra live prices (read 5 Dec 2026)», not invented elsewhere. At minimum the production graph uses:
  - `deepseek-ai/DeepSeek-V4-Flash-0731` — 0.06 / 0.18
  - `nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B` (grader fallback) — 0.50 / 2.20
  - `nvidia/nemotron-3.5-lightning-30b-a3b` (picker fallback) — 0.06 / 0.16
  - `nvidia/Nemotron-3.5-Embed-1B-BF16` (embeddings) — 0.015 per 1M (input; output zero)
- **Cache hits:** $0 (no API call).
- **Pre-start reserve:** env `FIQH_MAX_QUESTION_COST_USD` on the Python service (default **0.10**, conservative vs measured dev questions in the build log; overridable without deploy). Refuse when `spent_today_usd + FIQH_MAX_QUESTION_COST_USD > FIQH_DAILY_SPEND_CAP_USD`.
- **Post-run:** add `sum(cost(call) for billable calls in run)` to the UTC day total. Optional field on the run record for debugging: `model_cost_usd` (two decimal places); not shown in the app answer.

### 5. Mobile (task 3 scope)

- Send the stub attestation from the simulator so task 4 can exercise the full path. No `npx expo install` of attestation packages in task 3 (stub only).
- i18n keys `fiqh.errors.deviceLimit` and `fiqh.errors.spendCap` (ar + en), wired through `fiqh-api.ts`, `useFiqhQuestion`, and `FiqhErrorState`. Frame updates for cap states may wait for task 4 unless the developer approves copy in task 3.

### 6. Release and flags

- **`FIQH_AGENT_ENABLED` stays off** until the developer turns it on (no change in task 3).
- Store build with real attestation is **out of scope** for task 3; document the fingerprint check before that build ships.

## Spec and contract (when accepted)

- `docs/technical-spec.md` §8 (rate limits): one row for fiqh IP limit (unchanged) and a pointer to ADR 0108 for device and spend caps on the Python service.
- `docs/technical-spec.md` §9: `POST /api/v1/fiqh/questions` gains optional attestation body and documents new problem codes.
- Regenerate `packages/api-contract/openapi.json` and `src/schema.d.ts` in the same change as the Laravel request shape.

## Consequences

- Python service must deploy once to enforce limits; cap **numbers** still change via Railway env only.
- Laravel gains attestation verification and `FIQH_DEVICE_ID_PEPPER`; another git-ignored secret, not in the repo.
- Simulator and local dev depend on the stub flag; production API without stub requires real attestation before enable.
- Global spend cap can block all users; the tab shows an honest message (not a generic error).

## Decisions that need the developer

1. Accept this ADR (or change cap defaults, reserve default, or stub policy).
2. Approve the Arabic and English strings for device limit and spend cap (task 3 proposes copy in the plan).
3. When to enable `FIQH_AGENT_ENABLED` on Railway after task 4 review.
4. Scholar / privacy items in ADR 0107 remain open; this ADR does not resolve them.

## Release blockers (unchanged from ADR 0107)

- `FIQH_AGENT_ENABLED` off until the developer opts in.
- Real App Attest / Play Integrity before public production without stub.
- Privacy policy and store forms for questions sent to DeepInfra.

## Amendment: data is deleted after 30 days (developer, 22 Dec 2026)

- The service deletes cached model results (they can hold a reworded question) and the per-device daily counts 30 days after
  they were written: at start, then once a day (`core/retention.py`). The daily spend names no device and is kept.
- `FIQH_RETENTION_DAYS=30` is set in the production image, so a missing Railway variable can't turn it off. Without it (a
  developer's machine) nothing is deleted, because the cache there saves paid requests.
- Results written before days were recorded count from 6 Dec 2026, the service's first day.
- The privacy policy states the 30 days: change both together.
