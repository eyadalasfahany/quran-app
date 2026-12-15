# ADR 0107: The fiqh assistant in production (draft)

Date: 5 Dec 2026 · Status: **Proposed** (a draft to collect decisions; nothing ships until the developer accepts it) ·
Builds on ADR 0106 (development preview). Spike: `spikes/fiqh-rag/`; build log `docs/plans/fiqh-agent-buildlog.md`.

## Context

The spike answers a fiqh question with exact, cited quotes from our own books and fatwas for every Sunni madhhab plus
fatwas, and a judged, labelled summary (ADR 0106). It runs on a laptop: passages in a JSON-lines file (245k passages,
about 945 MB), vectors in a memory-mapped file, a BM25 file, a Python server behind Laravel. Production needs a store
that keeps the exact passage text, survives restarts and rebuilds, and answers in well under a second.

## Decisions

1. **Vector store: a Qdrant server** (developer, 5 Dec 2026: «use qdrant»). One point per passage:
   - the **vector** (the passage's embedding; 2,048 dims with today's embedder);
   - the **payload**: the exact passage text as the tested build produced it, and its id, book, author, volume, pages,
     URL, source type and madhhab;
   - Qdrant's own **indexes**: HNSW over the vectors (vectors and graph on disk, memory-mapped), and payload indexes on
     `source_type` and `madhhab` so each branch's filter is cheap.

   The quote check and the citation sheet read the payload text: the bytes the model was shown are the bytes the check
   compares against. **Hosted on Railway** (developer, 5 Dec 2026: «use qdrant hosted on railway»): the official
   Qdrant image as its own Railway service with a persistent volume for its storage, reachable only on Railway's
   private network by the Python service (no public domain), with an API key set in Railway's variables. Backups:
   Qdrant snapshots copied to the private R2 bucket after each build, so a lost volume is restored from R2 (or rebuilt
   from the sources).
   **Created 5 Dec 2026** (developer: «can you create the qdrant on railway from here?»): service `qdrant` in the
   `taybah-app` project's `production` environment, image `qdrant/qdrant:v1.20.3` (pinned; matches the spike's
   qdrant-client 1.20), volume `qdrant-volume` at `/qdrant/storage`, no public or custom domain, listening on `[::]:6333`
   (REST) and 6334 (gRPC) so the private network (`qdrant.railway.internal`) reaches it; variables
   `QDRANT__SERVICE__API_KEY` (random, generated at creation, never printed or stored anywhere else),
   `QDRANT__SERVICE__HOST=::`, `QDRANT__TELEMETRY_DISABLED=true`. `FIQH_AGENT_ENABLED` stays unset on Railway.
   **Loaded 5 Dec 2026** (developer: «I want to wake up and see the qdrant has all our library»): collection
   `fiqh_library_20261205` behind alias `fiqh_library`, 276,611 points (books and fatwas), every payload verified byte for
   byte against the build's files. Loaded from the cloud session through a temporary domain, deleted afterwards (decision
   3's Actions run waits for secrets). Collection settings: vectors, graph and payload on disk; `default_segment_number`
   16 so no segment merge needs spare disk (a merge asked for 1.03 GiB on the 5 GB volume and turned the collection red).
   **6 Dec 2026:** Railway upgraded to Pro, volume grown to 50 GB; the whole library (413,077 points, batch 4 included)
   loaded as `fiqh_library_20261206`, verified byte for byte, and the alias moved to it; the 5 Dec collection is kept
   for rollback.
   **Python service (6 Dec 2026):** `fiqh-agent` in the same project and environment, built from `spikes/fiqh-rag`
   (Dockerfile, uv, no torch), private network only (no public domain), health `/health`, cache volume at `/app/.cache`.
   Laravel will call `http://fiqh-agent.railway.internal:8080`. Variables (names only): `DEEPINFRA_API_KEY`,
   `NVIDIA_API_KEY`, `QDRANT_URL=http://qdrant.railway.internal:6333`, `QDRANT_API_KEY` (reference to the Qdrant
   service), `FIQH_AGENT_KEY`, `FIQH_DAILY_SPEND_CAP_USD=1`, `FIQH_DEVICE_DAILY_LIMIT=50`,
   `FIQH_MAX_QUESTION_COST_USD=0.10`, `LANGSMITH_TRACING=false`, and
   `FIQH_EMBED_MODEL=deepinfra:nvidia/Nemotron-3.5-Embed-1B-BF16|prefixed`: the index's model served by DeepInfra in the
   card's `query: ` / `passage: ` format (same search scores as NVIDIA's API on dev and held-out, 6 Dec 2026). `|plain`
   does not match the index (0% dense hit @5). `FIQH_AGENT_ENABLED` stays unset on the API until the developer turns it
   on. Deploys (developer, 6 Dec 2026): like the API, `fiqh-agent` is connected to GitHub `eyadalasfahany/quran-app`,
   branch `main`, root directory `/spikes/fiqh-rag`, watch path `/spikes/fiqh-rag/**`: a push to `main` that changes the
   spike redeploys it; the healthcheck (`/health`) keeps the old deployment until the new one answers.
   **The tab follows the API (developer, 6 Dec 2026):** `GET /api/v1/fiqh/status` answers `{"enabled": bool}` (flag on and
   URL set; never 404, cached 5 minutes). The app reads it at launch and on every return to the foreground and keeps the
   last answer in MMKV, so the tab shows offline as it last was; an older API without the route keeps the tab hidden.
   This replaces the development-build-only gate of ADR 0106.
   **Superseded 14 Dec 2026 by ADR 0116 decision 4:** the chat button is always shown; `enabled: false` shows the
   chat screen's unavailable state instead of hiding the button. The status endpoint stays.
2. **Original sources are frozen in a private Cloudflare R2 bucket** (not the public audio bucket): the raw OpenITI files
   at their pinned commits and the fatwa downloads, exactly as fetched. Every build starts from them, so any passage can
   be rebuilt and proved unchanged.
3. **Builds run in GitHub Actions, never by hand; Qdrant stays private** (developer, 6 Dec 2026: the snapshot route). The
   job builds the collection in a throwaway Qdrant inside the runner, saves a snapshot to the private R2 bucket, and a
   step on Railway's private network restores it into the service from a short-lived R2 link. GitHub holds only the
   NVIDIA and R2 secrets, never Qdrant's address or key. R2 sources → passages (the shared cleaning and sentence code) → the
   text-fidelity tests (only markup removed, no character changed) → embeddings → a **new, versioned Qdrant
   collection**. The service switches to a new collection through an alias in one step, and the previous collection is
   kept for rollback. The embedding cache is never in the public repo.
4. **Service shape** (as ADR 0106, unchanged): a Python service (LangGraph) behind Laravel's fiqh endpoints; the app talks
   only to our API. Every model call goes through a limiter and a cache; prompts, rules and checks stay as in the spike.
5. **Nothing unchecked reaches a reader**: quotes are copied by code and checked letter for letter; the summary is shown
   only after the code check and the judge; the answer arrives in two parts (ADR 0106 decision 8).

## Keyword search (BM25)

BM25 *is* our keyword search: a scoring formula that ranks passages by the words they share with the question (rare
words count more; a word repeated many times counts less each time; long passages are not favoured). The spike runs it
from a separate file (`bm25s`, our own Arabic normalisation) beside the vectors and merges the two lists (RRF).

In production it moves into Qdrant as **sparse vectors** next to the dense ones: our own tokenizer (the same
`normalize_ar`) computes each passage's term weights at build time, Qdrant applies the IDF part (`modifier: idf`), and
one query asks for both and fuses them (`prefetch` + RRF). One store, one search call, no second file to keep in step.
**Gate:** before the switch, the Qdrant hybrid search must match today's search on the dev and held-out sets (Hit Rate,
Recall, MRR at K); a drop is reported, not tuned away. Until it passes, the BM25 file stays.

## Open (developer)

1. Railway plan size for Qdrant: 276,611 points fill most of the 5 GB volume (vectors 2.3 GB, payload about 1.1 GB, graph and
   indexes); batch 4 (136,466 more passages, built and embedded 6 Dec 2026: 413,078 in all, about 5 GB of vectors and payload) and a
   rollback collection need roughly 15–20 GB.
2. Production models and their cost per question (DeepSeek V4 Flash for picker, grader, summary and judge today), and the
   free-tier limits replaced by paid ones.
3. **Licences:** the modern works (the Ibn Baz and Ibn Uthaymeen fatwa books, modern batch-4 books) are used without a
   separate permission (developer, 6 Dec 2026: «the modern work doesn't need rights.. we can use them its ok»); Islamweb
   needs its written permission (drafted, not sent); IslamHouse's policy allows AI use.
4. Scholar review of the answer format and the «not a fatwa» notice, before any release.
5. Privacy: a hosted model sees users' questions; LangSmith must not receive real users' questions; App Store and Play
   privacy forms.
6. Limits per device and per address; behaviour when the service is down (the tab says so; nothing else in the app
   depends on it).
   **Decided 6 Dec 2026 (developer):** no accounts; App Attest / Play Integrity at Laravel with an opaque device id
   forwarded to Python; per-IP limit stays on Laravel (six per minute); daily device question count and global model
   spend cap are env vars on the Python service (`FIQH_DEVICE_DAILY_LIMIT=50`, `FIQH_DAILY_SPEND_CAP_USD=1`); counters on
   the Railway cache volume; honest tab copy when a cap is hit. Full design: **ADR 0108** (`docs/adr/0108-fiqh-limits.md`),
   implementation steps: `docs/plans/fiqh-limits.md`.
7. The summary judge gap (6 of 21 unsupported sentences caught on our labels): ship without the summary, with an
   extractive summary, or with a better judge.
   **Decided 6 Dec 2026 (developer):** go live with the summary as it is (shown only when the code check and the judge
   pass), test it in use, change it later (the scholar's review and the extractive option stay open).

## Go-live (6 Dec 2026)

Developer, 6 Dec 2026: «turn it on now». `FIQH_AGENT_ENABLED=true` on the API service, with `FIQH_ATTESTATION_ALLOW_STUB=true`
until real App Attest / Play Integrity ships in a store build (until then the per-device count trusts the app's stub id; the
$1/day spend cap, `FIQH_DAILY_SPEND_CAP_USD`, still bounds cost). The chat (ADR 0109) shipped as an OTA update
(group a4aba39c… iOS, 4d8101d3… Android). «What's new» announcement 1 unpublished, announcement 2 («جديد في طيبة», three
items, destination none) published. Checked: `GET /api/v1/fiqh/status` → enabled; one production question answered in all
five sections. Still open: scholar sign-off, privacy policy and store forms, accepting this ADR.

## Consequences

- One store holds vector, exact text and filters; the citation guarantee no longer depends on two files agreeing.
- A rebuild is reproducible from R2 and reversible by alias.
- More to run (Qdrant, R2 bucket, an Actions workflow) than the spike's files; an outage shows the tab's honest error.
