# Fiqh answers: fast and detailed modes, source filter, intent call (plan)

ADR: `docs/adr/0114-fiqh-answer-modes-and-intent.md`. Spike rules apply throughout (`spikes/fiqh-rag/CLAUDE.md`): never game a score; it must work for any source; research first; one class per file; one run, then report; never run two scripts that call the API at once.

## Where things stand

- **8 Dec 2026.** The developer decided modes, the filter default, the fast summary, the dalil flag and the intent call (ADR 0114). Four frames are drawn and wait for approval, committed on branch `claude/practical-turing-sfat56`. Nothing is built yet.
- **8 Dec 2026:** all five frames approved; open decision 1 answered (narrowing is per question); step 1 built.
- **Next:** steps 7–8 for narrowing (Laravel, contract, app), then the developer turns on `FIQH_INTENT`.

## Steps

Each step is small, reported with its files, the command, the real output and one thing to check, and ticked here with its date.

- [x] 0. Decisions and ADR 0114; frames `FiqhModePicker`, `FiqhSourceFilter`, `FiqhFastAnswer`, `FiqhFilteredEmpty` drawn (8 Dec 2026)
- [x] 0b. (all five frames approved, 8 Dec 2026) Frame for an answer narrowed to the madhhab or fatwa source the user named; developer approves all five frames
- [x] 1. (8 Dec 2026: built behind `FIQH_INTENT`, off; 20 tests; full suite 977 passed) **Intent node** (spike). `core/intent_check.py` and `core/intent_verdict.py` take the place of `scope_check` and `query_condenser` in the graph.
  - Code uses `standalone_question` only when `related` is true.
  - `madhhabs` and `sources` are kept only if they match a known label or author, and are dropped otherwise.
  - The node fails open: on any error the original question runs over all sources.
  - Tests for each case.
- [x] 2. (8 Dec 2026: 41 items, two blind Opus readers agreeing; dev and held-out all right; labels await the developer) **Intent labelled set.** About 40 question pairs, drafted, then labelled blind by Opus readers and confirmed by the developer:
  - related and unrelated follow-ups;
  - a named madhhab, a named mufti, and none;
  - questions that are not fiqh.
  - Measure once, and keep a held-out part that is never tuned on.
- [x] 3. (8 Dec 2026: `core/source_selection.py`; branches, left-out books and muftis; 31 tests, suite 1019 passed) **Source filter in the search.** `sources` in `FiqhState` becomes a Qdrant filter in `HybridSearch`; unselected madhhabs get no branch; the run says which sources were searched. Tests.
- [ ] 4. (8 Dec 2026: code done: `core/dalil_flag.py`, `core/qdrant_dalil_flag.py`, `flag_dalil.py --count-only` first; new loads carry the flag; 5 tests. **Not run on Railway Qdrant yet: needs the developer's Qdrant access.** Written in place as a new payload key, like the 6 Dec sparse backfill, not as a copied collection: say if a new collection is still wanted) **Dalil flag.** A build script marks each passage with `has_dalil_sign` using `DALIL_SIGNS`, written as a payload update to a new collection behind the alias, as was done on 6 Dec 2026. Count the flagged passages and read a sample before switching the alias.
- [x] 5. (8 Dec 2026: `core/fast_graph.py`, `fast_search.py`, `fast_split.py`, `evidence_span.py`, `GraphFactory.build_fast`, `mode` on `/ask`, behind `FIQH_FAST` (off), `ask.py --fast`; 19 tests, suite 1043 passed; no API run) **Fast graph.** `graph_factory` builds the graph for `mode`: intent → fast search (dalil flag, at most 2 passages per book) → rerank → pick (answers plus the dalil copy) → checks → summary and judge. Tests with stubbed models.
- [x] 6. (9 Dec 2026: dev and held-out, blind Opus readers, build log «Fast mode on the held-out questions»: about 21 s and 7.4 requests a question; 21/23 held-out quotes answer, 22–23 carry evidence, 7 start badly; one-sided 4 of 11; the fast summary's judge caught 0 of 3 wrong summaries: the developer decides on the summary) **Fast evaluation**, one run, then report:
  - time at p50 and p95, and requests per question;
  - on dev, then held-out, blind Opus readers check whether each quote answers, carries a dalil, and whether the answer is one-sided;
  - the judge's catch rate on fast summaries.
- [x] 7. (8 Dec 2026: spike `GET /sources` from the index (`core/source_list.py`, Qdrant facet counts); Laravel `mode` and `sources` on `POST /fiqh/questions`, `GET /fiqh/sources` (cached 10 min), `mode` and `filtered` on every answer, a filtered answer may list fewer than five sections; contract regenerated; 26 new Pest tests, 6 spike tests) **Service and Laravel.** `mode` and `sources` on `/ask`, validated in `AskFiqhQuestionRequest`. A `GET` endpoint returns the source list (madhhabs, books, fatwa authors) for the sheet. Pest tests. `npm run generate -w @quran/api-contract`.
- [ ] 8. (8 Dec 2026: code done from `fiqh-answer-modes-step8-brief.md`, fiqh tests 504 passed, `tsc` and lint clean; **waiting for** the iPhone 17 screenshot review against the four frames and the developer's look at the open points in the build log) **App.**
  - Mode menu, source sheet, escalation button, narrowed-answer note and filtered-empty state, each a component with its own test.
  - Mode and selection saved on the conversation in `user.db`.
  - A Haiku brief, then a review against the frames and an iPhone 17 screenshot.
- [ ] 9. Docs on the day: build log, notes, learning log, onboarding, `spikes/fiqh-rag/CLAUDE.md` («always all four» names ADR 0114).

## Risks

- A one-sided fast answer. Mitigated by naming each quote's madhhab and source, the fixed «not all madhhabs» line, and the escalation button. Measured in step 6.
- `DALIL_SIGNS` includes broad words (for example «تعالى»), so the flag will mark more passages than really carry a dalil. That is acceptable because the picker still confirms each dalil. The flag only narrows the search.
- The summary judge gap (ADR 0114 decision 6).
- An intent call that wrongly says «related» brings an old subject back. The labelled set in step 2 measures this before release.
