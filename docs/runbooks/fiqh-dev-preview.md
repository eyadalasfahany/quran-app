# Fiqh assistant: running the development preview locally

ADR 0106 (Proposed), plan `docs/plans/fiqh-app-dev-preview.md`. Development builds only: never `eas update`, never a
store build. The API paths are the production ones (`/api/v1/fiqh/...`, ADR 0107); the assistant still answers 404 until
`FIQH_AGENT_ENABLED` is on and `FIQH_AGENT_URL` is set.

## 1. The fiqh service (Python, the spike)

```bash
cd spikes/fiqh-rag
# once: add FIQH_AGENT_KEY=<a long random value> to spikes/fiqh-rag/.env (git-ignored; never commit it)
uv run python serve.py          # http://127.0.0.1:8765, searches the whole library (data/library/)
```

- It prints one line per run: status, seconds and API requests. It never prints the question or the key.
- **Stop `ask.py`, `run_eval.py` and every other spike script while it runs**: one API-using process at a time (the
  NVIDIA limiter is per process).
- A run is limited to 5 minutes. When time runs out after every madhhab section is ready, the answer comes back without
  the summary (`summary_dropped`); before that, the run fails with `timeout`.
- **The answer comes in two parts** (ADR 0106 decision 8): once every section is ready, the run turns `partial` and the
  app shows the checked quotes while the summary is still written and judged; `done` then adds the summary or the
  dropped note. Deploy order: the API (which accepts `partial`) before this `serve.py`; an older API answers 503 to a
  partial run.

## 2. The API (Laravel)

In `apps/api/.env` (never in `.env.example`, never on Railway):

```
FIQH_AGENT_ENABLED=true
FIQH_AGENT_URL=http://127.0.0.1:8765
FIQH_AGENT_KEY=<the same value as in spikes/fiqh-rag/.env>
```

```bash
cd apps/api && PHP_CLI_SERVER_WORKERS=4 php artisan serve    # http://localhost:8000
```

`POST /api/v1/fiqh/questions` starts a question (6 a minute per address); `GET /api/v1/fiqh/questions/{id}` polls it.
With the flag off or the URL empty, both answer 404 `fiqh_agent_disabled`.

## 3. The app (development build)

```bash
cd apps/mobile
EXPO_PUBLIC_API_URL=http://localhost:8000 npx expo start      # iOS simulator; Android emulator: http://10.0.2.2:8000
```

The fiqh tab (a separate glass item at the end of the tab bar) appears only when `__DEV__` is true and
`APP_VARIANT` is `development` (the default). Ask one question, then report: elapsed time, API requests, which sections
answered, whether the summary showed, and the seconds until the quotes showed and until the summary (or the note)
showed. The answer is drawn as a chat (frames `FiqhChatAnswer`, `FiqhChatStreaming`, `FiqhCitationSheet`): the
quotes are revealed word by word on the device (all at once with Reduce Motion), and tapping a citation chip opens the
quote's source.

## Checks on the Mac before accepting the preview

- `cd apps/api && composer qa`; `npm run generate -w @quran/api-contract` (no drift).
- `cd apps/mobile && npm run lint && npx tsc --noEmit && npm test && npx expo-doctor`.
- Simulator screenshots (iPhone 17) of the tab and the answer against `python3 packages/design-tokens/scripts/frame-shot.py
  MainFiqhTab out.png` and `FiqhChatAnswer`, Arabic and English.
- On iOS 26 (no `prominent` tab) check whether the sixth tab moves into «More»; on iOS 27 it stands apart.

## Running the gates in a Claude cloud container

See the build log entry «Running the API and app gates in a cloud container» (5 Dec 2026): `composer install
--prefer-source`, phpstan's zip from a git clone, and `env -i PATH=$PATH HOME=$HOME` around every PHP test command.
