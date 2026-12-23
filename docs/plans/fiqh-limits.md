# Fiqh limits — task 3 implementer brief

**ADR:** `docs/adr/0108-fiqh-limits.md` (Proposed) · **Parent:** `docs/plans/fiqh-go-live-tasks.md` task 3 · **Branch:** `spike/fiqh-rag` · **Do not enable** `FIQH_AGENT_ENABLED`.

Rests on: ADR 0106 (job + polling, no question logging), ADR 0107 (Python on Railway, `/app/.cache`), spec §8–9 (API + problem details), `docs/plans/fiqh-agent-notes.md` §2 (abuse limits), §3.6.1 (DeepInfra prices).

**Decisions already made — do not reopen:** caps are Python env vars; Laravel IP limit unchanged; stub attestation on sim (no store build in task 3); Python never sees attest tokens; developer commits.

**Developer decisions left:** accept ADR 0108; approve Arabic/English cap strings (step 8 proposes copy).

---

## Error codes (stable)

| `code` | HTTP | Owner |
| --- | ---: | --- |
| `fiqh_device_limit_reached` | 429 | Laravel (from Python `device_limit`) |
| `fiqh_daily_spend_cap_reached` | 429 | Laravel (from Python `spend_cap`) |
| `fiqh_device_untrusted` | 403 | Laravel (attestation failed) |
| `fiqh_device_attestation_required` | 422 | Laravel (missing/invalid payload) |
| `device_limit` | 429 | Python JSON `error` |
| `spend_cap` | 429 | Python JSON `error` |
| `invalid_device` | 422 | Python (missing `X-Fiqh-Device`) |

---

## Step 1 — Python: config, pricing table, limits store

**Files:** `spikes/fiqh-rag/core/limits_config.py`, `core/model_pricing.py`, `core/limits_store.py`, `tests/test_limits_store.py`, `tests/test_model_pricing.py`.

**Do:**

1. Read env (defaults match Railway): `FIQH_DAILY_SPEND_CAP_USD` (float, default `1`), `FIQH_DEVICE_DAILY_LIMIT` (int, default `50`), `FIQH_MAX_QUESTION_COST_USD` (float, default `0.10`).
2. `limits_store.py`: SQLite at `ROOT / ".cache" / "limits.sqlite"` (same `Store` pattern as `core/store.py`). Tables: `device_daily(device_id TEXT, day TEXT, count INTEGER)`, `spend_daily(day TEXT, usd REAL)`. Methods: `device_count`, `increment_device` (atomic), `spend_today`, `add_spend`, `utc_day()`.
3. `model_pricing.py`: `cost_usd(model_id, input_tokens, output_tokens, reasoning_tokens=0)` using prices from `docs/plans/fiqh-agent-notes.md` §3.6.1 for models in `core/config.py` production paths; unknown model → raise or use a documented safe upper bound constant (fail tests if unset).
4. Unit tests: increment/count per day; spend add; day rollover with mocked clock; pricing spot-check DeepSeek 0731 and Nemotron embed (placeholder tokens only).

**Gate:** `cd spikes/fiqh-rag && uv run pytest tests/test_limits_store.py tests/test_model_pricing.py`.

---

## Step 2 — Python: pre-check + post-run spend + handler wire-up

**Files:** `core/limits_gate.py`, `core/question_runner.py`, `core/fiqh_handler.py`, `tests/test_limits_gate.py`, extend `tests/test_question_runner.py` / handler tests.

**Do:**

1. `limits_gate.check(device_id)` → refuse `device_limit` or `spend_cap` before queueing; else `increment_device` and return.
2. On run finish (success or failure after accept), compute cost from `StageTimer.calls()` × `model_pricing` (billable calls only); `limits_store.add_spend`. Wire timer into runner if not already exposed on `RunRecord`.
3. `fiqh_handler.py`: read `X-Fiqh-Device` header (64 hex); pass to `runner.submit(question, device_id=...)`. Map refusals: 429 + `device_limit` / `spend_cap`.
4. Tests: mocked graph — device at limit → 429; spend at cap with reserve → 429; under caps → 202; after run, spend increases (fake timings).

**Gate:** `uv run pytest` for touched tests under `spikes/fiqh-rag/tests/`.

---

## Step 3 — Laravel: attestation verify + opaque id + gateway header

**Files:** `apps/api/config/fiqh.php`, `.env.example`, `app/Domains/Fiqh/` (request, data, service, exceptions), `app/Integrations/FiqhAgent/HttpFiqhAgentGateway.php` (+ interface), `lang/{ar,en}/problems.php`, `lang/{ar,en}/validation.php` if needed.

**Do:**

1. Request body: `question` (existing) + `attestation` object: `platform` ∈ `ios,android`, `assertion` string (max length, e.g. 8 KiB).
2. `FiqhDeviceAttestationVerifier` (one class per file): stub path `assertion` matches `^stub:v1:[A-Za-z0-9_-]+$` when `FIQH_ATTESTATION_ALLOW_STUB=true`; extract install id after prefix. Real path: stub for step 3 only (throw `fiqh_device_untrusted` if stub disabled and not real yet).
3. `FIQH_DEVICE_ID_PEPPER` in config; `opaqueDeviceId(platform, verifiedKey): string` per ADR 0108.
4. Extend `FiqhAgentGateway::start(string $question, string $deviceId)`; `HttpFiqhAgentGateway` adds `X-Fiqh-Device`.
5. Exceptions + `ProvidesProblemCode`: `FiqhDeviceLimitReachedException`, `FiqhDailySpendCapReachedException`, `FiqhDeviceUntrustedException`, `FiqhDeviceAttestationRequiredException`. Map Python 429 body `error` to the right exception in `send()`.
6. `StartFiqhQuestionController` / service: verify attestation before `ask()`.

**Gate:** `cd apps/api && composer qa` (or at least `pest --filter=Fiqh` + pint + phpstan after green).

---

## Step 4 — Pest: attestation + cap mapping

**Files:** `tests/Feature/Fiqh/FiqhStartTest.php` (new cases), `tests/Support/FiqhFixture.php`.

**Do:**

1. Happy path: POST with valid stub attestation + `Http::fake` 202; assert fake request includes `X-Fiqh-Device` header (64 hex), no assertion in outbound body to Python beyond `question`.
2. Missing attestation → 422 `fiqh_device_attestation_required`.
3. Stub disabled in config + stub assertion → 403 `fiqh_device_untrusted`.
4. Python fake 429 `{"error":"device_limit"}` → 429 `fiqh_device_limit_reached`.
5. Python fake 429 `{"error":"spend_cap"}` → 429 `fiqh_daily_spend_cap_reached`.
6. Placeholder question text only («نص تجريبي — ليس حكمًا»).

**Gate:** `cd apps/api && vendor/bin/pest tests/Feature/Fiqh/`.

---

## Step 5 — OpenAPI contract

**Do:** Regenerate after Laravel request/response annotations: `npm run generate -w @quran/api-contract` from repo root; commit `openapi.json` + `schema.d.ts` in developer's commit (not agent).

**Gate:** CI drift check; mobile `npx tsc --noEmit`.

---

## Step 6 — Mobile: stub attestation + API + errors

**Files:** `src/features/fiqh/attestation/getFiqhAttestation.ts` (+ test), `fiqh-api.ts`, `useFiqhQuestion.ts`, `FiqhErrorState.tsx`, `src/core/i18n/locales/{ar,en}.json`.

**Do:**

1. MMKV key `fiqh.stubInstallId`: create UUID on first read; `getFiqhAttestation()` returns `{ platform: Platform.OS === 'ios' ? 'ios' : 'android', assertion: 'stub:v1:' + base64url(id) }`.
2. `startQuestion` sends `attestation` in JSON body with `question`.
3. Map 429 codes `fiqh_device_limit_reached` / `fiqh_daily_spend_cap_reached` to `StartResult` kinds `deviceLimit` / `spendCap`; extend `FiqhErrorKind` and `FiqhErrorState`.
4. **Proposed copy (developer approval):**
   - ar device: «وصلت إلى الحد اليومي للأسئلة على هذا الجهاز. يمكنك المحاولة غدًا.»
   - en device: «You've reached today's question limit on this device. Try again tomorrow.»
   - ar spend: «بلغ الحد اليومي لاستخدام المساعد. يمكنك المحاولة غدًا.»
   - en spend: «Today's usage limit for the assistant has been reached. Try again tomorrow.»
5. No new native packages; no `eas update`.

**Gate:** `cd apps/mobile && npm run lint && npx tsc --noEmit && npm test -- --testPathPattern=fiqh`.

---

## Step 7 — Env docs

**Files:** `apps/api/.env.example`, `spikes/fiqh-rag/.env.example` (cap vars uncommented as documentation only).

Document: `FIQH_DEVICE_ID_PEPPER`, `FIQH_ATTESTATION_ALLOW_STUB`, Python `FIQH_MAX_QUESTION_COST_USD`. Railway names unchanged.

---

## Step 8 — Docs (same day)

**Files:** `docs/plans/fiqh-agent-buildlog.md` (one entry: what, command, result), tick go-live task 3 checklist when done.

---

## Release blockers

- `FIQH_AGENT_ENABLED` off until developer enables.
- Real attestation + store build before production without stub.
- ADR 0108 still Proposed until developer accepts.

---

## Full gates (before handoff)

```bash
cd spikes/fiqh-rag && uv run pytest
cd apps/api && composer qa
cd apps/mobile && npm run lint && npx tsc --noEmit && npm test
npm run generate -w @quran/api-contract  # if step 5 not already run
```